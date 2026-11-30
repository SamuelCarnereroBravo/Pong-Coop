import {
  AI_FIXED_COLOR,
  AI_PROFILES,
  BALL_BASE_SPEED,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_BOUNCE_ANGLE,
  SERVE_DELAY_SECONDS
} from '../frontend/js/game/constants.js';
import { clampPaddleY, getPaddleBounce } from '../frontend/js/game/physics.js';

const HUMAN_MAX_SPEED = 860;
const HUMAN_ACCEL = 5400;
const HUMAN_TURN_ACCEL = 9000;
const HUMAN_FRICTION = 6200;

function makePaddle({ id, team, control, name, x, height, color, y, aiDiff, hasLurkSkin, hasRogerSkin }) {
  return {
    id, team, control, name, x, y: y ?? LOGICAL_HEIGHT / 2 - height / 2,
    width: 14, height, baseHeight: height, color, aiDiff: aiDiff || 'normal',
    hasLurkSkin: Boolean(hasLurkSkin),
    hasRogerSkin: Boolean(hasRogerSkin && !hasLurkSkin),
    vy: 0, aiTimer: 0, aiTargetY: LOGICAL_HEIGHT / 2, aiLapse: false, hitGlow: 0
  };
}

export default class GameEngine {
  constructor({ mode, difficulty, players, onFinish }) {
    this.mode = mode;
    this.difficulty = difficulty;
    this.onFinish = onFinish;
    this.events = [];
    this.ended = false;
    this.rallyHits = 0;
    this.maxRally = 0;
    this.maxSpeedMult = 1;
    this.leftScore = 0;
    this.rightScore = 0;
    this.serveDelayTimer = 0;
    this.ball = {
      x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2, radius: 9, speed: BALL_BASE_SPEED,
      vx: BALL_BASE_SPEED, vy: 0, lurkBoosted: false, trail: []
    };
    const height = ({ easy: 132, normal: 118, hard: 96 })[difficulty] || 132;
    if (mode === '1v1') {
      this.paddles = [
        makePaddle({
          id: 'left', team: 'left', control: 'player', name: players[0].name, x: 34, height: 118,
          color: players[0].color, hasLurkSkin: players[0].lurkSkin, hasRogerSkin: players[0].rogerSkin
        }),
        makePaddle({
          id: 'right', team: 'right', control: 'player', name: players[1].name, x: LOGICAL_WIDTH - 48, height: 118,
          color: players[1].color, hasLurkSkin: players[1].lurkSkin, hasRogerSkin: players[1].rogerSkin
        })
      ];
    } else {
      this.paddles = [
        makePaddle({
          id: 'front', team: 'left', control: 'player', name: players[0].name, x: 279, height,
          color: players[0].color, hasLurkSkin: players[0].lurkSkin, hasRogerSkin: players[0].rogerSkin
        }),
        makePaddle({
          id: 'back', team: 'left', control: 'player', name: players[1].name, x: 24, height,
          color: players[1].color, hasLurkSkin: players[1].lurkSkin, hasRogerSkin: players[1].rogerSkin
        }),
        makePaddle({
          id: 'ai', team: 'right', control: 'ai', name: `IA ${AI_PROFILES[difficulty].label.toUpperCase()}`,
          x: LOGICAL_WIDTH - 48, height: height + (difficulty === 'hard' ? 32 : 14), color: AI_FIXED_COLOR, aiDiff: difficulty
        })
      ];
    }
    this.resetBall(Math.random() < 0.5, false);
  }

  setInput(playerIndex, input) {
    const paddle = this.paddles[playerIndex];
    if (!paddle || paddle.control !== 'player') return;
    paddle.input = {
      direction: input.direction === -1 || input.direction === 1 ? input.direction : 0,
      y: Number.isFinite(input.y) ? Math.max(0, Math.min(LOGICAL_HEIGHT, input.y)) : null
    };
  }

  resetBall(toRight, delayed) {
    const ball = this.ball;
    ball.x = LOGICAL_WIDTH / 2;
    ball.y = LOGICAL_HEIGHT / 2;
    ball.speed = BALL_BASE_SPEED;
    ball.lurkBoosted = false;
    ball.trail = [];
    this.rallyHits = 0;
    const angle = Math.random() * 0.7 - 0.35;
    const direction = toRight ? 1 : -1;
    ball.vx = Math.cos(angle) * ball.speed * direction;
    ball.vy = Math.sin(angle) * ball.speed;
    this.serveDelayTimer = delayed ? SERVE_DELAY_SECONDS : 0;
  }

