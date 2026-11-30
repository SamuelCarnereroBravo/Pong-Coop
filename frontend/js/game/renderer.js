export function normalizeRemoteSnapshot(snapshot) {
  return {
    paddles: snapshot.paddles.map((paddle) => ({
      ...paddle,
      hasLurkSkin: Boolean(paddle.hasLurkSkin),
      hasRogerSkin: Boolean(paddle.hasRogerSkin),
      isLurk: Boolean(paddle.isLurk),
      isRoger: Boolean(paddle.isRoger),
      isRogy: Boolean(paddle.isRogy),
      hitGlow: paddle.hitGlow || 0,
      aiLapse: Boolean(paddle.aiLapse)
    })),
    ball: { ...snapshot.ball, trail: snapshot.ball.trail.map((point) => ({ ...point })) }
  };
}
