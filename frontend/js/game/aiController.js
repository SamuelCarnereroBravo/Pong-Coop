import {
  AI_PADDLE_SPEED,
  AI_PROFILES,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  ROGER_BOSS_PATTERNS,
  ROGER_BOSS_PATTERN_DURATION
} from '../../../shared/game/constants.js';

export function predictBallYAtX(ball, targetX, maxBounces) {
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
    }

    simY += simVy * tWall;
    simVy = -simVy;
    remainingT -= tWall;
    bounces++;
  }

  return Math.max(minY, Math.min(maxY, simY));
}

function updateBossPhase(bot, ball, profile) {
  const incoming = (bot.team === 'right' && ball.vx > 0) || (bot.team === 'left' && ball.vx < 0);

  if (incoming && !bot.bossWasIncoming) {
    bot.bossExchangeCount = (bot.bossExchangeCount || 0) + 1;
    if (bot.aiDiff === 'lurk') {
      bot.bossPhase = bot.bossExchangeCount % 2 === 1 ? 'acecho' : 'guardia';
    }
  }
  bot.bossWasIncoming = incoming;
  bot.bossThreatActive = bot.aiDiff === 'lurk' && incoming && bot.x - ball.x <= 300;

  if (!incoming) return LOGICAL_HEIGHT / 2;

  const predictedY = predictBallYAtX(ball, bot.x + bot.width / 2, profile.maxPredictedBounces);
  if (bot.aiDiff === 'lurk') {
    if (bot.bossPhase === 'guardia' && bot.x - ball.x > 220) {
      const guardIndex = Math.floor(bot.bossExchangeCount / 2) - 1;
      return LOGICAL_HEIGHT * (guardIndex % 2 === 1 ? 0.65 : 0.35);
    }
    return predictedY + (bot.bossExchangeCount % 2 === 0 ? 12 : -12);
  }

  return predictedY + (bot.bossExchangeCount % 2 === 0 ? -10 : 10);
}

export function updateAIPaddles(activePaddles, ball, dt) {
  const aiPaddles = activePaddles.filter((paddle) => paddle.control === 'ai');
  if (aiPaddles.length === 0) return;

  ['left', 'right'].forEach((teamSide) => {
    const teamBots = aiPaddles.filter((paddle) => paddle.team === teamSide);
    if (teamBots.length === 0) return;

    const ballHeadingToTeam = (teamSide === 'right' && ball.vx > 0) || (teamSide === 'left' && ball.vx < 0);
    let primaryBotId = teamBots[0].id;

    if (teamBots.length > 1 && ballHeadingToTeam) {
      let bestScore = Infinity;
      teamBots.forEach((bot) => {
        const profile = AI_PROFILES[bot.aiDiff] || AI_PROFILES.normal;
        const predictedY = predictBallYAtX(ball, bot.x + bot.width / 2, profile.maxPredictedBounces);
        const distanceY = Math.abs((bot.y + bot.height / 2) - predictedY);
        const distanceX = Math.abs(bot.x - ball.x) * 0.22;
        const score = distanceY + distanceX;
        if (score < bestScore) {
          bestScore = score;
          primaryBotId = bot.id;
        }
      });
    }

    teamBots.forEach((bot) => {
      const profile = AI_PROFILES[bot.aiDiff] || AI_PROFILES.normal;
      const isBossAI = bot.aiDiff === 'lurk' || bot.aiDiff === 'roger';
      bot.aiTimer -= dt;

      let bossTargetY;
      if (isBossAI) {
        bossTargetY = updateBossPhase(bot, ball, profile);
        bot.aiLapse = false;
      }

      if (bot.aiTimer <= 0) {
        bot.aiTimer = isBossAI
          ? profile.reactionInterval
          : profile.reactionInterval * (0.85 + Math.random() * 0.3);

        const distFromCenter = teamSide === 'right'
          ? (ball.x - (LOGICAL_WIDTH - profile.trackThresholdX))
          : (profile.trackThresholdX - ball.x);
        const shouldTrack = ballHeadingToTeam && distFromCenter >= 0;

        if (isBossAI) {
          bot.aiTargetY = bossTargetY;
          bot.aiLapse = false;
        } else if (shouldTrack) {
          const isPrimary = bot.id === primaryBotId;
          const coordinationStrength = teamBots.length > 1 ? profile.coordination : 1;

          if (isPrimary || Math.random() > coordinationStrength) {
            const predictedY = profile.predictBounces
              ? predictBallYAtX(ball, bot.x + bot.width / 2, profile.maxPredictedBounces)
              : ball.y;
            const randomError = (Math.random() * 2 - 1) * profile.errorRange;
            const cornerBias = (Math.random() < 0.5 ? -1 : 1) * profile.cornerAimOffset;
            bot.aiTargetY = predictedY + randomError + cornerBias;
            bot.aiLapse = false;
          } else {
            const zoneCount = teamBots.length;
            const zoneHeight = LOGICAL_HEIGHT / zoneCount;
            const laneCenter = zoneHeight * (bot.slotIndex + 0.5);
            const counterBallY = ball.y < LOGICAL_HEIGHT / 2 ? LOGICAL_HEIGHT * 0.72 : LOGICAL_HEIGHT * 0.28;
            bot.aiTargetY = laneCenter * 0.6 + counterBallY * 0.4;
            bot.aiLapse = true;
          }
        } else {
          const zoneHeight = LOGICAL_HEIGHT / bot.teamSize;
          bot.aiTargetY = zoneHeight * (bot.slotIndex + 0.5);
          bot.aiLapse = false;
        }
      }

      const center = bot.y + bot.height / 2;
      const diffY = bot.aiTargetY - center;
      if (Math.abs(diffY) > 7) {
        const botSpeed = AI_PADDLE_SPEED * (profile.speedMult || 1.0);
        const moveStep = Math.sign(diffY) * botSpeed * dt;
        bot.y = Math.abs(moveStep) > Math.abs(diffY)
          ? bot.aiTargetY - bot.height / 2
          : bot.y + moveStep;
      }
      bot.y = Math.max(8, Math.min(LOGICAL_HEIGHT - bot.height - 8, bot.y));
    });
  });
}

