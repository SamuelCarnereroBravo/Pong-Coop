import { LOGICAL_HEIGHT, MAX_BOUNCE_ANGLE } from './constants.js';

export function clampPaddleY(y, paddleHeight) {
  return Math.max(8, Math.min(LOGICAL_HEIGHT - paddleHeight - 8, y));
}

export function getPaddleBounce(ball, paddle) {
  const relative = Math.max(-1, Math.min(1, (ball.y - (paddle.y + paddle.height / 2)) / (paddle.height / 2)));
  const angle = relative * MAX_BOUNCE_ANGLE;
  const direction = paddle.team === 'left' ? 1 : -1;
  return {
    vx: Math.cos(angle) * ball.speed * direction,
    vy: Math.sin(angle) * ball.speed
  };
}
