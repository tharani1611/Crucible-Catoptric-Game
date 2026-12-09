/* ==========================================================================
   CRUCIBLE CATOPTRIC — Player State & Score/Star Rating Calculator
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;

  class Player {
    constructor() {
      this.reset(3);
    }

    reset(maxLives = 3) {
      this.maxLives = maxLives;
      this.lives = maxLives;
      this.moves = 0;
      this.elapsedTime = 0;
      this.selectedObjectIndex = 0;
      this.slagContactTime = 0;
      this.slagGraceCooldown = 0;
    }

    calculateScoreAndStars(lvl) {
      const elapsed = Math.max(0, this.elapsedTime);
      const moves = Math.max(1, this.moves);
      const lives = Math.max(0, this.lives);

      const baseScore = lvl.id * 1000;
      const timeBonus = Math.max(0, Math.round((lvl.parTime * 2.5 - elapsed) * 18));
      const efficiencyRatio = Math.min(1.0, lvl.parMoves / moves);
      const efficiencyBonus = Math.round(efficiencyRatio * 1000);
      const livesBonus = lives * 400;
      const score = baseScore + timeBonus + efficiencyBonus + livesBonus;

      let stars = 1;
      if (lives === lvl.maxLives && moves <= lvl.parMoves + 3 && elapsed <= lvl.parTime * 1.8) {
        stars = 3;
      } else if (lives >= Math.max(1, lvl.maxLives - 1) && moves <= lvl.parMoves + 8) {
        stars = 2;
      }

      return { score, stars, baseScore, timeBonus, efficiencyBonus, livesBonus };
    }
  }

  NS.Player = Player;
})();
