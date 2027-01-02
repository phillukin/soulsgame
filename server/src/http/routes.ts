import { createEndpoint, createMiddleware, createRouter } from "colyseus";
import { z } from "zod";
import { RuleError, store } from "../db/store.js";
import { ARMOR_TOP, HEADS, STAT_KEYS, WEAPON_TOP } from "../game/rules.js";
import { cleanName } from "../game/text.js";

const signedIn = createMiddleware(async (ctx) => {
  const token = /^Bearer (\S+)$/.exec(ctx.headers?.get("authorization") ?? "")?.[1];
  const account = store().accountByToken(token);
  if (!account) throw ctx.error(401, { message: "Unknown account" });
  return { account };
});

type Refusal = { error: (status: 400 | 404 | 409, body: { message: string }) => Error };
/** Runs a store call and turns a broken rule into a proper HTTP answer. */
function judged<T>(ctx: Refusal, run: () => T): T {
  try {
    return run();
  } catch (e) {
    if (e instanceof RuleError) throw ctx.error(e.status, { message: e.message });
    throw e;
  }
}

const armor = z.number().int().min(1).max(ARMOR_TOP), weapon = z.number().int().min(0).max(WEAPON_TOP);
// strict: a request that also carries stats, cinder or items is refused, not quietly trimmed
const GearChange = z.strictObject({
  helmet: armor.nullable().optional(),
  chest: armor.optional(),
  arms: armor.optional(),
  legs: armor.optional(),
  sword: weapon.optional(),
  alt: weapon.nullable().optional(),
  shield: z.string().regex(/^(none|s([1-9]|1[0-5]))$/).optional(),
});
const slotOf = (raw: string): number => (/^[0-2]$/.test(raw) ? Number(raw) : -1);

export const routes = createRouter({
  health: createEndpoint("/health", { method: "GET" }, async () => ({ ok: true, game: "ashen-duel" })),

  createAccount: createEndpoint("/account", { method: "POST", body: z.strictObject({ name: z.string().max(60).optional() }) },
    async (ctx) => store().createAccount(cleanName(ctx.body.name, "Ashen One"))),
  account: createEndpoint("/account", { method: "GET", use: [signedIn] }, async (ctx) => ctx.context.account),

  characters: createEndpoint("/characters", { method: "GET", use: [signedIn] },
    async (ctx) => ({ characters: store().characters(ctx.context.account.id) })),
  createCharacter: createEndpoint("/characters", { method: "POST", use: [signedIn], body: z.strictObject({ slot: z.number().int().min(0).max(2), head: z.enum(HEADS) }) },
    async (ctx) => judged(ctx, () => store().createCharacter(ctx.context.account.id, ctx.body.slot, ctx.body.head))),
  deleteCharacter: createEndpoint("/characters/:slot", { method: "DELETE", use: [signedIn] }, async (ctx) => {
    judged(ctx, () => store().deleteCharacter(ctx.context.account.id, slotOf(ctx.params.slot)));
    return { ok: true };
  }),
  equip: createEndpoint("/characters/:slot/equip", { method: "POST", use: [signedIn], body: GearChange },
    async (ctx) => judged(ctx, () => store().equip(ctx.context.account.id, slotOf(ctx.params.slot), ctx.body))),
  levelUp: createEndpoint("/characters/:slot/level", { method: "POST", use: [signedIn], body: z.strictObject({ stat: z.enum(STAT_KEYS) }) },
    async (ctx) => judged(ctx, () => store().levelUp(ctx.context.account.id, slotOf(ctx.params.slot), ctx.body.stat))),
});
