import { socket } from "./socket";

const KEY = "wcm24_google_token";
export type AuthResult =
    | { ok: true; name: string; token: string }
    | { ok: false };

export const savedToken = () => sessionStorage.getItem(KEY);

// export function authenticate(
//     token: string,
//     onResult?: (r: AuthResult) => void,
// ) {
//     socket.emit("auth:google", { token }, (res: AuthResult) => {
//         if (res.ok) sessionStorage.setItem(KEY, token);
export function authenticate(
    credential: { token: string } | { code: string },
    onResult?: (r: AuthResult) => void,
) {
    socket.emit("auth:google", credential, (res: AuthResult) => {
        if (res.ok) sessionStorage.setItem(KEY, res.token);
        else {
            sessionStorage.removeItem(KEY);
            window.dispatchEvent(new Event("wcm24:signed-out"));
        }
        // else sessionStorage.removeItem(KEY);
        onResult?.(res);
    });
}

// server lupa identitas tiap koneksi baru
socket.io.on("reconnect", () => {
    const token = savedToken();
    if (token) authenticate({token});
});

export function logout() {
    sessionStorage.removeItem(KEY);
    socket.emit("auth:logout");
}
