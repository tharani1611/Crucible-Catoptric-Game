/* ==========================================================================
   CRUCIBLE CATOPTRIC — Screen, Modal, Telemetry & HUD UI Manager
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;
  const { GAME_STATES } = NS;
  const { formatTime, clamp } = NS.math;

  class UIManager {
    constructor(storage, audio, levelManager) {
      this.storage = storage;
      this.audio = audio;
      this.levelManager = levelManager;

      this.screens = {
        [GAME_STATES.MENU]: document.getElementById('screen-menu'),
        [GAME_STATES.LEVEL_SELECT]: document.getElementById('screen-level-select'),
        [GAME_STATES.HOW_TO_PLAY]: document.getElementById('screen-how-to-play'),
        [GAME_STATES.SETTINGS]: document.getElementById('screen-settings'),
        [GAME_STATES.PLAYING]: document.getElementById('screen-game')
      };

      this.overlays = {
        [GAME_STATES.PAUSED]: document.getElementById('overlay-pause'),
        [GAME_STATES.LEVEL_COMPLETE]: document.getElementById('overlay-complete'),
        [GAME_STATES.GAME_OVER]: document.getElementById('overlay-gameover'),
        [GAME_STATES.FINAL_VICTORY]: document.getElementById('overlay-victory')
      };

      // HUD elements
      this.hudLevelNum = document.getElementById('hud-level-num');
      this.hudLevelName = document.getElementById('hud-level-name');
      this.hudLevelDiff = document.getElementById('hud-level-diff');
      this.hudEnergyPct = document.getElementById('hud-energy-pct');
      this.hudEnergyBar = document.getElementById('hud-energy-bar');
      this.hudReceiversCount = document.getElementById('hud-receivers-count');
      this.hudTime = document.getElementById('hud-time');
      this.hudMoves = document.getElementById('hud-moves');
      this.hudPar = document.getElementById('hud-par');
      this.hudParBox = this.hudPar ? this.hudPar.closest('.hud-par-box') : null;
      this.hudLives = document.getElementById('hud-lives');
      this.hudStatusStrip = document.getElementById('hud-status-strip');
      this.hudStatusText = document.getElementById('hud-status-text');
      this.hudSelectedChip = document.getElementById('hud-selected-chip');
      this.hudMuteBtn = document.getElementById('btn-hud-mute');
      this.hudMuteLabel = document.getElementById('hud-mute-label');

      this.focusedButtonIndex = 0;
      this.lastTriggerEl = null;
    }

    showState(state) {
      const isGameOverlay = Boolean(this.overlays[state]);

      for (const [key, el] of Object.entries(this.screens)) {
        const shouldShow = key === state || (isGameOverlay && key === GAME_STATES.PLAYING);
        if (shouldShow) {
          el.hidden = false;
          el.setAttribute('aria-hidden', String(isGameOverlay && key === GAME_STATES.PLAYING));
          requestAnimationFrame(() => el.classList.add('screen-active'));
        } else {
          el.classList.remove('screen-active');
          el.hidden = true;
          el.setAttribute('aria-hidden', 'true');
        }
      }

      for (const [key, el] of Object.entries(this.overlays)) {
        el.hidden = key !== state;
      }

      if (state === GAME_STATES.MENU) {
        this.refreshMenuTelemetry();
      } else if (state === GAME_STATES.LEVEL_SELECT) {
        this.renderLevelSelect();
      } else if (state === GAME_STATES.SETTINGS) {
        this.refreshSettingsUI();
      }

      this.applyAccessibilityClasses();
      this.focusedButtonIndex = 0;
      if (state !== GAME_STATES.PLAYING) {
        this.updateButtonFocusVisuals(state);
      } else {
        document.querySelectorAll('.is-focused').forEach((el) => el.classList.remove('is-focused'));
      }
    }

    applyAccessibilityClasses() {
      const s = this.storage.getSettings();
      document.body.classList.toggle('reduced-motion', Boolean(s.reducedMotion));
    }

    refreshMenuTelemetry() {
      const unlocked = this.storage.data.unlockedLevel;
      const total = this.levelManager.getCount();
      const stars = this.storage.getTotalStars();
      document.getElementById('menu-progress-text').textContent = `${unlocked} / ${total} UNLOCKED`;
      document.getElementById('menu-stars-text').textContent = `${stars} / ${total * 3} ★`;
      document.getElementById('play-level-tag').textContent = `LVL ${unlocked}`;
    }

    renderLevelSelect(onSelectLevel) {
      const grid = document.getElementById('level-grid');
      if (onSelectLevel) this.onSelectLevelCallback = onSelectLevel;
      grid.innerHTML = '';

      for (let i = 0; i < this.levelManager.getCount(); i++) {
        const meta = this.levelManager.getLevelMeta(i);
        const unlocked = this.storage.isLevelUnlocked(meta.id);
        const rec = this.storage.getLevelRecord(meta.id);

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'level-card' +
          (!unlocked ? ' is-locked' : '') +
          (rec ? ' is-completed' : '');
        card.disabled = !unlocked;
        card.setAttribute('data-level-index', String(i));

        const starsCount = rec ? rec.stars : 0;
        const starsHtml = [1, 2, 3].map((n) =>
          `<span class="${n <= starsCount ? 'lit' : ''}">★</span>`
        ).join('');

        const statusBadge = !unlocked
          ? '<span class="card-status-badge status-locked">&#128274; LOCKED</span>'
          : (rec
            ? '<span class="card-status-badge status-done">&#10003; COMPLETED</span>'
            : '<span class="card-status-badge status-unlocked">AVAILABLE</span>');

        const recordsHtml = rec
          ? `<div class="card-records"><span>BEST: ${rec.bestScore}</span><span>TIME: ${formatTime(rec.bestTime)}</span></div>`
          : `<div class="card-records"><span>${unlocked ? `PAR: ${meta.parMoves} MOVES · ${formatTime(meta.parTime)}` : 'COMPLETE PREVIOUS LEVEL'}</span></div>`;

        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-num-tag">LEVEL ${meta.id}</span>
            <span class="diff-pill ${meta.diffClass}">${meta.difficulty}</span>
          </div>
          <div>
            <div class="level-card-name">${meta.name}</div>
            <p class="level-card-desc">${meta.description}</p>
          </div>
          ${recordsHtml}
          <div class="level-card-footer">
            <div class="card-stars">${starsHtml}</div>
            ${statusBadge}
          </div>
        `;

        if (unlocked && this.onSelectLevelCallback) {
          card.addEventListener('click', () => {
            this.audio.playClick();
            this.onSelectLevelCallback(i);
          });
        }

        grid.appendChild(card);
      }
    }

    refreshSettingsUI() {
      const s = this.storage.getSettings();
      this.applyToggleVisual('toggle-sound', s.sound);
      this.applyToggleVisual('toggle-music', s.music);
      this.applyToggleVisual('toggle-effects', s.effects);
      if (document.getElementById('toggle-guides')) {
        this.applyToggleVisual('toggle-guides', s.guides);
      }
      if (document.getElementById('toggle-reduced-motion')) {
        this.applyToggleVisual('toggle-reduced-motion', s.reducedMotion);
      }
      document.getElementById('btn-reset-progress').hidden = false;
      document.getElementById('reset-confirm-group').hidden = true;
      document.getElementById('settings-feedback').textContent = '';
    }

    applyToggleVisual(id, isOn) {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.toggle('is-on', isOn);
      el.setAttribute('aria-checked', String(isOn));
      const lbl = el.querySelector('.toggle-label');
      if (lbl) lbl.textContent = isOn ? 'ON' : 'OFF';
    }

    initHUDForLevel(level, player) {
      this.hudLevelNum.textContent = `LEVEL ${level.id}`;
      this.hudLevelName.textContent = level.name;
      this.hudLevelDiff.textContent = `DIFFICULTY: ${level.difficulty.toUpperCase()}`;
      if (this.hudPar) {
        this.hudPar.textContent = `${level.parMoves} / ${formatTime(level.parTime)}`;
      }
      document.getElementById('pause-level-label').textContent = `LEVEL ${level.id} — ${level.name}`;
      this.setStatusMessage(level.hint, 'normal');
      this.updateMuteButton();
      this.updateHUD(level, player, 0, 0);
    }

    updateMuteButton() {
      if (!this.hudMuteBtn) return;
      const soundOn = this.storage.getSettings().sound;
      const musicOn = this.storage.getSettings().music;
      const anyAudio = soundOn || musicOn;
      this.hudMuteBtn.classList.toggle('is-muted', !anyAudio);
      this.hudMuteBtn.setAttribute('aria-pressed', String(!anyAudio));
      if (this.hudMuteLabel) {
        this.hudMuteLabel.textContent = anyAudio ? 'AUDIO' : 'MUTED';
      }
    }

    updateSelectedChip(obj) {
      if (!this.hudSelectedChip) return;
      if (!obj) {
        this.hudSelectedChip.textContent = 'SEL: NONE';
        return;
      }
      if (typeof obj.rotation === 'number') {
        const flags = [];
        if (obj.isSplitter) flags.push('SPLIT');
        if (obj.switchLocked) flags.push('LOCK');
        if (!obj.active) flags.push('OFFLINE');
        if (obj.coupledTargets && obj.coupledTargets.length) flags.push('GEAR');
        const suffix = flags.length ? ` [${flags.join('/')}]` : '';
        this.hudSelectedChip.textContent = `SEL: ${obj.id} · ${obj.rotation}°${suffix}`;
      } else {
        const state = obj.timedDuration > 0 && obj.isOn
          ? `${obj.timeRemaining.toFixed(1)}s`
          : (obj.isOn ? 'ON' : 'OFF');
        this.hudSelectedChip.textContent = `SEL: ${obj.label} · ${state}`;
      }
    }

    updateHUD(level, player, energyPct, litCount) {
      this.hudEnergyPct.textContent = `${energyPct}%`;
      this.hudEnergyBar.style.width = `${energyPct}%`;
      this.hudReceiversCount.textContent = `RECEIVERS: ${litCount} / ${level.receivers.length}`;
      this.hudTime.textContent = formatTime(player.elapsedTime);
      this.hudMoves.textContent = String(player.moves);
      if (this.hudParBox) {
        this.hudParBox.classList.toggle('is-over-par', player.moves > level.parMoves);
      }

      if (this.hudLives.childElementCount !== player.maxLives) {
        this.hudLives.innerHTML = '';
        for (let i = 0; i < player.maxLives; i++) {
          const pip = document.createElement('span');
          pip.className = 'life-pip';
          this.hudLives.appendChild(pip);
        }
      }
      const pips = this.hudLives.children;
      for (let i = 0; i < pips.length; i++) {
        pips[i].classList.toggle('lost', i >= player.lives);
      }
    }

    setStatusMessage(msg, tone = 'normal') {
      this.hudStatusText.textContent = msg;
      this.hudStatusStrip.classList.toggle('is-warning', tone === 'warning');
      this.hudStatusStrip.classList.toggle('is-success', tone === 'success');
    }

    showLevelComplete(stars, timeSec, score, moves, hasNext, parInfo = null, isNewRecord = false) {
      document.getElementById('complete-energy').textContent = '100%';
      document.getElementById('complete-time').textContent = formatTime(timeSec);
      document.getElementById('complete-score').textContent = String(score);
      document.getElementById('complete-moves').textContent = String(moves);

      const recBadge = document.getElementById('complete-record-badge');
      if (recBadge) recBadge.hidden = !isNewRecord;

      const parNote = document.getElementById('complete-par-note');
      if (parNote && parInfo) {
        parNote.textContent = `PAR TARGET: ${parInfo.parMoves} MOVES \u2022 ${formatTime(parInfo.parTime)}`;
      }

      const starEls = document.querySelectorAll('#complete-stars .star');
      starEls.forEach((el, idx) => {
        el.classList.toggle('earned', idx < stars);
      });

      const nextBtn = document.getElementById('btn-complete-next');
      nextBtn.hidden = !hasNext;
    }

    showFinalVictory(stars, timeSec, score, isNewRecord = false) {
      document.getElementById('victory-time').textContent = formatTime(timeSec);
      document.getElementById('victory-score').textContent = String(score);
      document.getElementById('victory-total-stars').textContent = `${this.storage.getTotalStars()} / ${this.levelManager.getCount() * 3}`;

      const recBadge = document.getElementById('victory-record-badge');
      if (recBadge) recBadge.hidden = !isNewRecord;

      const starEls = document.querySelectorAll('#victory-stars .star');
      starEls.forEach((el, idx) => {
        el.classList.toggle('earned', idx < stars);
      });
    }

    getNavigableButtons(state) {
      const root = this.overlays[state] || this.screens[state];
      if (!root) return [];
      return Array.from(root.querySelectorAll('button:not([disabled]):not([hidden])'))
        .filter((btn) => btn.offsetParent !== null);
    }

    moveMenuFocus(state, dir) {
      const btns = this.getNavigableButtons(state);
      if (btns.length === 0) return;
      this.focusedButtonIndex = (this.focusedButtonIndex + dir + btns.length) % btns.length;
      this.updateButtonFocusVisuals(state);
    }

    syncFocusFromElement(state, targetEl) {
      const btns = this.getNavigableButtons(state);
      const idx = btns.indexOf(targetEl);
      if (idx !== -1) {
        this.focusedButtonIndex = idx;
        document.querySelectorAll('.is-focused').forEach((el) => el.classList.remove('is-focused'));
        btns[idx].classList.add('is-focused');
      }
    }

    updateButtonFocusVisuals(state) {
      document.querySelectorAll('.is-focused').forEach((el) => el.classList.remove('is-focused'));
      const btns = this.getNavigableButtons(state);
      if (btns.length === 0) return;
      const idx = clamp(this.focusedButtonIndex, 0, btns.length - 1);
      btns[idx].classList.add('is-focused');
      btns[idx].focus({ preventScroll: true });
    }

    activateFocusedButton(state) {
      const btns = this.getNavigableButtons(state);
      if (btns.length === 0) return false;
      const idx = clamp(this.focusedButtonIndex, 0, btns.length - 1);
      btns[idx].click();
      return true;
    }
  }

  NS.UIManager = UIManager;
})();
