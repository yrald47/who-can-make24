import { OAuth2Client } from "google-auth-library";
import type { Socket } from "socket.io";
import { authRateLimiter } from "../lib/rateLimiter";
import { log } from "../lib/logger";

const googleClient = new OAuth2Client();

export function registerAuthHandlers(socket: Socket) {
    socket.on("auth:logout", () => {
        delete socket.data.user;
    });

    socket.on("auth:google", async (payload: unknown, ack: unknown) => {
        if (typeof ack !== "function") return;
        // const token = (payload as { token?: unknown } | null)?.token;
        const { token, code } = (payload ?? {}) as {
            token?: unknown;
            code?: unknown;
        };
        const audience = process.env.GOOGLE_CLIENT_ID;
        // tanpa audience, token milik aplikasi lain ikut lolos
        if (
            !audience ||
            (typeof token !== "string" && typeof code !== "string") ||
            !authRateLimiter.isAllowed(socket.id)
        ) {
            return ack({ ok: false });
        }

        try {
            // const ticket = await googleClient.verifyIdToken({
            //     idToken: token,
            //     audience,
            // });
            let idToken = token as string;
            if (typeof code === "string") {
                const oauth = new OAuth2Client(
                    audience,
                    process.env.GOOGLE_CLIENT_SECRET,
                    "postmessage",
                );
                idToken = (await oauth.getToken(code)).tokens.id_token ?? "";
            }
            const ticket = await googleClient.verifyIdToken({
                idToken,
                audience,
            });
            const user = ticket.getPayload();
            if (!user) return ack({ ok: false });
            socket.data.user = { sub: user.sub };
            ack({ ok: true, name: user.given_name ?? "", token: idToken });
        } catch (err) {
            // log("auth:google ditolak", (err as Error).message);
            // pesan asli memuat isi token (email, nama)
            log("auth:google ditolak", (err as Error).message.split(":")[0]);
            ack({ ok: false });
        }
    });
}
