// The numbers the server needs to judge a character. They mirror the game: HEAD_ROSTER, SWORD_ROSTER, SHIELD_ROSTER and
// ARMOR_SETS in js/assets.js, the weapon numbers in js/weapons.js, and TUNE.cost in js/stats.js. test/rules.test.ts compares them.

export const HEADS = [
  "nosferatu", "orc", "elf_silver", "woman_braid", "woman_short", "beard_rugged", "eyepatch", "woman_bun", "elf_dark",
  "bald_scar", "vampire_pale", "elder_beard", "undead_skull", "tiefling", "merc_dark", "merc_crop", "woman_locs", "elder_alt",
] as const;

export const STAT_KEYS = ["vit", "end", "str", "dex", "int"] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Record<StatKey, number>;
export const STAT_BASE = 10;
export const STAT_TOP = 99;

export const WEAPON_TOP = 75; // gear.sword: 0 to 75
export const ARMOR_TOP = 42; // armor sets: 1 to 42
export const SHIELD_ID = /^s([1-9]|1[0-5])$/; // s1 to s15

/** The kinds of things in a bag, named as in the game's saves (`owned`). */
export const ITEM_KINDS = ["swords", "shields", "helmets", "chests", "arms", "legs"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export type ItemId = number | string;
export type Owned = Record<ItemKind, ItemId[]>;

export interface Gear {
  helmet: number | null;
  chest: number;
  arms: number;
  legs: number;
  sword: number;
  alt: number | null;
  shield: string;
}

export const starterGear = (): Gear => ({ helmet: null, chest: 1, arms: 1, legs: 1, sword: 0, alt: null, shield: "s1" });
export const starterOwned = (): Owned => ({ swords: [0], shields: ["s1"], helmets: [], chests: [1], arms: [1], legs: [1] });

/** Cinder for the step from level l to the next. */
export const levelCost = (l: number): number => Math.round((120 + 38 * (l - 1) + 6.5 * (l - 1) * (l - 1)) / 5) * 5;
export const levelOf = (s: Stats): number => 1 + STAT_KEYS.reduce((n, k) => n + s[k] - STAT_BASE, 0);

export function isItem(kind: ItemKind, id: ItemId): boolean {
  if (kind === "shields") return typeof id === "string" && SHIELD_ID.test(id);
  if (typeof id !== "number" || !Number.isInteger(id)) return false;
  return kind === "swords" ? id >= 0 && id <= WEAPON_TOP : id >= 1 && id <= ARMOR_TOP;
}

/** Why this gear may not be worn with this bag, or null when it may. */
export function gearProblem(g: Gear, owned: Owned): string | null {
  const has = (kind: ItemKind, id: ItemId) => owned[kind].includes(id);
  if (!has("swords", g.sword)) return "You do not own that weapon";
  if (g.alt !== null && !has("swords", g.alt)) return "You do not own that second weapon";
  if (g.alt === g.sword) return "One weapon cannot be in both slots";
  if (g.shield !== "none" && !has("shields", g.shield)) return "You do not own that shield";
  if (g.helmet !== null && !has("helmets", g.helmet)) return "You do not own that helmet";
  if (!has("chests", g.chest)) return "You do not own that chest piece";
  if (!has("arms", g.arms)) return "You do not own those gauntlets";
  if (!has("legs", g.legs)) return "You do not own those greaves";
  return null;
}
