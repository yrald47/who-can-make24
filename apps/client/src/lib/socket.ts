import { io } from "socket.io-client";
import { saveReconnectToken } from "./identity";


const SERVER_URL = import.meta.env.VITE_SERVER_URL;

console.log("SERVER_URL:", SERVER_URL);
console.log("All env:", import.meta.env);

if (!SERVER_URL) {
    console.error("VITE_SERVER_URL is not set!");
}

export const socket = io(SERVER_URL ?? "http://localhost:3001", {
    transports: ["websocket", "polling"],
    autoConnect: true,
});

socket.on("room:token", saveReconnectToken);