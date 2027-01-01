import { expect, test } from "bun:test";
import * as t from "./matchTracker";

test("akumulasi, reconnect, kabur, dan peringkat seri", () => {
    t.startMatch("R", "casual", [
        { id: "a", name: "A", sub: "sa" },
        { id: "b", name: "B", sub: "sb" },
        { id: "c", name: "C", sub: "sc" },
        { id: "g", name: "Guest" },
    ]);
    t.recordBuzz("R", "a", 900);
    t.recordBuzz("R", "a", 400);
    t.movePlayer("R", "a", "a2");
    t.recordSolved("R", "a2");
    t.recordFled("R", "c", 9);

    const result = t.finishMatch("R", { a2: 5, b: 5, g: 2 })!;
    const by = Object.fromEntries(result.players.map((p) => [p.sub, p]));

    expect(result.players).toHaveLength(3);
    expect(by.sa).toMatchObject({
        score: 5,
        rank: 1,
        solved: 1,
        fastestBuzzMs: 400,
    });
    expect(by.sb).toMatchObject({ rank: 1, won: true });
    expect(by.sc).toMatchObject({
        score: 9,
        rank: null,
        won: false,
        fled: true,
    });
    expect(t.finishMatch("R", {})).toBeNull();
});
