import { bindWifiMenuEntry } from './ui/menuUI.js';
import { populateProfilePicker } from './ui/settingsUI.js';
import { applyNetworkStats } from './ui/statsUI.js';
import { renderLobbyPlayers } from './ui/customMatchUI.js';
import { getProfileChoices } from './state.js';

export function initializeNetwork(gameApi) {
  if (typeof window.io !== 'function') {
    throw new Error('Socket.IO no está disponible. Inicia el servidor desde npm start.');
  }

  const socket = window.io();
  const overlay = document.getElementById('wifiOverlay');
  const menuOverlay = document.getElementById('menuOverlay');
  const modeSelect = document.getElementById('wifiMode');
  const difficultySelect = document.getElementById('wifiDifficulty');
  const profileSelect = document.getElementById('wifiProfile');
  const roomCodeInput = document.getElementById('wifiRoomCode');
  const roomCodeDisplay = document.getElementById('wifiRoomCodeDisplay');
  const roomPanel = document.getElementById('wifiRoomPanel');
  const roomActions = overlay.querySelector('.wifi-room-actions');
  const roomStatus = document.getElementById('wifiRoomStatus');
  const playerList = document.getElementById('wifiPlayers');
  const errorLabel = document.getElementById('wifiError');
  const readyButton = document.getElementById('wifiReady');
  const createButton = document.getElementById('wifiCreateRoom');
  const joinButton = document.getElementById('wifiJoinRoom');
  const closeButton = document.getElementById('wifiClose');
  const canvas = document.getElementById('gameCanvas');

  let roomInfo = null;
  let roomActive = false;
  let ready = false;
  let connected = false;
  let pointerY = null;
  const pressed = { up: false, down: false };

  function showError(message) {
    errorLabel.textContent = message || '';
  }

  function updateProfileOptions() {
    const data = gameApi.getProfiles();
    const profiles = getProfileChoices(data.statsDB);
    const preferred = profileSelect.value || data.settings?.p1Name;
    populateProfilePicker(profileSelect, profiles, preferred);
    if (profiles.length === 0) showError('No hay perfiles guardados. Crea un perfil antes de jugar por Wi-Fi.');
  }

  function openLobby() {
    updateProfileOptions();
    showError('');
    menuOverlay.classList.add('hidden');
    overlay.classList.remove('hidden');
  }

  function resetLobby() {
    roomInfo = null;
    ready = false;
    roomActive = false;
    roomPanel.classList.add('hidden');
    roomActions.classList.remove('hidden');
    readyButton.disabled = false;
    readyButton.textContent = 'MARCAR COMO LISTO';
    playerList.replaceChildren();
    roomCodeDisplay.textContent = '';
  }

  function enterRoom(payload) {
    roomInfo = { code: payload.code, mode: payload.mode, difficulty: payload.difficulty, slot: payload.slot };
    ready = false;
    roomPanel.classList.remove('hidden');
    roomActions.classList.add('hidden');
    roomCodeDisplay.textContent = payload.code;
    roomStatus.textContent = 'Esperando al segundo jugador...';
    renderLobbyPlayers(playerList, payload.players || [], payload.slot);
    showError('');
  }

  function updateRoom(payload) {
    if (!roomInfo) return;
    renderLobbyPlayers(playerList, payload.players || [], roomInfo.slot);
    const ownPlayer = (payload.players || []).find((player) => player.slot === roomInfo.slot);
    ready = Boolean(ownPlayer && ownPlayer.ready);
    readyButton.textContent = ready ? 'CANCELAR LISTO' : 'MARCAR COMO LISTO';
    readyButton.disabled = payload.players.length < 2;
    if (payload.players.length < 2) roomStatus.textContent = 'Esperando al segundo jugador...';
    else if (payload.canStart) roomStatus.textContent = 'Ambos listos. Iniciando partida...';
    else roomStatus.textContent = 'Los dos dispositivos están conectados. Confirma que estás listo.';
  }

  function sendInput() {
    if (!roomActive || !gameApi.isNetworkControlled()) return;
    socket.emit('player-input', {
      up: pressed.up,
      down: pressed.down,
      y: pointerY
    });
  }

  function handlePointer(clientY) {
    if (!roomActive || !gameApi.isNetworkControlled()) return;
    const bounds = canvas.getBoundingClientRect();
    if (bounds.height <= 0) return;
    pointerY = Math.max(0, Math.min(560, ((clientY - bounds.top) / bounds.height) * 560));
  }

  bindWifiMenuEntry(openLobby);
  modeSelect.addEventListener('change', () => {
    difficultySelect.disabled = modeSelect.value !== 'coop';
  });
  difficultySelect.disabled = modeSelect.value !== 'coop';

  createButton.addEventListener('click', () => {
    if (!connected) return showError('No hay conexión con el servidor.');
    if (!profileSelect.value) return showError('Selecciona un perfil guardado.');
    socket.emit('create-room', {
      mode: modeSelect.value,
      difficulty: difficultySelect.value,
      profileName: profileSelect.value,
      visuals: gameApi.getMatchVisuals()
    });
  });

  joinButton.addEventListener('click', () => {
    if (!connected) return showError('No hay conexión con el servidor.');
    if (!profileSelect.value) return showError('Selecciona un perfil guardado.');
    socket.emit('join-room', {
      code: roomCodeInput.value,
      profileName: profileSelect.value
    });
  });

  readyButton.addEventListener('click', () => {
    if (!roomInfo) return;
    socket.emit('player-ready', { ready: !ready });
  });

  closeButton.addEventListener('click', () => {
    if (roomInfo) socket.emit('leave-room');
    resetLobby();
    overlay.classList.add('hidden');
    gameApi.setNetworkInactive();
    gameApi.returnToMenu();
  });

  document.getElementById('btnMenu').addEventListener('click', () => {
    if (roomInfo) socket.emit('leave-room');
    resetLobby();
  });

  socket.on('connect', () => {
    connected = true;
    if (errorLabel.textContent === 'No hay conexión con el servidor.') showError('');
  });
  socket.on('disconnect', () => {
    connected = false;
    if (roomInfo) {
      resetLobby();
      overlay.classList.add('hidden');
      if (gameApi.isNetworkControlled()) gameApi.returnToMenu();
      showError('Se perdió la conexión con el servidor.');
    }
  });

  socket.on('room-created', enterRoom);
  socket.on('room-joined', enterRoom);
  socket.on('room-state', updateRoom);
  socket.on('room-error', ({ message }) => showError(message));
  socket.on('room-closed', ({ message }) => {
    showError(message);
    resetLobby();
    overlay.classList.add('hidden');
    if (gameApi.isNetworkControlled()) gameApi.returnToMenu();
  });

  socket.on('game-start', (match) => {
    if (!roomInfo) return;
    roomActive = true;
    overlay.classList.add('hidden');
    gameApi.beginNetworkMatch({
      mode: match.mode,
      difficulty: match.difficulty,
      slot: roomInfo.slot,
      players: match.players,
      visuals: match.visuals
    });
  });

  socket.on('game-state', (snapshot) => {
    if (!roomActive) return;
    gameApi.handleNetworkEvents(snapshot.events);
    gameApi.renderNetworkSnapshot(snapshot);
  });

  socket.on('game-over', (result) => {
    roomActive = false;
    if (result.data) applyNetworkStats(result.data, gameApi);
    gameApi.finishNetworkMatch(result);
  });

  window.addEventListener('keydown', (event) => {
    if (!roomActive) return;
    if (event.code === 'KeyW' || event.code === 'ArrowUp') {
      pressed.up = true;
      pointerY = null;
    }
    if (event.code === 'KeyS' || event.code === 'ArrowDown') {
      pressed.down = true;
      pointerY = null;
    }
    if (event.code === 'ArrowUp' || event.code === 'ArrowDown') event.preventDefault();
    sendInput();
  });
  window.addEventListener('keyup', (event) => {
    if (!roomActive) return;
    if (event.code === 'KeyW' || event.code === 'ArrowUp') pressed.up = false;
    if (event.code === 'KeyS' || event.code === 'ArrowDown') pressed.down = false;
    sendInput();
  });
  window.addEventListener('blur', () => {
    pressed.up = false;
    pressed.down = false;
    sendInput();
  });
  canvas.addEventListener('mousemove', (event) => handlePointer(event.clientY));
  canvas.addEventListener('touchstart', (event) => {
    if (event.touches[0]) handlePointer(event.touches[0].clientY);
  }, { passive: true });
  canvas.addEventListener('touchmove', (event) => {
    if (event.touches[0]) handlePointer(event.touches[0].clientY);
  }, { passive: true });
  window.setInterval(sendInput, 1000 / 30);

  window.PongNetwork = {
    socket,
    openLobby,
    leave: () => {
      if (roomInfo) socket.emit('leave-room');
      resetLobby();
    }
  };
}
