import type { ReactNode } from "react";

interface BoardBarProps {
    onShowRules: () => void;
    onLeave: () => void;
    round: string;
    roomName: ReactNode;
}

export function BoardBar({
    onShowRules,
    onLeave,
    round,
    roomName,
}: BoardBarProps) {
    return (
        <div className="absolute top-2 inset-x-2 z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={onShowRules}
                    title="How to play"
                    className="w-7 h-7 rounded-full bg-game-surface2 border border-game-border hover:border-game-cyan/50 text-game-muted hover:text-game-cyan text-sm font-bold"
                >
                    ?
                </button>
                <button
                    type="button"
                    onClick={onLeave}
                    className="text-game-muted hover:text-game-coral text-xs font-heading tracking-wider"
                >
                    ← LEAVE
                </button>
            </div>
            <span className="badge-moco badge-moco-ghost text-[0.6rem]">
                {round}
            </span>
            <span className="justify-self-end max-w-full truncate text-game-muted text-xs font-heading tracking-wider">
                {roomName}
            </span>
        </div>
    );
}
