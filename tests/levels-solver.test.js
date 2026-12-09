(() => {
  'use strict';

  const { test, assert } = window.CrucibleTestHarness;
  const { LevelManager, LightBeam } = window.CrucibleCatoptric;

  function applySwitch(lvl, switchId) {
    const sw = lvl.switches.find((s) => s.id === switchId);
    assert(sw, `switch ${switchId} missing`);
    sw.isOn = !sw.isOn;
    for (const act of sw.rotateMirrors) {
      const m = lvl.mirrors.find((item) => item.id === act.id);
      if (m) m.rotateBy(act.delta);
    }
    for (const mId of sw.toggleMirrorsActive) {
      const m = lvl.mirrors.find((item) => item.id === mId);
      if (m) m.active = sw.isOn;
    }
    for (const gId of sw.toggleGates) {
      const g = lvl.gates.find((item) => item.id === gId);
      if (g) g.open = sw.isOn;
    }
    for (const sId of sw.toggleHazards) {
      const s = lvl.slags.find((item) => item.id === sId);
      if (s) s.active = !sw.isOn;
    }
  }

  function rotateMirror(lvl, mirrorId, delta) {
    const m = lvl.mirrors.find((item) => item.id === mirrorId);
    assert(m && !m.switchLocked && m.active, `mirror ${mirrorId} not directly rotatable`);
    m.rotateBy(delta);
    for (const tid of m.coupledTargets) {
      const partner = lvl.mirrors.find((p) => p.id === tid);
      if (partner) partner.rotateBy(delta >= 0 ? m.coupledDelta : -m.coupledDelta);
    }
  }

  test('solver: Level 1 (First Ignition) solves cleanly in par 2 moves', () => {
    const lm = new LevelManager();
    const lvl = lm.instantiateLevel(0);
    const beam = new LightBeam();

    rotateMirror(lvl, 'M1', 45);
    rotateMirror(lvl, 'M1', 45);
    beam.trace(lvl, 0.016);

    assert(lvl.receivers.every((r) => r.active), 'R1 should be active');
    assert(lvl.slags.every((s) => !s.hitThisFrame), 'no slag hits');
  });

  test('solver: Level 2 (Rotating Forge) solves cleanly in par 3 moves', () => {
    const lm = new LevelManager();
    const lvl = lm.instantiateLevel(1);
    const beam = new LightBeam();

    applySwitch(lvl, 'SW1');
    rotateMirror(lvl, 'M1', 45);
    rotateMirror(lvl, 'M1', 45);
    beam.trace(lvl, 0.016);

    assert(lvl.receivers.every((r) => r.active), 'R1 should be active');
    assert(lvl.slags.every((s) => !s.hitThisFrame), 'no slag hits');
  });

  test('solver: Level 3 (Slag Circuit) solves all receivers when moving slag clears path', () => {
    const lm = new LevelManager();
    const lvl = lm.instantiateLevel(2);
    const beam = new LightBeam();

    rotateMirror(lvl, 'M1', 45);
    rotateMirror(lvl, 'M1', 45);
    applySwitch(lvl, 'SW2');
    applySwitch(lvl, 'SW2');
    rotateMirror(lvl, 'M3', 45);
    rotateMirror(lvl, 'M3', 45);
    applySwitch(lvl, 'SW1');

    // Move S_MOVE to its top position (y=220) clear of y=360 horizontal branch
    const sMove = lvl.slags.find((s) => s.id === 'S_MOVE');
    sMove.y = 220;

    beam.trace(lvl, 0.016);
    assert(lvl.receivers.every((r) => r.active), 'R1 and R2 should be active');
    assert(lvl.slags.every((s) => !s.hitThisFrame), 'no slag hits');
  });

  test('solver: Level 4 (Furnace Network) solves via gear cascade and splitter paths', () => {
    const lm = new LevelManager();
    const lvl = lm.instantiateLevel(3);
    const beam = new LightBeam();

    rotateMirror(lvl, 'M1', 45);
    rotateMirror(lvl, 'M1', 45);
    applySwitch(lvl, 'SW1');
    applySwitch(lvl, 'SW2');
    rotateMirror(lvl, 'M3', 45);
    rotateMirror(lvl, 'M4', 45);
    applySwitch(lvl, 'SW3');

    // Moving slag clear of y=480, timed slag dormant
    lvl.slags.find((s) => s.id === 'S_MOVE').y = 345;
    lvl.slags.find((s) => s.id === 'S_TIMED').active = false;

    beam.trace(lvl, 0.016);
    assert(lvl.receivers.every((r) => r.active), 'R1, R2, R3 should all be active');
    assert(lvl.slags.every((s) => !s.hitThisFrame), 'no slag hits');
  });

  test('solver: Level 5 (Crucible Core) solves all 4 pylons without hitting hazards', () => {
    const lm = new LevelManager();
    const lvl = lm.instantiateLevel(4);
    const beam = new LightBeam();

    rotateMirror(lvl, 'M1', 45);
    rotateMirror(lvl, 'M1', 45);
    rotateMirror(lvl, 'M2', 45);
    rotateMirror(lvl, 'M2', 45);
    applySwitch(lvl, 'SW1');
    rotateMirror(lvl, 'M3', 45);
    rotateMirror(lvl, 'M3', 45);
    rotateMirror(lvl, 'M5', 45);
    applySwitch(lvl, 'SW2');
    applySwitch(lvl, 'SW4');
    rotateMirror(lvl, 'M6', 45);
    rotateMirror(lvl, 'M7', 45);
    rotateMirror(lvl, 'M7', 45);
    applySwitch(lvl, 'SW3');

    // Clear cyclic/moving obstructions at moment of alignment
    lvl.slags.find((s) => s.id === 'S_TIMED1').active = false;
    lvl.slags.find((s) => s.id === 'S_MOVE1').y = 455;
    lvl.obstacles.forEach((o) => { o.y = o.baseY === 465 ? 465 : 130; });

    beam.trace(lvl, 0.016);
    assert(lvl.receivers.every((r) => r.active), 'all 4 receivers R1-R4 should be active');
    assert(lvl.slags.every((s) => !s.hitThisFrame), 'no slag hits');
  });
})();
