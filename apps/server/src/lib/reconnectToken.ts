import { createHmac, timingSafeEqual } from "node:crypto";

export function signReconnect(roomId: string, playerId: string): string {
    const secret = process.env.RECONNECT_SECRET;
    if (!secret) throw new Error("RECONNECT_SECRET belum di-set");
    return createHmac("sha256", secret)
        .update(`${roomId}:${playerId}`)
        .digest("hex");
}

export function verifyReconnect(
    roomId: string,
    playerId: string,
    token: unknown,
): boolean {
    if (typeof token !== "string") return false;
    const expected = Buffer.from(signReconnect(roomId, playerId));
    const actual = Buffer.from(token);
    return (
        actual.length === expected.length && timingSafeEqual(actual, expected)
    );
}
