import { Hono } from "hono";
import { createServer } from "http";
import { Server } from "socket.io";
import { GAME_CONSTANTS } from "@who-can-make24/shared";
import { registerRoomHandlers } from "./rooms/roomHandlers";
import { registerGameHandlers } from "./game/gameHandlers";
import { registerAuthHandlers } from "./auth/authHandlers";
import { log } from "./lib/logger";
import { registerProfileHandlers } from "./db/profile";

const app = new Hono();

app.get("/", (c) => {
    return c.json({
        message: "Who Can Make24? Server is alive!",
        targetNumber: GAME_CONSTANTS.TARGET_NUMBER,
    });
});

// const originalLog = console.log;
// console.log = (...args) => {
//     const timestamp = new Date().toISOString();
//     originalLog(`[${timestamp}]`, ...args);
// };

const nativeLog = console.log.bind(console);

// console.log = (...args: unknown[]) => {
//     const timestamp = new Date().toISOString();
//     nativeLog(`[${timestamp.replace("T", " ").replace("Z", " UTC")}]`, ...args);
// };

// Native HTTP server
const httpServer = createServer();

// Socket.io di atas HTTP server
const io = new Server(httpServer, {
    cors: {
        origin: process.env.CLIENT_ORIGIN
            ? [process.env.CLIENT_ORIGIN, "http://localhost:5173"]
            : ["https://whocanmake24.my.id", "http://localhost:5173"],
        methods: ["GET", "POST"],
    },
    transports: ["websocket", "polling"],
});

// Hono handle HTTP requests
httpServer.on("request", async (req, res) => {
    // Skip kalau Socket.io sudah handle (path /socket.io/)
    if (req.url?.startsWith("/socket.io")) return;

    const honoRes = await app.fetch(
        new Request(`http://localhost${req.url}`, {
            method: req.method,
            headers: req.headers as any,
        }),
    );
    res.writeHead(honoRes.status, Object.fromEntries(honoRes.headers));
    const body = await honoRes.text();
    res.end(body);
});

io.on("connection", (socket) => {
    log(`Player connected: ${socket.id}`);
    registerRoomHandlers(io, socket);
    registerGameHandlers(io, socket);
    registerAuthHandlers(socket);
    registerProfileHandlers(socket);
});

httpServer.listen(3001, "0.0.0.0", () => {
    log("Server running on http://localhost:3001");
});
