import test from 'node:test';
import assert from 'node:assert/strict';
import { predictBallYAtX, updateAIPaddles, updateRogyPaddles } from '../frontend/js/game/aiController.js';

test('ball prediction accounts for wall bounces before reaching the target', () => {
  const ball = { x: 100, y: 500, vx: 200, vy: 100, radius: 10 };

  assert.equal(predictBallYAtX(ball, 1000, 1), 150);
  assert.equal(predictBallYAtX(ball, 50, 1), 280);
});

test('AI paddles move toward their target and stay inside the court', () => {
  const paddle = {
    id: 'ai-1',
    control: 'ai',
    team: 'right',
    aiDiff: 'normal',
    aiTimer: 10,
    aiTargetY: 300,
    x: 950,
    y: 100,
    width: 14,
    height: 100,
    teamSize: 1,
    slotIndex: 0
  };

  updateAIPaddles([paddle], { x: 400, y: 200, vx: 1 }, 0.1);
  assert.equal(paddle.y, 156);

  paddle.aiTargetY = 1000;
  for (let tick = 0; tick < 10; tick++) {
    updateAIPaddles([paddle], { x: 400, y: 200, vx: 1 }, 0.1);
  }
  assert.equal(paddle.y, 452);
});

test('LURK alternates between tracking and a readable guard position', () => {
  const lurk = {
    id: 'lurk',
    control: 'ai',
    team: 'right',
    aiDiff: 'lurk',
    aiTimer: 0,
    aiTargetY: 280,
    x: 930,
    y: 176,
    width: 18,
    height: 208
  };
  const ball = { x: 630, y: 200, vx: 1, vy: 0, radius: 9 };

  updateAIPaddles([lurk], ball, 0);
  assert.equal(lurk.bossPhase, 'acecho');
  assert.equal(lurk.aiTargetY, 188);
  assert.equal(lurk.bossThreatActive, true);

  ball.vx = -1;
  updateAIPaddles([lurk], ball, 0);
  ball.vx = 1;
  lurk.aiTimer = 0;
  updateAIPaddles([lurk], ball, 0);

  assert.equal(lurk.bossPhase, 'guardia');
  assert.equal(lurk.aiTargetY, 196);

  ball.vx = -1;
  updateAIPaddles([lurk], ball, 0);
  ball.vx = 1;
  lurk.aiTimer = 0;
  updateAIPaddles([lurk], ball, 0);
  ball.vx = -1;
  updateAIPaddles([lurk], ball, 0);
  ball.vx = 1;
  lurk.aiTimer = 0;
  updateAIPaddles([lurk], ball, 0);

  assert.equal(lurk.bossPhase, 'guardia');
  assert.equal(lurk.aiTargetY, 364);
});

test('ROGER boss targets the predicted ball with a repeatable pattern', () => {
  const roger = {
    id: 'roger',
    control: 'ai',
    team: 'right',
    aiDiff: 'roger',
    aiTimer: 0,
    aiTargetY: 280,
    x: 930,
    y: 220,
    width: 24,
    height: 121
  };
  const ball = { x: 630, y: 200, vx: 1, vy: 0, radius: 9 };

  updateAIPaddles([roger], ball, 0);
  assert.equal(roger.aiTargetY, 210);

  roger.aiTimer = 0;
  updateAIPaddles([roger], ball, 0);
  assert.equal(roger.aiTargetY, 210);
});

test('Rogy companions move within their configured lane', () => {
  const rogy = {
    isRogy: true,
    y: 100,
    height: 40,
    rogyVy: 10,
    rogyMinY: 80,
    rogyMaxY: 200,
    rogyMinSpeed: 20,
    rogyMaxSpeed: 40
  };
  const ordinaryPaddle = { isRogy: false, y: 20 };

  updateRogyPaddles([rogy, ordinaryPaddle], 0.5);

  assert.equal(rogy.y, 105);
  assert.equal(ordinaryPaddle.y, 20);
});

test('ROGER boss ROGYs change to a deterministic, announced movement pattern', () => {
  const rogy = {
    isRogy: true,
    isBossRogy: true,
    y: 100,
    height: 40,
    rogyMinY: 0,
    rogyMaxY: 560,
    rogyBaseSpeed: 100,
    rogyBaseDirection: 1,
    rogyPatternIndex: 0,
    rogyPatternElapsed: 6.9
  };

  updateRogyPaddles([rogy], 0.2);

  assert.equal(rogy.rogyPatternIndex, 1);
  assert.ok(Math.abs(rogy.rogyPatternElapsed - 0.1) < 1e-10);
  assert.equal(rogy.rogyVy, -80);
  assert.equal(rogy.y, 84);
});
