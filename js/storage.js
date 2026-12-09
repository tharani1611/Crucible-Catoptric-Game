/* ==========================================================================
   CRUCIBLE CATOPTRIC — LocalStorage Persistence & Validation Manager
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;
  const { clamp } = NS.math;

  class StorageManager {
    constructor(storageKey = 'crucible_catoptric_save_v1') {
      this.storageKey = storageKey;
      this.memoryFallback = null;
      this.data = this.load();
    }

    getDefaultData() {
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      return {
        unlockedLevel: 1,
        completedLevels: {}, // { "1": { stars: 3, bestScore: 2800, bestTime: 12.4 } }
        settings: {
          sound: true,
          music: true,
          effects: !prefersReduced,
          guides: true,
          reducedMotion: prefersReduced
        }
      };
    }

    sanitizeCompletedLevels(rawCompleted) {
      const clean = {};
      if (!rawCompleted || typeof rawCompleted !== 'object') return clean;
      for (const [key, rec] of Object.entries(rawCompleted)) {
        const levelNum = Number(key);
        if (!Number.isInteger(levelNum) || levelNum < 1 || levelNum > 5 || !rec || typeof rec !== 'object') {
          continue;
        }
        const stars = clamp(Math.round(Number(rec.stars) || 0), 1, 3);
        const bestScore = Math.max(0, Math.round(Number(rec.bestScore) || 0));
        const bestTime = Math.max(0, Number(rec.bestTime) || 0);
        clean[String(levelNum)] = { stars, bestScore, bestTime };
      }
      return clean;
    }

    load() {
      try {
        const raw = window.localStorage.getItem(this.storageKey);
        if (!raw) return this.getDefaultData();
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return this.getDefaultData();
        const def = this.getDefaultData();
        const s = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
        return {
          unlockedLevel: clamp(Math.floor(Number(parsed.unlockedLevel)) || 1, 1, 5),
          completedLevels: this.sanitizeCompletedLevels(parsed.completedLevels),
          settings: {
            sound: s.sound !== undefined ? Boolean(s.sound) : def.settings.sound,
            music: s.music !== undefined ? Boolean(s.music) : def.settings.music,
            effects: s.effects !== undefined ? Boolean(s.effects) : def.settings.effects,
            guides: s.guides !== undefined ? Boolean(s.guides) : def.settings.guides,
            reducedMotion: s.reducedMotion !== undefined ? Boolean(s.reducedMotion) : def.settings.reducedMotion
          }
        };
      } catch (_err) {
        return this.memoryFallback || this.getDefaultData();
      }
    }

    save() {
      this.memoryFallback = this.data;
      try {
        window.localStorage.setItem(this.storageKey, JSON.stringify(this.data));
      } catch (_err) {
        // Fallback already stored in memory if browser blocks localStorage
      }
    }

    recordLevelWin(levelId, score, timeSec, stars, totalLevels) {
      const key = String(levelId);
      const prev = this.data.completedLevels[key];
      const safeScore = Math.max(0, Math.round(score));
      const safeTime = Math.max(0, timeSec);
      const safeStars = clamp(Math.round(stars), 1, 3);

      const isNewBestScore = !prev || safeScore > prev.bestScore;
      const isNewBestTime = !prev || safeTime < prev.bestTime;

      this.data.completedLevels[key] = {
        stars: prev ? Math.max(prev.stars, safeStars) : safeStars,
        bestScore: prev ? Math.max(prev.bestScore, safeScore) : safeScore,
        bestTime: prev ? Math.min(prev.bestTime, safeTime) : safeTime
      };
      if (levelId + 1 <= totalLevels && levelId + 1 > this.data.unlockedLevel) {
        this.data.unlockedLevel = levelId + 1;
      }
      this.save();
      return { isNewBestScore, isNewBestTime };
    }

    isLevelUnlocked(levelId) {
      return levelId <= this.data.unlockedLevel;
    }

    getLevelRecord(levelId) {
      return this.data.completedLevels[String(levelId)] || null;
    }

    getTotalStars() {
      return Object.values(this.data.completedLevels).reduce((sum, rec) => sum + (rec.stars || 0), 0);
    }

    getSettings() {
      return this.data.settings;
    }

    updateSetting(key, val) {
      this.data.settings[key] = Boolean(val);
      this.save();
    }

    resetProgress() {
      const currentSettings = { ...this.data.settings };
      this.data = this.getDefaultData();
      this.data.settings = currentSettings;
      this.save();
    }
  }

  NS.StorageManager = StorageManager;
})();
