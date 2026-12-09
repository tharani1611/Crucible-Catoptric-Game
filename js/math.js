/* ==========================================================================
   CRUCIBLE CATOPTRIC — Math, Formatting & Analytic Ray-Geometry Helpers
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;

  function normalizeDeg(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function shortestAngleDelta(fromDeg, toDeg) {
    let diff = normalizeDeg(toDeg) - normalizeDeg(fromDeg);
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    return diff;
  }

  function formatTime(totalSeconds) {
    const secs = Math.max(0, Math.floor(totalSeconds));
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /**
   * Analytic ray vs line segment intersection.
   * Returns { t, x, y } or null.
   */
  function intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by) {
    const sx = bx - ax;
    const sy = by - ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-7) return null;

    const qpx = ax - ox;
    const qpy = ay - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;

    if (t > 2.0 && u >= -0.005 && u <= 1.005) {
      return { t, x: ox + dx * t, y: oy + dy * t };
    }
    return null;
  }

  /**
   * Analytic ray vs circle intersection.
   * Returns { t, x, y, nx, ny } or null.
   */
  function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) / 2;
    const t2 = (-b + sqrtDisc) / 2;
    const t = t1 > 2.0 ? t1 : (t2 > 2.0 ? t2 : -1);
    if (t <= 2.0) return null;
    const hx = ox + dx * t;
    const hy = oy + dy * t;
    const len = Math.hypot(hx - cx, hy - cy) || 1;
    return { t, x: hx, y: hy, nx: (hx - cx) / len, ny: (hy - cy) / len };
  }

  /**
   * Analytic ray vs axis-aligned rectangle (centered at cx, cy with width w, height h).
   * Returns { t, x, y, nx, ny } or null.
   */
  function intersectRayRect(ox, oy, dx, dy, cx, cy, w, h) {
    const minX = cx - w / 2;
    const maxX = cx + w / 2;
    const minY = cy - h / 2;
    const maxY = cy + h / 2;

    let tmin = -Infinity;
    let tmax = Infinity;
    let hitNx = 0;
    let hitNy = 0;

    if (Math.abs(dx) < 1e-8) {
      if (ox < minX || ox > maxX) return null;
    } else {
      const invX = 1 / dx;
      let t1 = (minX - ox) * invX;
      let t2 = (maxX - ox) * invX;
      let nx = -1;
      if (t1 > t2) {
        [t1, t2] = [t2, t1];
        nx = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = nx;
        hitNy = 0;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    if (Math.abs(dy) < 1e-8) {
      if (oy < minY || oy > maxY) return null;
    } else {
      const invY = 1 / dy;
      let t1 = (minY - oy) * invY;
      let t2 = (maxY - oy) * invY;
      let ny = -1;
      if (t1 > t2) {
        [t1, t2] = [t2, t1];
        ny = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = 0;
        hitNy = ny;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    const t = tmin > 2.0 ? tmin : -1;
    if (t <= 2.0) return null;
    return { t, x: ox + dx * t, y: oy + dy * t, nx: hitNx, ny: hitNy };
  }

  /**
   * Draws a rounded rectangle path with fallback for browsers lacking ctx.roundRect.
   */
  function drawRoundedRect(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.arcTo(x + w, y, x + w, y + radius, radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
    ctx.lineTo(x + radius, y + h);
    ctx.arcTo(x, y + h, x, y + h - radius, radius);
    ctx.lineTo(x, y + radius);
    ctx.arcTo(x, y, x + radius, y, radius);
    ctx.closePath();
  }

  NS.math = {
    normalizeDeg,
    shortestAngleDelta,
    formatTime,
    clamp,
    lerp,
    intersectRaySegment,
    intersectRayCircle,
    intersectRayRect,
    drawRoundedRect
  };
})();
