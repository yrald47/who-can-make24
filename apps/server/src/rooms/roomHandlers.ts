import { Server, Socket } from "socket.io";
import { VALID_AVATARS, GAME_CONSTANTS } from "@who-can-make24/shared";
import type { Player } from "@who-can-make24/shared";
import {
    createRoom,
    joinRoom,
    leaveRoom,
    getPublicRooms,
    getRoomByPlayerId,
    rejoinRoom,
    getRoomById,
    updateRoom,
} from "./roomManager.redis";
import {
    registerGameHandlers,
    startTimer,
    checkAndOfferPvp,
    startPvpTimer,
    pvpOfferPayload,
    declinePvp,
} from "../game/gameHandlers";
import {
    initGameState,
    deleteGameState,
    getGameState,
    clearRoomTimer,
    initPvpState,
} from "../game/gameManager";
import {
    createRoomRateLimiter,
    joinRateLimiter,
    clearAllRateLimits,
} from "../lib/rateLimiter";
import { log } from "../lib/logger";

import { remapPlayerId } from "../game/remapPlayerId";
import { signReconnect, verifyReconnect } from "../lib/reconnectToken";

import { saveMatch, trackMatch } from "../db/recordMatch";
import { movePlayer, recordFled } from "../game/matchTracker";

export function registerRoomHandlers(io: Server, socket: Socket) {
    function makePlayer(name: string, avatar: string): Player {
        return {
            id: socket.id,
            name,
            avatar,
            score: 0,
            isHost: false,
            isMuted: false,
        };
    }

    function validatePlayerName(name: string): {
        valid: boolean;
        error?: string;
    } {
        if (!name || typeof name !== "string")
            return { valid: false, error: "Name required" };
        if (name.length < 2 || name.length > 20)
            return { valid: false, error: "Name must be 2-20 chars" };
        if (!/^[\p{L}\p{N}\s_-]+$/u.test(name))
            return { valid: false, error: "Invalid characters" };
        return { valid: true };
    }

    function validateRoomName(name: string): {
        valid: boolean;
        error?: string;
    } {
        if (!name || typeof name !== "string")
            return { valid: false, error: "Room name required" };
        if (name.length < 3 || name.length > 30)
            return { valid: false, error: "Room name must be 3-30 chars" };
        if (!/^[\p{L}\p{N}\s_-]+$/u.test(name))
            return { valid: false, error: "Invalid characters" };
        return { valid: true };
    }

    // Validasi avatar (harus emoji/unicode yang valid)
    // const VALID_AVATARS = ["🎮", "🎯", "🚀", "⚡", "🔥", "💎", "🎪", "🎨"];
    function validateAvatar(avatar: string): boolean {
        return (VALID_AVATARS as readonly string[]).includes(avatar);
    }

    // CREATE ROOM
    socket.on(
        "room:create",
        async ({ name, roomName, avatar, mode, isPrivate, isWild }) => {
            if (!createRoomRateLimiter.isAllowed(socket.id)) {
                socket.emit("room:error", {
                    message: "Too many rooms created. Try again later.",
                });
                return;
            }
            const nameValidation = validatePlayerName(name);
            if (!nameValidation.valid) {
                socket.emit("room:error", { message: nameValidation.error });
                return;
            }

            const roomValidation = validateRoomName(roomName);
            if (!roomValidation.valid) {
                socket.emit("room:error", { message: roomValidation.error });
                return;
            }

            if (!validateAvatar(avatar)) {
                socket.emit("room:error", { message: "Invalid avatar" });
                return;
            }

            if (!["casual", "pvp"].includes(mode)) {
                socket.emit("room:error", { message: "Invalid game mode" });
                return;
            }
            const host: Player = { ...makePlayer(name, avatar), isHost: true };
            const room = await createRoom(
                roomName,
                mode,
                isPrivate,
                host,
                isWild ?? false,
            ); // ← isWild

            socket.join(room.id);
            if (!isPrivate) {
                io.emit("room:list-update", { room });
            }

            socket.emit("room:created", { room });
            socket.emit("room:token", signReconnect(room.id, socket.id));
            log(
                `Room created: ${room.name} (${room.id}) by ${host.name} [wild: ${room.isWild}]`,
            );
        },
    );

    // JOIN ROOM
    socket.on("room:join", async ({ roomId, name, avatar, code, viaLink }) => {
        if (!joinRateLimiter.isAllowed(socket.id)) {
            socket.emit("room:error", {
                message: "Joining too fast. Try again shortly.",
            });
            return;
        }
        const player = makePlayer(name, avatar);
        const result = await joinRoom(roomId, player, code);

        if (!result.success) {
            socket.emit("room:error", { message: result.error });
            return;
        }

        socket.join(roomId);
        io.to(roomId).emit("room:updated", { room: result.room });
        io.to(roomId).emit("game:log", {
            text: viaLink
                ? `${player.name} joined via share link 🔗`
                : `${player.name} joined the room`,
            timestamp: Date.now(),
        });
        socket.emit("room:joined", { room: result.room });
        socket.emit("room:token", signReconnect(result.room.id, socket.id));
        log(`${player.name} joined room ${roomId}`);
    });

    // RECONNECT
    socket.on(
        "room:reconnect",
        async ({
            roomId,
            name,
            avatar,
            oldSocketId,
            token,
        }: {
            roomId: string;
            name: string;
            avatar: string;
            oldSocketId?: string;
            token?: string;
        }) => {
            log(
                `room:reconnect received - roomId: ${roomId}, name: ${name}, oldSocketId: ${oldSocketId}`,
            );
            const room = await getRoomById(roomId);
            log(
                `room found: ${room?.id}, players: ${JSON.stringify(room?.players.map((p) => p.id))}`,
            );

            if (!room) {
                socket.emit("room:reconnect-failed");
                return;
            }

            if (
                !oldSocketId ||
                !verifyReconnect(roomId, oldSocketId, token) ||
                !validatePlayerName(name).valid
            ) {
                log(
                    `reconnect ditolak: room=${roomId} old=${oldSocketId} token=${token ? "ada" : "kosong"}`,
                );
                socket.emit("room:reconnect-failed");
                return;
            }
            const oldPlayer = room.players.find((p) => p.id === oldSocketId);
            const preservedIsHost = oldPlayer?.isHost ?? false;

            const gameState = getGameState(roomId);
            const preservedScore =
                gameState?.scores[oldSocketId ?? ""] ?? oldPlayer?.score ?? 0;

            const player = makePlayer(name, avatar);
            player.score = preservedScore;
            player.isHost = preservedIsHost;
            const result = await rejoinRoom(roomId, player, oldSocketId);

            if (!result.success) {
                socket.emit("room:reconnect-failed");
                return;
            }

            if (gameState && oldSocketId) {
                remapPlayerId(gameState, oldSocketId, socket.id);
                movePlayer(roomId, oldSocketId, socket.id);
            }

            socket.join(roomId);
            socket.emit("room:joined", { room: result.room });
            socket.emit("room:token", signReconnect(result.room.id, socket.id));
            io.to(roomId).emit("room:updated", { room: result.room });

            if (room.status === "playing" && gameState) {
                socket.emit("game:reconnect", {
                    gameState: {
                        ...gameState,
                        deck: Array(gameState.deck.length).fill(null),
                    },
                    phase: gameState.phase,
                    timer: gameState.timer,
                    startTime: gameState.startTime,
                });
                if (gameState.pvpPending) {
                    socket.emit(
                        "game:pvp-offer",
                        pvpOfferPayload(result.room.players, gameState),
                    );
                    // harus setelah offer: client mengosongkan vote saat offer diterima
                    socket.emit("game:pvp-vote-update", {
                        votes: gameState.pvpVotes,
                    });
                }
            }
        },
    );

    // START GAME
    socket.on("game:start", async () => {
        log(`game:start received from ${socket.id}`);
        const room = await getRoomByPlayerId(socket.id);
        log(`room found:`, room?.id, room?.players.length);
        if (!room) return;

        const player = room.players.find((p) => p.id === socket.id);
        if (!player?.isHost) {
            socket.emit("room:error", {
                message: "Hanya host yang bisa memulai game",
            });
            return;
        }

        const minPlayers =
            room.mode === "pvp"
                ? GAME_CONSTANTS.MIN_PLAYERS_PVP
                : GAME_CONSTANTS.MIN_PLAYERS_CASUAL;

        if (room.players.length < minPlayers) {
            socket.emit("room:error", {
                message: `Minimal ${minPlayers} pemain`,
            });
            return;
        }

        room.status = "playing";
        await updateRoom(room);

        const playerIds = room.players.map((p) => p.id);
        const gameState = initGameState(room.id, playerIds, room.isWild); // ← pass isWild

        if (room.mode === "pvp") {
            initPvpState(room.id);
        }

        trackMatch(
            io,
            room.id,
            room.mode === "pvp" ? "pvp" : "casual",
            room.players,
        );

        const currentState = getGameState(room.id)!;

        io.to(room.id).emit("game:started", { room });
        io.to(room.id).emit("game:log", {
            text: `Game started! ${room.players.length} players${room.isWild ? " • Wild Mode 🃏" : ""}`,
            timestamp: Date.now(),
        });

        if (room.mode === "pvp") {
            io.to(room.id).emit("game:pvp-started", {
                scores: currentState.scores,
                isWild: currentState.isWild,
            });
        }

        setTimeout(() => {
            io.to(room.id).emit("game:round-start", {
                cards: gameState.currentCards,
                round: gameState.round,
                totalRounds: gameState.totalRounds,
                deckRemaining: gameState.deck.length,
                timer: gameState.timer,
                startTime: gameState.startTime,
            });
            // startTimer(io, room.id);
            if (room.mode === "pvp") {
                startPvpTimer(io, room.id);
            } else {
                startTimer(io, room.id);
            }
        }, 1000);

        log("game:started emitted to room", room.id);
    });

    // LEAVE ROOM
    socket.on("room:leave", async () => {
        const currentRoom = await getRoomByPlayerId(socket.id);
        const roomId = currentRoom?.id;

        const live = currentRoom?.status === "playing" ? getGameState(currentRoom.id) : undefined;
        if (live) recordFled(currentRoom!.id, socket.id, live.isPvp ? 0 : (live.scores[socket.id] ?? 0));

        if (currentRoom && getGameState(currentRoom.id)?.pvpPending) {
            const leaver = currentRoom.players.find((p) => p.id === socket.id);
            socket.leave(currentRoom.id);
            await declinePvp(io, currentRoom.id, leaver?.name ?? "Someone");
            return;
        }

        // Cek apakah sedang PVP — kalau iya, yang leave = coward
        if (currentRoom?.status === "playing") {
            const gameState = getGameState(currentRoom.id);
            if (gameState?.isPvp) {
                clearRoomTimer(currentRoom.id);

                // Yang stay menang otomatis
                const winner = currentRoom.players.find(
                    (p) => p.id !== socket.id,
                );
                const loser = currentRoom.players.find(
                    (p) => p.id === socket.id,
                );

                if (winner && loser) {
                    // const finalScores = { ...gameState.scores };
                    const finalScores: Record<string, number> = {};
                    for (const p of currentRoom.players) {
                        finalScores[p.id] = gameState.scores[p.id] ?? 0;
                    }
                    finalScores[loser.id] = 0;
                    io.to(currentRoom.id).emit("game:log", {
                        text: `${loser.name} left the game — coward! ${winner.name} wins!`,
                        timestamp: Date.now(),
                    });

                    io.to(currentRoom.id).emit("game:pvp-coward", {
                        loserId: loser.id,
                        loserName: loser.name,
                        winnerId: winner.id,
                        scores: finalScores,
                        players: currentRoom.players.map((p) => ({
                            id: p.id,
                            name: p.name,
                            avatar: p.avatar,
                        })),
                    });

                    saveMatch(io, currentRoom.id, {
                        [winner.id]: gameState.scores[winner.id] ?? 0,
                        [loser.id]: 0,
                    });
                }
                    
                deleteGameState(currentRoom.id);
            }
        }

        const result = await leaveRoom(socket.id);

        if (result) {
            const { room } = result;
            io.to(room.id).emit("room:updated", { room });
            socket.leave(room.id);
            io.emit("room:list-update", { room });

            // Cek apakah perlu offer PVP
            if (room.status === "playing" && room.players.length === 2) {
                await checkAndOfferPvp(io, room.id);
            }
        } else if (roomId) {
            socket.leave(roomId);
            deleteGameState(roomId);
            io.emit("room:removed", { roomId });
        }

        log(`Player ${socket.id} left`);
    });

    // RETURN TO LOBBY
    socket.on("game:return-to-lobby", async () => {
        const room = await getRoomByPlayerId(socket.id);
        if (!room) return;

        const player = room.players.find((p) => p.id === socket.id);
        if (!player?.isHost) return;

        room.status = "waiting";
        await updateRoom(room);
        deleteGameState(room.id);
        io.to(room.id).emit("game:lobby-returned", { room });
    });

    // LIST ROOMS
    socket.on("room:list", async () => {
        const rooms = await getPublicRooms();
        socket.emit("room:list", { rooms });
    });

    // DISCONNECT
    socket.on("disconnect", async () => {
        clearAllRateLimits(socket.id);
        log(`Disconnect handler called for ${socket.id}`);
        const currentRoom = await getRoomByPlayerId(socket.id);
        log(`Room found for disconnecting player: ${currentRoom?.id}`);

        if (!currentRoom) return;

        const player = currentRoom.players.find((p) => p.id === socket.id);
        if (player) {
            (player as any).disconnected = true;
            await updateRoom(currentRoom);
            io.to(currentRoom.id).emit("room:updated", { room: currentRoom });
            io.emit("room:list-update", { room: currentRoom });

            // Cek apakah perlu offer PVP
            // Hitung player yang masih aktif (tidak disconnected)
            const activePlayers = currentRoom.players.filter(
                (p) => !(p as any).disconnected,
            );
            if (
                currentRoom.status === "playing" &&
                activePlayers.length === 2
            ) {
                await checkAndOfferPvp(io, currentRoom.id);
            }
        }
    });
}
