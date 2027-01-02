import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  gearProblem, isItem, ITEM_KINDS, levelCost, levelOf, starterGear, starterOwned, STAT_KEYS, STAT_TOP,
  type Gear, type ItemId, type ItemKind, type Owned, type StatKey, type Stats,
} from "../game/rules.js";

// WHY A PLAYER CANNOT EDIT HIS SAVE
//   No request carries a save. Players only ASK (wear this, raise that stat) and the server checks it against what it stored.
//   Cinder and loot come in through addCinder() and grantItem() alone. No route or room message reaches them yet: until fights
//   run on the server, a client saying "I killed the boss" is only a claim.

// Never edit a step that has shipped: add a new one at the end
const MIGRATIONS = [
  `CREATE TABLE accounts (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     token_hash TEXT NOT NULL UNIQUE,
     created_at INTEGER NOT NULL
   ) STRICT;
   CREATE TABLE characters (
     id TEXT PRIMARY KEY,
     account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 2),
     head TEXT NOT NULL,
     cinder INTEGER NOT NULL DEFAULT 0 CHECK (cinder >= 0),
     vit INTEGER NOT NULL DEFAULT 10 CHECK (vit BETWEEN 10 AND 99),
     "end" INTEGER NOT NULL DEFAULT 10 CHECK ("end" BETWEEN 10 AND 99),
     str INTEGER NOT NULL DEFAULT 10 CHECK (str BETWEEN 10 AND 99),
     dex INTEGER NOT NULL DEFAULT 10 CHECK (dex BETWEEN 10 AND 99),
     "int" INTEGER NOT NULL DEFAULT 10 CHECK ("int" BETWEEN 10 AND 99),
     helmet INTEGER,
     chest INTEGER NOT NULL,
     arms INTEGER NOT NULL,
     legs INTEGER NOT NULL,
     sword INTEGER NOT NULL,
     alt INTEGER,
     shield TEXT NOT NULL,
     revision INTEGER NOT NULL DEFAULT 1,
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL,
     UNIQUE (account_id, slot)
   ) STRICT;
   CREATE TABLE inventory (
     character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
     kind TEXT NOT NULL CHECK (kind IN ('swords', 'shields', 'helmets', 'chests', 'arms', 'legs')),
     item TEXT NOT NULL,
     PRIMARY KEY (character_id, kind, item)
   ) STRICT, WITHOUT ROWID;`,
];

export class RuleError extends Error {
  readonly status: 400 | 404 | 409;
  constructor(message: string, status: 400 | 404 | 409 = 400) {
    super(message);
    this.status = status;
  }
}

export interface Account {
  id: string;
  name: string;
}
export interface Character {
  id: string;
  slot: number;
  head: string;
  level: number;
  stats: Stats;
  cinder: number;
  nextLevelCost: number;
  gear: Gear;
  owned: Owned;
  revision: number;
  updatedAt: number;
}
type Row = Gear & Stats & { id: string; slot: number; head: string; cinder: number; revision: number; updated_at: number };

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const numberIn = (id: ItemId) => Number(String(id).replace("s", ""));

