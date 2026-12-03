import { randomBytes } from 'node:crypto';
import GameEngine from './GameEngine.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DIFFICULTIES = new Set(['easy', 'normal', 'hard']);
const DEFAULT_ROOM_VISUALS = Object.freeze({
  arenaTheme: 'neon',
  arenaBorderColor: '#00f3ff',
  ballStyle: 'simple'
});

function normalizeCustomMatch(value) {
  if (!value || typeof value !== 'object' || typeof value.spectator !== 'boolean') return null;
  const allowedTypes = new Set(['p1', 'p2', 'ai', 'lurk', 'roger']);
  const normalizeTeam = (team) => {
    if (!Array.isArray(team) || team.length < 1 || team.length > 3) return null;
    const slots = [];
    for (const slot of team) {
      if (!slot || !allowedTypes.has(slot.type)) return null;
      slots.push({ type: slot.type, diff: DIFFICULTIES.has(slot.diff) ? slot.diff : 'easy' });
    }
    return slots;
  };
  const leftTeam = normalizeTeam(value.leftTeam);
  const rightTeam = normalizeTeam(value.rightTeam);
  if (!leftTeam || !rightTeam) return null;
  const allSlots = [...leftTeam, ...rightTeam];
  if (allSlots.filter((slot) => slot.type === 'p1').length > 1 ||
      allSlots.filter((slot) => slot.type === 'p2').length > 1) return null;
  if (value.spectator) {
    allSlots.forEach((slot) => {
      if (slot.type === 'p1' || slot.type === 'p2') slot.type = 'ai';
    });
  } else if (!allSlots.some((slot) => slot.type === 'p1') || !allSlots.some((slot) => slot.type === 'p2')) {
    return null;
  }
  return { spectator: value.spectator, leftTeam, rightTeam };
}

function normalizeProfileName(value) {
  return typeof value === 'string' ? value.trim().toUpperCase().slice(0, 12) : '';
}

function normalizeRoomVisuals(visuals) {
  const borderColor = typeof visuals?.arenaBorderColor === 'string' && /^#[\da-f]{6}$/i.test(visuals.arenaBorderColor)
    ? visuals.arenaBorderColor.toLowerCase()
    : DEFAULT_ROOM_VISUALS.arenaBorderColor;
  return { ...DEFAULT_ROOM_VISUALS, arenaBorderColor: borderColor };
}

export default class RoomManager {
  constructor(io, dataStore) {
    this.io = io;
    this.dataStore = dataStore;
    this.rooms = new Map();
    this.playerRooms = new Map();
  }

  attach(socket) {
    socket.on('create-room', (payload) => {
      this.createRoom(socket, payload).catch((error) => this.handleSocketError(socket, error));
    });
    socket.on('join-room', (payload) => {
      this.joinRoom(socket, payload).catch((error) => this.handleSocketError(socket, error));
    });
    socket.on('player-ready', (payload) => this.setReady(socket, payload));
    socket.on('player-input', (payload) => this.receiveInput(socket, payload));
    socket.on('leave-room', () => this.leaveRoom(socket, 'El otro dispositivo salió de la sala.'));
    socket.on('disconnect', () => this.leaveRoom(socket, 'Se perdió la conexión del otro dispositivo.'));
  }

  fail(socket, message) {
    socket.emit('room-error', { message });
  }

  handleSocketError(socket, error) {
    console.error('Error al procesar una solicitud de sala multijugador.', error);
    this.fail(socket, 'No se pudo completar la solicitud. Comprueba los datos e inténtalo de nuevo.');
  }