  speedFactor() {
    if (this.mode === '1v1') return 108;
    return this.difficulty === 'easy' ? 84 : (this.difficulty === 'normal' ? 108 : 122);
  }

  predictBallYAtX(targetX, maxBounces) {
    let simY = this.ball.y;
    let simVy = this.ball.vy;
    let bounces = 0;
    if ((targetX > this.ball.x && this.ball.vx <= 0) || (targetX < this.ball.x && this.ball.vx >= 0)) return LOGICAL_HEIGHT / 2;
    const timeToReach = (targetX - this.ball.x) / this.ball.vx;
    if (timeToReach <= 0 || timeToReach > 4.5) return simY;
    let remaining = timeToReach;
    const minY = this.ball.radius;
    const maxY = LOGICAL_HEIGHT - this.ball.radius;
    while (remaining > 0 && bounces <= maxBounces) {
      if (simVy === 0) break;
      const wallTime = simVy > 0 ? (maxY - simY) / simVy : (minY - simY) / simVy;
      if (wallTime >= remaining) {
        simY += simVy * remaining;
        break;
      }
      simY += simVy * wallTime;
      simVy = -simVy;
      remaining -= wallTime;
      bounces += 1;
    }
    return Math.max(minY, Math.min(maxY, simY));
  }

  updateHumanPaddles(dt) {
    this.paddles.forEach((paddle) => {
      if (paddle.control !== 'player') return;
      const input = paddle.input || { direction: 0, y: null };
      if (input.y !== null) {
        paddle.vy = 0;
        paddle.y = input.y - paddle.height / 2;
      } else if (input.direction) {
        const reversing = paddle.vy !== 0 && Math.sign(paddle.vy) !== input.direction;
        paddle.vy += input.direction * (reversing ? HUMAN_TURN_ACCEL : HUMAN_ACCEL) * dt;
        paddle.vy = Math.max(-HUMAN_MAX_SPEED, Math.min(HUMAN_MAX_SPEED, paddle.vy));
        paddle.y += paddle.vy * dt;
      } else if (paddle.vy !== 0) {
        const deceleration = HUMAN_FRICTION * dt;
        if (Math.abs(paddle.vy) <= deceleration) paddle.vy = 0;
        else {
          paddle.vy -= Math.sign(paddle.vy) * deceleration;
          paddle.y += paddle.vy * dt;
        }
      }
      paddle.y = clampPaddleY(paddle.y, paddle.height);
    });
  }

  updateAI(dt) {
    const ai = this.paddles.find((paddle) => paddle.control === 'ai');
    if (!ai) return;
    const profile = AI_PROFILES[ai.aiDiff] || AI_PROFILES.normal;
    const toward = this.ball.vx > 0;
    ai.aiTimer -= dt;
    if (ai.aiTimer <= 0) {
      ai.aiTimer = profile.reactionInterval * (0.85 + Math.random() * 0.3);
      const fromThreshold = this.ball.x - (LOGICAL_WIDTH - profile.trackThresholdX);
      if (toward && fromThreshold >= 0) {
        const predicted = profile.predictBounces
          ? this.predictBallYAtX(ai.x + ai.width / 2, profile.maxPredictedBounces)
          : this.ball.y;
        ai.aiTargetY = predicted + (Math.random() * 2 - 1) * profile.errorRange +
          (Math.random() < 0.5 ? -1 : 1) * profile.cornerAimOffset;
        ai.aiLapse = false;
      } else {
        ai.aiTargetY = LOGICAL_HEIGHT / 2;
        ai.aiLapse = false;
      }
    }
    const difference = ai.aiTargetY - (ai.y + ai.height / 2);
    if (Math.abs(difference) > 7) {
      const speed = 560 * (profile.speedMult || 1);
      const step = Math.sign(difference) * speed * dt;
      ai.y = Math.abs(step) > Math.abs(difference)
        ? ai.aiTargetY - ai.height / 2
        : ai.y + step;
    }
    ai.y = clampPaddleY(ai.y, ai.height);
  }