export function updateRogyPaddles(activePaddles, dt) {
  activePaddles.forEach((paddle) => {
    if (!paddle.isRogy) return;

    if (paddle.isBossRogy) {
      paddle.rogyPatternElapsed += dt;
      while (paddle.rogyPatternElapsed >= ROGER_BOSS_PATTERN_DURATION) {
        paddle.rogyPatternElapsed -= ROGER_BOSS_PATTERN_DURATION;
        paddle.rogyPatternIndex = (paddle.rogyPatternIndex + 1) % ROGER_BOSS_PATTERNS.length;
      }

      const pattern = ROGER_BOSS_PATTERNS[paddle.rogyPatternIndex];
      const direction = paddle.rogyBaseDirection * pattern.directionMultiplier;
      paddle.rogyVy = direction * paddle.rogyBaseSpeed * pattern.speedMultiplier;
      paddle.y += paddle.rogyVy * dt;
      if (paddle.y <= paddle.rogyMinY) {
        paddle.y = paddle.rogyMinY;
        paddle.rogyBaseDirection = pattern.directionMultiplier;
      } else if (paddle.y + paddle.height >= paddle.rogyMaxY) {
        paddle.y = paddle.rogyMaxY - paddle.height;
        paddle.rogyBaseDirection = -pattern.directionMultiplier;
      }
      return;
    }

    paddle.y += paddle.rogyVy * dt;
    if (paddle.y <= paddle.rogyMinY) {
      paddle.y = paddle.rogyMinY;
      paddle.rogyVy = paddle.rogyMinSpeed + Math.random() * (paddle.rogyMaxSpeed - paddle.rogyMinSpeed);
    } else if (paddle.y + paddle.height >= paddle.rogyMaxY) {
      paddle.y = paddle.rogyMaxY - paddle.height;
      paddle.rogyVy = -(paddle.rogyMinSpeed + Math.random() * (paddle.rogyMaxSpeed - paddle.rogyMinSpeed));
    }
  });
}
