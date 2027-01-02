import { defineRoom, defineServer, LobbyRoom, WebSocketTransport } from "colyseus";
import { routes } from "./http/routes.js";
import { ArenaRoom } from "./rooms/ArenaRoom.js";

export const server = defineServer({
  greet: false,
  transport: new WebSocketTransport({ maxPayload: 16 * 1024 }),
  rooms: {
    lobby: defineRoom(LobbyRoom), // the public list, live
    arena: defineRoom(ArenaRoom).filterBy(["quick", "build"]).enableRealtimeListing(),
  },
  routes,
});

export default server;
