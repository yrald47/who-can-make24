import { sql } from "bun";
import type { Socket } from "socket.io";
import { profileRateLimiter } from "../lib/rateLimiter";

export function registerProfileHandlers(socket: Socket) {
    socket.on("profile:get", async (ack: unknown) => {
        if (typeof ack !== "function") return;
        const sub = socket.data.user?.sub;
        if (!sub) return ack({ ok: false, reason: "login" });
        if (!profileRateLimiter.isAllowed(socket.id))
            return ack({ ok: false, reason: "busy" });

        try {
            const stats = await sql`
                select m.mode,
                    count(*)::int as played,
                    (count(*) filter (where p.won))::int as wins,
                    (count(*) filter (where p.fled or p.rank > 1))::int as losses,
                    (count(*) filter (where p.fled))::int as fled,
                    (avg(p.score) filter (where not p.fled))::float as avg_score,
                    max(p.score) filter (where not p.fled) as high_score,
                    min(p.score) filter (where not p.fled) as low_score,
                    (avg(p.solved) filter (where not p.fled))::float as avg_solved,
                    max(p.solved) filter (where not p.fled) as max_solved,
                    min(p.solved) filter (where not p.fled) as min_solved,
                    min(p.fastest_buzz_ms) as fastest_ms
                from match_players p
                join matches m on m.id = p.match_id
                where p.google_sub = ${sub}
                group by m.mode`;
            ack({ ok: true, stats: [...stats] });
        } catch (err) {
            console.error("[profile:get]", (err as Error).message);
            ack({ ok: false, reason: "error" });
        }
    });
}
