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
  const homeScreen = document.getElementById('wifiHomeScreen');
  const hostScreen = document.getElementById('wifiHostScreen');
  const joinScreen = document.getElementById('wifiJoinScreen');
  const modeSelect = document.getElementById('wifiMode');
  const difficultySelect = document.getElementById('wifiDifficulty');
  const difficultyField = document.getElementById('wifiDifficultyField');
  const customSettingsButton = document.getElementById('wifiCustomSettings');
  const hostProfileSelect = document.getElementById('wifiHostProfile');
  const joinProfileSelect = document.getElementById('wifiJoinProfile');
  const roomCodeInput = document.getElementById('wifiRoomCode');
  const roomCodeDisplay = document.getElementById('wifiRoomCodeDisplay');
  const roomPanel = document.getElementById('wifiRoomPanel');
  const roomStatus = document.getElementById('wifiRoomStatus');
  const playerList = document.getElementById('wifiPlayers');
  const errorLabel = document.getElementById('wifiError');
  const readyButton = document.getElementById('wifiReady');
  const createButton = document.getElementById('wifiCreateRoom');
  const joinButton = document.getElementById('wifiJoinRoom');
  const closeButton = document.getElementById('wifiClose');
  const canvas = document.getElementById('gameCanvas');
  let activeLobbyScreen = hostScreen;
  let customSettingsFromWifi = false;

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
    const preferredHost = hostProfileSelect.value || data.settings?.p1Name;
    const preferredJoin = joinProfileSelect.value || data.settings?.p1Name;
    populateProfilePicker(hostProfileSelect, profiles, preferredHost);
    populateProfilePicker(joinProfileSelect, profiles, preferredJoin);
    if (profiles.length === 0) showError('No hay perfiles guardados. Crea un perfil antes de jugar por Wi-Fi.');
  }

  function showScreen(screen) {
    homeScreen.classList.toggle('hidden', screen !== homeScreen);
    hostScreen.classList.toggle('hidden', screen !== hostScreen);
    joinScreen.classList.toggle('hidden', screen !== joinScreen);
    roomPanel.classList.add('hidden');
    activeLobbyScreen = screen;
  }

  function updateModeOptions() {
    const oneVsOne = modeSelect.value === '1v1';
    difficultyField.classList.toggle('hidden', oneVsOne);
    customSettingsButton.classList.toggle('hidden', modeSelect.value !== 'custom');
  }

  function openLobby() {
    updateProfileOptions();
    showScreen(homeScreen);
    showError('');
    menuOverlay.classList.add('hidden');
    overlay.classList.remove('hidden');
  }

  function resetLobby() {
    roomInfo = null;
    ready = false;
    roomActive = false;
    roomPanel.classList.add('hidden');
    showScreen(activeLobbyScreen);
    readyButton.disabled = false;
    readyButton.textContent = 'MARCAR COMO LISTO';
    playerList.replaceChildren();
    roomCodeDisplay.textContent = '';
  }

  function enterRoom(payload) {
    roomInfo = { code: payload.code, mode: payload.mode, difficulty: payload.difficulty, slot: payload.slot };
    ready = false;
    homeScreen.classList.add('hidden');
    hostScreen.classList.add('hidden');
    joinScreen.classList.add('hidden');
    roomPanel.classList.remove('hidden');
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
  document.getElementById('wifiShowHost').addEventListener('click', () => {
    showScreen(hostScreen);
    showError('');
  });
  document.getElementById('wifiShowJoin').addEventListener('click', () => {
    showScreen(joinScreen);
    showError('');
  });
  document.getElementById('wifiHostBack').addEventListener('click', () => showScreen(homeScreen));
  document.getElementById('wifiJoinBack').addEventListener('click', () => showScreen(homeScreen));
  modeSelect.addEventListener('change', updateModeOptions);
  updateModeOptions();
  customSettingsButton.addEventListener('click', () => {
    customSettingsFromWifi = true;
    overlay.classList.add('hidden');
    gameApi.openCustomMatch();
  });
  document.getElementById('btnCloseCustomMatch').addEventListener('click', () => {
    if (!customSettingsFromWifi) return;
    customSettingsFromWifi = false;
    overlay.classList.remove('hidden');
  });

  createButton.addEventListener('click', () => {
    if (!connected) return showError('No hay conexión con el servidor.');
    if (!hostProfileSelect.value) return showError('Selecciona un perfil guardado.');
    const payload = {
      mode: modeSelect.value,
      difficulty: difficultySelect.value,
      profileName: hostProfileSelect.value,
      visuals: gameApi.getMatchVisuals()
    };
    if (modeSelect.value === 'custom') {
      const customMatch = gameApi.getProfiles().settings.customMatch;
      const playerTypes = [...customMatch.leftTeam, ...customMatch.rightTeam].map((slot) => slot.type);
      if (!customMatch.spectator && (!playerTypes.includes('p1') || !playerTypes.includes('p2'))) {
        return showError('Asigna al anfitrión y al segundo jugador en el configurador, o activa el modo espectador.');
      }
      payload.customMatch = customMatch;
    }
    socket.emit('create-room', payload);
  });

  joinButton.addEventListener('click', () => {
    if (!connected) return showError('No hay conexión con el servidor.');
    if (!joinProfileSelect.value) return showError('Selecciona un perfil guardado.');
    socket.emit('join-room', {
      code: roomCodeInput.value,
      profileName: joinProfileSelect.value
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
      customMatch: match.customMatch,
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
