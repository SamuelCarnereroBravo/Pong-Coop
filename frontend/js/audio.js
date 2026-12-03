let getSettings = () => ({ muted: false, volume: 100 });
let audioCtx = null;

const goalSoundDefinitions = [{
  id: 'default',
  label: 'Por defecto',
  play(isPlayerPoint) {
    if (isPlayerPoint) {
      playTone(523.25, 'square', 0.09, 0.14);
      playTone(783.99, 'square', 0.18, 0.15, 0.09);
    } else {
      playTone(220, 'square', 0.12, 0.14);
      playTone(146.83, 'square', 0.22, 0.15, 0.11);
    }
  }
}];

const victorySoundDefinitions = [{
  id: 'default',
  label: 'Por defecto',
  play(didWin) {
    const notes = didWin ? [523.25, 659.25, 783.99, 1046.5] : [392, 369.99, 349.23, 329.63];
    notes.forEach((note, index) => playTone(note, 'square', didWin ? 0.16 : 0.2, didWin ? 0.15 : 0.14, index * (didWin ? 0.1 : 0.13)));
  }
}];

export const GOAL_SOUND_OPTIONS = goalSoundDefinitions.map(({ id, label }) => ({ id, label }));
export const VICTORY_SOUND_OPTIONS = victorySoundDefinitions.map(({ id, label }) => ({ id, label }));

export function configureAudio(settingsGetter) {
  getSettings = settingsGetter;
}

export function ensureAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

export function playTone(freq, type, duration, baseGain, delaySec = 0, slideToFreq = null) {
  const settings = getSettings();
  if (settings.muted || settings.volume <= 0) return;
  ensureAudioContext();
  if (!audioCtx) return;

  try {
    const startTime = audioCtx.currentTime + delaySec;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    const volFactor = (settings.volume / 100) * 1.4;
    const targetGain = Math.min(0.55, baseGain * volFactor);
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, startTime);
    if (slideToFreq) osc.frequency.exponentialRampToValueAtTime(slideToFreq, startTime + duration);
    gainNode.gain.setValueAtTime(targetGain, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  } catch (error) {
    console.warn('No se pudo reproducir el tono de audio.', error);
  }
}

export function playPaddleSound(isLurkShot, rallyCount) {
  const pitchBoost = Math.min(240, rallyCount * 12);
  if (isLurkShot) {
    playTone(150, 'sawtooth', 0.18, 0.2, 0, 58);
    playTone(620 + pitchBoost, 'square', 0.11, 0.15, 0, 880 + pitchBoost);
  } else {
    playTone(480 + pitchBoost, 'square', 0.065, 0.13);
  }
}

export function playWallSound() {
  playTone(240, 'square', 0.055, 0.11);
}

export function playScoreSound(isPlayerPoint, soundId = 'default') {
  const sound = goalSoundDefinitions.find((option) => option.id === soundId) || goalSoundDefinitions[0];
  sound.play(isPlayerPoint);
}

export function playVictoryFanfare(didWin, soundId = 'default') {
  const sound = victorySoundDefinitions.find((option) => option.id === soundId) || victorySoundDefinitions[0];
  sound.play(didWin);
}

export function previewGoalSound(soundId = 'default') {
  playScoreSound(true, soundId);
}

export function previewVictorySound(soundId = 'default') {
  playVictoryFanfare(true, soundId);
}

export function playButtonSound(isPrimaryCta = false) {
  if (isPrimaryCta) playTone(587.33, 'square', 0.055, 0.11, 0, 880);
  else playTone(680, 'square', 0.04, 0.085, 0, 820);
}
