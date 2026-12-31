import { io } from "socket.io-client";

const s = io("http://localhost:3001", { transports: ["websocket"] });
s.on("connect", () => {
    s.timeout(5000).emit(
        "auth:google",
        { token: "asal" },
        (err: Error | null, res: unknown) => {
            console.log(err?.message ?? res);
            s.close();
        },
    );
});