export class Store {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
    const { user_version: at } = this.db.prepare("PRAGMA user_version").get() as { user_version: number };
    for (let v = at; v < MIGRATIONS.length; v++) this.tx(() => this.db.exec(`${MIGRATIONS[v]} PRAGMA user_version = ${v + 1};`));
  }

  close(): void {
    this.db.close();
  }

  private tx<T>(run: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const out = run();
      this.db.exec("COMMIT");
      return out;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }

  // ---- Accounts: a guest account is a random secret kept by the browser. Only its hash is stored here ----

  createAccount(name: string): Account & { token: string } {
    const id = randomUUID(), token = randomBytes(32).toString("base64url");
    this.db.prepare("INSERT INTO accounts (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)").run(id, name, hash(token), Date.now());
    return { id, name, token };
  }

  accountByToken(token: string | null | undefined): Account | null {
    if (!token || token.length > 200) return null;
    const row = this.db.prepare("SELECT id, name FROM accounts WHERE token_hash = ?").get(hash(token)) as Account | undefined;
    return row ? { id: row.id, name: row.name } : null;
  }

  // ---- Characters ----

  characters(accountId: string): Character[] {
    const rows = this.db.prepare("SELECT * FROM characters WHERE account_id = ? ORDER BY slot").all(accountId) as unknown as Row[];
    return rows.map((r) => this.read(r));
  }

  character(accountId: string, slot: number): Character {
    const row = this.db.prepare("SELECT * FROM characters WHERE account_id = ? AND slot = ?").get(accountId, slot) as unknown as Row | undefined;
    if (!row) throw new RuleError("No character in that slot", 404);
    return this.read(row);
  }

  createCharacter(accountId: string, slot: number, head: string): Character {
    return this.tx(() => {
      if (this.db.prepare("SELECT 1 FROM characters WHERE account_id = ? AND slot = ?").get(accountId, slot)) throw new RuleError("That slot is taken", 409);
      const id = randomUUID(), g = starterGear(), owned = starterOwned(), now = Date.now();
      this.db.prepare(
        `INSERT INTO characters (id, account_id, slot, head, helmet, chest, arms, legs, sword, alt, shield, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(id, accountId, slot, head, g.helmet, g.chest, g.arms, g.legs, g.sword, g.alt, g.shield, now, now);
      for (const kind of ITEM_KINDS) for (const item of owned[kind]) this.putItem(id, kind, item);
      return this.character(accountId, slot);
    });
  }

  deleteCharacter(accountId: string, slot: number): void {
    const { changes } = this.db.prepare("DELETE FROM characters WHERE account_id = ? AND slot = ?").run(accountId, slot);
    if (!changes) throw new RuleError("No character in that slot", 404);
  }

  equip(accountId: string, slot: number, change: Partial<Gear>): Character {
    return this.tx(() => {
      const c = this.character(accountId, slot), g: Gear = { ...c.gear, ...change }, problem = gearProblem(g, c.owned);
      if (problem) throw new RuleError(problem);
      this.db.prepare(
        `UPDATE characters SET helmet = ?, chest = ?, arms = ?, legs = ?, sword = ?, alt = ?, shield = ?,
         revision = revision + 1, updated_at = ? WHERE id = ?`,
      ).run(g.helmet, g.chest, g.arms, g.legs, g.sword, g.alt, g.shield, Date.now(), c.id);
      return this.character(accountId, slot);
    });
  }

  /** Raises one stat by one point and takes the cinder for it. */
  levelUp(accountId: string, slot: number, stat: StatKey): Character {
    return this.tx(() => {
      if (!STAT_KEYS.includes(stat)) throw new RuleError("No such stat"); // it becomes a column name below
      const c = this.character(accountId, slot);
      if (c.stats[stat] >= STAT_TOP) throw new RuleError("That stat is at its highest");
      if (c.cinder < c.nextLevelCost) throw new RuleError("Not enough cinder");
      this.db.prepare(`UPDATE characters SET "${stat}" = "${stat}" + 1, cinder = cinder - ?, revision = revision + 1, updated_at = ? WHERE id = ?`)
        .run(c.nextLevelCost, Date.now(), c.id);
      return this.character(accountId, slot);
    });
  }

  // ---- Rewards. SERVER CODE ONLY: never call these with something a client said ----

  addCinder(characterId: string, amount: number): void {
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new RuleError("Bad amount");
    const { changes } = this.db.prepare("UPDATE characters SET cinder = cinder + ?, revision = revision + 1, updated_at = ? WHERE id = ?").run(amount, Date.now(), characterId);
    if (!changes) throw new RuleError("No such character", 404);
  }

  grantItem(characterId: string, kind: ItemKind, item: ItemId): void {
    if (!isItem(kind, item)) throw new RuleError("No such item");
    this.tx(() => {
      const { changes } = this.db.prepare("UPDATE characters SET revision = revision + 1, updated_at = ? WHERE id = ?").run(Date.now(), characterId);
      if (!changes) throw new RuleError("No such character", 404);
      this.putItem(characterId, kind, item);
    });
  }

  private putItem(characterId: string, kind: ItemKind, item: ItemId): void {
    this.db.prepare("INSERT OR IGNORE INTO inventory (character_id, kind, item) VALUES (?, ?, ?)").run(characterId, kind, String(item));
  }

  private read(row: Row): Character {
    const owned: Owned = { swords: [], shields: [], helmets: [], chests: [], arms: [], legs: [] };
    const items = this.db.prepare("SELECT kind, item FROM inventory WHERE character_id = ?").all(row.id) as unknown as { kind: ItemKind; item: string }[];
    for (const { kind, item } of items) owned[kind].push(kind === "shields" ? item : Number(item));
    for (const kind of ITEM_KINDS) owned[kind].sort((a, b) => numberIn(a) - numberIn(b));
    const stats: Stats = { vit: row.vit, end: row.end, str: row.str, dex: row.dex, int: row.int }, level = levelOf(stats);
    return {
      id: row.id, slot: row.slot, head: row.head, level, stats, cinder: row.cinder, nextLevelCost: levelCost(level),
      gear: { helmet: row.helmet, chest: row.chest, arms: row.arms, legs: row.legs, sword: row.sword, alt: row.alt, shield: row.shield },
      owned, revision: row.revision, updatedAt: row.updated_at,
    };
  }
}

export const defaultDbPath = (): string => join(homedir(), ".ashen-duel", "ashen-duel.db");

let shared: Store | null = null;
/** The one database of this process, opened on first use. */
export const store = (): Store => (shared ??= new Store(process.env.DB_PATH || defaultDbPath()));
