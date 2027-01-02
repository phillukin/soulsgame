import { schema, t, type SchemaType } from "@colyseus/schema";

export const Duelist = schema({
  name: t.string().default(""),
  role: t.string().default("p1"), // p1 opened the room, p2 joined it: the same two roles as in js/net-p2p.js
  score: t.uint8().default(0),
  connected: t.boolean().default(true),
}, "Duelist");
export type Duelist = SchemaType<typeof Duelist>;

export const ArenaState = schema({
  name: t.string().default(""),
  isPrivate: t.boolean().default(false),
  firstTo: t.uint8().default(0), // rounds to win the match; 0 = play on for as long as you like
  phase: t.string().default("waiting"), // waiting, fighting, over
  hostId: t.string().default(""),
  duelists: t.map(Duelist),
}, "ArenaState");
export type ArenaState = SchemaType<typeof ArenaState>;
