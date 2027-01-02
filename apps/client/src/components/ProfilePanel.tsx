import { useEffect, useState } from "react";
import type { ModeStats } from "@who-can-make24/shared";
import { socket } from "../lib/socket";

type Result = { ok: true; stats: ModeStats[] } | { ok: false; reason: string };
const num = (v: number | null) => (v === null ? "-" : Math.round(v * 10) / 10);
const pct = (part: number, total: number) =>
    total ? Math.round((part / total) * 100) : 0;

function Kpi({
    label,
    value,
    tone = "text-game-text",
}: {
    label: string;
    value: string | number;
    tone?: string;
}) {
    return (
        <div className="rounded-[3px] border border-game-border bg-black/40 p-2 text-center">
            <p className={`font-heading text-xl ${tone}`}>{value}</p>
            <p className="text-game-muted text-[0.65rem]">{label}</p>
        </div>
    );
}

function Range({
    label,
    low,
    avg,
    high,
}: {
    label: string;
    low: number | null;
    avg: number | null;
    high: number | null;
}) {
    if (low === null || avg === null || high === null) return null;
    const pos = high === low ? 50 : ((avg - low) / (high - low)) * 100;
    return (
        <div>
            <p className="flex justify-between text-xs">
                <span className="text-game-muted">{label}</span>
                <span>avg {num(avg)}</span>
            </p>
            <div className="relative h-1.5 my-1 rounded-full bg-game-cyan/25">
                <span
                    className="absolute -top-0.5 w-1 h-2.5 -translate-x-1/2 bg-game-cyan"
                    style={{ left: `${pos}%` }}
                />
            </div>
            <p className="flex justify-between text-[0.65rem] text-game-muted">
                <span>{num(low)}</span>
                <span>{num(high)}</span>
            </p>
        </div>
    );
}
export function ProfilePanel() {
    const [result, setResult] = useState<Result | null>(null);
    const [mode, setMode] = useState<ModeStats["mode"]>("casual");

    useEffect(() => {
        socket
            .timeout(5000)
            .emit("profile:get", (err: Error | null, res: Result) =>
                setResult(err ? { ok: false, reason: "error" } : res),
            );
    }, []);

    if (!result) return <p>Loading...</p>;
    if (!result.ok)
        return (
            <p>
                {result.reason === "login"
                    ? "Session expired, please sign in again."
                    : "Could not load stats."}
            </p>
        );
    // if (!result.stats.length) return <p>No matches yet.</p>;

    // return result.stats.map((s) => {
    //     const rows = [
    //         ["Played", s.played],
    //         [
    //             s.mode === "casual" ? "1st place" : "Wins",
    //             `${s.wins} (${Math.round((s.wins / s.played) * 100)}%)`,
    //         ],
    //         ["Losses", s.losses],
    //         ["Fled", `${s.fled} of ${s.played}`],
    //         [
    //             "Score avg / high / low",
    //             `${num(s.avg_score)} / ${num(s.high_score)} / ${num(s.low_score)}`,
    //         ],
    //         [
    //             "Solved avg / max / min",
    //             `${num(s.avg_solved)} / ${num(s.max_solved)} / ${num(s.min_solved)}`,
    //         ],
    //         [
    //             s.mode === "casual" ? "Fastest buzz" : "Fastest proof",
    //             s.fastest_ms === null ? "-" : `${num(s.fastest_ms / 1000)}s`,
    //         ],
    //     ];
    //     return (
    //         <section key={s.mode} className="mb-3">
    //             <h3 className="field-label mb-1 uppercase">{s.mode}</h3>
    //             <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
    //                 {rows.map(([label, value]) => (
    //                     <div key={label} className="contents">
    //                         <dt className="text-game-muted">{label}</dt>
    //                         <dd className="text-right">{value}</dd>
    //                     </div>
    //                 ))}
    //             </dl>
    //         </section>
    //     );
    // });

    const s = result.stats.find((x) => x.mode === mode);
    const winLabel = mode === "casual" ? "1st place" : "Wins";
    const bar = s
        ? [
              [winLabel, s.wins, "bg-game-amber"],
              ["Losses", s.losses - s.fled, "bg-game-cyan/40"],
              ["Draws", s.played - s.wins - s.losses, "bg-game-muted"],
              ["Fled", s.fled, "bg-game-coral"],
          ].filter(([, n]) => Number(n) > 0)
        : [];

    return (
        <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-1">
                {(["casual", "pvp"] as const).map((m) => (
                    <button
                        key={m}
                        type="button"
                        aria-pressed={mode === m}
                        onClick={() => setMode(m)}
                        className={`py-1 rounded-[3px] border text-xs font-heading uppercase ${mode === m ? "border-game-cyan bg-game-cyan/10 text-game-cyan" : "border-game-border text-game-muted"}`}
                    >
                        {m}
                    </button>
                ))}
            </div>

            {!s ? (
                <p className="text-game-muted text-sm text-center py-6">
                    No {mode} matches yet.
                </p>
            ) : (
                <>
                    <div
                        className="mx-auto grid place-items-center w-28 h-28 rounded-full"
                        style={{
                            background: `conic-gradient(var(--color-game-amber) ${pct(s.wins, s.played)}%, rgb(61 90 122 / 0.35) 0)`,
                        }}
                    >
                        <div className="grid place-content-center w-22 h-22 rounded-full bg-game-bg text-center">
                            <p className="font-heading text-2xl text-game-amber">
                                {pct(s.wins, s.played)}%
                            </p>
                            <p className="text-game-muted text-[0.65rem]">
                                {winLabel}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                        <Kpi label="Played" value={s.played} />
                        <Kpi
                            label={
                                mode === "casual"
                                    ? "Fastest buzz"
                                    : "Fastest proof"
                            }
                            value={
                                s.fastest_ms === null
                                    ? "-"
                                    : `${num(s.fastest_ms / 1000)}s`
                            }
                            tone="text-game-amber"
                        />
                        <Kpi
                            label="Fled"
                            value={`${pct(s.fled, s.played)}%`}
                            tone={s.fled ? "text-game-coral" : "text-game-text"}
                        />
                    </div>

                    <div>
                        <div className="flex h-2 rounded-full overflow-hidden">
                            {bar.map(([label, n, color]) => (
                                <span
                                    key={label}
                                    className={String(color)}
                                    style={{
                                        width: `${pct(Number(n), s.played)}%`,
                                    }}
                                />
                            ))}
                        </div>
                        <ul className="flex flex-wrap gap-x-3 mt-1 text-[0.65rem] text-game-muted">
                            {bar.map(([label, n, color]) => (
                                <li
                                    key={label}
                                    className="flex items-center gap-1"
                                >
                                    <span
                                        className={`w-2 h-2 rounded-full ${color}`}
                                    />
                                    {label} {n}
                                </li>
                            ))}
                        </ul>
                    </div>

                    <Range
                        label="Score"
                        low={s.low_score}
                        avg={s.avg_score}
                        high={s.high_score}
                    />
                    <Range
                        label="Solved per match"
                        low={s.min_solved}
                        avg={s.avg_solved}
                        high={s.max_solved}
                    />
                </>
            )}
        </div>
    );
}