  createCode() {
    let code;
    do {
      const bytes = randomBytes(6);
      code = [...bytes].map((byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  async resolveProfile(name) {
    const profileName = normalizeProfileName(name);
    if (!profileName) return null;
    const data = await this.dataStore.read();
    const record = data.statsDB?.[profileName];
    if (!record) return null;
    return {
      name: record.name || profileName,
      color: typeof record.color === 'string' ? record.color : '#00f3ff',
      lurkSkin: Boolean(record.lurkSkin && record.lurkUnlocked),
      rogerSkin: Boolean(record.rogerSkin && record.rogerUnlocked)
    };
  }

  async createRoom(socket, payload = {}) {
    if (this.playerRooms.has(socket.id)) return this.fail(socket, 'Ya estás en una sala.');
    if (!payload || !['1v1', 'coop', 'custom'].includes(payload.mode)) return this.fail(socket, 'Selecciona un modo multijugador válido.');
    const customMatch = payload.mode === 'custom' ? normalizeCustomMatch(payload.customMatch) : null;
    if (payload.mode === 'custom' && !customMatch) {
      return this.fail(socket, 'Configura los dos jugadores en el modo personalizado o activa el modo espectador.');
    }
    const difficulty = DIFFICULTIES.has(payload.difficulty) ? payload.difficulty : 'easy';
    const profile = await this.resolveProfile(payload.profileName);
    if (!profile) return this.fail(socket, 'Selecciona un perfil guardado válido.');

    const code = this.createCode();
    const room = {
      code,
      mode: payload.mode,
      difficulty,
      customMatch,
      visuals: normalizeRoomVisuals(payload.visuals),
      players: [{ socketId: socket.id, profile, ready: false }],
      engine: null,
      timer: null,
      started: false,
      closed: false
    };
    this.rooms.set(code, room);
    this.playerRooms.set(socket.id, { room, index: 0 });
    socket.join(code);
    socket.emit('room-created', {
      code, mode: room.mode, difficulty, slot: 0, players: this.publicPlayers(room)
    });
  }

  async joinRoom(socket, payload = {}) {
    if (this.playerRooms.has(socket.id)) return this.fail(socket, 'Ya estás en una sala.');
    const code = typeof payload.code === 'string' ? payload.code.trim().toUpperCase() : '';
    const room = this.rooms.get(code);
    if (!room || room.started || room.players.length >= 2) return this.fail(socket, 'La sala no existe o ya está completa.');
    const profile = await this.resolveProfile(payload.profileName);
    if (!profile) return this.fail(socket, 'Selecciona un perfil guardado válido.');
    if (room.started || room.players.length >= 2 || this.rooms.get(code) !== room) {
      return this.fail(socket, 'La sala no existe o ya está completa.');
    }

    const index = room.players.length;
    room.players.push({ socketId: socket.id, profile, ready: false });
    this.playerRooms.set(socket.id, { room, index });
    socket.join(code);
    socket.emit('room-joined', {
      code, mode: room.mode, difficulty: room.difficulty, slot: index, players: this.publicPlayers(room)
    });
    this.broadcastRoom(room);
  }

  publicPlayers(room) {
    return room.players.map((player, index) => ({
      slot: index,
      name: player.profile.name,
      color: player.profile.color,
      ready: player.ready
    }));
  }

  broadcastRoom(room) {
    this.io.to(room.code).emit('room-state', {
      code: room.code,
      mode: room.mode,
      difficulty: room.difficulty,
      players: this.publicPlayers(room),
      canStart: room.players.length === 2 && room.players.every((player) => player.ready)
    });
  }

  setReady(socket, payload = {}) {
    const entry = this.playerRooms.get(socket.id);
    if (!entry || entry.room.started) return;
    entry.room.players[entry.index].ready = Boolean(payload.ready);
    this.broadcastRoom(entry.room);
    if (entry.room.players.length === 2 && entry.room.players.every((player) => player.ready)) {
      this.startRoom(entry.room);
    }
  }

  startRoom(room) {
    room.started = true;
    room.engine = new GameEngine({
      mode: room.mode,
      difficulty: room.difficulty,
      customMatch: room.customMatch,
      players: room.players.map((player) => player.profile),
      onFinish: (result) => this.finishRoom(room, result)
    });
    this.io.to(room.code).emit('game-start', {
      code: room.code,
      mode: room.mode,
      difficulty: room.difficulty,
      customMatch: room.customMatch,
      visuals: room.visuals,
      players: this.publicPlayers(room)
    });
    room.timer = setInterval(() => {
      if (!room.engine || room.closed) return;
      const snapshot = room.engine.tick(1 / 60);
      this.io.to(room.code).emit('game-state', snapshot);
    }, 1000 / 60);
  }

  receiveInput(socket, payload = {}) {
    const entry = this.playerRooms.get(socket.id);
    if (!entry || !entry.room.started || !entry.room.engine || entry.room.engine.ended) return;
    if (!payload || typeof payload !== 'object') return;
    const up = payload.up === true;
    const down = payload.down === true;
    const y = Number.isFinite(payload.y) ? payload.y : null;
    entry.room.engine.setInput(entry.index, {
      direction: up === down ? 0 : (up ? -1 : 1),
      y
    });
  }

  async finishRoom(room, result) {
    if (room.closed) return;
    if (room.timer) clearInterval(room.timer);
    room.timer = null;
    try {
      const updatedData = await this.dataStore.update((data) => {
        const modeKey = room.mode === 'coop' ? '2p_coop' : room.mode === 'custom' ? 'custom' : '2p';
        room.players.forEach((player, index) => {
          if (room.mode === 'custom') {
            if (room.customMatch.spectator) return;
            const playerType = index === 0 ? 'p1' : 'p2';
            const left = room.customMatch.leftTeam.some((slot) => slot.type === playerType);
            const right = room.customMatch.rightTeam.some((slot) => slot.type === playerType);
            if (!left && !right) return;
            const record = data.statsDB?.[player.profile.name.toUpperCase()];
            if (!record) return;
            if (!record.modes) record.modes = {};
            const defaultBucket = { played: 0, wins: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, bestRally: 0 };
            if (!record.modes.custom || typeof record.modes.custom.played !== 'number') {
              record.modes.custom = { ...defaultBucket };
            }
            const bucket = record.modes.custom;
            const won = result.winner === (left ? 'left' : 'right');
            bucket.played += 1;
            bucket.wins += won ? 1 : 0;
            bucket.losses += won ? 0 : 1;
            bucket.goalsFor += left ? result.leftScore : result.rightScore;
            bucket.goalsAgainst += left ? result.rightScore : result.leftScore;
            bucket.bestRally = Math.max(bucket.bestRally || 0, result.maxRally);
            return;
          }
          const record = data.statsDB?.[player.profile.name.toUpperCase()];
          if (!record) return;
          if (!record.modes) record.modes = {};
          const defaultBucket = { played: 0, wins: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, bestRally: 0 };
          if (modeKey === '2p' && (!record.modes[modeKey] || typeof record.modes[modeKey].played !== 'number')) {
            record.modes[modeKey] = { ...defaultBucket };
          } else if (modeKey === '2p_coop' && (!record.modes[modeKey] || typeof record.modes[modeKey].played !== 'number')) {
            record.modes[modeKey] = { ...defaultBucket };
          }
          const bucket = record.modes[modeKey];
          const won = room.mode === 'coop' ? result.winner === 'left' : result.winner === (index === 0 ? 'left' : 'right');
          const goalsFor = index === 0 ? result.leftScore : (room.mode === 'coop' ? result.leftScore : result.rightScore);
          const goalsAgainst = index === 0 ? result.rightScore : (room.mode === 'coop' ? result.rightScore : result.leftScore);
          bucket.played += 1;
          bucket.wins += won ? 1 : 0;
          bucket.losses += won ? 0 : 1;
          bucket.goalsFor += goalsFor;
          bucket.goalsAgainst += goalsAgainst;
          bucket.bestRally = Math.max(bucket.bestRally || 0, result.maxRally);
          if (room.mode === 'coop' && won) {
            if (room.difficulty === 'easy') record.unlockedNormal = true;
            if (room.difficulty === 'normal') record.unlockedHard = true;
          }
        });
        return data;
      });
      this.io.to(room.code).emit('game-over', { ...result, data: updatedData });
    } catch (error) {
      console.error(`No se pudieron guardar las estadísticas de la sala ${room.code}.`, error);
      this.io.to(room.code).emit('room-error', { message: 'La partida terminó, pero no se pudieron guardar las estadísticas.' });
      this.io.to(room.code).emit('game-over', result);
    }
  }

  leaveRoom(socket, reason) {
    const entry = this.playerRooms.get(socket.id);
    if (!entry) return;
    const room = entry.room;
    this.playerRooms.delete(socket.id);
    if (room.timer) clearInterval(room.timer);
    room.timer = null;
    room.closed = true;
    this.io.to(room.code).emit('room-closed', { message: reason });
    this.rooms.delete(room.code);
    room.players.forEach((player) => this.playerRooms.delete(player.socketId));
  }
}
