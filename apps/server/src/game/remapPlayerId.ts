import type { GameState } from "@who-can-make24/shared";

export function remapPlayerId(state: GameState, oldId: string, newId: string): void {
    const swap = (id: string) => (id === oldId ? newId : id);
    const swapKeys = <T>(record: Record<string, T>) =>
        Object.fromEntries(Object.entries(record).map(([id, value]) => [swap(id), value]));

    state.scores = swapKeys(state.scores);
    state.pvpVotes = swapKeys(state.pvpVotes);
    state.pointingTargets = Object.fromEntries(
        Object.entries(state.pointingTargets).map(([from, to]) => [swap(from), swap(to)]),
    );
    state.bellPressers = state.bellPressers.map(swap);
    state.candidates = state.candidates.map(swap);
    state.surrenderVotes = state.surrenderVotes.map(swap);
    state.proofs.forEach((p) => (p.playerId = swap(p.playerId)));
    state.roundScores.forEach((r) => (r.playerId = swap(r.playerId)));
}