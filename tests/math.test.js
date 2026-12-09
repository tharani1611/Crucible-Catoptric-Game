(() => {
  'use strict';

  const { test, assert, assertClose } = window.CrucibleTestHarness;
  const {
    normalizeDeg,
    shortestAngleDelta,
    formatTime,
    clamp,
    intersectRaySegment,
    intersectRayCircle,
    intersectRayRect
  } = window.CrucibleCatoptric.math;

  test('math: normalizeDeg wraps negative and overflow angles cleanly', () => {
    assert(normalizeDeg(-45) === 315, 'expected 315');
    assert(normalizeDeg(405) === 45, 'expected 45');
    assert(normalizeDeg(360) === 0, 'expected 0');
  });

  test('math: shortestAngleDelta chooses minimal signed rotation', () => {
    assert(shortestAngleDelta(315, 45) === 90, 'expected +90');
    assert(shortestAngleDelta(45, 315) === -90, 'expected -90');
  });

  test('math: formatTime formats MM:SS and clamps negatives', () => {
    assert(formatTime(-5) === '00:00', 'expected 00:00');
    assert(formatTime(75.9) === '01:15', 'expected 01:15');
    assert(clamp(12, 0, 10) === 10, 'expected clamped 10');
  });

  test('math: intersectRaySegment hits perpendicular segment and misses parallel', () => {
    const hit = intersectRaySegment(0, 0, 1, 0, 50, -20, 50, 20);
    assert(hit !== null, 'expected segment hit');
    assertClose(hit.x, 50, 1e-4, 'hit.x');
    assertClose(hit.y, 0, 1e-4, 'hit.y');

    const miss = intersectRaySegment(0, 0, 1, 0, 50, 10, 50, 40);
    assert(miss === null, 'expected miss');
  });

  test('math: intersectRayCircle computes hit distance and surface normal', () => {
    const hit = intersectRayCircle(0, 0, 1, 0, 100, 0, 25);
    assert(hit !== null, 'expected circle hit');
    assertClose(hit.x, 75, 1e-4, 'circle hit.x');
    assertClose(hit.nx, -1, 1e-4, 'circle normal x');
  });

  test('math: intersectRayRect computes entry point and normal', () => {
    const hit = intersectRayRect(0, 50, 1, 0, 100, 50, 40, 40);
    assert(hit !== null, 'expected rect hit');
    assertClose(hit.x, 80, 1e-4, 'rect hit.x');
    assertClose(hit.nx, -1, 1e-4, 'rect normal x');
  });
})();
