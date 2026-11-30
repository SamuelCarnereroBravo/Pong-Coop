import test from 'node:test';
import assert from 'node:assert/strict';
import { applyMatchStats } from '../frontend/js/game/matchStats.js';

function createProfile(name) {
  const bucket = () => ({ played: 0, wins: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, bestRally: 0 });
  return {
    name,
    unlockedNormal: false,
    unlockedHard: false,
    lurkStatus: 'none',
    lurkUnlocked: false,
    rogerStatus: 'none',
    rogerUnlocked: false,
    modes: {
      '1p': {
        easy: bucket(),
        normal: bucket(),
        hard: bucket(),
        impossible: bucket(),
        roger: bucket()
      },
      '2p_coop': bucket(),
      '2p': bucket(),
      custom: bucket()
    }
  };
}

function runMatch({ difficulty, leftWon, usedDebug = false, debugMode = false, spectator = false }) {
  const profile = createProfile('TESTER');
  const statsDB = { TESTER: profile };
  let ensureCalls = 0;
  const recorded = applyMatchStats({
    statsDB,
    settings: { mode: '1p', difficulty, p1Name: 'TESTER', p1Color: '#00f3ff' },
    matchConfig: {
      mode: '1p',
      difficulty,
      isSpectator: spectator,
      leftScore: leftWon ? 5 : 2,
      rightScore: leftWon ? 2 : 5,
      maxRally: 11
    },
    leftWon,
    usedDebug,
    debugMode,
    ensurePlayerProfile(name) {
      ensureCalls += 1;
      return statsDB[name];
    }
  });
  return { profile, recorded, ensureCalls };
}

test('single-player wins unlock only the next earned difficulty or boss', async (t) => {
  const cases = [
    { difficulty: 'easy', unlocked: 'unlockedNormal' },
    { difficulty: 'normal', unlocked: 'unlockedHard' },
    { difficulty: 'impossible', unlocked: 'lurkUnlocked', status: 'lurkStatus' },
    { difficulty: 'roger', unlocked: 'rogerUnlocked', status: 'rogerStatus' }
  ];

  for (const { difficulty, unlocked, status } of cases) {
    await t.test(`${difficulty} victory updates its bucket and progression`, () => {
      const { profile, recorded, ensureCalls } = runMatch({ difficulty, leftWon: true });

      assert.equal(recorded, true);
      assert.equal(ensureCalls, 1);
      assert.equal(profile.modes['1p'][difficulty].played, 1);
      assert.equal(profile.modes['1p'][difficulty].wins, 1);
      assert.equal(profile.modes['1p'][difficulty].goalsFor, 5);
      assert.equal(profile.modes['1p'][difficulty].goalsAgainst, 2);
      assert.equal(profile.modes['1p'][difficulty].bestRally, 11);
      assert.equal(profile[unlocked], true);
      if (status) assert.equal(profile[status], 'legit');
    });
  }
});

test('single-player losses record results but grant no progression', () => {
  const { profile, recorded } = runMatch({ difficulty: 'easy', leftWon: false });

  assert.equal(recorded, true);
  assert.deepEqual(profile.modes['1p'].easy, {
    played: 1,
    wins: 0,
    losses: 1,
    goalsFor: 2,
    goalsAgainst: 5,
    bestRally: 11
  });
  assert.equal(profile.unlockedNormal, false);
  assert.equal(profile.unlockedHard, false);
});

test('debugged and spectator matches do not create or change single-player stats', () => {
  for (const options of [
    { difficulty: 'easy', leftWon: true, usedDebug: true },
    { difficulty: 'normal', leftWon: true, debugMode: true },
    { difficulty: 'roger', leftWon: true, spectator: true }
  ]) {
    const { profile, recorded, ensureCalls } = runMatch(options);

    assert.equal(recorded, false);
    assert.equal(ensureCalls, 0);
    assert.equal(profile.modes['1p'][options.difficulty].played, 0);
    assert.equal(profile.unlockedNormal, false);
    assert.equal(profile.unlockedHard, false);
    assert.equal(profile.lurkUnlocked, false);
    assert.equal(profile.rogerUnlocked, false);
  }
});
