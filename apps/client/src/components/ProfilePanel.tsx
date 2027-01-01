import { useEffect, useState } from "react";
import type { ModeStats } from "@who-can-make24/shared";
import { socket } from "../lib/socket";

type Result = { ok: true; stats: ModeStats[] } | { ok: false; reason: string };
const num = (v: number | null) => (v === null ? "-" : Math.round(v * 10) / 10);

export function ProfilePanel() {
    const [result, setResult] = useState<Result | null>(null);

    useEffect(() => {
        socket.timeout(5000).emit("profile:get", (err: Error | null, res: Result) =>
            setResult(err ? { ok: false, reason: "error" } : res),
        );
    }, []);

    if (!result) return <p>Loading...</p>;
    if (!result.ok) return <p>{result.reason === "login" ? "Session expired, please sign in again." : "Could not load stats."}</p>;
    if (!result.stats.length) return <p>No matches yet.</p>;

    return result.stats.map((s) => {
        const rows = [
            ["Played", s.played],
            [s.mode === "casual" ? "1st place" : "Wins", `${s.wins} (${Math.round((s.wins / s.played) * 100)}%)`],
            ["Losses", s.losses],
            ["Fled", `${s.fled} of ${s.played}`],
            ["Score avg / high / low", `${num(s.avg_score)} / ${num(s.high_score)} / ${num(s.low_score)}`],
            ["Solved avg / max / min", `${num(s.avg_solved)} / ${num(s.max_solved)} / ${num(s.min_solved)}`],
            [s.mode === "casual" ? "Fastest buzz" : "Fastest proof", s.fastest_ms === null ? "-" : `${num(s.fastest_ms / 1000)}s`],
        ];
        return (
            <section key={s.mode} className="mb-3">
                <h3 className="field-label mb-1 uppercase">{s.mode}</h3>
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
                    {rows.map(([label, value]) => (
                        <div key={label} className="contents">
                            <dt className="text-game-muted">{label}</dt>
                            <dd className="text-right">{value}</dd>
                        </div>
                    ))}
                </dl>
            </section>
        );
    });
}