type Mode = "casual" | "pvp";
interface Entry {
    sub: string;
    name: string;
    playerId: string;
    score: number;
    solved: number;
    fastestBuzzMs: number | null;
    fled: boolean;
}

const matches = new Map<string, { mode: Mode; entries: Entry[] }>();

const find = (roomId: string, playerId: string) =>
    matches.get(roomId)?.entries.find((e) => e.playerId === playerId);

export function startMatch(roomId: string, mode: Mode, players: { id: string; name: string; sub?: string }[]) {
    const entries = new Map<string, Entry>();
    for (const { id, name, sub } of players) {
        // dikunci per sub: satu akun di dua tab dihitung sekali
        if (sub) entries.set(sub, { sub, name, playerId: id, score: 0, solved: 0, fastestBuzzMs: null, fled: false });
    }
    if (entries.size) matches.set(roomId, { mode, entries: [...entries.values()] });
    else matches.delete(roomId);
}

export function recordBuzz(roomId: string, playerId: string, ms: number) {
    const e = find(roomId, playerId);
    if (e) e.fastestBuzzMs = Math.min(ms, e.fastestBuzzMs ?? ms);
}

export function recordSolved(roomId: string, playerId: string) {
    const e = find(roomId, playerId);
    if (e) e.solved += 1;
}

export function recordFled(roomId: string, playerId: string, score: number) {
    const e = find(roomId, playerId);
    if (e) Object.assign(e, { fled: true, score });
}

export function movePlayer(roomId: string, oldId: string, newId: string) {
    const e = find(roomId, oldId);
    if (e) e.playerId = newId;
}

export function finishMatch(roomId: string, scores: Record<string, number>, disconnected: string[] = []) {
    const match = matches.get(roomId);
    if (!match) return null;
    matches.delete(roomId);

    const gone = new Set(disconnected);
    for (const e of match.entries) {
        if (e.fled) gone.add(e.playerId);
    }
    const active = Object.entries(scores).filter(([id]) => !gone.has(id));

    const players = match.entries.map((e) => {
        const fled = e.fled || gone.has(e.playerId);
        const score = e.fled ? e.score : (scores[e.playerId] ?? 0);
        const rank = fled ? null : 1 + active.filter(([, s]) => s > score).length;
        const tied = active.filter(([, s]) => s === score).length > 1;
        const won = rank === 1 && (match.mode === "casual" || !tied);
        return { ...e, score, fled, rank, won };
    });
    return { mode: match.mode, players };
}