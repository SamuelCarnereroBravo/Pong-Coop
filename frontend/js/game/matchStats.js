export function applyMatchStats({
  statsDB,
  settings,
  matchConfig,
  leftWon,
  usedDebug,
  debugMode,
  ensurePlayerProfile
}) {
  if (usedDebug || debugMode || matchConfig.isSpectator) return false;

  const updateBucket = (bucket, didWin, goalsFor, goalsAgainst) => {
    bucket.played += 1;
    if (didWin) bucket.wins += 1;
    else bucket.losses += 1;
    bucket.goalsFor += goalsFor;
    bucket.goalsAgainst += goalsAgainst;
    if (matchConfig.maxRally > bucket.bestRally) {
      bucket.bestRally = matchConfig.maxRally;
    }
  };

  const p1Prof = ensurePlayerProfile(settings.p1Name, settings.p1Color);

  if (matchConfig.mode === '1p') {
    const sub = matchConfig.difficulty;
    updateBucket(p1Prof.modes['1p'][sub], leftWon, matchConfig.leftScore, matchConfig.rightScore);

    if (leftWon) {
      if (sub === 'easy') {
        p1Prof.unlockedNormal = true;
      } else if (sub === 'normal') {
        p1Prof.unlockedHard = true;
      } else if (sub === 'impossible') {
        p1Prof.lurkStatus = 'legit';
        p1Prof.lurkUnlocked = true;
      } else if (sub === 'roger') {
        p1Prof.rogerStatus = 'legit';
        p1Prof.rogerUnlocked = true;
      }
    }
  } else if (matchConfig.mode === '2p_coop') {
    const p2Prof = ensurePlayerProfile(settings.p2Name, settings.p2Color);
    updateBucket(p1Prof.modes['2p_coop'], leftWon, matchConfig.leftScore, matchConfig.rightScore);
    updateBucket(p2Prof.modes['2p_coop'], leftWon, matchConfig.leftScore, matchConfig.rightScore);

    if (leftWon) {
      if (matchConfig.difficulty === 'easy') {
        p1Prof.unlockedNormal = true;
        p2Prof.unlockedNormal = true;
      } else if (matchConfig.difficulty === 'normal') {
        p1Prof.unlockedHard = true;
        p2Prof.unlockedHard = true;
      }
    }
  } else if (matchConfig.mode === '2p') {
    const p2Prof = ensurePlayerProfile(settings.p2Name, settings.p2Color);
    updateBucket(p1Prof.modes['2p'], leftWon, matchConfig.leftScore, matchConfig.rightScore);
    updateBucket(p2Prof.modes['2p'], !leftWon, matchConfig.rightScore, matchConfig.leftScore);
  } else if (matchConfig.mode === 'custom') {
    const p1SlotLeft = settings.customMatch.leftTeam.some((slot) => slot.type === 'p1');
    const p1SlotRight = settings.customMatch.rightTeam.some((slot) => slot.type === 'p1');
    if (p1SlotLeft || p1SlotRight) {
      const p1Won = p1SlotLeft ? leftWon : !leftWon;
      const goalsFor = p1SlotLeft ? matchConfig.leftScore : matchConfig.rightScore;
      const goalsAgainst = p1SlotLeft ? matchConfig.rightScore : matchConfig.leftScore;
      updateBucket(p1Prof.modes.custom, p1Won, goalsFor, goalsAgainst);
    }

    const p2SlotLeft = settings.customMatch.leftTeam.some((slot) => slot.type === 'p2');
    const p2SlotRight = settings.customMatch.rightTeam.some((slot) => slot.type === 'p2');
    if (p2SlotLeft || p2SlotRight) {
      const p2Prof = ensurePlayerProfile(settings.p2Name, settings.p2Color);
      const p2Won = p2SlotLeft ? leftWon : !leftWon;
      const goalsFor = p2SlotLeft ? matchConfig.leftScore : matchConfig.rightScore;
      const goalsAgainst = p2SlotLeft ? matchConfig.rightScore : matchConfig.leftScore;
      updateBucket(p2Prof.modes.custom, p2Won, goalsFor, goalsAgainst);
    }
  }

  return true;
}