  tick(dt = 1 / 60) {
    if (this.ended) return this.snapshot();
    this.events = [];
    this.paddles.forEach((paddle) => {
      paddle.hitGlow = Math.max(0, paddle.hitGlow - dt * 3.4);
    });
    if (this.serveDelayTimer > 0) {
      this.serveDelayTimer = Math.max(0, this.serveDelayTimer - dt);
      return this.snapshot();
    }

    this.updateHumanPaddles(dt);
    this.updateAI(dt);
    const ball = this.ball;
    ball.trail.push({ x: ball.x, y: ball.y, lurk: ball.lurkBoosted });
    if (ball.trail.length > 14) ball.trail.shift();
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.y - ball.radius <= 6) {
      ball.y = 6 + ball.radius;
      ball.vy = Math.abs(ball.vy);
      this.events.push({ type: 'wall', x: ball.x, y: ball.y - ball.radius, color: '#38bdf8', count: 7 });
    } else if (ball.y + ball.radius >= LOGICAL_HEIGHT - 6) {
      ball.y = LOGICAL_HEIGHT - 6 - ball.radius;
      ball.vy = -Math.abs(ball.vy);
      this.events.push({ type: 'wall', x: ball.x, y: ball.y + ball.radius, color: '#38bdf8', count: 7 });
    }

    for (const paddle of this.paddles) {
      const movingToward = (paddle.team === 'left' && ball.vx < 0) || (paddle.team === 'right' && ball.vx > 0);
      if (!movingToward || ball.x + ball.radius < paddle.x || ball.x - ball.radius > paddle.x + paddle.width ||
          ball.y + ball.radius < paddle.y || ball.y - ball.radius > paddle.y + paddle.height) continue;

      this.rallyHits += 1;
      this.maxRally = Math.max(this.maxRally, this.rallyHits);
      ball.speed = BALL_BASE_SPEED + Math.log1p(this.rallyHits) * this.speedFactor();
      ball.lurkBoosted = false;
      this.maxSpeedMult = Math.max(this.maxSpeedMult, ball.speed / BALL_BASE_SPEED);
      const bounce = getPaddleBounce(ball, paddle);
      ball.vx = bounce.vx;
      ball.vy = bounce.vy;
      ball.x = paddle.team === 'left' ? paddle.x + paddle.width + ball.radius + 1 : paddle.x - ball.radius - 1;
      paddle.hitGlow = 1;
      this.events.push({ type: 'paddle', x: ball.x, y: ball.y, color: paddle.color, count: 14, rallyHits: this.rallyHits });
      break;
    }

    if (ball.x + ball.radius < 0) {
      this.rightScore += 1;
      this.events.push({ type: 'score-right', x: 24, y: ball.y, color: '#ff007f', count: 26 });
      if (this.rightScore >= 5) this.finish('right');
      else this.resetBall(true, true);
    } else if (ball.x - ball.radius > LOGICAL_WIDTH) {
      this.leftScore += 1;
      this.events.push({ type: 'score-left', x: LOGICAL_WIDTH - 24, y: ball.y, color: this.paddles[0].color, count: 26 });
      if (this.leftScore >= 5) this.finish('left');
      else this.resetBall(false, true);
    }
    return this.snapshot();
  }

  finish(winner) {
    this.ended = true;
    this.onFinish({
      winner,
      leftScore: this.leftScore,
      rightScore: this.rightScore,
      maxRally: this.maxRally,
      maxSpeedMult: this.maxSpeedMult,
      mode: this.mode,
      difficulty: this.difficulty
    });
  }

  snapshot() {
    return {
      mode: this.mode,
      difficulty: this.difficulty,
      paddles: this.paddles.map(({ input, ...paddle }) => ({ ...paddle })),
      ball: { ...this.ball, trail: this.ball.trail.map((point) => ({ ...point })) },
      leftScore: this.leftScore,
      rightScore: this.rightScore,
      rallyHits: this.rallyHits,
      maxRally: this.maxRally,
      maxSpeedMult: this.maxSpeedMult,
      serveDelayTimer: this.serveDelayTimer,
      events: this.events,
      ended: this.ended
    };
  }
}
