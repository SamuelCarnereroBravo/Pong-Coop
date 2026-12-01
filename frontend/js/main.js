import { initializeNetwork } from './network.js';
import { configureAudio, ensureAudioContext, playTone, playPaddleSound, playWallSound, playScoreSound, playVictoryFanfare, playButtonSound } from './audio.js';
import { LOGICAL_WIDTH, LOGICAL_HEIGHT, BALL_BASE_SPEED, MAX_BOUNCE_ANGLE, SERVE_DELAY_SECONDS, AI_PADDLE_SPEED, HUMAN_PADDLE_SPEED, LURK_PADDLE_HEIGHT, LURK_PADDLE_WIDTH, LURK_SHOT_MULTIPLIER, LURK_BOSS_COLOR, ROGER_PADDLE_HEIGHT, ROGER_PADDLE_WIDTH, ROGER_BOSS_COLOR, ROGY_COMPANION_COLOR, ROGY_PADDLE_HEIGHT, ROGY_PADDLE_WIDTH, MAX_ROGERS_PER_TEAM, AI_FIXED_COLOR, HUMAN_PADDLE_SIZES, COLOR_PALETTE, AI_PROFILES, ROGY_SPEED_PROFILES } from './game/constants.js';
import { loadServerData, saveServerData } from './state.js';
import { normalizeRemoteSnapshot } from './game/renderer.js';
import { applyMatchStats } from './game/matchStats.js';

