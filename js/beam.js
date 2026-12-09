/* ==========================================================================
   CRUCIBLE CATOPTRIC — Analytic Multi-Bounce & Splitter Ray-Tracing Engine
   ========================================================================== */

(() => {
  'use strict';

  const NS = window.CrucibleCatoptric;
  const { LOGICAL_WIDTH, LOGICAL_HEIGHT, DEG_TO_RAD } = NS;
  const { intersectRaySegment, intersectRayCircle, intersectRayRect } = NS.math;

  class LightBeam {
    constructor() {
      this.segments = [];
      this.reflectionPoints = [];
      this.pulseTime = 0;
    }

    /**
     * Traces all beams from emitters through mirrors, splitters, gates, walls,
     * moving obstacles, receivers, and slag hazards.
     */
    trace(levelState, dt) {
      this.pulseTime += dt;
      this.segments.length = 0;
      this.reflectionPoints.length = 0;

      for (const m of levelState.mirrors) m.litThisFrame = false;
      for (const r of levelState.receivers) r.active = false;
      for (const s of levelState.slags) s.hitThisFrame = false;

      const queue = [];
      const visitedRays = new Set();
      for (const em of levelState.emitters) {
        if (!em.enabled) continue;
        const rad = em.angle * DEG_TO_RAD;
        queue.push({
          ox: em.x + Math.cos(rad) * 20,
          oy: em.y + Math.sin(rad) * 20,
          dx: Math.cos(rad),
          dy: Math.sin(rad),
          depth: 0
        });
      }

      const maxBounces = 24;
      const maxSegments = 48;

      while (queue.length > 0 && this.segments.length < maxSegments) {
        const ray = queue.shift();
        if (ray.depth > maxBounces) continue;

        const rayKey = `${Math.round(ray.ox)},${Math.round(ray.oy)},${Math.round(ray.dx * 100)},${Math.round(ray.dy * 100)}`;
        if (visitedRays.has(rayKey)) continue;
        visitedRays.add(rayKey);

        let closest = null;

        const consider = (hit, kind, obj) => {
          if (!hit) return;
          if (!closest || hit.t < closest.t) {
            closest = { ...hit, kind, obj };
          }
        };

        // 1. Canvas boundaries
        consider(this.intersectBounds(ray.ox, ray.oy, ray.dx, ray.dy), 'wall', null);

        // 2. Static foundry walls
        for (const w of levelState.walls) {
          if (w.shape === 'circle') {
            consider(intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, w.x, w.y, w.radius), 'wall', w);
          } else {
            consider(intersectRayRect(ray.ox, ray.oy, ray.dx, ray.dy, w.x, w.y, w.w, w.h), 'wall', w);
          }
        }

        // 3. Closed blast gates
        for (const g of levelState.gates) {
          if (!g.open) {
            consider(intersectRayRect(ray.ox, ray.oy, ray.dx, ray.dy, g.x, g.y, g.w, g.h), 'gate', g);
          }
        }

        // 4. Moving obstacles
        for (const obs of levelState.obstacles) {
          consider(intersectRayRect(ray.ox, ray.oy, ray.dx, ray.dy, obs.x, obs.y, obs.w, obs.h), 'obstacle', obs);
        }

        // 5. Active slag crusts
        for (const slag of levelState.slags) {
          consider(slag.intersectRay(ray.ox, ray.oy, ray.dx, ray.dy), 'slag', slag);
        }

        // 6. Solar receivers
        for (const rec of levelState.receivers) {
          consider(intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, rec.x, rec.y, rec.radius), 'receiver', rec);
        }

        // 7. Emitters (housing absorbs stray beams)
        for (const em of levelState.emitters) {
          consider(intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, em.x, em.y, 20), 'emitter', em);
        }

        // 8. Active mirrors
        for (const m of levelState.mirrors) {
          if (!m.active) continue;
          const seg = m.getSegment();
          const dot = ray.dx * seg.nx + ray.dy * seg.ny;
          if (Math.abs(dot) < 0.015) continue;
          const hit = intersectRaySegment(ray.ox, ray.oy, ray.dx, ray.dy, seg.ax, seg.ay, seg.bx, seg.by);
          if (hit) {
            consider({ ...hit, nx: seg.nx, ny: seg.ny, dot }, 'mirror', m);
          }
        }

        if (!closest) continue;

        this.segments.push({
          x1: ray.ox,
          y1: ray.oy,
          x2: closest.x,
          y2: closest.y,
          hitKind: closest.kind,
          depth: ray.depth
        });

        if (closest.kind === 'receiver') {
          closest.obj.active = true;
        } else if (closest.kind === 'slag') {
          closest.obj.hitThisFrame = true;
        } else if (closest.kind === 'mirror') {
          const mirror = closest.obj;
          if (closest.dot < -0.015) {
            mirror.litThisFrame = true;
            this.reflectionPoints.push({ x: closest.x, y: closest.y, isSplitter: mirror.isSplitter });
            const dDotN = ray.dx * closest.nx + ray.dy * closest.ny;
            let rx = ray.dx - 2 * dDotN * closest.nx;
            let ry = ray.dy - 2 * dDotN * closest.ny;
            if (Math.abs(rx) < 1e-6) rx = 0;
            if (Math.abs(ry) < 1e-6) ry = 0;
            const rLen = Math.hypot(rx, ry) || 1;
            queue.push({
              ox: closest.x,
              oy: closest.y,
              dx: rx / rLen,
              dy: ry / rLen,
              depth: ray.depth + 1
            });

            if (mirror.isSplitter) {
              queue.push({
                ox: closest.x,
                oy: closest.y,
                dx: ray.dx,
                dy: ray.dy,
                depth: ray.depth + 1
              });
            }
          }
        }
      }
    }

    intersectBounds(ox, oy, dx, dy) {
      let bestT = Infinity;
      const check = (t) => {
        if (t > 2.0 && t < bestT) bestT = t;
      };
      if (dx > 1e-7) check((LOGICAL_WIDTH - ox) / dx);
      if (dx < -1e-7) check((0 - ox) / dx);
      if (dy > 1e-7) check((LOGICAL_HEIGHT - oy) / dy);
      if (dy < -1e-7) check((0 - oy) / dy);
      if (!Number.isFinite(bestT)) return null;
      return { t: bestT, x: ox + dx * bestT, y: oy + dy * bestT };
    }

    render(ctx, effectsEnabled, isCoreSequence) {
      if (this.segments.length === 0) return;

      const pulse = 1 + 0.14 * Math.sin(this.pulseTime * 9);
      const boost = isCoreSequence ? 1.65 : 1;

      ctx.save();
      ctx.lineCap = 'round';

      // Pass 1: Soft outer golden-amber glow
      for (const seg of this.segments) {
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.strokeStyle = isCoreSequence
          ? 'rgba(255, 224, 110, 0.36)'
          : 'rgba(255, 175, 55, 0.26)';
        ctx.lineWidth = 15 * pulse * boost;
        ctx.stroke();
      }

      // Pass 2: Bright golden beam body
      for (const seg of this.segments) {
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        if (effectsEnabled) {
          ctx.shadowBlur = 14 * boost;
          ctx.shadowColor = '#ffd257';
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.strokeStyle = '#ffdb6e';
        ctx.lineWidth = 6 * pulse * boost;
        ctx.stroke();
      }

      // Pass 3: Blinding golden-white inner core + traveling photon motes
      ctx.shadowBlur = 0;
      for (const seg of this.segments) {
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.strokeStyle = '#fffdf0';
        ctx.lineWidth = 2.5 * boost;
        ctx.stroke();

        const dx = seg.x2 - seg.x1;
        const dy = seg.y2 - seg.y1;
        const len = Math.hypot(dx, dy);
        if (len > 16) {
          const ux = dx / len;
          const uy = dy / len;
          const spacing = 46;
          const offset = (this.pulseTime * 150) % spacing;
          ctx.fillStyle = '#ffffff';
          for (let d = offset; d < len; d += spacing) {
            const px = seg.x1 + ux * d;
            const py = seg.y1 + uy * d;
            ctx.beginPath();
            ctx.arc(px, py, 2.2 * boost, 0, Math.PI * 2);
            ctx.fill();
          }

          // Subtle directional flow chevron at segment midpoint
          if (len > 90) {
            const mx = seg.x1 + ux * (len * 0.5);
            const my = seg.y1 + uy * (len * 0.5);
            const nx = -uy;
            const ny = ux;
            ctx.beginPath();
            ctx.moveTo(mx - ux * 5 + nx * 4, my - uy * 5 + ny * 4);
            ctx.lineTo(mx + ux * 4, my + uy * 4);
            ctx.lineTo(mx - ux * 5 - nx * 4, my - uy * 5 - ny * 4);
            ctx.strokeStyle = 'rgba(255, 250, 224, 0.72)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        }

        const flareColor = seg.hitKind === 'slag'
          ? '#ff5130'
          : (seg.hitKind === 'receiver' ? '#fffbe2' : '#ffcf64');
        ctx.beginPath();
        ctx.arc(seg.x2, seg.y2, seg.hitKind === 'slag' ? 7 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = flareColor;
        ctx.fill();
      }

      ctx.restore();
    }
  }

  NS.LightBeam = LightBeam;
})();
