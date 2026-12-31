import { expect, test } from "bun:test";
import { signReconnect, verifyReconnect } from "./reconnectToken";

test("token hanya berlaku untuk room dan pemain pemiliknya", () => {
    process.env.RECONNECT_SECRET = "test";
    const token = signReconnect("R1", "a");
    expect(verifyReconnect("R1", "a", token)).toBe(true);
    expect(verifyReconnect("R1", "b", token)).toBe(false);
    expect(verifyReconnect("R2", "a", token)).toBe(false);
    expect(verifyReconnect("R1", "a", undefined)).toBe(false);
});
