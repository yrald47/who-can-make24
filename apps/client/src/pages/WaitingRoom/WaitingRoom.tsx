import { useState } from "react";
import { GAME_CONSTANTS } from "@who-can-make24/shared";
import { useSocket } from "../../hooks/useSocket";
import { useRoomContext } from "../../context/useRoomContext";
import { avatarSrc } from "@who-can-make24/shared";
import { ConfirmModal } from "../../components/ConfirmModal/ConfirmModal";

export function WaitingRoom() {
    const { currentRoom, leaveRoom } = useRoomContext();
    const { socket } = useSocket();
    const [copied, setCopied] = useState(false);
    const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

    if (!currentRoom) return <div>currentRoom is null</div>;

    const room = currentRoom;
    const me = room.players.find((p) => p.id === socket.id);
    const isHost = me?.isHost ?? false;
    const minPlayers =
        room.mode === "pvp"
            ? GAME_CONSTANTS.MIN_PLAYERS_PVP
            : GAME_CONSTANTS.MIN_PLAYERS_CASUAL;
    const canStart = room.players.length >= minPlayers;

    function handleStart() {
        socket.emit("game:start");
    }

    function handleShare() {
        const url = `${window.location.origin}?join=${room.id}`;
        navigator.clipboard.writeText(url).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        });
    }

    return (
        <div className="min-h-dvh flex flex-col">
            {showLeaveConfirm && (
                <ConfirmModal
                    message="Leave this room?"
                    subMessage={
                        isHost
                            ? "You're the host — leaving will transfer host to the next player."
                            : "You'll need the invite link to rejoin a private room."
                    }
                    confirmLabel="Leave"
                    cancelLabel="Stay"
                    onConfirm={() => {
                        setShowLeaveConfirm(false);
                        leaveRoom();
                    }}
                    onCancel={() => setShowLeaveConfirm(false)}
                />
            )}
            {/* Header */}
            <div className="sticky top-0 z-10 bg-game-bg/90 backdrop-blur-game-sm border-b border-game-border px-6 py-3 flex items-center justify-between">
                <div>
                    <h1 className="font-heading text-game-text font-bold text-xl tracking-wide">
                        WHO CAN MAKE<span className="text-game-cyan">24</span>?
                    </h1>
                    <p className="field-label mt-px opacity-60">
                        › Waiting Room
                    </p>
                </div>
                {/* <button
                    onClick={() => setShowLeaveConfirm(true)}
                    className="text-game-muted hover:text-game-coral text-xs transition-colors font-heading tracking-wider"
                >
                    ← LEAVE
                </button> */}
            </div>

            {/* Main */}
            <div className="flex-1 flex items-center justify-center p-4">
                <div className="card-moco card-moco-cyan corner-accent-moco corner-accent-moco-cyan w-full max-w-lg">
                    {/* Room info */}
                    <div className="top-bar-moco top-bar-moco-cyan">
                        <div className="flex flex-col gap-0.5">
                            <span className="font-heading font-bold tracking-wide">
                                {room.name}
                            </span>
                            <span className="text-[0.6rem] text-[#001c2d]/70 flex items-center gap-2">
                                <span>
                                    {room.players.length}/{room.maxPlayers}{" "}
                                    players
                                </span>
                                <span>·</span>
                                <span className="uppercase tracking-wider">
                                    {room.mode}
                                </span>
                                {room.isWild && <span>🃏 Wild</span>}
                                {room.isPrivate && <span>🔒 {room.code}</span>}
                            </span>
                        </div>
                        <button
                            onClick={handleShare}
                            className={`
                                flex items-center gap-1.5 px-3 py-1 rounded-[3px] border text-[0.65rem]
                                font-heading tracking-wider transition-all whitespace-nowrap
                                ${
                                    copied
                                        ? "border-game-cyan/50 bg-game-cyan/10 text-game-cyan"
                                        : "border-[#001c2d]/30 text-[#001c2d]/70 hover:border-[#001c2d]/60 hover:text-[#001c2d]"
                                }
                            `}
                        >
                            {copied ? "✓ Copied!" : "🔗 Get a Challenger"}
                        </button>
                    </div>

                    {/* Player list */}
                    <div className="p-6">
                        <p className="section-label mb-3">Players</p>
                        <div className="flex flex-col gap-2">
                            {room.players.map((player) => (
                                <div
                                    key={player.id}
                                    className={`
                                        flex items-center gap-3 p-3 rounded-[4px] border transition-all
                                        ${
                                            player.id === socket.id
                                                ? "bg-game-cyan/5 border-game-cyan/30"
                                                : "bg-game-surface border-game-border"
                                        }
                                    `}
                                >
                                    <img
                                        src={avatarSrc(player.avatar)}
                                        alt={player.name}
                                        className="w-10 h-10 object-contain shrink-0"
                                    />
                                    <div className="flex-1">
                                        <span className="text-sm font-medium text-game-text">
                                            {player.name}
                                        </span>
                                        {player.id === socket.id && (
                                            <span className="ml-2 text-xs text-game-muted">
                                                (you)
                                            </span>
                                        )}
                                    </div>
                                    {player.isHost && (
                                        <span
                                            title="Host"
                                            className="text-game-amber text-sm"
                                        >
                                            👑
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="px-6 pb-6">
                        {!canStart && (
                            <p className="text-center text-sm text-game-muted mb-3 opacity-60">
                                Waiting for at least {minPlayers} players...
                            </p>
                        )}
                        {isHost ? (
                            <button
                                onClick={handleStart}
                                disabled={!canStart}
                                className="btn-moco btn-moco-amber w-full disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                                <span>
                                    {canStart
                                        ? "Start Game 🚀"
                                        : `Waiting (${room.players.length}/${minPlayers})`}
                                </span>
                            </button>
                        ) : (
                            <div className="w-full border border-game-border text-game-muted text-center py-3 rounded-[4px] text-sm font-heading tracking-wider">
                                Waiting for host to start...
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={() => setShowLeaveConfirm(true)}
                            className="btn-moco btn-moco-ghost w-full mt-3"
                        >
                            <span>← Leave</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Copied toast */}
            {copied && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-[4px] border border-game-cyan/40 bg-game-bg/95 backdrop-blur-game shadow-2xl text-game-cyan text-sm font-heading tracking-wider">
                    ✓ Link copied — share it to invite players
                </div>
            )}
        </div>
    );
}
