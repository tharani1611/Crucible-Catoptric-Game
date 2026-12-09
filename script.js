/* ==========================================================================
   CRUCIBLE CATOPTRIC — Application Bootstrap Entry Point
   Pure Vanilla JavaScript (Zero External Dependencies)
   ========================================================================== */

(() => {
  'use strict';

  window.addEventListener('DOMContentLoaded', () => {
    const { Game } = window.CrucibleCatoptric;
    window.crucibleGame = new Game();
  });
})();
