import { sql } from "bun";
import type { Server } from "socket.io";
import { finishMatch, startMatch } from "../game/matchTracker";

export function trackMatch(io: Server, roomId: string, mode: "casual" | "pvp", players: { id: string; name: string }[]) {
    startMatch(roomId, mode, players.map(({ id, name }) => ({ id, name, sub: io.sockets.sockets.get(id)?.data.user?.sub })));
}

export function saveMatch(io: Server, roomId: string, scores: Record<string, number>) {
    const away = Object.keys(scores).filter((id) => !io.sockets.sockets.has(id));
    const result = finishMatch(roomId, scores, away);
    if (!result) return;

    // sengaja tidak di-await: database lambat atau mati tidak boleh menahan game
    sql.begin(async (tx) => {
        const [{ id }] = await tx`insert into matches (mode) values (${result.mode}) returning id`;
        for (const p of result.players) {
            await tx`insert into players (google_sub, display_name) values (${p.sub}, ${p.name})
                     on conflict (google_sub) do update set display_name = excluded.display_name`;
            await tx`insert into match_players (match_id, google_sub, score, rank, solved, fastest_buzz_ms, won, fled)
                     values (${id}, ${p.sub}, ${p.score}, ${p.rank}, ${p.solved}, ${p.fastestBuzzMs}, ${p.won}, ${p.fled})`;
        }
    }).catch((err) => console.error("[saveMatch]", err.message));
}