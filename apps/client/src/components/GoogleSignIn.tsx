import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
    authenticate,
    logout,
    savedToken,
    type AuthResult,
} from "../lib/googleAuth";

import { ProfilePanel } from "./ProfilePanel";

const SRC = "https://accounts.google.com/gsi/client";
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

declare global {
    interface Window {
        google?: {
            accounts: {
                id: {
                    initialize(o: {
                        client_id: string;
                        callback: (r: { credential: string }) => void;
                    }): void;
                    renderButton(
                        el: HTMLElement,
                        o: {
                            theme?: string;
                            size?: string;
                            width?: number;
                            shape?: string;
                        },
                    ): void;
                };
            };
        };
    }
}

export default function GoogleSignIn({
    onName,
}: {
    onName: (name: string) => void;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [signedIn, setSignedIn] = useState(() => !!savedToken());

    const handle = useEffectEvent((res: AuthResult) => {
        setSignedIn(res.ok);
        // samakan dengan validatePlayerName di server
        if (res.ok)
            onName(res.name.replace(/[^\p{L}\p{N}\s_-]/gu, "").slice(0, 20));
    });
    const [showProfile, setShowProfile] = useState(false);
    useEffect(() => {
        const onSignedOut = () => {
            setSignedIn(false);
            setShowProfile(false);
        };
        window.addEventListener("wcm24:signed-out", onSignedOut);
        return () =>
            window.removeEventListener("wcm24:signed-out", onSignedOut);
    }, []);

    useEffect(() => {
        const token = savedToken();
        if (token) authenticate(token, (res) => handle(res));
    }, []);

    useEffect(() => {
        if (signedIn || !CLIENT_ID) return;
        const script =
            document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`) ??
            document.head.appendChild(
                Object.assign(document.createElement("script"), {
                    src: SRC,
                    async: true,
                }),
            );
        const render = () => {
            if (!ref.current) return;
            window.google!.accounts.id.initialize({
                client_id: CLIENT_ID,
                callback: (r) =>
                    authenticate(r.credential, (res) => handle(res)),
            });
            window.google!.accounts.id.renderButton(ref.current, {
                theme: "filled_black",
                size: "medium",
                shape: "rectangular",
            });
        };
        if (window.google) render();
        else script.addEventListener("load", render);
        return () => script.removeEventListener("load", render);
    }, [signedIn]);

    // if (signedIn) return <p className="text-game-muted text-sm text-center">Signed in with Google ✓</p>;
    // return <div ref={ref} className="flex justify-center" />;

    if (signedIn)
        return (
            <div
                key="signed-in"
                className="flex items-center justify-between gap-2"
            >
                <span className="text-game-muted text-sm">
                    Signed in with Google ✓
                </span>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => setShowProfile(true)}
                        className="btn-moco btn-moco-cyan text-[0.6rem] py-1 px-3"
                    >
                        <span>Profile</span>
                    </button>
                    {showProfile && (
                        <dialog
                            ref={(el) => el?.showModal()}
                            onClose={() => setShowProfile(false)}
                            aria-label="Your profile"
                            className="m-auto w-[calc(100%-2rem)] max-w-sm max-h-[80dvh] p-2 bg-transparent text-game-text backdrop:bg-black/70"
                        >
                            <div className="paper-stack">
                                <div className="paper-front">
                                    <div className="scroll-moco relative z-10 rounded-[3px] bg-game-bg p-3 max-h-[65dvh] overflow-y-auto">
                                        <ProfilePanel />
                                        <form method="dialog" className="mt-2">
                                            <button className="btn-moco btn-moco-ghost w-full">
                                                <span>Close</span>
                                            </button>
                                        </form>
                                    </div>
                                </div>
                            </div>
                        </dialog>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            logout();
                            setSignedIn(false);
                        }}
                        className="btn-moco btn-moco-danger text-[0.6rem] py-1 px-3"
                    >
                        <span>Log out</span>
                    </button>
                </div>
            </div>
        );
    return <div key="google" ref={ref} className="flex justify-center" />;
}
