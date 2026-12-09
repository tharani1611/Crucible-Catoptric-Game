(() => {
  'use strict';

  const { test, assert } = window.CrucibleTestHarness;
  const { StorageManager, Player } = window.CrucibleCatoptric;

  test('storage: sanitizes corrupted localStorage records safely', () => {
    const testKey = 'crucible_catoptric_unit_test_tmp';
    window.localStorage.setItem(testKey, JSON.stringify({
      unlockedLevel: 99,
      completedLevels: {
        '1': { stars: 9, bestScore: -50, bestTime: 12.5 },
        badKey: { stars: 2 }
      },
      settings: { sound: false }
    }));

    const sm = new StorageManager(testKey);
    assert(sm.data.unlockedLevel === 5, 'unlockedLevel clamped to 5');
    assert(sm.getLevelRecord(1).stars === 3, 'stars clamped to 3');
    assert(sm.getLevelRecord(1).bestScore === 0, 'negative bestScore clamped to 0');
    assert(!sm.data.completedLevels.badKey, 'invalid level keys dropped');
    assert(sm.getSettings().sound === false, 'persisted sound setting kept');

    window.localStorage.removeItem(testKey);
  });

  test('storage: recordLevelWin detects personal bests and resetProgress keeps settings', () => {
    const testKey = 'crucible_catoptric_unit_test_tmp2';
    window.localStorage.removeItem(testKey);

    const sm = new StorageManager(testKey);
    sm.updateSetting('guides', false);
    const first = sm.recordLevelWin(1, 2500, 14.0, 2, 5);
    assert(first.isNewBestScore && first.isNewBestTime, 'first win is new best');
    assert(sm.isLevelUnlocked(2), 'level 2 unlocked');

    const second = sm.recordLevelWin(1, 2000, 18.0, 1, 5);
    assert(!second.isNewBestScore && !second.isNewBestTime, 'slower/lower score is not new best');
    assert(sm.getLevelRecord(1).stars === 2, 'keeps highest stars');

    sm.resetProgress();
    assert(sm.data.unlockedLevel === 1, 'progress reset to level 1');
    assert(sm.getSettings().guides === false, 'settings preserved after reset');

    window.localStorage.removeItem(testKey);
  });

  test('player: calculateScoreAndStars awards 3 stars within par and 1-2 stars on extra moves/damage', () => {
    const p = new Player();
    const meta = { id: 1, maxLives: 3, parMoves: 2, parTime: 15 };

    p.reset(3);
    p.moves = 2;
    p.elapsedTime = 10;
    const res3 = p.calculateScoreAndStars(meta);
    assert(res3.stars === 3, 'perfect par run gets 3 stars');
    assert(res3.efficiencyBonus === 1000, 'par moves yields full efficiency bonus');

    p.lives = 2;
    p.moves = 6;
    const res2 = p.calculateScoreAndStars(meta);
    assert(res2.stars === 2, '1 lost life within move cap gets 2 stars');

    p.lives = 1;
    p.moves = 15;
    const res1 = p.calculateScoreAndStars(meta);
    assert(res1.stars === 1, 'heavy damage/moves gets 1 star');
  });
})();
