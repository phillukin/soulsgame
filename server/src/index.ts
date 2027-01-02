import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
const { server } = await import("./app.config.js");
const { defaultDbPath, store } = await import("./db/store.js");

const port = Number(process.env.PORT || 2567), host = process.env.HOST || "127.0.0.1";
store(); // a broken database should stop the start, not the first player
await server.listen(port, host);
console.log(`Ashen Duel server: http://${host}:${port}\nDatabase: ${process.env.DB_PATH || defaultDbPath()}`);