(function () {
      'use strict';

      /* ------------------------------------------------------------------------
         1. REFERENCIAS AL DOM Y CONSTANTES GLOBALES DEL MOTOR
         ------------------------------------------------------------------------ */
      const canvas = document.getElementById('gameCanvas');
      const ctx = canvas.getContext('2d');
      const arenaContainer = document.getElementById('arenaContainer');
      const modeBadge = document.getElementById('modeBadge');
      const btnMenu = document.getElementById('btnMenu');
      const btnPause = document.getElementById('btnPause');
      const labelPause = document.getElementById('labelPause');
      const btnAudio = document.getElementById('btnAudio');
      const iconSoundOn = document.getElementById('iconSoundOn');
      const iconSoundOff = document.getElementById('iconSoundOff');
      const btnVolDown = document.getElementById('btnVolDown');
      const volSlider = document.getElementById('volSlider');
      const btnVolUp = document.getElementById('btnVolUp');
      const volPctLabel = document.getElementById('volPctLabel');
      const btnFullscreen = document.getElementById('btnFullscreen');
      const iconFsEnter = document.getElementById('iconFsEnter');
      const iconFsExit = document.getElementById('iconFsExit');
      const labelFullscreen = document.getElementById('labelFullscreen');

      const debugPanel = document.getElementById('debugPanel');
      const dbgSpeed = document.getElementById('dbgSpeed');
      const dbgHits = document.getElementById('dbgHits');
      const dbgPhase = document.getElementById('dbgPhase');
      const dbgPaddleSize = document.getElementById('dbgPaddleSize');
      const dbgAILapse = document.getElementById('dbgAILapse');
      const toastMsg = document.getElementById('toastMsg');

      const menuOverlay = document.getElementById('menuOverlay');
      const mainDifficultySection = document.getElementById('mainDifficultySection');
      const diffUnlockHint = document.getElementById('diffUnlockHint');
      const difficultyGrid = document.getElementById('difficultyGrid');
      const btnDiffNormal = document.getElementById('btnDiffNormal');
      const btnDiffHard = document.getElementById('btnDiffHard');
      const btnDiffImpossible = document.getElementById('btnDiffImpossible');
      const btnDiffRoger = document.getElementById('btnDiffRoger');
      const customModePreviewBox = document.getElementById('customModePreviewBox');
      const customBannerTitle = document.getElementById('customBannerTitle');
      const customBannerDetails = document.getElementById('customBannerDetails');
      const btnOpenCustomMatch = document.getElementById('btnOpenCustomMatch');
      const bossScoreRuleBox = document.getElementById('bossScoreRuleBox');
      const bossScoreRuleInner = document.getElementById('bossScoreRuleInner');
      const bossScoreRuleText = document.getElementById('bossScoreRuleText');
      const playersPreviewBar = document.getElementById('playersPreviewBar');
      const btnOpenSettings = document.getElementById('btnOpenSettings');
      const btnOpenStats = document.getElementById('btnOpenStats');
      const btnStartGame = document.getElementById('btnStartGame');

      const menuDebugBox = document.getElementById('menuDebugBox');
      const menuDebugPlayerSelect = document.getElementById('menuDebugPlayerSelect');
      const btnMenuDebugToggleSkin = document.getElementById('btnMenuDebugToggleSkin');
      const btnMenuDebugUnlockDiffs = document.getElementById('btnMenuDebugUnlockDiffs');
      const btnMenuDebugToggleRoger = document.getElementById('btnMenuDebugToggleRoger');
      const btnMenuDebugAddGold = document.getElementById('btnMenuDebugAddGold');
      const btnMenuDebugResetGold = document.getElementById('btnMenuDebugResetGold');
      const controlsSummary = document.getElementById('controlsSummary');

      const settingsOverlay = document.getElementById('settingsOverlay');
      const cardP1 = document.getElementById('cardP1');
      const roleP1Cfg = document.getElementById('roleP1Cfg');
      const nameP1Input = document.getElementById('nameP1');
      const swatchesP1 = document.getElementById('swatchesP1');
      const equipRowP1 = document.getElementById('equipRowP1');
      const btnEquipLurkP1 = document.getElementById('btnEquipLurkP1');
      const btnEquipRogerP1 = document.getElementById('btnEquipRogerP1');
      const cardP2 = document.getElementById('cardP2');
      const roleP2 = document.getElementById('roleP2');
      const nameP2Input = document.getElementById('nameP2');
      const swatchesP2 = document.getElementById('swatchesP2');
      const equipRowP2 = document.getElementById('equipRowP2');
      const btnEquipLurkP2 = document.getElementById('btnEquipLurkP2');
      const btnEquipRogerP2 = document.getElementById('btnEquipRogerP2');
      const btnCloseSettings = document.getElementById('btnCloseSettings');
      const btnCancelSettings = document.getElementById('btnCancelSettings');

      const statsOverlay = document.getElementById('statsOverlay');
      const statsMasterDetailContainer = document.getElementById('statsMasterDetailContainer');
      const btnCloseStats = document.getElementById('btnCloseStats');
      const confirmDeleteBackdrop = document.getElementById('confirmDeleteBackdrop');
      const confirmDeleteText = document.getElementById('confirmDeleteText');
      const btnConfirmDeleteNo = document.getElementById('btnConfirmDeleteNo');
      const btnConfirmDeleteYes = document.getElementById('btnConfirmDeleteYes');

      const customMatchOverlay = document.getElementById('customMatchOverlay');
      const btnToggleSpectator = document.getElementById('btnToggleSpectator');
      const customLeftSlotsList = document.getElementById('customLeftSlotsList');
      const customRightSlotsList = document.getElementById('customRightSlotsList');
      const btnCloseCustomMatch = document.getElementById('btnCloseCustomMatch');

      const pauseOverlay = document.getElementById('pauseOverlay');
      const btnResume = document.getElementById('btnResume');
      const btnRestartFromPause = document.getElementById('btnRestartFromPause');
      const btnMenuFromPause = document.getElementById('btnMenuFromPause');

      const victoryOverlay = document.getElementById('victoryOverlay');
      const winnerTitle = document.getElementById('winnerTitle');
      const debugVictoryBanner = document.getElementById('debugVictoryBanner');
      const finalScoreP1 = document.getElementById('finalScoreP1');
      const finalScoreP2 = document.getElementById('finalScoreP2');
      const statMaxRally = document.getElementById('statMaxRally');
      const statMaxSpeed = document.getElementById('statMaxSpeed');
      const btnPlayAgain = document.getElementById('btnPlayAgain');
      const btnStatsFromVictory = document.getElementById('btnStatsFromVictory');
      const btnMenuFromVictory = document.getElementById('btnMenuFromVictory');
      const footerHint = document.getElementById('footerHint');

      const STORAGE_SETTINGS_KEY = 'pong_arcade_neon_settings_v5';
      const STORAGE_STATS_KEY = 'pong_arcade_neon_stats_v5';
      const PROFILE_COLOR_NAMES = new Map([
        ['#00f3ff', 'Celeste'],
        ['#39ff14', 'Verde lima'],
        ['#ffe600', 'Amarillo'],
        ['#ff6a00', 'Naranja'],
        ['#3b82f6', 'Azul'],
        ['#f1f5f9', 'Blanco'],
        [LURK_BOSS_COLOR.toLowerCase(), 'Rojo'],
        [ROGER_BOSS_COLOR.toLowerCase(), 'Morado'],
        [ROGY_COMPANION_COLOR.toLowerCase(), 'Rosa'],
        [AI_FIXED_COLOR, 'Fucsia'],
        ['#000000', 'Negro'],
        ['#050811', 'Negro']
      ]);

      /* ------------------------------------------------------------------------
         2. ESTADO DEL JUEGO, CONFIGURACIÓN Y PERSISTENCIA
         ------------------------------------------------------------------------ */
      let settings = {
        mode: '2p_coop',
        difficulty: 'easy',
        p1Name: 'JUGADOR 1',
        p2Name: 'JUGADOR 2',
        p1Color: '#00f3ff',
        p2Color: '#39ff14',
        p1LurkSkin: false,
        p2LurkSkin: false,
        p1RogerSkin: false,
        p2RogerSkin: false,
        muted: false,
        volume: 100,
        customMatch: {
          spectator: false,
          leftTeam: [
            { type: 'p1', diff: 'normal' },
            { type: 'ai', diff: 'easy' }
          ],
          rightTeam: [
            { type: 'ai', diff: 'easy' },
            { type: 'ai', diff: 'easy' }
          ]
        }
      };

      configureAudio(() => settings);
      let statsDB = {};
      let draftSettings = null;
      let selectedStatsProfile = null;
      let selectedStatsModeTab = '1p';
      let selectedStatsSubTab = 'easy';
      let pendingDeleteAction = null;

      let menuDebugMode = false;
      let debugMode = false;
      let usedDebugInCurrentMatch = false;
      let gameState = 'menu';

      let shakeTime = 0;
      let shakeIntensity = 0;
      let particles = [];
      let activePaddles = [];
      let toastTimeoutId = null;

      let matchConfig = {
        mode: '2p_coop',
        difficulty: 'easy',
        winScoreLeft: 5,
        winScoreRight: 5,
        isBossMatch: false,
        isSpectator: false,
        leftScore: 0,
        rightScore: 0,
        rallyHits: 0,
        maxRally: 0,
        maxSpeedMult: 1.0,
        serveDelayTimer: 0,
        lastPointMessage: '',
        lastPointColor: '#00f3ff',
        startTimeMs: 0
      };

      const ball = {
        x: LOGICAL_WIDTH / 2,
        y: LOGICAL_HEIGHT / 2,
        radius: 9,
        speed: BALL_BASE_SPEED,
        vx: BALL_BASE_SPEED,
        vy: 0,
        lurkBoosted: false,
        trail: []
      };

      const keysPressed = {};
      let lastDirP1 = 0;
      let lastDirP2 = 0;
      const pointerControl = {
        leftActive: false,
        leftTargetY: LOGICAL_HEIGHT / 2,
        rightActive: false,
        rightTargetY: LOGICAL_HEIGHT / 2
      };

      let serverSyncAvailable = false;
      let networkControlled = false;
      let networkPlayers = [];
      let networkSlot = 0;

      function syncDataToLocalServer() {
        if (!serverSyncAvailable) return;
        saveServerData({ settings, statsDB }).catch((error) => console.error('No se pudieron sincronizar los datos del juego.', error));
      }

      function applyLoadedSettings(parsed) {
        if (!parsed || typeof parsed !== 'object') return;
        settings = Object.assign({}, settings, parsed);
        delete settings.unlockedNormal;
        delete settings.unlockedHard;
        if (parsed.customMatch) {
          settings.customMatch = Object.assign({}, settings.customMatch, parsed.customMatch);
        }
      }

      function loadSettings() {
        try {
          const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
          if (raw) {
            applyLoadedSettings(JSON.parse(raw));
          }
        } catch (e) {
          // Ignorar errores de almacenamiento
        }
      }

      function saveSettings() {
        try {
          localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) {
          // Ignorar errores de almacenamiento
        }
        syncDataToLocalServer();
      }

      function loadStatsDB() {
        try {
          const raw = localStorage.getItem(STORAGE_STATS_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              statsDB = parsed;
            }
          }
        } catch (e) {
          statsDB = {};
        }
      }

      function saveStatsDB() {
        try {
          localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(statsDB));
        } catch (e) {
          // Ignorar errores de almacenamiento
        }
        syncDataToLocalServer();
      }

      async function loadFromLocalServer() {
        const result = await loadServerData();
        serverSyncAvailable = result.available;
        if (!result.available) return;
        const data = result.data;
        if (data && typeof data === 'object') {
          if (data.settings) applyLoadedSettings(data.settings);
          if (data.statsDB && typeof data.statsDB === 'object') statsDB = data.statsDB;
        }
      }

      /* ------------------------------------------------------------------------
         3. GESTIÓN DE PERFILES, DESBLOQUEOS Y NOTIFICACIONES
         ------------------------------------------------------------------------ */
      function createEmptyStatsBucket() {
        return {
          played: 0,
          wins: 0,
          losses: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          bestRally: 0
        };
      }

      function isRestrictedBossColor(hex) {
        const lower = (hex || '').toLowerCase();
        return (
          lower === LURK_BOSS_COLOR.toLowerCase() ||
          lower === ROGER_BOSS_COLOR.toLowerCase() ||
          lower === ROGY_COMPANION_COLOR.toLowerCase()
        );
      }

      function getDefaultAvailableColor(preferredHex, forbiddenHex) {
        const forbidden = (forbiddenHex || '').toLowerCase();
        if (
          preferredHex &&
          preferredHex.toLowerCase() !== forbidden &&
          !isRestrictedBossColor(preferredHex)
        ) {
          return preferredHex;
        }
        const found = COLOR_PALETTE.find((c) => c.hex.toLowerCase() !== forbidden);
        return found ? found.hex : COLOR_PALETTE[0].hex;
      }

      function canProfileUseColor(rec, hex) {
        const lower = (hex || '').toLowerCase();
        if (lower === LURK_BOSS_COLOR.toLowerCase()) return Boolean(rec && rec.lurkUnlocked);
        if (lower === ROGER_BOSS_COLOR.toLowerCase() || lower === ROGY_COMPANION_COLOR.toLowerCase()) {
          return Boolean(rec && rec.rogerUnlocked);
        }
        return true;
      }

      function ensurePlayerProfile(playerName, playerColor) {
        const cleanName = (playerName || '').trim().toUpperCase() || 'JUGADOR 1';
        if (!statsDB[cleanName]) {
          const safeColor = (playerColor && !isRestrictedBossColor(playerColor))
            ? playerColor
            : '#00f3ff';
          statsDB[cleanName] = {
            name: cleanName,
            color: safeColor,
	    gold: 0,
            lurkStatus: 'none',
            lurkUnlocked: false,
            lurkSkin: false,
            rogerStatus: 'none',
            rogerUnlocked: false,
            rogerSkin: false,
            unlockedNormal: false,
            unlockedHard: false,
            modes: {
              '1p': {
                easy: createEmptyStatsBucket(),
                normal: createEmptyStatsBucket(),
                hard: createEmptyStatsBucket(),
                impossible: createEmptyStatsBucket(),
                roger: createEmptyStatsBucket()
              },
              '2p_coop': createEmptyStatsBucket(),
              '2p': createEmptyStatsBucket(),
              'custom': createEmptyStatsBucket()
            }
          };
        } else {
          const rec = statsDB[cleanName];
          rec.name = cleanName;
          if (typeof rec.gold !== 'number' || Number.isNaN(rec.gold)) rec.gold = 0;
          if (typeof rec.lurkUnlocked !== 'boolean') rec.lurkUnlocked = (rec.lurkStatus === 'legit');
          if (!rec.lurkStatus) rec.lurkStatus = rec.lurkUnlocked ? 'legit' : 'none';
          if (typeof rec.lurkSkin !== 'boolean') rec.lurkSkin = false;

          if (typeof rec.rogerUnlocked !== 'boolean') rec.rogerUnlocked = (rec.rogerStatus === 'legit');
          if (!rec.rogerStatus) rec.rogerStatus = rec.rogerUnlocked ? 'legit' : 'none';
          if (typeof rec.rogerSkin !== 'boolean') rec.rogerSkin = false;

          if (typeof rec.unlockedNormal !== 'boolean') rec.unlockedNormal = false;
          if (typeof rec.unlockedHard !== 'boolean') rec.unlockedHard = false;

          if (!rec.lurkUnlocked) {
            rec.lurkSkin = false;
            if ((rec.color || '').toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
              rec.color = '#00f3ff';
            }
          }

          if (!rec.rogerUnlocked) {
            rec.rogerSkin = false;
            const cLow = (rec.color || '').toLowerCase();
            if (cLow === ROGER_BOSS_COLOR.toLowerCase() || cLow === ROGY_COMPANION_COLOR.toLowerCase()) {
              rec.color = '#00f3ff';
            }
          }

          if (playerColor && canProfileUseColor(rec, playerColor)) {
            rec.color = playerColor;
          }

          if (!rec.modes) rec.modes = {};
          if (!rec.modes['1p']) rec.modes['1p'] = {};
          ['easy', 'normal', 'hard', 'impossible', 'roger'].forEach((sub) => {
            if (!rec.modes['1p'][sub]) rec.modes['1p'][sub] = createEmptyStatsBucket();
          });
          ['2p_coop', '2p', 'custom'].forEach((m) => {
            if (!rec.modes[m]) rec.modes[m] = createEmptyStatsBucket();
          });
        }
        return statsDB[cleanName];
      }
      function getPlayerGold(playerName) {
        const prof = ensurePlayerProfile(playerName);
        return prof.gold || 0;
      }

      function addPlayerGold(playerName, amount) {
        const prof = ensurePlayerProfile(playerName);
        prof.gold = Math.max(0, Math.floor((prof.gold || 0) + amount));
        saveStatsDB();
        return prof.gold;
      }

      function hasPlayerDefeatedLurk(playerName) {
        const key = (playerName || '').trim().toUpperCase();
        const rec = statsDB[key];
        return Boolean(rec && rec.lurkUnlocked);
      }

      function hasPlayerDefeatedRoger(playerName) {
        const key = (playerName || '').trim().toUpperCase();
        const rec = statsDB[key];
        return Boolean(rec && rec.rogerUnlocked);
      }

      function enforceLurkOwnership() {
        let changed = false;
        const p1CanLurk = hasPlayerDefeatedLurk(settings.p1Name);
        const p2CanLurk = hasPlayerDefeatedLurk(settings.p2Name);
        const p1CanRoger = hasPlayerDefeatedRoger(settings.p1Name);
        const p2CanRoger = hasPlayerDefeatedRoger(settings.p2Name);

        if (!p1CanLurk) {
          if (settings.p1LurkSkin) { settings.p1LurkSkin = false; changed = true; }
          if ((settings.p1Color || '').toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
            settings.p1Color = getDefaultAvailableColor('#00f3ff', settings.p2Color);
            changed = true;
          }
        }
        if (!p1CanRoger) {
          if (settings.p1RogerSkin) { settings.p1RogerSkin = false; changed = true; }
          const c1 = (settings.p1Color || '').toLowerCase();
          if (c1 === ROGER_BOSS_COLOR.toLowerCase() || c1 === ROGY_COMPANION_COLOR.toLowerCase()) {
            settings.p1Color = getDefaultAvailableColor('#00f3ff', settings.p2Color);
            changed = true;
          }
        }

        if (!p2CanLurk) {
          if (settings.p2LurkSkin) { settings.p2LurkSkin = false; changed = true; }
          if ((settings.p2Color || '').toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
            settings.p2Color = getDefaultAvailableColor('#39ff14', settings.p1Color);
            changed = true;
          }
        }
        if (!p2CanRoger) {
          if (settings.p2RogerSkin) { settings.p2RogerSkin = false; changed = true; }
          const c2 = (settings.p2Color || '').toLowerCase();
          if (c2 === ROGER_BOSS_COLOR.toLowerCase() || c2 === ROGY_COMPANION_COLOR.toLowerCase()) {
            settings.p2Color = getDefaultAvailableColor('#39ff14', settings.p1Color);
            changed = true;
          }
        }

        if (changed) {
          saveSettings();
        }
      }

      function canUseLurkInCustom() {
        return hasPlayerDefeatedLurk(settings.p1Name) || hasPlayerDefeatedLurk(settings.p2Name);
      }

      function canUseRogerInCustom() {
        return hasPlayerDefeatedRoger(settings.p1Name) || hasPlayerDefeatedRoger(settings.p2Name);
      }

      function isDifficultyUnlocked(diff, contextMode = settings.mode) {
        if (diff === 'easy' || diff === 'roger') return true;
        if (diff === 'impossible') return hasPlayerDefeatedRoger(settings.p1Name);
        const p1Rec = statsDB[(settings.p1Name || '').trim().toUpperCase()];
        const p2Rec = statsDB[(settings.p2Name || '').trim().toUpperCase()];

        if (contextMode === '1p') {
          if (diff === 'normal') return Boolean(p1Rec && p1Rec.unlockedNormal);
          if (diff === 'hard') return Boolean(p1Rec && p1Rec.unlockedHard);
          return true;
        }

        if (diff === 'normal') {
          return Boolean((p1Rec && p1Rec.unlockedNormal) || (p2Rec && p2Rec.unlockedNormal));
        }
        if (diff === 'hard') {
          return Boolean((p1Rec && p1Rec.unlockedHard) || (p2Rec && p2Rec.unlockedHard));
        }
        return true;
      }

      function showToast(message) {
        if (!toastMsg) return;
        toastMsg.textContent = message;
        toastMsg.classList.remove('hidden');
        if (toastTimeoutId) clearTimeout(toastTimeoutId);
        toastTimeoutId = setTimeout(() => {
          toastMsg.classList.add('hidden');
        }, 2600);
      }

      loadSettings();
      loadStatsDB();

      /* ------------------------------------------------------------------------
         4. SINTETIZADOR DE AUDIO WEB (SONIDO ARCADE CLÁSICO + VOLUMEN)
         ------------------------------------------------------------------------ */
      function updateAudioUI() {
        const effectivelyMuted = settings.muted || settings.volume <= 0;
        btnAudio.classList.toggle('is-muted', effectivelyMuted);
        iconSoundOn.style.display = effectivelyMuted ? 'none' : 'block';
        iconSoundOff.style.display = effectivelyMuted ? 'block' : 'none';
        volSlider.value = settings.volume;
        volPctLabel.textContent = `${settings.volume}%`;
      }

      function setVolume(newVol) {
        const clamped = Math.max(0, Math.min(150, Math.round(newVol)));
        settings.volume = clamped;
        if (clamped > 0 && settings.muted) {
          settings.muted = false;
        }
        saveSettings();
        updateAudioUI();
        playButtonSound(false);
      }

      /* ------------------------------------------------------------------------
         5. PANTALLA COMPLETA Y ADAPTACIÓN RESPONSIVA DEL CANVAS
         ------------------------------------------------------------------------ */
      function updateFullscreenUI() {
        const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        iconFsEnter.style.display = isFs ? 'none' : 'block';
        iconFsExit.style.display = isFs ? 'block' : 'none';
        labelFullscreen.textContent = isFs ? 'Salir Pantalla' : 'Pantalla Completa';
      }

      function toggleFullscreen() {
        const docEl = document.documentElement;
        const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
        if (!isFs) {
          if (docEl.requestFullscreen) {
            docEl.requestFullscreen().catch(() => showToast('Pantalla completa no disponible en este visor'));
          } else if (docEl.webkitRequestFullscreen) {
            docEl.webkitRequestFullscreen();
          }
        } else {
          if (document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
          }
        }
      }

      function resizeCanvas() {
        if (!arenaContainer || !canvas) return;
        const maxW = Math.min(window.innerWidth - 28, 1280);
        const maxH = Math.max(300, window.innerHeight - 135);
        const aspect = LOGICAL_WIDTH / LOGICAL_HEIGHT;

        let displayW = maxW;
        let displayH = displayW / aspect;
        if (displayH > maxH) {
          displayH = maxH;
          displayW = displayH * aspect;
        }

        arenaContainer.style.width = `${Math.floor(displayW)}px`;
        arenaContainer.style.height = `${Math.floor(displayH)}px`;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(LOGICAL_WIDTH * dpr);
        canvas.height = Math.floor(LOGICAL_HEIGHT * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      /* ------------------------------------------------------------------------
         6. ACTUALIZACIÓN DE INTERFAZ DE MENÚ Y SUBMENÚS
         ------------------------------------------------------------------------ */
      function renderStarSVG(status, bossLabel = 'LURK') {
        const isRoger = bossLabel === 'ROGER';
        const goldStroke = isRoger ? '#e879f9' : LURK_BOSS_COLOR;
        const debugStroke = isRoger ? '#c084fc' : '#cbd5e1';
        if (status === 'legit') {
          return `<span class="star-slot-wrap" title="${bossLabel} derrotado legítimamente"><svg width="18" height="18" viewBox="0 0 24 24" fill="#fbbf24" stroke="${goldStroke}" stroke-width="1.8"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>`;
        }
        if (status === 'debug') {
          return `<span class="star-slot-wrap" title="${bossLabel} derrotado con Debug"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${debugStroke}" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>`;
        }
        return `<span class="star-slot-wrap" title="${bossLabel} aún no derrotado"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="1.6"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>`;
      }

      function renderPlayersPreviewBar() {
        const p1Prof = ensurePlayerProfile(settings.p1Name, settings.p1Color);
        const p2Prof = ensurePlayerProfile(settings.p2Name, settings.p2Color);
        const activePlayerNumbers = new Set();
        if (settings.mode === '2p_coop' || settings.mode === '2p') {
          activePlayerNumbers.add(1);
          activePlayerNumbers.add(2);
        } else if (settings.mode === 'custom') {
          const customMatch = settings.customMatch || {};
          if (!customMatch.spectator) {
            [...(customMatch.leftTeam || []), ...(customMatch.rightTeam || [])].forEach((slot) => {
              if (slot.type === 'p1') activePlayerNumbers.add(1);
              if (slot.type === 'p2') activePlayerNumbers.add(2);
            });
          }
        } else {
          activePlayerNumbers.add(1);
        }

        const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        })[character]);
        const renderProfileCard = (playerNumber, profile, color, lurkSkin, rogerSkin) => {
          const safeColor = /^#[\da-f]{6}$/i.test(color) ? color : '#00f3ff';
          const colorName = PROFILE_COLOR_NAMES.get(safeColor.toLowerCase()) || 'Personalizado';
          const safeName = escapeHTML(profile.name);
          const skin = lurkSkin ? 'LURK' : rogerSkin ? 'ROGER' : 'CLÁSICA';
          const skinClass = lurkSkin ? 'is-lurk' : rogerSkin ? 'is-roger' : '';
          const gold = Number.isFinite(profile.gold) ? Math.max(0, Math.floor(profile.gold)) : 0;
          return `
            <article class="player-profile-card" style="--profile-color:${safeColor}" data-profile-player="${playerNumber}">
              <div class="profile-card-main">
                <span class="profile-paddle-icon ${skinClass}" aria-hidden="true"></span>
                <div class="profile-card-identity">
                  <span class="profile-player-role">JUGADOR ${playerNumber}</span>
                  <div class="profile-name-row">
                    <strong class="profile-player-name">${safeName}</strong>
                    <span class="profile-achievements" aria-label="Estrellas de jefes">
                      ${renderStarSVG(profile.rogerStatus, 'ROGER')}
                      ${renderStarSVG(profile.lurkStatus, 'LURK')}
                    </span>
                  </div>
                </div>
                <span class="profile-gold" title="Oro acumulado">
                  <span class="profile-gold-label">ORO</span>
                  <strong class="profile-gold-value"><span aria-hidden="true">🪙</span>${gold}</strong>
                </span>
              </div>
              <div class="profile-card-details">
                <span class="profile-color-value" title="Color actual: ${colorName}">
                  <span class="profile-color-swatch"></span>${colorName}
                </span>
                <span class="profile-paddle-name">Pala ${skin}</span>
              </div>
            </article>
          `;
        };
        const profiles = [];
        if (activePlayerNumbers.has(1)) {
          profiles.push(renderProfileCard(
            1, p1Prof, settings.p1Color, settings.p1LurkSkin, settings.p1RogerSkin
          ));
        }
        if (activePlayerNumbers.has(2)) {
          profiles.push(renderProfileCard(
            2, p2Prof, settings.p2Color, settings.p2LurkSkin, settings.p2RogerSkin
          ));
        }
        playersPreviewBar.innerHTML = profiles.length
          ? profiles.join('')
          : '<div class="profile-empty-state">Sin perfiles humanos activos en esta partida</div>';
      }

      function describeCustomSlot(slot) {
        if (slot.type === 'p1') return settings.p1Name;
        if (slot.type === 'p2') return settings.p2Name;
        if (slot.type === 'lurk') return '👑 LURK';
        if (slot.type === 'roger') return '👾 ROGER';
        return `IA (${AI_PROFILES[slot.diff]?.label || 'Normal'})`;
      }

      function updateCustomMatchBanner() {
        const cm = settings.customMatch;
        const lCount = cm.leftTeam.length;
        const rCount = cm.rightTeam.length;
        const specTag = cm.spectator ? ' • 👁️ ESPECTADOR' : '';
        customBannerTitle.textContent = `Enfrentamiento: ${lCount} vs ${rCount}${specTag}`;
        const lNames = cm.leftTeam.map(describeCustomSlot).join(' + ');
        const rNames = cm.rightTeam.map(describeCustomSlot).join(' + ');
        customBannerDetails.textContent = `Izq: ${lNames}  |  Der: ${rNames}`;
      }

      function updateModeBadge() {
        const modeLabels = {
          '1p': '1 vs IA',
          '2p_coop': '2 vs 1 COOP',
          '2p': '2 JUGADORES',
          'custom': `PERSONALIZADO ${settings.customMatch.leftTeam.length}v${settings.customMatch.rightTeam.length}`
        };
        if (settings.mode === '2p' || settings.mode === 'custom') {
          modeBadge.textContent = modeLabels[settings.mode];
        } else {
          let diffLabel = (AI_PROFILES[settings.difficulty]?.label || 'Fácil').toUpperCase();
          if (settings.difficulty === 'impossible') diffLabel = 'vs LURK';
          if (settings.difficulty === 'roger') diffLabel = 'vs ROGER';
          modeBadge.textContent = `${modeLabels[settings.mode]} • ${diffLabel}`;
        }
      }

      function updateMenuUI() {
        enforceLurkOwnership();

        document.querySelectorAll('[data-mode]').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.mode === settings.mode);
        });

        const normalUnlocked = isDifficultyUnlocked('normal', settings.mode);
        const hardUnlocked = isDifficultyUnlocked('hard', settings.mode);
        const lurkUnlockedBoss = hasPlayerDefeatedRoger(settings.p1Name);

        if (settings.difficulty === 'normal' && !normalUnlocked) settings.difficulty = 'easy';
        if (settings.difficulty === 'hard' && !hardUnlocked) {
          settings.difficulty = normalUnlocked ? 'normal' : 'easy';
        }
        if ((settings.difficulty === 'impossible' || settings.difficulty === 'roger') && settings.mode !== '1p') {
          settings.difficulty = 'easy';
        }
        if (settings.difficulty === 'impossible' && !lurkUnlockedBoss) {
          settings.difficulty = 'easy';
        }

        btnDiffNormal.disabled = !normalUnlocked;
        btnDiffNormal.classList.toggle('locked', !normalUnlocked);
        btnDiffNormal.textContent = normalUnlocked ? 'Normal' : '🔒 Normal';

        btnDiffHard.disabled = !hardUnlocked;
        btnDiffHard.classList.toggle('locked', !hardUnlocked);
        btnDiffHard.textContent = hardUnlocked ? 'Difícil' : '🔒 Difícil';

        const bossAllowed = settings.mode === '1p';
        btnDiffRoger.style.display = 'flex';
        btnDiffRoger.disabled = !bossAllowed;
        btnDiffRoger.classList.toggle('locked', !bossAllowed);
        btnDiffRoger.title = bossAllowed
          ? 'Duelo Jefe ROGER (1 vs IA)'
          : 'Solo disponible en modo 1 vs IA';

        // Casilla de LURK: oculta e inaccesible hasta derrotar a ROGER
        if (lurkUnlockedBoss) {
          btnDiffImpossible.style.display = 'flex';
          btnDiffImpossible.disabled = !bossAllowed;
          btnDiffImpossible.classList.toggle('locked', !bossAllowed);
          btnDiffImpossible.title = bossAllowed
            ? 'Duelo Jefe LURK (1 vs IA)'
            : 'Solo disponible en modo 1 vs IA';
          difficultyGrid.className = 'segmented-grid-5';
        } else {
          btnDiffImpossible.style.display = 'none';
          btnDiffImpossible.disabled = true;
          difficultyGrid.className = 'segmented-grid-4';
        }

        if (!normalUnlocked) {
          diffUnlockHint.textContent = 'Gana en Fácil para desbloquear Normal';
        } else if (!hardUnlocked) {
          diffUnlockHint.textContent = 'Gana en Normal para desbloquear Difícil';
        } else if (!lurkUnlockedBoss) {
          diffUnlockHint.textContent = 'Derrota a ROGER para revelar al siguiente jefe';
        } else {
          diffUnlockHint.textContent = 'Todos los desafíos desbloqueados';
        }

        document.querySelectorAll('[data-diff]').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.diff === settings.difficulty);
        });

        const showDiffSection = settings.mode === '1p' || settings.mode === '2p_coop';
        mainDifficultySection.classList.toggle('is-collapsed', !showDiffSection);

        const showCustomSection = settings.mode === 'custom';
        customModePreviewBox.classList.toggle('is-collapsed', !showCustomSection);
        if (showCustomSection) {
          updateCustomMatchBanner();
        }

        const isBoss = settings.mode === '1p' && (settings.difficulty === 'impossible' || settings.difficulty === 'roger');
        bossScoreRuleBox.style.display = isBoss ? 'block' : 'none';
        if (isBoss) {
          if (settings.difficulty === 'roger') {
            bossScoreRuleInner.style.borderColor = '#a855f7';
            bossScoreRuleInner.style.background = 'rgba(36, 12, 64, 0.84)';
            bossScoreRuleText.style.color = '#e9d5ff';
            bossScoreRuleText.textContent = '👾 DUELO BOSS: Marca 1 punto a ROGER • Tienes 3 vidas ❤️❤️❤️';
          } else {
            bossScoreRuleInner.style.borderColor = '#dc143c';
            bossScoreRuleInner.style.background = 'rgba(45, 6, 16, 0.78)';
            bossScoreRuleText.style.color = '#fda4af';
            bossScoreRuleText.textContent = '👑 DUELO BOSS: Marca 1 punto a LURK • Tienes 3 vidas ❤️❤️❤️';
          }
        }

        if (settings.mode === '1p') {
          controlsSummary.innerHTML = `
            <div><strong>${settings.p1Name}:</strong> Teclas <span class="key-badge">W / S</span>, <span class="key-badge">↑ / ↓</span> o <span class="key-badge">Ratón / Táctil</span></div>
            <div>Partida a <strong>5 puntos</strong> • <span class="key-badge">Espacio</span> Pausa</div>
          `;
        } else if (settings.mode === '2p_coop') {
          controlsSummary.innerHTML = `
            <div><strong>${settings.p1Name} (Adelante):</strong> <span class="key-badge">W / S</span> &nbsp;|&nbsp; <strong>${settings.p2Name} (Atrás):</strong> <span class="key-badge">↑ / ↓</span></div>
            <div>Ratón desactivado en cooperativo • Partida a <strong>5 puntos</strong></div>
          `;
        } else if (settings.mode === '2p') {
          controlsSummary.innerHTML = `
            <div><strong>${settings.p1Name} (Izquierda):</strong> <span class="key-badge">W / S</span> &nbsp;|&nbsp; <strong>${settings.p2Name} (Derecha):</strong> <span class="key-badge">↑ / ↓</span></div>
            <div>Ratón desactivado en duelo local • Partida a <strong>5 puntos</strong></div>
          `;
        } else {
          controlsSummary.innerHTML = `
            <div><strong>${settings.p1Name}:</strong> <span class="key-badge">W / S</span> &nbsp;|&nbsp; <strong>${settings.p2Name}:</strong> <span class="key-badge">↑ / ↓</span></div>
            <div>Modo Personalizado • Partida a <strong>5 puntos</strong></div>
          `;
        }

        renderPlayersPreviewBar();
        updateModeBadge();
        refreshMenuDebugPanel();
      }

      function refreshMenuDebugPanel() {
        if (!menuDebugMode) return;
        ensurePlayerProfile(settings.p1Name, settings.p1Color);
        ensurePlayerProfile(settings.p2Name, settings.p2Color);
        const names = Object.keys(statsDB);
        const currentVal = menuDebugPlayerSelect.value;
        menuDebugPlayerSelect.innerHTML = names.map((n) => `<option value="${n}">${n}</option>`).join('');
        if (currentVal && names.includes(currentVal)) {
          menuDebugPlayerSelect.value = currentVal;
        }
        const target = statsDB[menuDebugPlayerSelect.value];
        if (target) {
          document.querySelectorAll('[data-dbg-star]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.dbgStar === target.lurkStatus);
          });
          btnMenuDebugToggleSkin.textContent = target.lurkUnlocked ? '⚔️ Desbloqueo: ON' : '⚔️ Desbloqueo: OFF';
          btnMenuDebugToggleSkin.classList.toggle('active', Boolean(target.lurkUnlocked));

          document.querySelectorAll('[data-dbg-roger-star]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.dbgRogerStar === target.rogerStatus);
          });
          btnMenuDebugToggleRoger.textContent = target.rogerUnlocked ? '👾 Desbloqueo: ON' : '👾 Desbloqueo: OFF';
          btnMenuDebugToggleRoger.classList.toggle('active', Boolean(target.rogerUnlocked));
        }
      }

      /* ------------------------------------------------------------------------
         7. MODAL DE CONFIGURACIÓN (BORRADOR TEMPORAL + COLOR EXCLUSIVO LURK)
         ------------------------------------------------------------------------ */
      function openSettingsModal() {
        enforceLurkOwnership();
        draftSettings = {
          p1Name: settings.p1Name,
          p2Name: settings.p2Name,
          p1Color: settings.p1Color,
          p2Color: settings.p2Color,
          p1LurkSkin: settings.p1LurkSkin,
          p2LurkSkin: settings.p2LurkSkin,
          p1RogerSkin: settings.p1RogerSkin,
          p2RogerSkin: settings.p2RogerSkin
        };
        nameP1Input.value = draftSettings.p1Name;
        nameP2Input.value = draftSettings.p2Name;
        renderSettingsDraft();
        settingsOverlay.classList.remove('hidden');
      }

      function handleDraftNameChange(playerNum, rawValue) {
        if (!draftSettings) return;
        const clean = (rawValue || '').trim().toUpperCase();
        const existingProfile = clean ? statsDB[clean] : null;
        const canLurk = Boolean(existingProfile && existingProfile.lurkUnlocked);
        const canRoger = Boolean(existingProfile && existingProfile.rogerUnlocked);

        if (playerNum === 1) {
          draftSettings.p1Name = rawValue;
          if (existingProfile) {
            draftSettings.p1Color = getDefaultAvailableColor(existingProfile.color, draftSettings.p2Color);
            if (
              canProfileUseColor(existingProfile, existingProfile.color) &&
              (draftSettings.p2Color || '').toLowerCase() !== (existingProfile.color || '').toLowerCase()
            ) {
              draftSettings.p1Color = existingProfile.color;
            }
            draftSettings.p1LurkSkin = canLurk ? Boolean(existingProfile.lurkSkin) : false;
            draftSettings.p1RogerSkin = canRoger ? Boolean(existingProfile.rogerSkin) : false;
          } else {
            draftSettings.p1LurkSkin = false;
            draftSettings.p1RogerSkin = false;
            if (isRestrictedBossColor(draftSettings.p1Color)) {
              draftSettings.p1Color = getDefaultAvailableColor('#00f3ff', draftSettings.p2Color);
            }
          }
        } else {
          draftSettings.p2Name = rawValue;
          if (existingProfile) {
            draftSettings.p2Color = getDefaultAvailableColor(existingProfile.color, draftSettings.p1Color);
            if (
              canProfileUseColor(existingProfile, existingProfile.color) &&
              (draftSettings.p1Color || '').toLowerCase() !== (existingProfile.color || '').toLowerCase()
            ) {
              draftSettings.p2Color = existingProfile.color;
            }
            draftSettings.p2LurkSkin = canLurk ? Boolean(existingProfile.lurkSkin) : false;
            draftSettings.p2RogerSkin = canRoger ? Boolean(existingProfile.rogerSkin) : false;
          } else {
            draftSettings.p2LurkSkin = false;
            draftSettings.p2RogerSkin = false;
            if (isRestrictedBossColor(draftSettings.p2Color)) {
              draftSettings.p2Color = getDefaultAvailableColor('#39ff14', draftSettings.p1Color);
            }
          }
        }

        renderSettingsDraft();
      }

     function buildSwatchesForPlayer(container, playerNum) {
        const isP1 = playerNum === 1;
        const selectedColor = isP1 ? draftSettings.p1Color : draftSettings.p2Color;
        const otherColor = isP1 ? draftSettings.p2Color : draftSettings.p1Color;
        const currentDraftName = isP1 ? draftSettings.p1Name : draftSettings.p2Name;
        const lurkUnlocked = hasPlayerDefeatedLurk(currentDraftName);
        const rogerUnlocked = hasPlayerDefeatedRoger(currentDraftName);

        let html = COLOR_PALETTE.map((c) => {
          const isSelected = selectedColor.toLowerCase() === c.hex.toLowerCase();
          const isTakenByOther = otherColor.toLowerCase() === c.hex.toLowerCase();
          return `
            <button
              type="button"
              class="color-swatch ${isSelected ? 'selected' : ''} ${isTakenByOther ? 'disabled' : ''}"
              style="background:${c.hex};"
              data-player="${playerNum}"
              data-hex="${c.hex}"
              title="${c.name}${isTakenByOther ? ' (En uso por el otro jugador)' : ''}"
              ${isTakenByOther ? 'disabled' : ''}
            ></button>
          `;
        }).join('');

        // Casillas distinguidas por defecto: Púrpura ROGER y Magenta ROGY (se desbloquean al derrotar a ROGER)
        const isRogerSel = selectedColor.toLowerCase() === ROGER_BOSS_COLOR.toLowerCase();
        const isRogerTaken = otherColor.toLowerCase() === ROGER_BOSS_COLOR.toLowerCase();
        const isRogerDisabled = !rogerUnlocked || isRogerTaken;

        html += `
          <button
            type="button"
            class="color-swatch roger-special-swatch ${isRogerSel ? 'selected' : ''} ${!rogerUnlocked ? 'is-lurk-locked' : ''} ${isRogerTaken ? 'disabled' : ''}"
            data-player="${playerNum}"
            data-hex="${ROGER_BOSS_COLOR}"
            title="${rogerUnlocked ? 'Púrpura Oscuro Exclusivo ROGER' : 'Derrota a ROGER sin Debug para desbloquear su color'}"
            ${isRogerDisabled ? 'disabled' : ''}
          >${rogerUnlocked ? '👾' : '🔒'}</button>
        `;

        const isRogySel = selectedColor.toLowerCase() === ROGY_COMPANION_COLOR.toLowerCase();
        const isRogyTaken = otherColor.toLowerCase() === ROGY_COMPANION_COLOR.toLowerCase();
        const isRogyDisabled = !rogerUnlocked || isRogyTaken;

        html += `
          <button
            type="button"
            class="color-swatch rogy-special-swatch ${isRogySel ? 'selected' : ''} ${!rogerUnlocked ? 'is-lurk-locked' : ''} ${isRogyTaken ? 'disabled' : ''}"
            data-player="${playerNum}"
            data-hex="${ROGY_COMPANION_COLOR}"
            title="${rogerUnlocked ? 'Magenta Exclusivo ROGY' : 'Derrota a ROGER sin Debug para desbloquear su color'}"
            ${isRogyDisabled ? 'disabled' : ''}
          >${rogerUnlocked ? '🌀' : '🔒'}</button>
        `;

        // Casilla oculta por defecto: Carmesí Exclusivo LURK (solo visible al derrotar a LURK sin Debug)
        if (lurkUnlocked) {
          const isLurkSelected = selectedColor.toLowerCase() === LURK_BOSS_COLOR.toLowerCase();
          const isLurkTakenByOther = otherColor.toLowerCase() === LURK_BOSS_COLOR.toLowerCase();
          html += `
            <button
              type="button"
              class="color-swatch lurk-special-swatch ${isLurkSelected ? 'selected' : ''} ${isLurkTakenByOther ? 'disabled' : ''}"
              data-player="${playerNum}"
              data-hex="${LURK_BOSS_COLOR}"
              title="Carmesí Exclusivo LURK"
              ${isLurkTakenByOther ? 'disabled' : ''}
            >👑</button>
          `;
        }

        container.innerHTML = html;
      }

      function renderSettingsDraft() {
        if (!draftSettings) return;

        const p1HasLurk = hasPlayerDefeatedLurk(draftSettings.p1Name);
        const p2HasLurk = hasPlayerDefeatedLurk(draftSettings.p2Name);
        const p1HasRoger = hasPlayerDefeatedRoger(draftSettings.p1Name);
        const p2HasRoger = hasPlayerDefeatedRoger(draftSettings.p2Name);

        if (!p1HasLurk) {
          draftSettings.p1LurkSkin = false;
          if ((draftSettings.p1Color || '').toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
            draftSettings.p1Color = getDefaultAvailableColor('#00f3ff', draftSettings.p2Color);
          }
        }
        if (!p1HasRoger) {
          draftSettings.p1RogerSkin = false;
          const c1 = (draftSettings.p1Color || '').toLowerCase();
          if (c1 === ROGER_BOSS_COLOR.toLowerCase() || c1 === ROGY_COMPANION_COLOR.toLowerCase()) {
            draftSettings.p1Color = getDefaultAvailableColor('#00f3ff', draftSettings.p2Color);
          }
        }

        if (!p2HasLurk) {
          draftSettings.p2LurkSkin = false;
          if ((draftSettings.p2Color || '').toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
            draftSettings.p2Color = getDefaultAvailableColor('#39ff14', draftSettings.p1Color);
          }
        }
        if (!p2HasRoger) {
          draftSettings.p2RogerSkin = false;
          const c2 = (draftSettings.p2Color || '').toLowerCase();
          if (c2 === ROGER_BOSS_COLOR.toLowerCase() || c2 === ROGY_COMPANION_COLOR.toLowerCase()) {
            draftSettings.p2Color = getDefaultAvailableColor('#39ff14', draftSettings.p1Color);
          }
        }

        buildSwatchesForPlayer(swatchesP1, 1);
        buildSwatchesForPlayer(swatchesP2, 2);

        equipRowP1.style.display = (p1HasLurk || p1HasRoger) ? 'flex' : 'none';
        btnEquipLurkP1.style.display = p1HasLurk ? 'block' : 'none';
        btnEquipLurkP1.textContent = draftSettings.p1LurkSkin ? '⚔️ Pala LURK: ON' : '⚔️ Pala LURK: OFF';
        btnEquipLurkP1.classList.toggle('is-equipped', Boolean(draftSettings.p1LurkSkin));

        btnEquipRogerP1.style.display = p1HasRoger ? 'block' : 'none';
        btnEquipRogerP1.textContent = draftSettings.p1RogerSkin ? '👾 Pala ROGER: ON' : '👾 Pala ROGER: OFF';
        btnEquipRogerP1.classList.toggle('is-roger-equipped', Boolean(draftSettings.p1RogerSkin));

        equipRowP2.style.display = (p2HasLurk || p2HasRoger) ? 'flex' : 'none';
        btnEquipLurkP2.style.display = p2HasLurk ? 'block' : 'none';
        btnEquipLurkP2.textContent = draftSettings.p2LurkSkin ? '⚔️ Pala LURK: ON' : '⚔️ Pala LURK: OFF';
        btnEquipLurkP2.classList.toggle('is-equipped', Boolean(draftSettings.p2LurkSkin));

        btnEquipRogerP2.style.display = p2HasRoger ? 'block' : 'none';
        btnEquipRogerP2.textContent = draftSettings.p2RogerSkin ? '👾 Pala ROGER: ON' : '👾 Pala ROGER: OFF';
        btnEquipRogerP2.classList.toggle('is-roger-equipped', Boolean(draftSettings.p2RogerSkin));
      }

      function saveSettingsAndClose() {
        if (!draftSettings) return;
        const finalP1 = (nameP1Input.value || '').trim().toUpperCase() || 'JUGADOR 1';
        let finalP2 = (nameP2Input.value || '').trim().toUpperCase() || 'JUGADOR 2';
        if (finalP2 === finalP1) {
          finalP2 = `${finalP2} 2`;
        }

        const p1CanLurk = hasPlayerDefeatedLurk(finalP1);
        const p2CanLurk = hasPlayerDefeatedLurk(finalP2);
        const p1CanRoger = hasPlayerDefeatedRoger(finalP1);
        const p2CanRoger = hasPlayerDefeatedRoger(finalP2);

        let finalP1Color = draftSettings.p1Color;
        let finalP2Color = draftSettings.p2Color;
        const finalP1LurkSkin = p1CanLurk ? Boolean(draftSettings.p1LurkSkin) : false;
        const finalP2LurkSkin = p2CanLurk ? Boolean(draftSettings.p2LurkSkin) : false;
        const finalP1RogerSkin = p1CanRoger && !finalP1LurkSkin ? Boolean(draftSettings.p1RogerSkin) : false;
        const finalP2RogerSkin = p2CanRoger && !finalP2LurkSkin ? Boolean(draftSettings.p2RogerSkin) : false;

        if (!p1CanLurk && finalP1Color.toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
          finalP1Color = getDefaultAvailableColor('#00f3ff', finalP2Color);
        }
        if (!p1CanRoger && (finalP1Color.toLowerCase() === ROGER_BOSS_COLOR.toLowerCase() || finalP1Color.toLowerCase() === ROGY_COMPANION_COLOR.toLowerCase())) {
          finalP1Color = getDefaultAvailableColor('#00f3ff', finalP2Color);
        }

        if (!p2CanLurk && finalP2Color.toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
          finalP2Color = getDefaultAvailableColor('#39ff14', finalP1Color);
        }
        if (!p2CanRoger && (finalP2Color.toLowerCase() === ROGER_BOSS_COLOR.toLowerCase() || finalP2Color.toLowerCase() === ROGY_COMPANION_COLOR.toLowerCase())) {
          finalP2Color = getDefaultAvailableColor('#39ff14', finalP1Color);
        }

        settings.p1Name = finalP1;
        settings.p2Name = finalP2;
        settings.p1Color = finalP1Color;
        settings.p2Color = finalP2Color;
        settings.p1LurkSkin = finalP1LurkSkin;
        settings.p2LurkSkin = finalP2LurkSkin;
        settings.p1RogerSkin = finalP1RogerSkin;
        settings.p2RogerSkin = finalP2RogerSkin;

        const p1Prof = ensurePlayerProfile(settings.p1Name, settings.p1Color);
        p1Prof.lurkSkin = finalP1LurkSkin;
        p1Prof.rogerSkin = finalP1RogerSkin;
        const p2Prof = ensurePlayerProfile(settings.p2Name, settings.p2Color);
        p2Prof.lurkSkin = finalP2LurkSkin;
        p2Prof.rogerSkin = finalP2RogerSkin;

        saveSettings();
        saveStatsDB();

        draftSettings = null;
        settingsOverlay.classList.add('hidden');
        updateMenuUI();
        showToast('Configuración guardada');
      }

      function cancelSettingsAndClose() {
        draftSettings = null;
        settingsOverlay.classList.add('hidden');
      }

      /* ------------------------------------------------------------------------
         8. MODAL DE MODO PERSONALIZADO (HASTA 3 vs 3 Y ESPECTADOR)
         ------------------------------------------------------------------------ */
      function sanitizeCustomMatchConfig() {
        const cm = settings.customMatch;
        const lurkAvailable = canUseLurkInCustom();
        const rogerAvailable = canUseRogerInCustom();
        const normalOk = isDifficultyUnlocked('normal', 'custom');
        const hardOk = isDifficultyUnlocked('hard', 'custom');

        let hasP1 = false;
        let hasP2 = false;

        ['leftTeam', 'rightTeam'].forEach((teamKey) => {
          cm[teamKey] = cm[teamKey].slice(0, 3).map((slot) => {
            const clean = { type: slot.type || 'ai', diff: slot.diff || 'easy' };
            if (clean.diff === 'hard' && !hardOk) clean.diff = normalOk ? 'normal' : 'easy';
            if (clean.diff === 'normal' && !normalOk) clean.diff = 'easy';

            if (clean.type === 'lurk' && !lurkAvailable) {
              clean.type = 'ai';
            }
            if (clean.type === 'roger' && !rogerAvailable) {
              clean.type = 'ai';
            }
            if (cm.spectator && (clean.type === 'p1' || clean.type === 'p2')) {
              clean.type = 'ai';
            }
            if (clean.type === 'p1') {
              if (hasP1) clean.type = 'ai';
              else hasP1 = true;
            }
            if (clean.type === 'p2') {
              if (hasP2) clean.type = 'ai';
              else hasP2 = true;
            }
            return clean;
          });
        });
      }

      function openCustomMatchModal() {
        sanitizeCustomMatchConfig();
        renderCustomMatchModal(true);
        customMatchOverlay.classList.remove('hidden');
      }

      function buildCustomTeamSlotsDOM(container, teamKey) {
        const teamArr = settings.customMatch[teamKey];
        const posLabels = ['Delantero', 'Medio', 'Portero'];
        const lurkAvailable = canUseLurkInCustom();
        const rogerAvailable = canUseRogerInCustom();
        const normalOk = isDifficultyUnlocked('normal', 'custom');
        const hardOk = isDifficultyUnlocked('hard', 'custom');

        container.innerHTML = '';
        teamArr.forEach((slot, idx) => {
          const card = document.createElement('div');
          card.className = 'custom-slot-card';
          card.dataset.slotIndex = String(idx);

          const top = document.createElement('div');
          top.className = 'custom-slot-top';

          const posSpan = document.createElement('span');
          posSpan.className = 'custom-slot-pos';
          posSpan.textContent = posLabels[idx] || `Puesto ${idx + 1}`;

          const select = document.createElement('select');
          select.className = 'custom-slot-select';
          select.dataset.team = teamKey;
          select.dataset.index = String(idx);

          const options = [
            { val: 'p1', label: `🎮 ${settings.p1Name}`, disabled: settings.customMatch.spectator },
            { val: 'p2', label: `🎮 ${settings.p2Name}`, disabled: settings.customMatch.spectator },
            { val: 'ai', label: '🤖 IA Bot', disabled: false }
          ];
          if (rogerAvailable) {
  options.push({ val: 'roger', label: '👾 ROGER (Boss)', disabled: false });
}
if (lurkAvailable) {
  options.push({ val: 'lurk', label: '👑 LURK (Boss)', disabled: false });
}

          options.forEach((opt) => {
            const o = document.createElement('option');
            o.value = opt.val;
            o.textContent = opt.label;
            o.disabled = opt.disabled;
            if (slot.type === opt.val) o.selected = true;
            select.appendChild(o);
          });

          select.addEventListener('change', (e) => {
            const newVal = e.target.value;
            if (newVal === 'p1' || newVal === 'p2') {
              ['leftTeam', 'rightTeam'].forEach((tKey) => {
                settings.customMatch[tKey].forEach((s, sIdx) => {
                  if (!(tKey === teamKey && sIdx === idx) && s.type === newVal) {
                    s.type = 'ai';
                  }
                });
              });
            }
            settings.customMatch[teamKey][idx].type = newVal;
            saveSettings();
            renderCustomMatchModal(false);
          });

          top.appendChild(posSpan);
          top.appendChild(select);
          card.appendChild(top);

          // Fila de botones de dificultad individual para IA Bot
          const diffRow = document.createElement('div');
          diffRow.className = 'slot-diff-row';
          diffRow.style.display = slot.type === 'ai' ? 'grid' : 'none';

          const diffs = [
            { key: 'easy', label: 'Fácil', unlocked: true },
            { key: 'normal', label: normalOk ? 'Normal' : '🔒 Normal', unlocked: normalOk },
            { key: 'hard', label: hardOk ? 'Difícil' : '🔒 Difícil', unlocked: hardOk }
          ];

          diffs.forEach((d) => {
            const dBtn = document.createElement('button');
            dBtn.type = 'button';
            dBtn.className = `slot-diff-btn ${slot.diff === d.key ? 'active' : ''} ${!d.unlocked ? 'locked' : ''}`;
            dBtn.dataset.slotDiff = d.key;
            dBtn.disabled = !d.unlocked;
            dBtn.textContent = d.label;

            dBtn.addEventListener('click', () => {
              if (!d.unlocked) return;
              settings.customMatch[teamKey][idx].diff = d.key;
              saveSettings();
              renderCustomMatchModal(false);
            });

            diffRow.appendChild(dBtn);
          });

          card.appendChild(diffRow);
          container.appendChild(card);
        });
      }

      function updateCustomTeamSlotsInPlace(container, teamKey) {
        const teamArr = settings.customMatch[teamKey];
        const cards = container.querySelectorAll('.custom-slot-card');
        if (cards.length !== teamArr.length) {
          buildCustomTeamSlotsDOM(container, teamKey);
          return;
        }
        teamArr.forEach((slot, idx) => {
          const card = cards[idx];
          const select = card.querySelector('.custom-slot-select');
          if (select) {
            select.value = slot.type;
            Array.from(select.options).forEach((opt) => {
              if (opt.value === 'p1' || opt.value === 'p2') {
                opt.disabled = settings.customMatch.spectator;
              }
            });
          }
          const diffRow = card.querySelector('.slot-diff-row');
          if (diffRow) {
            diffRow.style.display = slot.type === 'ai' ? 'grid' : 'none';
            diffRow.querySelectorAll('.slot-diff-btn').forEach((btn) => {
              btn.classList.toggle('active', btn.dataset.slotDiff === slot.diff);
            });
          }
        });
      }

      function renderCustomMatchModal(rebuildDOM = false) {
        const cm = settings.customMatch;
        btnToggleSpectator.textContent = cm.spectator
          ? '👁️ Modo Espectador (Solo IAs): ON'
          : '👁️ Modo Espectador (Solo IAs): OFF';
        btnToggleSpectator.classList.toggle('active', Boolean(cm.spectator));

        document.querySelectorAll('[data-lcount]').forEach((btn) => {
          btn.classList.toggle('active', Number(btn.dataset.lcount) === cm.leftTeam.length);
        });
        document.querySelectorAll('[data-rcount]').forEach((btn) => {
          btn.classList.toggle('active', Number(btn.dataset.rcount) === cm.rightTeam.length);
        });

        if (rebuildDOM) {
          buildCustomTeamSlotsDOM(customLeftSlotsList, 'leftTeam');
          buildCustomTeamSlotsDOM(customRightSlotsList, 'rightTeam');
        } else {
          updateCustomTeamSlotsInPlace(customLeftSlotsList, 'leftTeam');
          updateCustomTeamSlotsInPlace(customRightSlotsList, 'rightTeam');
        }
      }

      /* ------------------------------------------------------------------------
         9. VISOR MAESTRO-DETALLE DE ESTADÍSTICAS
         ------------------------------------------------------------------------ */
      function openStatsModal() {
        ensurePlayerProfile(settings.p1Name, settings.p1Color);
        ensurePlayerProfile(settings.p2Name, settings.p2Color);
        const names = Object.keys(statsDB);
        if (!selectedStatsProfile || !names.includes(selectedStatsProfile)) {
          selectedStatsProfile = names[0] || settings.p1Name;
        }
        renderStatsMasterDetail();
        statsOverlay.classList.remove('hidden');
      }

      function openConfirmDeleteModal(message, onConfirmFn) {
        confirmDeleteText.textContent = message;
        pendingDeleteAction = onConfirmFn;
        confirmDeleteBackdrop.classList.remove('hidden');
      }

      function closeConfirmDeleteModal() {
        pendingDeleteAction = null;
        confirmDeleteBackdrop.classList.add('hidden');
      }

      function renderStatsMasterDetail() {
        const names = Object.keys(statsDB);
        if (names.length === 0) {
          statsMasterDetailContainer.innerHTML = `<div class="empty-stats-msg">No hay perfiles registrados todavía.</div>`;
          return;
        }
        if (!selectedStatsProfile || !statsDB[selectedStatsProfile]) {
          selectedStatsProfile = names[0];
        }

        const profile = ensurePlayerProfile(selectedStatsProfile);
        let bucket = createEmptyStatsBucket();
        if (selectedStatsModeTab === '1p') {
          bucket = profile.modes['1p'][selectedStatsSubTab] || createEmptyStatsBucket();
        } else {
          bucket = profile.modes[selectedStatsModeTab] || createEmptyStatsBucket();
        }

        const winRate = bucket.played > 0 ? Math.round((bucket.wins / bucket.played) * 100) : 0;

        const sidebarItemsHTML = names.map((n) => {
          const p = ensurePlayerProfile(n);
          const isActive = n === selectedStatsProfile;
          return `
            <button type="button" class="profile-list-item ${isActive ? 'active' : ''}" data-select-profile="${n}">
              <span class="profile-item-left">
                <span class="player-chip-dot" style="background:${p.color}; box-shadow:0 0 6px ${p.color};"></span>
                <span class="profile-item-name">${p.name}</span>
              </span>
              <span style="display:inline-flex; align-items:center;">
                ${renderStarSVG(p.lurkStatus, 'LURK')}
                ${renderStarSVG(p.rogerStatus, 'ROGER')}
              </span>
            </button>
          `;
        }).join('');

        const subTabsHTML = selectedStatsModeTab === '1p' ? `
          <div class="detail-submode-tabs" style="grid-template-columns: repeat(5, 1fr);">
            <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'easy' ? 'active' : ''}" data-stats-sub="easy">Fácil</button>
            <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'normal' ? 'active' : ''}" data-stats-sub="normal">Normal</button>
            <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'hard' ? 'active' : ''}" data-stats-sub="hard">Difícil</button>
            <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'roger' ? 'active' : ''}" data-stats-sub="roger">👾 ROGER</button>
	    <button type="button" class="detail-submode-btn ${selectedStatsSubTab === 'impossible' ? 'active' : ''}" data-stats-sub="impossible">👑 LURK</button>
          </div>
        ` : '';

        statsMasterDetailContainer.innerHTML = `
          <div class="stats-master-detail">
            <div class="stats-profiles-sidebar">
              <span class="sidebar-section-tag">Perfiles (${names.length})</span>
              ${sidebarItemsHTML}
            </div>

            <div class="stats-detail-center">
              <div>
                <div class="detail-header-row">
                  <div class="detail-player-title" style="color:${profile.color};">
                    <span>${profile.name}</span>
                    ${renderStarSVG(profile.lurkStatus, 'LURK')}
                    ${renderStarSVG(profile.rogerStatus, 'ROGER')}
                    <span class="gold-badge" style="font-size: 0.8rem; padding: 0.2rem 0.6rem;">🪙 ${profile.gold || 0}</span>
                  </div>
                  <button type="button" id="btnDeleteSelectedProfile" class="btn-delete-stat" title="Eliminar perfil">
                    🗑️ Borrar Perfil
                  </button>
                </div>

                <div style="margin-top:0.65rem; display:flex; flex-direction:column; gap:0.45rem;">
                  <div class="detail-mode-tabs">
                    <button type="button" class="detail-mode-btn ${selectedStatsModeTab === '1p' ? 'active' : ''}" data-stats-mode="1p">1 vs IA</button>
                    <button type="button" class="detail-mode-btn ${selectedStatsModeTab === '2p_coop' ? 'active' : ''}" data-stats-mode="2p_coop">2v1 Coop</button>
                    <button type="button" class="detail-mode-btn ${selectedStatsModeTab === '2p' ? 'active' : ''}" data-stats-mode="2p">2 Jugadores</button>
                    <button type="button" class="detail-mode-btn ${selectedStatsModeTab === 'custom' ? 'active' : ''}" data-stats-mode="custom">Personalizado</button>
                  </div>
                  ${subTabsHTML}
                </div>
              </div>

              <div class="detail-big-metrics">
                <div class="big-metric-card">
                  <span class="big-metric-val">${bucket.played}</span>
                  <span class="big-metric-lbl">Partidas</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val" style="color:var(--lime-neon);">${bucket.wins}</span>
                  <span class="big-metric-lbl">Victorias</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val" style="color:#fda4af;">${bucket.losses}</span>
                  <span class="big-metric-lbl">Derrotas</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val" style="color:var(--cyan-neon);">${winRate}%</span>
                  <span class="big-metric-lbl">% Victoria</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val">${bucket.goalsFor} / ${bucket.goalsAgainst}</span>
                  <span class="big-metric-lbl">Goles F / C</span>
                </div>
                <div class="big-metric-card">
                  <span class="big-metric-val" style="color:var(--gold-neon);">${bucket.bestRally}</span>
                  <span class="big-metric-lbl">Mejor Peloteo</span>
                </div>
              </div>
            </div>
          </div>
        `;

        statsMasterDetailContainer.querySelectorAll('[data-select-profile]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedStatsProfile = btn.dataset.selectProfile;
            renderStatsMasterDetail();
          });
        });

        statsMasterDetailContainer.querySelectorAll('[data-stats-mode]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedStatsModeTab = btn.dataset.statsMode;
            renderStatsMasterDetail();
          });
        });

        statsMasterDetailContainer.querySelectorAll('[data-stats-sub]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedStatsSubTab = btn.dataset.statsSub;
            renderStatsMasterDetail();
          });
        });

        const delBtn = document.getElementById('btnDeleteSelectedProfile');
        if (delBtn) {
          delBtn.addEventListener('click', () => {
            openConfirmDeleteModal(
              `¿Seguro que deseas eliminar todas las estadísticas del perfil "${profile.name}"?`,
              () => {
                delete statsDB[profile.name];
                saveStatsDB();
                selectedStatsProfile = null;
                renderStatsMasterDetail();
                updateMenuUI();
                showToast(`Perfil ${profile.name} eliminado`);
              }
            );
          });
        }
      }

      /* ------------------------------------------------------------------------
         10. CONSTRUCCIÓN DE PARTIDA, PALAS Y CONTROL DE JUGADORES
         ------------------------------------------------------------------------ */
      function getSpeedFactorForMatch() {
        if (matchConfig.mode === 'custom') return 122;
        if (matchConfig.mode === '2p') return 108;
        if (matchConfig.difficulty === 'easy') return 84;
        if (matchConfig.difficulty === 'normal') return 108;
        if (matchConfig.difficulty === 'hard') return 122;
        if (matchConfig.difficulty === 'impossible' || matchConfig.difficulty === 'roger') return 114;
        return 108;
      }

      function countHumanPlayersInMatch() {
        return activePaddles.filter((p) => p.control === 'p1' || p.control === 'p2').length;
      }

      function createPaddle(opts) {
        return {
          id: opts.id,
          team: opts.team,
          control: opts.control,
          name: opts.name,
          x: opts.x,
          y: typeof opts.y === 'number' ? opts.y : (LOGICAL_HEIGHT / 2 - opts.height / 2),
          width: opts.width || 14,
          height: opts.height,
          baseHeight: opts.height,
          color: opts.color,
          isLurk: Boolean(opts.isLurk),
          hasLurkSkin: Boolean(opts.hasLurkSkin),
          isRoger: Boolean(opts.isRoger),
          hasRogerSkin: Boolean(opts.hasRogerSkin),
          isRogy: Boolean(opts.isRogy),
          rogyVy: opts.rogyVy || 0,
          rogyMinSpeed: opts.rogyMinSpeed || Math.abs(opts.rogyVy || 160),
          rogyMaxSpeed: opts.rogyMaxSpeed || Math.abs(opts.rogyVy || 320),
          rogyMinY: typeof opts.rogyMinY === 'number' ? opts.rogyMinY : 8,
          rogyMaxY: typeof opts.rogyMaxY === 'number' ? opts.rogyMaxY : (LOGICAL_HEIGHT - 8),
          aiDiff: opts.aiDiff || 'normal',
          slotIndex: opts.slotIndex || 0,
          teamSize: opts.teamSize || 1,
          hitGlow: 0,
          aiTimer: 0,
          aiTargetY: LOGICAL_HEIGHT / 2,
          aiLapse: false,
          vy: 0
        };
      }

     function spawnRogySquadForCustom(side, rogerIndex, totalRogersInTeam, minX, maxX) {
      const rogyPerRoger = ROGY_SPEED_PROFILES.length;
      const totalRogys = Math.max(rogyPerRoger, totalRogersInTeam * rogyPerRoger);
      const usableSpan = Math.max(120, (maxX - minX) - ROGY_PADDLE_WIDTH);
      const stepX = usableSpan / (totalRogys - 1);
      const minY = 8;
      const maxY = LOGICAL_HEIGHT - 8;
      const usableHeight = Math.max(60, (maxY - minY) - ROGY_PADDLE_HEIGHT);

      const dirMult = rogerIndex % 2 === 0 ? 1 : -1;

      ROGY_SPEED_PROFILES.forEach((cfg, i) => {
        const laneIdx = rogerIndex + i * totalRogersInTeam;
        const effectiveLane = side === 'left' ? (totalRogys - 1 - laneIdx) : laneIdx;
        const rawOffsetY = (cfg.y - minY + rogerIndex * 85) % usableHeight;
        const startY = minY + rawOffsetY;
        const minSpd = cfg.minSpeed + rogerIndex * 10;
        const maxSpd = cfg.maxSpeed + rogerIndex * 12;
        const initialSpeed = minSpd + Math.random() * (maxSpd - minSpd);

        activePaddles.push(createPaddle({
          id: `${side}_rogy_${rogerIndex}_${i}`,
          team: side,
          control: 'rogy',
          name: 'ROGY',
          x: minX + stepX * effectiveLane,
          y: startY,
          width: ROGY_PADDLE_WIDTH,
          height: ROGY_PADDLE_HEIGHT,
          color: ROGY_COMPANION_COLOR,
          hasRogerSkin: true,
          isRogy: true,
          rogyVy: initialSpeed * cfg.dir * dirMult,
          rogyMinSpeed: minSpd,
          rogyMaxSpeed: maxSpd,
          rogyMinY: minY,
          rogyMaxY: maxY
        }));
      });
    }

      function spawnRogyBossSquad(side, minX, maxX) {
        // 5 ROGY distribuidos por el campo de ROGER con rangos de velocidad individuales
        const count = ROGY_SPEED_PROFILES.length;
        const usableSpan = Math.max(120, (maxX - minX) - ROGY_PADDLE_WIDTH);
        const stepX = usableSpan / (count - 1);
        const minY = 8;
        const maxY = LOGICAL_HEIGHT - 8;

        ROGY_SPEED_PROFILES.forEach((cfg, i) => {
          const initialSpeed = cfg.minSpeed + Math.random() * (cfg.maxSpeed - cfg.minSpeed);
          activePaddles.push(createPaddle({
            id: `${side}_rogy_boss_${i}`,
            team: side,
            control: 'rogy',
            name: 'ROGY',
            x: minX + stepX * i,
            y: cfg.y,
            width: ROGY_PADDLE_WIDTH,
            height: ROGY_PADDLE_HEIGHT,
            color: ROGY_COMPANION_COLOR,
            hasRogerSkin: true,
            isRogy: true,
            rogyVy: initialSpeed * cfg.dir,
            rogyMinSpeed: cfg.minSpeed,
            rogyMaxSpeed: cfg.maxSpeed,
            rogyMinY: minY,
            rogyMaxY: maxY
          }));
        });
      }

      function buildMatchPaddles() {
        enforceLurkOwnership();
        activePaddles = [];
        const mode = settings.mode;
        const diff = settings.difficulty;
        const humanH = HUMAN_PADDLE_SIZES[diff] || 118;
        const p1LurkActive = Boolean(settings.p1LurkSkin && hasPlayerDefeatedLurk(settings.p1Name));
        const p2LurkActive = Boolean(settings.p2LurkSkin && hasPlayerDefeatedLurk(settings.p2Name));
        const p1RogerActive = Boolean(settings.p1RogerSkin && hasPlayerDefeatedRoger(settings.p1Name));
        const p2RogerActive = Boolean(settings.p2RogerSkin && hasPlayerDefeatedRoger(settings.p2Name));

        if (mode === '1p') {
          activePaddles.push(createPaddle({
            id: 'left_p1',
            team: 'left',
            control: 'p1',
            name: settings.p1Name,
            x: 34,
            height: humanH,
            color: settings.p1Color,
            hasLurkSkin: p1LurkActive,
            hasRogerSkin: p1RogerActive
          }));

          if (diff === 'impossible') {
            activePaddles.push(createPaddle({
              id: 'right_lurk',
              team: 'right',
              control: 'ai',
              name: 'LURK',
              x: LOGICAL_WIDTH - 52,
              width: LURK_PADDLE_WIDTH,
              height: LURK_PADDLE_HEIGHT,
              color: LURK_BOSS_COLOR,
              isLurk: true,
              hasLurkSkin: true,
              aiDiff: 'lurk'
            }));
          } else if (diff === 'roger') {
          activePaddles.push(createPaddle({
            id: 'right_roger',
            team: 'right',
            control: 'ai',
            name: 'ROGER',
            x: LOGICAL_WIDTH - 56,
            width: ROGER_PADDLE_WIDTH,
            height: ROGER_PADDLE_HEIGHT,
            color: ROGER_BOSS_COLOR,
            isRoger: true,
            hasRogerSkin: true,
            aiDiff: 'roger'
          }));
          spawnRogyBossSquad('right', LOGICAL_WIDTH / 2 + 25, LOGICAL_WIDTH - 68);
        } else {
            const aiHeight1P = diff === 'hard' ? humanH + 22 : humanH;
            activePaddles.push(createPaddle({
              id: 'right_ai',
              team: 'right',
              control: 'ai',
              name: `IA ${AI_PROFILES[diff].label.toUpperCase()}`,
              x: LOGICAL_WIDTH - 48,
              height: aiHeight1P,
              color: AI_FIXED_COLOR,
              aiDiff: diff
            }));
          }
        } else if (mode === '2p_coop') {
          activePaddles.push(createPaddle({
            id: 'left_p1',
            team: 'left',
            control: 'p1',
            name: settings.p1Name,
            x: 279,
            height: humanH,
            color: settings.p1Color,
            hasLurkSkin: p1LurkActive,
            hasRogerSkin: p1RogerActive,
            slotIndex: 0,
            teamSize: 2
          }));
          activePaddles.push(createPaddle({
            id: 'left_p2',
            team: 'left',
            control: 'p2',
            name: settings.p2Name,
            x: 24,
            height: humanH,
            color: settings.p2Color,
            hasLurkSkin: p2LurkActive,
            hasRogerSkin: p2RogerActive,
            slotIndex: 1,
            teamSize: 2
          }));
          const aiHeightCoop = diff === 'hard' ? humanH + 32 : humanH + 14;
          activePaddles.push(createPaddle({
            id: 'right_ai',
            team: 'right',
            control: 'ai',
            name: `IA ${AI_PROFILES[diff].label.toUpperCase()}`,
            x: LOGICAL_WIDTH - 48,
            height: aiHeightCoop,
            color: AI_FIXED_COLOR,
            aiDiff: diff
          }));
        } else if (mode === '2p') {
          activePaddles.push(createPaddle({
            id: 'left_p1',
            team: 'left',
            control: 'p1',
            name: settings.p1Name,
            x: 34,
            height: 118,
            color: settings.p1Color,
            hasLurkSkin: p1LurkActive,
            hasRogerSkin: p1RogerActive
          }));
          activePaddles.push(createPaddle({
            id: 'right_p2',
            team: 'right',
            control: 'p2',
            name: settings.p2Name,
            x: LOGICAL_WIDTH - 48,
            height: 118,
            color: settings.p2Color,
            hasLurkSkin: p2LurkActive,
            hasRogerSkin: p2RogerActive
          }));
        } else {
          // Modo Personalizado (con separación garantizada para hasta 3 ROGERs por equipo)
          sanitizeCustomMatchConfig();
          const cm = settings.customMatch;
          const leftXPositions = [116, 72, 28];
          const rightXPositions = [LOGICAL_WIDTH - 137, LOGICAL_WIDTH - 93, LOGICAL_WIDTH - 49];

          const buildTeam = (teamArr, side) => {
            const xList = side === 'left'
              ? leftXPositions.slice(3 - teamArr.length)
              : rightXPositions.slice(3 - teamArr.length);
            const totalRogersInTeam = teamArr.filter((s) => s.type === 'roger').length;
            let rogerOrdinal = 0;

            teamArr.forEach((slot, idx) => {
              const xPos = xList[idx];
              if (slot.type === 'p1') {
                activePaddles.push(createPaddle({
                  id: `${side}_p1_${idx}`,
                  team: side,
                  control: 'p1',
                  name: settings.p1Name,
                  x: xPos,
                  height: 110,
                  color: settings.p1Color,
                  hasLurkSkin: p1LurkActive,
                  hasRogerSkin: p1RogerActive,
                  slotIndex: idx,
                  teamSize: teamArr.length
                }));
              } else if (slot.type === 'p2') {
                activePaddles.push(createPaddle({
                  id: `${side}_p2_${idx}`,
                  team: side,
                  control: 'p2',
                  name: settings.p2Name,
                  x: xPos,
                  height: 110,
                  color: settings.p2Color,
                  hasLurkSkin: p2LurkActive,
                  hasRogerSkin: p2RogerActive,
                  slotIndex: idx,
                  teamSize: teamArr.length
                }));
              } else if (slot.type === 'lurk') {
                activePaddles.push(createPaddle({
                  id: `${side}_lurk_${idx}`,
                  team: side,
                  control: 'ai',
                  name: 'LURK',
                  x: xPos,
                  width: LURK_PADDLE_WIDTH,
                  height: LURK_PADDLE_HEIGHT,
                  color: LURK_BOSS_COLOR,
                  isLurk: true,
                  hasLurkSkin: true,
                  aiDiff: 'lurk',
                  slotIndex: idx,
                  teamSize: teamArr.length
                }));
              }
               else if (slot.type === 'roger') {
              activePaddles.push(createPaddle({
                id: `${side}_roger_${idx}`,
                team: side,
                control: 'ai',
                name: 'ROGER',
                x: xPos,
                width: ROGER_PADDLE_WIDTH,
                height: ROGER_PADDLE_HEIGHT,
                color: ROGER_BOSS_COLOR,
                isRoger: true,
                hasRogerSkin: true,
                aiDiff: 'roger',
                slotIndex: idx,
                teamSize: teamArr.length
              }));
              const frontSlot = teamArr[0];
              const frontWidth = frontSlot.type === 'roger'
                ? ROGER_PADDLE_WIDTH
                : (frontSlot.type === 'lurk' ? LURK_PADDLE_WIDTH : 14);
              const patrolMinX = side === 'left'
                ? (xList[0] + frontWidth + 12)
                : (LOGICAL_WIDTH / 2 + 25);
              const patrolMaxX = side === 'left'
                ? (LOGICAL_WIDTH / 2 - 25)
                : (xList[0] - 12);
              spawnRogySquadForCustom(side, rogerOrdinal, totalRogersInTeam, patrolMinX, patrolMaxX);
              rogerOrdinal += 1;
            } else {
                const diffColors = { easy: '#38bdf8', normal: '#f472b6', hard: '#ff007f' };
                activePaddles.push(createPaddle({
                  id: `${side}_ai_${idx}`,
                  team: side,
                  control: 'ai',
                  name: `IA ${AI_PROFILES[slot.diff].label.toUpperCase()}`,
                  x: xPos,
                  height: 110,
                  color: side === 'right' && teamArr.length === 1 ? AI_FIXED_COLOR : diffColors[slot.diff],
                  aiDiff: slot.diff,
                  slotIndex: idx,
                  teamSize: teamArr.length
                }));
              }
            });
          };

          buildTeam(cm.leftTeam, 'left');
          buildTeam(cm.rightTeam, 'right');
        }
      }

      function resetBall(directionToRight, withDelay = false) {
        ball.x = LOGICAL_WIDTH / 2;
        ball.y = LOGICAL_HEIGHT / 2;
        ball.speed = BALL_BASE_SPEED;
        ball.lurkBoosted = false;
        ball.trail = [];
        matchConfig.rallyHits = 0;

        const angle = (Math.random() * 0.7 - 0.35);
        const dirX = directionToRight ? 1 : -1;
        ball.vx = Math.cos(angle) * ball.speed * dirX;
        ball.vy = Math.sin(angle) * ball.speed;

        matchConfig.serveDelayTimer = withDelay ? SERVE_DELAY_SECONDS : 0;
      }

      function startNewMatch() {
        ensureAudioContext();
        const isBoss = settings.mode === '1p' && (settings.difficulty === 'impossible' || settings.difficulty === 'roger');

        matchConfig = {
          mode: settings.mode,
          difficulty: settings.difficulty,
          winScoreLeft: isBoss ? 1 : 5,
          winScoreRight: isBoss ? 3 : 5,
          isBossMatch: isBoss,
          isSpectator: settings.mode === 'custom' && settings.customMatch.spectator,
          leftScore: 0,
          rightScore: 0,
          rallyHits: 0,
          maxRally: 0,
          maxSpeedMult: 1.0,
          serveDelayTimer: 0,
          lastPointMessage: '',
          lastPointColor: '#00f3ff',
          startTimeMs: performance.now()
        };

        usedDebugInCurrentMatch = Boolean(debugMode);
        shakeTime = 0;
        shakeIntensity = 0;
        particles = [];
        pointerControl.leftActive = false;
        pointerControl.rightActive = false;

        buildMatchPaddles();
        resetBall(Math.random() < 0.5, false);

        menuOverlay.classList.add('hidden');
        pauseOverlay.classList.add('hidden');
        victoryOverlay.classList.add('hidden');
        settingsOverlay.classList.add('hidden');
        statsOverlay.classList.add('hidden');
        customMatchOverlay.classList.add('hidden');

        btnPause.disabled = false;
        labelPause.textContent = 'Pausa';
        gameState = 'playing';

        if (isBoss && settings.difficulty === 'roger') {
          footerHint.textContent = '👾 DUELO CONTRA ROGER: ¡Cuidado con sus ocho compañeros ROGY en pista!';
        } else if (isBoss) {
          footerHint.textContent = '👑 DUELO CONTRA LURK: ¡Cuidado con sus disparos +42% de velocidad!';
        } else {
          footerHint.textContent = countHumanPlayersInMatch() >= 2
            ? 'Modo 2 Jugadores: Ratón bloqueado • Usa W/S y ↑/↓'
            : 'Mueve tu pala con W/S, ↑/↓ o el ratón • Espacio para pausar';
        }
      }

      function returnToMenu() {
        gameState = 'menu';
        shakeTime = 0;
        shakeIntensity = 0;
        particles = [];
        btnPause.disabled = true;
        labelPause.textContent = 'Pausa';
        pauseOverlay.classList.add('hidden');
        victoryOverlay.classList.add('hidden');
        menuOverlay.classList.remove('hidden');
        updateMenuUI();
        footerHint.textContent = 'Usa el menú para configurar la partida y desafía tus reflejos en la arena.';
      }

      function togglePause() {
        if (gameState === 'playing') {
          gameState = 'paused';
          labelPause.textContent = 'Reanudar';
          pauseOverlay.classList.remove('hidden');
        } else if (gameState === 'paused') {
          gameState = 'playing';
          labelPause.textContent = 'Pausa';
          pauseOverlay.classList.add('hidden');
        }
      }

      /* ------------------------------------------------------------------------
         11. FÍSICA, INTELIGENCIA ARTIFICIAL COORDINADA Y COLISIONES
         ------------------------------------------------------------------------ */
      function spawnParticles(x, y, color, count = 14) {
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 70 + Math.random() * 260;
          particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0.32 + Math.random() * 0.25,
            maxLife: 0.55,
            size: 2 + Math.random() * 3.5,
            color
          });
        }
      }

      function triggerShake(intensity, duration) {
        shakeIntensity = Math.max(shakeIntensity, intensity);
        shakeTime = Math.max(shakeTime, duration);
      }

      function predictBallYAtX(targetX, maxBounces) {
        let simX = ball.x;
        let simY = ball.y;
        let simVx = ball.vx;
        let simVy = ball.vy;
        let bounces = 0;

        if ((targetX > simX && simVx <= 0) || (targetX < simX && simVx >= 0)) {
          return LOGICAL_HEIGHT / 2;
        }

        const timeToReach = (targetX - simX) / simVx;
        if (timeToReach <= 0 || timeToReach > 4.5) return simY;

        let remainingT = timeToReach;
        const minY = ball.radius;
        const maxY = LOGICAL_HEIGHT - ball.radius;

        while (remainingT > 0 && bounces <= maxBounces) {
          if (simVy === 0) break;
          const tWall = simVy > 0 ? (maxY - simY) / simVy : (minY - simY) / simVy;
          if (tWall >= remainingT) {
            simY += simVy * remainingT;
            break;
          } else {
            simY += simVy * tWall;
            simVy = -simVy;
            remainingT -= tWall;
            bounces++;
          }
        }
        return Math.max(minY, Math.min(maxY, simY));
      }

      function updateAI(dt) {
        const aiPaddles = activePaddles.filter((p) => p.control === 'ai');
        if (aiPaddles.length === 0) return;

        // Coordinación táctica por equipo para evitar que múltiples bots se apilen en el mismo punto
        ['left', 'right'].forEach((teamSide) => {
          const teamBots = aiPaddles.filter((p) => p.team === teamSide);
          if (teamBots.length === 0) return;

          const ballHeadingToTeam = (teamSide === 'right' && ball.vx > 0) || (teamSide === 'left' && ball.vx < 0);

          // Determinar qué bot del equipo está mejor posicionado para interceptar
          let primaryBotId = teamBots[0].id;
          if (teamBots.length > 1 && ballHeadingToTeam) {
            let bestScore = Infinity;
            teamBots.forEach((bot) => {
              const predY = predictBallYAtX(bot.x + bot.width / 2, AI_PROFILES[bot.aiDiff].maxPredictedBounces);
              const distY = Math.abs((bot.y + bot.height / 2) - predY);
              const distX = Math.abs(bot.x - ball.x) * 0.22;
              const score = distY + distX;
              if (score < bestScore) {
                bestScore = score;
                primaryBotId = bot.id;
              }
            });
          }

          teamBots.forEach((bot) => {
            const profile = AI_PROFILES[bot.aiDiff] || AI_PROFILES.normal;
            bot.aiTimer -= dt;

            if (bot.aiTimer <= 0) {
              bot.aiTimer = profile.reactionInterval * (0.85 + Math.random() * 0.3);

              const distFromCenter = teamSide === 'right'
                ? (ball.x - (LOGICAL_WIDTH - profile.trackThresholdX))
                : (profile.trackThresholdX - ball.x);

              const shouldTrack = ballHeadingToTeam && distFromCenter >= 0;

              if (shouldTrack) {
                const isPrimary = bot.id === primaryBotId;
                const coordStrength = teamBots.length > 1 ? profile.coordination : 1;

                if (isPrimary || Math.random() > coordStrength) {
                  let predictedY = profile.predictBounces
                    ? predictBallYAtX(bot.x + bot.width / 2, profile.maxPredictedBounces)
                    : ball.y;

                  const randomErr = (Math.random() * 2 - 1) * profile.errorRange;
                  const cornerBias = (Math.random() < 0.5 ? -1 : 1) * profile.cornerAimOffset;
                  bot.aiTargetY = predictedY + randomErr + cornerBias;
                  bot.aiLapse = false;
                } else {
                  // Bot secundario cubre el carril opuesto al delantero/interceptor para cerrar ángulos
                  const zoneCount = teamBots.length;
                  const zoneHeight = LOGICAL_HEIGHT / zoneCount;
                  const laneCenter = zoneHeight * (bot.slotIndex + 0.5);
                  const counterBallY = ball.y < LOGICAL_HEIGHT / 2 ? LOGICAL_HEIGHT * 0.72 : LOGICAL_HEIGHT * 0.28;
                  bot.aiTargetY = laneCenter * 0.6 + counterBallY * 0.4;
                  bot.aiLapse = true;
                }
              } else {
                // Posición de guardia escalonada cuando la pelota va hacia el campo contrario
                const zoneHeight = LOGICAL_HEIGHT / bot.teamSize;
                bot.aiTargetY = zoneHeight * (bot.slotIndex + 0.5);
                bot.aiLapse = false;
              }
            }

            const center = bot.y + bot.height / 2;
            const diffY = bot.aiTargetY - center;
            const deadzone = 7;

            if (Math.abs(diffY) > deadzone) {
              const botSpeed = AI_PADDLE_SPEED * (profile.speedMult || 1.0);
              const moveStep = Math.sign(diffY) * botSpeed * dt;
              if (Math.abs(moveStep) > Math.abs(diffY)) {
                bot.y = bot.aiTargetY - bot.height / 2;
              } else {
                bot.y += moveStep;
              }
            }
            bot.y = Math.max(8, Math.min(LOGICAL_HEIGHT - bot.height - 8, bot.y));
          });
        });
      }
      function updateRogyPaddles(dt) {
        activePaddles.forEach((p) => {
          if (!p.isRogy) return;
          p.y += p.rogyVy * dt;
          if (p.y <= p.rogyMinY) {
            p.y = p.rogyMinY;
            p.rogyVy = p.rogyMinSpeed + Math.random() * (p.rogyMaxSpeed - p.rogyMinSpeed);
          } else if (p.y + p.height >= p.rogyMaxY) {
            p.y = p.rogyMaxY - p.height;
            p.rogyVy = -(p.rogyMinSpeed + Math.random() * (p.rogyMaxSpeed - p.rogyMinSpeed));
          }
        });
      }

      function updateHumanPaddles(dt) {
        const hasP2 = activePaddles.some((p) => p.control === 'p2');
        const allowMouseControl = countHumanPlayersInMatch() === 1;

        const MAX_SPEED = 860;
        const ACCEL = 5400;
        const TURN_ACCEL = 9000;
        const FRICTION = 6200;

        activePaddles.forEach((p) => {
          if (p.control !== 'p1' && p.control !== 'p2') return;

          let moveDir = 0;
          if (p.control === 'p1') {
            const up = Boolean(keysPressed['KeyW'] || (!hasP2 && keysPressed['ArrowUp']));
            const down = Boolean(keysPressed['KeyS'] || (!hasP2 && keysPressed['ArrowDown']));
            if (up && down) moveDir = lastDirP1 || -1;
            else if (up) moveDir = -1;
            else if (down) moveDir = 1;

            if (moveDir !== 0) {
              pointerControl.leftActive = false;
            }
          } else if (p.control === 'p2') {
            const up = Boolean(keysPressed['ArrowUp']);
            const down = Boolean(keysPressed['ArrowDown']);
            if (up && down) moveDir = lastDirP2 || -1;
            else if (up) moveDir = -1;
            else if (down) moveDir = 1;

            if (moveDir !== 0) {
              pointerControl.rightActive = false;
            }
          }

          if (moveDir !== 0) {
            const reversing = p.vy !== 0 && Math.sign(p.vy) !== moveDir;
            const currentAccel = reversing ? TURN_ACCEL : ACCEL;
            p.vy += moveDir * currentAccel * dt;
            p.vy = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, p.vy));
            p.y += p.vy * dt;
          } else if (allowMouseControl && p.control === 'p1' && pointerControl.leftActive) {
            p.vy = 0;
            p.y = pointerControl.leftTargetY - p.height / 2;
          } else if (p.vy !== 0) {
            const decel = FRICTION * dt;
            if (Math.abs(p.vy) <= decel) {
              p.vy = 0;
            } else {
              p.vy -= Math.sign(p.vy) * decel;
              p.y += p.vy * dt;
            }
          }

          if (p.y <= 8) {
            p.y = 8;
            if (p.vy < 0) p.vy = 0;
          } else if (p.y >= LOGICAL_HEIGHT - p.height - 8) {
            p.y = LOGICAL_HEIGHT - p.height - 8;
            if (p.vy > 0) p.vy = 0;
          }
        });
      }

      function updateBallAndCollisions(dt) {
        // Actualizar brillo de impacto en todas las palas
        activePaddles.forEach((p) => {
          if (p.hitGlow > 0) {
            p.hitGlow = Math.max(0, p.hitGlow - dt * 3.4);
          }
        });

        // Pausa de preparación entre rondas (0.95s)
        if (matchConfig.serveDelayTimer > 0) {
          matchConfig.serveDelayTimer = Math.max(0, matchConfig.serveDelayTimer - dt);
          return;
        }

        ball.trail.push({ x: ball.x, y: ball.y, lurk: ball.lurkBoosted });
        if (ball.trail.length > 14) ball.trail.shift();

        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        // Rebotes en paredes superior e inferior
        if (ball.y - ball.radius <= 6) {
          ball.y = 6 + ball.radius;
          ball.vy = Math.abs(ball.vy);
          playWallSound();
          spawnParticles(ball.x, ball.y - ball.radius, '#38bdf8', 7);
        } else if (ball.y + ball.radius >= LOGICAL_HEIGHT - 6) {
          ball.y = LOGICAL_HEIGHT - 6 - ball.radius;
          ball.vy = -Math.abs(ball.vy);
          playWallSound();
          spawnParticles(ball.x, ball.y + ball.radius, '#38bdf8', 7);
        }

        // Colisiones con palas (solo si la bola viene hacia ese equipo para evitar auto-bloqueos)
        for (let i = 0; i < activePaddles.length; i++) {
          const p = activePaddles[i];
          const movingTowardPaddle = (p.team === 'left' && ball.vx < 0) || (p.team === 'right' && ball.vx > 0);
          if (!movingTowardPaddle) continue;

          if (
            ball.x + ball.radius >= p.x &&
            ball.x - ball.radius <= p.x + p.width &&
            ball.y + ball.radius >= p.y &&
            ball.y - ball.radius <= p.y + p.height
          ) {
            matchConfig.rallyHits += 1;
            if (matchConfig.rallyHits > matchConfig.maxRally) {
              matchConfig.maxRally = matchConfig.rallyHits;
            }

            const speedFactor = getSpeedFactorForMatch();
            const baseRallySpeed = BALL_BASE_SPEED + Math.log1p(matchConfig.rallyHits) * speedFactor;

            if (p.isLurk) {
              ball.lurkBoosted = true;
              ball.speed = baseRallySpeed * LURK_SHOT_MULTIPLIER;
            } else {
              ball.lurkBoosted = false;
              ball.speed = baseRallySpeed;
            }

            const currentMult = ball.speed / BALL_BASE_SPEED;
            if (currentMult > matchConfig.maxSpeedMult) {
              matchConfig.maxSpeedMult = currentMult;
            }

            const relativeIntersectY = (ball.y - (p.y + p.height / 2)) / (p.height / 2);
            const clampedRel = Math.max(-1, Math.min(1, relativeIntersectY));
            const bounceAngle = clampedRel * MAX_BOUNCE_ANGLE;
            const outDir = p.team === 'left' ? 1 : -1;

            ball.vx = Math.cos(bounceAngle) * ball.speed * outDir;
            ball.vy = Math.sin(bounceAngle) * ball.speed;

            if (p.team === 'left') {
              ball.x = p.x + p.width + ball.radius + 1;
            } else {
              ball.x = p.x - ball.radius - 1;
            }

            p.hitGlow = 1.0;
            playPaddleSound(p.isLurk, matchConfig.rallyHits);
            spawnParticles(ball.x, ball.y, p.isLurk ? '#fbbf24' : p.color, p.isLurk ? 22 : 14);
            if (p.isLurk || matchConfig.rallyHits >= 8) {
              triggerShake(p.isLurk ? 7 : 3.5, 0.14);
            }
            break;
          }
        }

        // Comprobación de tanto anotado
        if (ball.x + ball.radius < 0) {
          // Punto para el equipo derecho
          matchConfig.rightScore += 1;
          playScoreSound(false);
          spawnParticles(24, ball.y, '#ff007f', 26);
          triggerShake(8, 0.22);

          if (matchConfig.rightScore >= matchConfig.winScoreRight) {
            finishMatch(false);
          } else {
            const rightLabel = matchConfig.isBossMatch
              ? (matchConfig.difficulty === 'roger' ? 'ROGER' : 'LURK')
              : 'EQUIPO DERECHO';
            matchConfig.lastPointMessage = `PUNTO PARA ${rightLabel}`;
            matchConfig.lastPointColor = '#ff007f';
            resetBall(true, true);
          }
        } else if (ball.x - ball.radius > LOGICAL_WIDTH) {
          // Punto para el equipo izquierdo
          matchConfig.leftScore += 1;
          playScoreSound(true);
          spawnParticles(LOGICAL_WIDTH - 24, ball.y, settings.p1Color, 26);
          triggerShake(8, 0.22);

          if (matchConfig.leftScore >= matchConfig.winScoreLeft) {
            finishMatch(true);
          } else {
            matchConfig.lastPointMessage = `PUNTO PARA ${settings.p1Name}`;
            matchConfig.lastPointColor = settings.p1Color;
            resetBall(false, true);
          }
        }
      }

      function recordMatchStats(leftWon) {
        const recorded = applyMatchStats({
          statsDB,
          settings,
          matchConfig,
          leftWon,
          usedDebug: usedDebugInCurrentMatch,
          debugMode,
          ensurePlayerProfile
        });
        if (!recorded) return;
        saveSettings();
        saveStatsDB();
      }

      function finishMatch(leftWon) {
        gameState = 'gameover';
        shakeTime = 0;
        shakeIntensity = 0;
        btnPause.disabled = true;

        const matchUsedDebug = Boolean(usedDebugInCurrentMatch || debugMode);
        usedDebugInCurrentMatch = matchUsedDebug;

        recordMatchStats(leftWon);
        playVictoryFanfare(leftWon);

        if (matchConfig.isSpectator) {
          winnerTitle.textContent = leftWon ? '¡GANA EQUIPO IZQUIERDO!' : '¡GANA EQUIPO DERECHO!';
          winnerTitle.style.color = leftWon ? '#00f3ff' : '#ff007f';
        } else if (matchConfig.isBossMatch && matchConfig.difficulty === 'roger') {
          winnerTitle.textContent = leftWon ? '👾 ¡HAS DERROTADO A ROGER!' : '💀 ROGER TE HA SUPERADO';
          winnerTitle.style.color = leftWon ? '#e879f9' : '#a855f7';
        } else if (matchConfig.isBossMatch) {
          winnerTitle.textContent = leftWon ? '👑 ¡HAS DERROTADO A LURK!' : '💀 LURK TE HA DESTRUIDO';
          winnerTitle.style.color = leftWon ? '#fbbf24' : '#ff1e2d';
        } else if (matchConfig.mode === '2p') {
          winnerTitle.textContent = leftWon ? `¡GANA ${settings.p1Name}!` : `¡GANA ${settings.p2Name}!`;
          winnerTitle.style.color = leftWon ? settings.p1Color : settings.p2Color;
        } else {
          winnerTitle.textContent = leftWon ? '¡VICTORIA!' : 'DERROTA';
          winnerTitle.style.color = leftWon ? '#39ff14' : '#ff007f';
        }

        debugVictoryBanner.classList.toggle('hidden', !matchUsedDebug);

        if (matchConfig.isBossMatch) {
          finalScoreP1.textContent = matchConfig.leftScore;
          finalScoreP2.textContent = Math.max(0, 3 - matchConfig.rightScore) + ' ❤️';
        } else {
          finalScoreP1.textContent = matchConfig.leftScore;
          finalScoreP2.textContent = matchConfig.rightScore;
        }
        finalScoreP1.style.color = settings.p1Color;
        finalScoreP2.style.color = matchConfig.isBossMatch
          ? (matchConfig.difficulty === 'roger' ? '#a855f7' : '#dc143c')
          : '#ff007f';

        statMaxRally.textContent = matchConfig.maxRally;
        statMaxSpeed.textContent = `${matchConfig.maxSpeedMult.toFixed(2)}x`;

        victoryOverlay.classList.remove('hidden');
      }

      /* ------------------------------------------------------------------------
         12. RENDERIZADO GRÁFICO EN CANVAS
         ------------------------------------------------------------------------ */
      function drawCourt() {
        ctx.fillStyle = '#080d1a';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

        // Cuadrícula sutil de fondo
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.04)';
        ctx.lineWidth = 1;
        for (let x = 50; x < LOGICAL_WIDTH; x += 50) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, LOGICAL_HEIGHT);
          ctx.stroke();
        }
        for (let y = 50; y < LOGICAL_HEIGHT; y += 50) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(LOGICAL_WIDTH, y);
          ctx.stroke();
        }

        // Línea central discontinua
        ctx.save();
        ctx.setLineDash([12, 12]);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(LOGICAL_WIDTH / 2, 14);
        ctx.lineTo(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT - 14);
        ctx.stroke();
        ctx.restore();

        // Círculo central
        ctx.strokeStyle = 'rgba(0, 243, 255, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, 62, 0, Math.PI * 2);
        ctx.stroke();
      }

      function drawPaddle(p) {
        ctx.save();
        const glowBoost = p.hitGlow * 22;
        ctx.shadowColor = p.hitGlow > 0.15 ? '#ffffff' : p.color;
        ctx.shadowBlur = (p.isLurk || p.isRoger ? 22 : 14) + glowBoost;

        // Cuerpo principal redondeado
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.width, p.height, 7);
        ctx.fill();

        // 1A. Decoración original del Boss LURK
        if (p.isLurk) {
          ctx.shadowBlur = 0;
          const cx = p.x + p.width / 2;
          const midY = p.y + p.height / 2;
          const clawDir = p.team === 'left' ? 1 : -1;

          ctx.fillStyle = 'rgba(5, 8, 17, 0.56)';
          ctx.beginPath();
          ctx.roundRect(p.x + 3, p.y + 7, p.width - 6, Math.max(4, p.height - 14), 4);
          ctx.fill();

          ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.roundRect(p.x + 1.5, p.y + 1.5, p.width - 3, Math.max(4, p.height - 3), 6);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, p.y + 16);
          ctx.lineTo(cx, p.y + p.height - 16);
          ctx.stroke();

          const diamondW = p.width * 0.34;
          const diamondH = 8;
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 8;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(cx, midY - diamondH);
          ctx.lineTo(cx + diamondW, midY);
          ctx.lineTo(cx, midY + diamondH);
          ctx.lineTo(cx - diamondW, midY);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.1;
          ctx.stroke();

          ctx.shadowBlur = 0;
          const tipOffsets = [p.y + 13, p.y + p.height - 13];
          tipOffsets.forEach((ty) => {
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.moveTo(cx, ty - 4.5);
            ctx.lineTo(cx + clawDir * (p.width * 0.5 + 4), ty);
            ctx.lineTo(cx, ty + 4.5);
            ctx.closePath();
            ctx.fill();
          });
        } else if (p.hasLurkSkin) {
          // 1B. Skin de LURK para el Jugador
          ctx.shadowBlur = 0;
          const cx = p.x + p.width / 2;
          const midY = p.y + p.height / 2;
          const clawDir = p.team === 'left' ? 1 : -1;

          const goldMain = '#fbbf24';
          const goldCore = '#fef08a';

          ctx.fillStyle = 'rgba(5, 8, 17, 0.68)';
          ctx.beginPath();
          ctx.roundRect(p.x + 2.6, p.y + 6, Math.max(2, p.width - 5.2), Math.max(4, p.height - 12), 4);
          ctx.fill();

          ctx.strokeStyle = 'rgba(251, 191, 36, 0.88)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.roundRect(p.x + 1.5, p.y + 1.5, Math.max(2, p.width - 3), Math.max(4, p.height - 3), 6);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, p.y + 15);
          ctx.lineTo(cx, p.y + p.height - 15);
          ctx.stroke();

          const diamondW = p.width * 0.34;
          const diamondH = 8;
          ctx.shadowColor = goldMain;
          ctx.shadowBlur = 9;
          ctx.fillStyle = goldCore;
          ctx.beginPath();
          ctx.moveTo(cx, midY - diamondH);
          ctx.lineTo(cx + diamondW, midY);
          ctx.lineTo(cx, midY + diamondH);
          ctx.lineTo(cx - diamondW, midY);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = goldMain;
          ctx.lineWidth = 1.15;
          ctx.stroke();

          ctx.shadowBlur = 0;
          const tipOffsets = [p.y + 13, p.y + p.height - 13];
          tipOffsets.forEach((ty) => {
            ctx.beginPath();
            ctx.moveTo(cx, ty - 4.5);
            ctx.lineTo(cx + clawDir * (p.width * 0.5 + 4), ty);
            ctx.lineTo(cx, ty + 4.5);
            ctx.closePath();

            ctx.strokeStyle = 'rgba(5, 8, 17, 0.72)';
            ctx.lineWidth = 1.4;
            ctx.stroke();

            ctx.fillStyle = goldMain;
            ctx.fill();
          });
        }

        // 2. Skin de ROGER (Emisores + Reactor Gemelo para ROGER, ROGY y Jugadores)
        if (p.isRoger || p.isRogy || p.hasRogerSkin) {
          ctx.shadowBlur = 0;
          const cx = p.x + p.width / 2;
          const midY = p.y + p.height / 2;
          const frontDir = p.team === 'left' ? 1 : -1;
          const frontEdgeX = p.team === 'left' ? p.x + p.width : p.x;
          const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0065);

          const cLow = (p.color || '').toLowerCase();
          const isRogerBossColor = cLow === ROGER_BOSS_COLOR.toLowerCase();
          const isRogyColor = cLow === ROGY_COMPANION_COLOR.toLowerCase();
          const isRogerPalette = isRogerBossColor || isRogyColor;

          const accentMain = isRogerBossColor ? '#e879f9' : (isRogyColor ? '#f9a8d4' : p.color);
          const accentCore = isRogerBossColor ? '#f5d0fe' : '#ffffff';
          const rimColor = isRogerBossColor
            ? 'rgba(232, 121, 249, 0.9)'
            : (isRogyColor ? 'rgba(249, 168, 212, 0.9)' : 'rgba(255, 255, 255, 0.78)');
          const nodeOffsetY = Math.min(13, Math.max(5, p.height * 0.14));

          // Bobinas emisoras exteriores alineadas con los núcleos
          if (p.height >= 28) {
            [-nodeOffsetY, nodeOffsetY].forEach((oy) => {
              const ty = midY + oy;
              ctx.fillStyle = accentMain;
              ctx.beginPath();
              ctx.moveTo(frontEdgeX, ty - 5);
              ctx.lineTo(frontEdgeX + frontDir * 3.8, ty - 2.1);
              ctx.lineTo(frontEdgeX + frontDir * 3.8, ty + 2.1);
              ctx.lineTo(frontEdgeX, ty + 5);
              ctx.closePath();
              ctx.fill();

              ctx.strokeStyle = accentCore;
              ctx.lineWidth = 0.85;
              ctx.stroke();
            });
          }

          // Cámara interior oscura de alto contraste
          ctx.fillStyle = isRogerPalette ? 'rgba(14, 6, 32, 0.76)' : 'rgba(6, 10, 24, 0.86)';
          ctx.beginPath();
          ctx.roundRect(p.x + 2.4, p.y + 5, Math.max(2, p.width - 4.8), Math.max(4, p.height - 10), 4.5);
          ctx.fill();

          // Reborde interior luminoso
          ctx.strokeStyle = rimColor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(p.x + 1.4, p.y + 1.4, Math.max(2, p.width - 2.8), Math.max(4, p.height - 2.8), 6);
          ctx.stroke();

          // Eje central y anclajes superior/inferior
          if (p.height >= 34) {
            ctx.strokeStyle = accentMain;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(cx, p.y + 10);
            ctx.lineTo(cx, p.y + p.height - 10);
            ctx.stroke();

            const capTickW = Math.max(2, p.width * 0.22);
            [p.y + 11, p.y + p.height - 11].forEach((capY) => {
              ctx.beginPath();
              ctx.moveTo(cx - capTickW, capY);
              ctx.lineTo(cx + capTickW, capY);
              ctx.stroke();
            });
          }

          // Puente armónico curvo entre ambos núcleos
          if (p.height >= 24) {
            const bowX = Math.max(2.2, p.width * 0.21);
            ctx.strokeStyle = accentMain;
            ctx.lineWidth = 1.15;
            [-bowX, bowX].forEach((bx) => {
              ctx.beginPath();
              ctx.moveTo(cx, midY - nodeOffsetY);
              ctx.quadraticCurveTo(cx + bx, midY, cx, midY + nodeOffsetY);
              ctx.stroke();
            });
          }

          // Núcleos gemelos orbitales con pulso suave
          const coreRadius = Math.min(2.6, p.width * 0.19) + pulse * 0.35;
          const ringRadius = coreRadius + 1.35;

          [-nodeOffsetY, nodeOffsetY].forEach((oy) => {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = accentMain;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(cx, midY + oy, ringRadius, 0, Math.PI * 2);
            ctx.stroke();

            ctx.shadowColor = accentMain;
            ctx.shadowBlur = 8 + pulse * 6;
            ctx.fillStyle = accentCore;
            ctx.beginPath();
            ctx.arc(cx, midY + oy, coreRadius, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Destello blanco brillante al impactar
        if (p.hitGlow > 0.02) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = `rgba(255, 255, 255, ${p.hitGlow * 0.78})`;
          ctx.beginPath();
          ctx.roundRect(p.x - 1, p.y - 1, p.width + 2, p.height + 2, 8);
          ctx.fill();
        }

        ctx.restore();
      }

      function drawBall() {
        // Estela de la pelota
        for (let i = 0; i < ball.trail.length; i++) {
          const t = ball.trail[i];
          const ratio = (i + 1) / ball.trail.length;
          ctx.fillStyle = t.lurk
            ? `rgba(220, 20, 60, ${ratio * 0.38})`
            : `rgba(0, 243, 255, ${ratio * 0.25})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, ball.radius * ratio * 0.92, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.shadowColor = ball.lurkBoosted ? '#dc143c' : '#00f3ff';
        ctx.shadowBlur = ball.lurkBoosted ? 24 : 16;

        ctx.fillStyle = ball.lurkBoosted ? '#ff2a55' : '#ffffff';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fill();

        if (ball.lurkBoosted) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(ball.x, ball.y, ball.radius + 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawServeCountdown() {
        if (matchConfig.serveDelayTimer <= 0) return;
        const progress = 1 - (matchConfig.serveDelayTimer / SERVE_DELAY_SECONDS);

        ctx.save();
        ctx.strokeStyle = matchConfig.lastPointColor || '#00f3ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
        ctx.stroke();

        if (matchConfig.lastPointMessage) {
          ctx.font = '700 16px Orbitron, sans-serif';
          ctx.fillStyle = matchConfig.lastPointColor || '#ffffff';
          ctx.textAlign = 'center';
          ctx.fillText(matchConfig.lastPointMessage, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 52);
        }
        ctx.restore();
      }

      function drawHUD() {
        ctx.save();
        ctx.font = '900 44px Orbitron, sans-serif';
        ctx.textAlign = 'center';

        ctx.fillStyle = 'rgba(241, 245, 249, 0.22)';
        ctx.fillText(String(matchConfig.leftScore), LOGICAL_WIDTH / 2 - 80, 62);

        if (matchConfig.isBossMatch) {
          const livesLeft = Math.max(0, 3 - matchConfig.rightScore);
          ctx.font = '700 24px Inter, sans-serif';
          ctx.fillStyle = '#ff2a55';
          ctx.fillText('❤️'.repeat(livesLeft) + '🖤'.repeat(3 - livesLeft), LOGICAL_WIDTH / 2 + 95, 56);
        } else {
          ctx.fillText(String(matchConfig.rightScore), LOGICAL_WIDTH / 2 + 80, 62);
        }
        ctx.restore();
      }

      function updateDebugTelemetry() {
        if (!debugMode) return;
        dbgSpeed.textContent = `${Math.round(ball.speed)} px/s`;
        dbgHits.textContent = String(matchConfig.rallyHits);
        dbgPhase.textContent = ball.lurkBoosted ? '⚡ LURK +42%' : (matchConfig.rallyHits >= 10 ? 'SOBRECARGA' : 'NORMAL');
        dbgPhase.style.color = ball.lurkBoosted ? '#fbbf24' : '#00f3ff';

        const p1 = activePaddles.find((p) => p.control === 'p1');
        const p2 = activePaddles.find((p) => p.control === 'p2');
        dbgPaddleSize.textContent = p2
          ? `J1:${Math.round(p1?.height || 0)}px | J2:${Math.round(p2.height)}px`
          : `J1:${Math.round(p1?.height || 0)}px`;

        const anyLapse = activePaddles.some((p) => p.control === 'ai' && p.aiLapse);
        dbgAILapse.textContent = anyLapse ? 'COBERTURA' : 'NO';
      }

      function renderFrame() {
        ctx.save();
        if (shakeTime > 0 && gameState === 'playing') {
          const dx = (Math.random() * 2 - 1) * shakeIntensity;
          const dy = (Math.random() * 2 - 1) * shakeIntensity;
          ctx.translate(dx, dy);
        }

        drawCourt();
        drawHUD();

        activePaddles.forEach(drawPaddle);
        drawBall();
        drawServeCountdown();

        // Partículas
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          const alpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      let lastFrameTime = 0;

      function gameLoop(timestamp) {
        if (!lastFrameTime) lastFrameTime = timestamp;
        const rawDt = (timestamp - lastFrameTime) / 1000;
        lastFrameTime = timestamp;
        const dt = Math.min(rawDt, 0.05);

        if (debugMode && (gameState === 'playing' || gameState === 'paused')) {
          usedDebugInCurrentMatch = true;
        }

        if (gameState === 'playing') {
          if (shakeTime > 0) {
            shakeTime = Math.max(0, shakeTime - dt);
          }
          for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.life -= dt;
            if (pt.life <= 0) particles.splice(i, 1);
          }

          if (!networkControlled) {
            updateHumanPaddles(dt);
            updateRogyPaddles(dt);
            updateAI(dt);
            updateBallAndCollisions(dt);
            updateDebugTelemetry();
          }
        }

        renderFrame();
        requestAnimationFrame(gameLoop);
      }

      /* ------------------------------------------------------------------------
         13. EVENTOS DE INTERFAZ, TECLADO Y PUNTERO
         ------------------------------------------------------------------------ */
      function setupEventListeners() {
        window.addEventListener('resize', resizeCanvas);

        // Sonido arcade al pulsar cualquier botón activo de la interfaz
        document.addEventListener('click', (e) => {
          const btn = e.target.closest('button');
          if (!btn || btn.disabled || btn.classList.contains('disabled') || btn.classList.contains('is-lurk-locked')) {
            return;
          }
          playButtonSound(btn.classList.contains('primary-cta'));
        });

        document.addEventListener('fullscreenchange', updateFullscreenUI);
        document.addEventListener('webkitfullscreenchange', updateFullscreenUI);

        btnMenu.addEventListener('click', returnToMenu);
        btnPause.addEventListener('click', togglePause);
        btnFullscreen.addEventListener('click', toggleFullscreen);

        btnAudio.addEventListener('click', () => {
          settings.muted = !settings.muted;
          saveSettings();
          updateAudioUI();
        });

        btnVolDown.addEventListener('click', () => setVolume(settings.volume - 10));
        btnVolUp.addEventListener('click', () => setVolume(settings.volume + 10));
        volSlider.addEventListener('input', (e) => setVolume(Number(e.target.value)));

        // Selección de modo y dificultad
        document.querySelectorAll('[data-mode]').forEach((btn) => {
          btn.addEventListener('click', () => {
            settings.mode = btn.dataset.mode;
            saveSettings();
            updateMenuUI();
          });
        });

        document.querySelectorAll('[data-diff]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            settings.difficulty = btn.dataset.diff;
            saveSettings();
            updateMenuUI();
          });
        });

        btnStartGame.addEventListener('click', startNewMatch);
        btnResume.addEventListener('click', togglePause);
        btnRestartFromPause.addEventListener('click', startNewMatch);
        btnMenuFromPause.addEventListener('click', returnToMenu);
        btnPlayAgain.addEventListener('click', startNewMatch);
        btnMenuFromVictory.addEventListener('click', returnToMenu);

        // Configuración
        btnOpenSettings.addEventListener('click', openSettingsModal);
        btnCloseSettings.addEventListener('click', saveSettingsAndClose);
        btnCancelSettings.addEventListener('click', cancelSettingsAndClose);

        nameP1Input.addEventListener('input', () => {
          handleDraftNameChange(1, nameP1Input.value);
        });

        nameP2Input.addEventListener('input', () => {
          handleDraftNameChange(2, nameP2Input.value);
        });

        [swatchesP1, swatchesP2].forEach((container) => {
          container.addEventListener('click', (e) => {
            const swatch = e.target.closest('.color-swatch');
            if (!swatch || swatch.disabled || !draftSettings) return;
            const pNum = Number(swatch.dataset.player);
            const hex = swatch.dataset.hex;
            if (pNum === 1) draftSettings.p1Color = hex;
            else draftSettings.p2Color = hex;
            renderSettingsDraft();
          });
        });

        btnEquipLurkP1.addEventListener('click', () => {
          if (!draftSettings || !hasPlayerDefeatedLurk(draftSettings.p1Name)) return;
          draftSettings.p1LurkSkin = !draftSettings.p1LurkSkin;
          if (draftSettings.p1LurkSkin) draftSettings.p1RogerSkin = false;
          renderSettingsDraft();
        });

        btnEquipLurkP2.addEventListener('click', () => {
          if (!draftSettings || !hasPlayerDefeatedLurk(draftSettings.p2Name)) return;
          draftSettings.p2LurkSkin = !draftSettings.p2LurkSkin;
          if (draftSettings.p2LurkSkin) draftSettings.p2RogerSkin = false;
          renderSettingsDraft();
        });
        btnEquipRogerP1.addEventListener('click', () => {
          if (!draftSettings || !hasPlayerDefeatedRoger(draftSettings.p1Name)) return;
          draftSettings.p1RogerSkin = !draftSettings.p1RogerSkin;
          if (draftSettings.p1RogerSkin) draftSettings.p1LurkSkin = false;
          renderSettingsDraft();
        });

        btnEquipRogerP2.addEventListener('click', () => {
          if (!draftSettings || !hasPlayerDefeatedRoger(draftSettings.p2Name)) return;
          draftSettings.p2RogerSkin = !draftSettings.p2RogerSkin;
          if (draftSettings.p2RogerSkin) draftSettings.p2LurkSkin = false;
          renderSettingsDraft();
        });

        // Estadísticas
        btnOpenStats.addEventListener('click', openStatsModal);
        btnStatsFromVictory.addEventListener('click', () => {
          victoryOverlay.classList.add('hidden');
          openStatsModal();
        });
        btnCloseStats.addEventListener('click', () => {
          statsOverlay.classList.add('hidden');
        });
        btnConfirmDeleteNo.addEventListener('click', closeConfirmDeleteModal);
        btnConfirmDeleteYes.addEventListener('click', () => {
          if (typeof pendingDeleteAction === 'function') {
            pendingDeleteAction();
          }
          closeConfirmDeleteModal();
        });

        // Modo Personalizado
        btnOpenCustomMatch.addEventListener('click', openCustomMatchModal);
        btnCloseCustomMatch.addEventListener('click', () => {
          customMatchOverlay.classList.add('hidden');
          updateMenuUI();
        });

        btnToggleSpectator.addEventListener('click', () => {
          settings.customMatch.spectator = !settings.customMatch.spectator;
          sanitizeCustomMatchConfig();
          saveSettings();
          renderCustomMatchModal(true);
        });

        document.querySelectorAll('[data-lcount]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const targetLen = Number(btn.dataset.lcount);
            const arr = settings.customMatch.leftTeam;
            while (arr.length < targetLen) arr.push({ type: 'ai', diff: 'easy' });
            while (arr.length > targetLen) arr.pop();
            saveSettings();
            renderCustomMatchModal(true);
          });
        });

        document.querySelectorAll('[data-rcount]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const targetLen = Number(btn.dataset.rcount);
            const arr = settings.customMatch.rightTeam;
            while (arr.length < targetLen) arr.push({ type: 'ai', diff: 'easy' });
            while (arr.length > targetLen) arr.pop();
            saveSettings();
            renderCustomMatchModal(true);
          });
        });

        // Menu Debug (Shift + M)
        menuDebugPlayerSelect.addEventListener('change', refreshMenuDebugPanel);
        document.querySelectorAll('[data-dbg-star]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const prof = statsDB[menuDebugPlayerSelect.value];
            if (!prof) return;
            prof.lurkStatus = btn.dataset.dbgStar;
            prof.lurkUnlocked = prof.lurkStatus === 'legit';
            if (!prof.lurkUnlocked) {
              prof.lurkSkin = false;
              if ((prof.color || '').toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
                prof.color = '#00f3ff';
              }
            }
            saveStatsDB();
            updateMenuUI();
          });
        });

        btnMenuDebugToggleSkin.addEventListener('click', () => {
          const prof = statsDB[menuDebugPlayerSelect.value];
          if (!prof) return;
          prof.lurkUnlocked = !prof.lurkUnlocked;
          if (prof.lurkUnlocked && prof.lurkStatus === 'none') {
            prof.lurkStatus = 'legit';
          }
          if (!prof.lurkUnlocked) {
            prof.lurkSkin = false;
            if ((prof.color || '').toLowerCase() === LURK_BOSS_COLOR.toLowerCase()) {
              prof.color = '#00f3ff';
            }
          }
          saveStatsDB();
          updateMenuUI();
        });

        btnMenuDebugUnlockDiffs.addEventListener('click', () => {
          const prof = statsDB[menuDebugPlayerSelect.value];
          if (!prof) return;
          prof.unlockedNormal = true;
          prof.unlockedHard = true;
          saveStatsDB();
          updateMenuUI();
          showToast(`Dificultades desbloqueadas para ${prof.name}`);
        });
        document.querySelectorAll('[data-dbg-roger-star]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const prof = statsDB[menuDebugPlayerSelect.value];
            if (!prof) return;
            prof.rogerStatus = btn.dataset.dbgRogerStar;
            prof.rogerUnlocked = prof.rogerStatus === 'legit';
            if (!prof.rogerUnlocked) {
              prof.rogerSkin = false;
              const cLow = (prof.color || '').toLowerCase();
              if (cLow === ROGER_BOSS_COLOR.toLowerCase() || cLow === ROGY_COMPANION_COLOR.toLowerCase()) {
                prof.color = '#00f3ff';
              }
            }
            saveStatsDB();
            updateMenuUI();
          });
        });

        btnMenuDebugToggleRoger.addEventListener('click', () => {
          const prof = statsDB[menuDebugPlayerSelect.value];
          if (!prof) return;
          prof.rogerUnlocked = !prof.rogerUnlocked;
          if (prof.rogerUnlocked && prof.rogerStatus === 'none') {
            prof.rogerStatus = 'legit';
          }
          if (!prof.rogerUnlocked) {
            prof.rogerSkin = false;
            const cLow = (prof.color || '').toLowerCase();
            if (cLow === ROGER_BOSS_COLOR.toLowerCase() || cLow === ROGY_COMPANION_COLOR.toLowerCase()) {
              prof.color = '#00f3ff';
            }
          }
          saveStatsDB();
          updateMenuUI();
        });
	btnMenuDebugAddGold.addEventListener('click', () => {
          const prof = statsDB[menuDebugPlayerSelect.value];
          if (!prof) return;
          const total = addPlayerGold(prof.name, 100);
          updateMenuUI();
          showToast(`${prof.name}: +100 Oro (Total: ${total})`);
        });

        btnMenuDebugResetGold.addEventListener('click', () => {
          const prof = statsDB[menuDebugPlayerSelect.value];
          if (!prof) return;
          prof.gold = 0;
          saveStatsDB();
          updateMenuUI();
          showToast(`Oro de ${prof.name} reiniciado a 0`);
        });

        // Teclado
        window.addEventListener('keydown', (e) => {
          if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;

          if (e.shiftKey && e.code === 'KeyM') {
            menuDebugMode = !menuDebugMode;
            menuDebugBox.classList.toggle('hidden', !menuDebugMode);
            if (menuDebugMode) refreshMenuDebugPanel();
            return;
          }

          if (e.shiftKey && e.code === 'KeyD') {
            debugMode = !debugMode;
            if (debugMode && (gameState === 'playing' || gameState === 'paused')) {
              usedDebugInCurrentMatch = true;
            }
            debugPanel.classList.toggle('hidden', !debugMode);
            return;
          }

          if (debugMode && gameState === 'playing') {
            const p1 = activePaddles.find((p) => p.control === 'p1');
            if (p1 && (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd')) {
              p1.height = p1.height + 15;
            } else if (p1 && (e.key === '-' || e.code === 'NumpadSubtract')) {
              p1.height = Math.max(1, p1.height - 15);
            } else if (p1 && (e.key === '0' || e.code === 'Numpad0')) {
              p1.height = p1.baseHeight;
            } else if (e.code === 'KeyB') {
              matchConfig.rallyHits += 5;
              const speedFactor = getSpeedFactorForMatch();
              ball.speed = BALL_BASE_SPEED + Math.log1p(matchConfig.rallyHits) * speedFactor;
              const angle = Math.atan2(ball.vy, ball.vx);
              ball.vx = Math.cos(angle) * ball.speed;
              ball.vy = Math.sin(angle) * ball.speed;
            } else if (e.code === 'KeyR') {
              matchConfig.rallyHits = 0;
              ball.speed = BALL_BASE_SPEED;
              const angle = Math.atan2(ball.vy, ball.vx);
              ball.vx = Math.cos(angle) * ball.speed;
              ball.vy = Math.sin(angle) * ball.speed;
            }
          }

          if (e.code === 'Space' || e.code === 'KeyP' || e.code === 'Escape') {
            if (gameState === 'playing' || gameState === 'paused') {
              e.preventDefault();
              togglePause();
              return;
            }
          }

          if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
            e.preventDefault();
          }

          if (!e.repeat) {
            if (e.code === 'KeyW') lastDirP1 = -1;
            if (e.code === 'KeyS') lastDirP1 = 1;
            if (e.code === 'ArrowUp') {
              lastDirP2 = -1;
              if (!activePaddles.some((p) => p.control === 'p2')) lastDirP1 = -1;
            }
            if (e.code === 'ArrowDown') {
              lastDirP2 = 1;
              if (!activePaddles.some((p) => p.control === 'p2')) lastDirP1 = 1;
            }
          }

          keysPressed[e.code] = true;
        });

        window.addEventListener('keyup', (e) => {
          keysPressed[e.code] = false;
        });

        window.addEventListener('blur', () => {
          Object.keys(keysPressed).forEach((k) => {
            keysPressed[k] = false;
          });
          lastDirP1 = 0;
          lastDirP2 = 0;
        });

        // Control con ratón / táctil (solo activo cuando juega 1 solo humano)
        const handlePointerPosition = (clientY) => {
          if (gameState !== 'playing' || countHumanPlayersInMatch() !== 1) return;
          const rect = canvas.getBoundingClientRect();
          if (rect.height <= 0) return;
          const relY = ((clientY - rect.top) / rect.height) * LOGICAL_HEIGHT;
          pointerControl.leftActive = true;
          pointerControl.leftTargetY = Math.max(0, Math.min(LOGICAL_HEIGHT, relY));
        };

        canvas.addEventListener('mousemove', (e) => handlePointerPosition(e.clientY));
        canvas.addEventListener('mouseleave', () => {
          pointerControl.leftActive = false;
        });
        canvas.addEventListener('touchstart', (e) => {
          if (e.touches && e.touches[0]) handlePointerPosition(e.touches[0].clientY);
        }, { passive: true });
        canvas.addEventListener('touchmove', (e) => {
          if (e.touches && e.touches[0]) handlePointerPosition(e.touches[0].clientY);
        }, { passive: true });
      }

      /* ------------------------------------------------------------------------
         14. INICIALIZACIÓN
         ------------------------------------------------------------------------ */
      function applyNetworkSnapshot(snapshot) {
        if (!networkControlled) return;
        const remoteState = normalizeRemoteSnapshot(snapshot);
        activePaddles = remoteState.paddles;
        Object.assign(ball, remoteState.ball);
        Object.assign(matchConfig, {
          mode: snapshot.mode === 'coop' ? '2p_coop' : '2p',
          difficulty: snapshot.difficulty,
          leftScore: snapshot.leftScore,
          rightScore: snapshot.rightScore,
          rallyHits: snapshot.rallyHits,
          maxRally: snapshot.maxRally,
          maxSpeedMult: snapshot.maxSpeedMult,
          serveDelayTimer: snapshot.serveDelayTimer,
          winScoreLeft: 5,
          winScoreRight: 5,
          isBossMatch: false,
          isSpectator: false
        });
      }

      function beginNetworkMatch(match) {
        networkControlled = true;
        networkPlayers = match.players || [];
        networkSlot = match.slot || 0;
        matchConfig = {
          mode: match.mode === 'coop' ? '2p_coop' : '2p',
          difficulty: match.difficulty || 'easy',
          winScoreLeft: 5,
          winScoreRight: 5,
          isBossMatch: false,
          isSpectator: false,
          leftScore: 0,
          rightScore: 0,
          rallyHits: 0,
          maxRally: 0,
          maxSpeedMult: 1,
          serveDelayTimer: 0,
          lastPointMessage: '',
          lastPointColor: '#00f3ff',
          startTimeMs: performance.now()
        };
        particles = [];
        menuOverlay.classList.add('hidden');
        pauseOverlay.classList.add('hidden');
        victoryOverlay.classList.add('hidden');
        settingsOverlay.classList.add('hidden');
        statsOverlay.classList.add('hidden');
        customMatchOverlay.classList.add('hidden');
        btnPause.disabled = true;
        gameState = 'playing';
        modeBadge.textContent = match.mode === 'coop' ? '2 vs 1 COOP WI-FI' : '1 vs 1 WI-FI';
        footerHint.textContent = 'Partida Wi-Fi autoritativa. Usa W/S, las flechas, el raton o la pantalla tactil.';
      }

      function handleNetworkEvents(events = []) {
        events.forEach((event) => {
          if (event.type === 'wall') playWallSound();
          if (event.type === 'paddle') playPaddleSound(false, event.rallyHits || 0);
          if (event.type === 'score-left' || event.type === 'score-right') {
            playScoreSound(event.type === 'score-left');
            triggerShake(8, 0.22);
          }
          if (Number.isFinite(event.x) && Number.isFinite(event.y)) {
            spawnParticles(event.x, event.y, event.color || '#00f3ff', event.count || 8);
          }
        });
      }

      function finishNetworkMatch(result) {
        gameState = 'gameover';
        matchConfig.leftScore = result.leftScore;
        matchConfig.rightScore = result.rightScore;
        matchConfig.maxRally = result.maxRally;
        matchConfig.maxSpeedMult = result.maxSpeedMult;
        const leftWon = result.winner === 'left';
        const localWon = matchConfig.mode === '2p_coop' ? leftWon : (networkSlot === 0 ? leftWon : !leftWon);
        const player = networkPlayers[networkSlot];
        if (matchConfig.mode === '2p') {
          const winner = networkPlayers[leftWon ? 0 : 1];
          winnerTitle.textContent = `GANA ${winner ? winner.name : 'EL JUGADOR'}`;
          winnerTitle.style.color = winner ? winner.color : '#00f3ff';
        } else {
          winnerTitle.textContent = localWon ? 'VICTORIA COOPERATIVA' : 'DERROTA';
          winnerTitle.style.color = localWon ? '#39ff14' : '#ff007f';
        }
        debugVictoryBanner.classList.add('hidden');
        finalScoreP1.textContent = result.leftScore;
        finalScoreP2.textContent = result.rightScore;
        finalScoreP1.style.color = networkPlayers[0]?.color || '#00f3ff';
        finalScoreP2.style.color = matchConfig.mode === '2p' ? (networkPlayers[1]?.color || '#ff007f') : '#ff007f';
        statMaxRally.textContent = result.maxRally;
        statMaxSpeed.textContent = `${Number(result.maxSpeedMult).toFixed(2)}x`;
        btnPause.disabled = true;
        playVictoryFanfare(localWon);
        victoryOverlay.classList.remove('hidden');
        if (player) footerHint.textContent = `Partida finalizada: ${player.name}`;
      }

      window.PongGameApi = {
        getProfiles: () => ({ settings, statsDB }),
        updateNetworkProfiles: (data) => {
          if (!data || !data.statsDB) return;
          statsDB = data.statsDB;
          try {
            localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(statsDB));
          } catch (error) {
            console.warn('No se pudieron actualizar las estadisticas locales.', error);
          }
          updateMenuUI();
        },
        beginNetworkMatch,
        renderNetworkSnapshot: applyNetworkSnapshot,
        handleNetworkEvents,
        finishNetworkMatch,
        showToast,
        returnToMenu: () => {
          networkControlled = false;
          returnToMenu();
        },
        setNetworkInactive: () => { networkControlled = false; },
        isNetworkControlled: () => networkControlled
      };

      async function init() {
        await loadFromLocalServer();
        ensurePlayerProfile(settings.p1Name, settings.p1Color);
        ensurePlayerProfile(settings.p2Name, settings.p2Color);
        enforceLurkOwnership();
        updateAudioUI();
        updateFullscreenUI();
        resizeCanvas();
        setupEventListeners();
        updateMenuUI();
        buildMatchPaddles();
        resetBall(true, false);
        requestAnimationFrame(gameLoop);
      }

      init().then(() => initializeNetwork(window.PongGameApi));
    })();
  