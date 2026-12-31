import { expect, test } from "bun:test";
import type { GameState } from "@who-can-make24/shared";
import { remapPlayerId } from "./remapPlayerId";

test("semua ID lama pindah ke ID baru", () => {
    const state = {
        scores: { old: 3, b: 1 },
        pvpVotes: { old: true },
        pointingTargets: { old: "b", c: "old" },
        bellPressers: ["old", "b"],
        candidates: ["old"],
        surrenderVotes: ["old"],
        proofs: [{ playerId: "old" }],
        roundScores: [{ playerId: "old", delta: 1 }],
    } as unknown as GameState;

    remapPlayerId(state, "old", "new");

    expect(JSON.stringify(state)).not.toContain("old");
    expect(state.scores).toEqual({ new: 3, b: 1 });
    expect(state.pointingTargets).toEqual({ new: "b", c: "new" });
});
