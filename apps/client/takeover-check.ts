import { io } from "socket.io-client";

const [roomId, victimId] = process.argv.slice(2);
const s = io("http://localhost:3001", { transports: ["websocket"] });
s.on("connect", () =>
    s.emit("room:reconnect", {
        roomId,
        name: "Penyusup",
        avatar: "avatar-001",
        oldSocketId: victimId,
    }),
);
s.onAny((event, ...args) => console.log(event, JSON.stringify(args)));
