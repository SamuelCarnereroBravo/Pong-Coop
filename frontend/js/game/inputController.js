import { BALL_BASE_SPEED, LOGICAL_HEIGHT } from '../../../shared/game/constants.js';

export function bindGameInputEvents({
  canvas,
  keysPressed,
  pointerControl,
  directions,
  getGameState,
  getDebugMode,
  getActivePaddles,
  getMatchConfig,
  getBall,
  getSpeedFactorForMatch,
  countHumanPlayersInMatch,
  onMenuDebugToggle,
  onDebugToggle,
  onPause
}) {
  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;

    if (event.shiftKey && event.code === 'KeyM') {
      onMenuDebugToggle();
      return;
    }

    if (event.shiftKey && event.code === 'KeyD') {
      onDebugToggle();
      return;
    }

    const gameState = getGameState();
    const debugMode = getDebugMode();
    const activePaddles = getActivePaddles();
    const matchConfig = getMatchConfig();
    const ball = getBall();

    if (debugMode && gameState === 'playing') {
      const p1 = activePaddles.find((paddle) => paddle.control === 'p1');
      if (p1 && (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd')) {
        p1.height += 15;
      } else if (p1 && (event.key === '-' || event.code === 'NumpadSubtract')) {
        p1.height = Math.max(1, p1.height - 15);
      } else if (p1 && (event.key === '0' || event.code === 'Numpad0')) {
        p1.height = p1.baseHeight;
      } else if (event.code === 'KeyB') {
        matchConfig.rallyHits += 5;
        const speedFactor = getSpeedFactorForMatch();
        ball.speed = BALL_BASE_SPEED + Math.log1p(matchConfig.rallyHits) * speedFactor;
        const angle = Math.atan2(ball.vy, ball.vx);
        ball.vx = Math.cos(angle) * ball.speed;
        ball.vy = Math.sin(angle) * ball.speed;
      } else if (event.code === 'KeyR') {
        matchConfig.rallyHits = 0;
        ball.speed = BALL_BASE_SPEED;
        const angle = Math.atan2(ball.vy, ball.vx);
        ball.vx = Math.cos(angle) * ball.speed;
        ball.vy = Math.sin(angle) * ball.speed;
      }
    }

    if (event.code === 'Space' || event.code === 'KeyP' || event.code === 'Escape') {
      if (gameState === 'playing' || gameState === 'paused') {
        event.preventDefault();
        onPause();
        return;
      }
    }

    if (event.code === 'ArrowUp' || event.code === 'ArrowDown') {
      event.preventDefault();
    }

    if (!event.repeat) {
      if (event.code === 'KeyW') directions.p1 = -1;
      if (event.code === 'KeyS') directions.p1 = 1;
      if (event.code === 'ArrowUp') {
        directions.p2 = -1;
        if (!activePaddles.some((paddle) => paddle.control === 'p2')) directions.p1 = -1;
      }
      if (event.code === 'ArrowDown') {
        directions.p2 = 1;
        if (!activePaddles.some((paddle) => paddle.control === 'p2')) directions.p1 = 1;
      }
    }

    keysPressed[event.code] = true;
  });

  window.addEventListener('keyup', (event) => {
    keysPressed[event.code] = false;
  });

  window.addEventListener('blur', () => {
    Object.keys(keysPressed).forEach((key) => {
      keysPressed[key] = false;
    });
    directions.p1 = 0;
    directions.p2 = 0;
  });

  const handlePointerPosition = (clientY) => {
    if (getGameState() !== 'playing' || countHumanPlayersInMatch() !== 1) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.height <= 0) return;
    const relativeY = ((clientY - rect.top) / rect.height) * LOGICAL_HEIGHT;
    pointerControl.leftActive = true;
    pointerControl.leftTargetY = Math.max(0, Math.min(LOGICAL_HEIGHT, relativeY));
  };

  canvas.addEventListener('mousemove', (event) => handlePointerPosition(event.clientY));
  canvas.addEventListener('mouseleave', () => {
    pointerControl.leftActive = false;
  });
  canvas.addEventListener('touchstart', (event) => {
    if (event.touches && event.touches[0]) handlePointerPosition(event.touches[0].clientY);
  }, { passive: true });
  canvas.addEventListener('touchmove', (event) => {
    if (event.touches && event.touches[0]) handlePointerPosition(event.touches[0].clientY);
  }, { passive: true });
}
