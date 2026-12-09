/* ==========================================================================
   CRUCIBLE CATOPTRIC — Shared Constants & Game States
   ========================================================================== */

(() => {
  'use strict';

  const NS = (window.CrucibleCatoptric = window.CrucibleCatoptric || {});

  NS.LOGICAL_WIDTH = 1280;
  NS.LOGICAL_HEIGHT = 720;
  NS.DEG_TO_RAD = Math.PI / 180;

  NS.GAME_STATES = Object.freeze({
    MENU: 'MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    HOW_TO_PLAY: 'HOW_TO_PLAY',
    SETTINGS: 'SETTINGS',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    FINAL_VICTORY: 'FINAL_VICTORY'
  });

  NS.GLITTER_PALETTE = [
    '#ffe97d',
    '#38f2ff',
    '#ff7b29',
    '#ff6be0',
    '#38f7ab',
    '#fff8dc'
  ];
})();
