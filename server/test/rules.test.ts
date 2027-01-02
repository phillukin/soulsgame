import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { RuleError, Store } from "../src/db/store.js";
import { ARMOR_TOP, HEADS, levelCost, SHIELD_ID } from "../src/game/rules.js";

const game = (file: string) => readFileSync(new URL(`../../js/${file}`, import.meta.url), "utf8");
const roster = (src: string, name: string) => {
  const from = src.indexOf(`const ${name} = [`);
  assert.ok(from >= 0, `${name} not found in the game`);
  return [...src.slice(from, src.indexOf("\n];", from)).matchAll(/\{ id: '?([a-z0-9_]+)'?/g)].map((m) => m[1]!);
};
const refused = (run: () => unknown, text: RegExp) => assert.throws(run, (e) => e instanceof RuleError && text.test(e.message));

test("the server's numbers match the game's", () => {
  const assets = game("assets.js"), cost = /cost: l => (.+?), \/\//.exec(game("stats.js"))?.[1];
  assert.deepEqual(roster(assets, "HEAD_ROSTER"), [...HEADS]);
  const shields = roster(assets, "SHIELD_ROSTER");
  assert.ok(shields.length === 15 && shields.every((id) => SHIELD_ID.test(id)));
  assert.equal(Math.max(...roster(assets, "ARMOR_SETS").map(Number)), ARMOR_TOP);
  assert.ok(cost, "TUNE.cost not found in the game");
  const theirs = new Function("l", `return ${cost}`) as (l: number) => number;
  for (let l = 1; l <= 446; l++) assert.equal(levelCost(l), theirs(l), `level ${l}`);
});

test("gear must be owned, and levels must be paid for", () => {
  const db = new Store(":memory:"), a = db.createAccount("A"), c = db.createCharacter(a.id, 0, "orc");
  assert.equal(c.level, 1);
  refused(() => db.createCharacter(a.id, 0, "orc"), /taken/);
  refused(() => db.equip(a.id, 0, { sword: 30 }), /do not own/);
  refused(() => db.equip(a.id, 0, { alt: 0 }), /both slots/);
  refused(() => db.levelUp(a.id, 0, "str"), /cinder/);
  refused(() => db.levelUp(a.id, 0, "cinder = 9999 --" as never), /No such stat/);
  refused(() => db.grantItem(c.id, "swords", 76), /No such item/);
  refused(() => db.grantItem("nobody", "swords", 3), /No such character/);

  db.grantItem(c.id, "swords", 30);
  db.addCinder(c.id, c.nextLevelCost + 7);
  db.equip(a.id, 0, { sword: 30, alt: 0, shield: "none" });
  const up = db.levelUp(a.id, 0, "str");
  assert.deepEqual([up.level, up.stats.str, up.cinder, up.gear.sword, up.gear.alt, up.gear.shield], [2, 11, 7, 30, 0, "none"]);
  assert.deepEqual(up.owned.swords, [0, 30]);
  db.close();
});

test("nobody reaches another account's character", () => {
  const db = new Store(":memory:"), a = db.createAccount("A"), b = db.createAccount("B");
  db.createCharacter(a.id, 1, "orc");
  refused(() => db.character(b.id, 1), /No character/);
  refused(() => db.deleteCharacter(b.id, 1), /No character/);
  assert.equal(db.accountByToken(a.token)?.id, a.id);
  assert.equal(db.accountByToken(a.id), null);
  db.deleteCharacter(a.id, 1);
  assert.deepEqual(db.characters(a.id), []);
  db.close();
});
