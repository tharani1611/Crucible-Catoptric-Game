(() => {
  'use strict';

  const { test, assert } = window.CrucibleTestHarness;
  const { LightBeam, Mirror, Receiver, SlagHazard } = window.CrucibleCatoptric;

  function makeState(overrides = {}) {
    return {
      emitters: [{ id: 'E1', x: 100, y: 300, angle: 0, enabled: true }],
      mirrors: [],
      receivers: [],
      slags: [],
      walls: [],
      gates: [],
      obstacles: [],
      ...overrides
    };
  }

  test('beam: standard mirror reflects 90 degrees upward and activates receiver', () => {
    const beam = new LightBeam();
    const state = makeState({
      mirrors: [new Mirror({ id: 'M1', x: 400, y: 300, rotation: 225, kind: 'standard' })],
      receivers: [new Receiver({ id: 'R1', x: 400, y: 120 })]
    });
    beam.trace(state, 0.016);
    assert(state.mirrors[0].litThisFrame === true, 'mirror should be lit');
    assert(state.receivers[0].active === true, 'receiver should be active');
  });

  test('beam: armored mirror back absorbs ray without reflecting', () => {
    const beam = new LightBeam();
    const state = makeState({
      mirrors: [new Mirror({ id: 'M1', x: 400, y: 300, rotation: 0, kind: 'standard' })],
      receivers: [new Receiver({ id: 'R1', x: 600, y: 300 })]
    });
    beam.trace(state, 0.016);
    assert(state.mirrors[0].litThisFrame === false, 'armored back should not light');
    assert(state.receivers[0].active === false, 'ray should stop at mirror back');
  });

  test('beam: crystal splitter both reflects and transmits straight through', () => {
    const beam = new LightBeam();
    const state = makeState({
      mirrors: [new Mirror({ id: 'M1', x: 400, y: 300, rotation: 225, kind: 'splitter', isSplitter: true })],
      receivers: [
        new Receiver({ id: 'R1', x: 400, y: 120 }),
        new Receiver({ id: 'R2', x: 700, y: 300 })
      ]
    });
    beam.trace(state, 0.016);
    assert(state.receivers[0].active && state.receivers[1].active, 'both reflected and transmitted branches activate');
  });

  test('beam: closed blast gate blocks ray and open gate allows passage', () => {
    const beam = new LightBeam();
    const gate = { id: 'G1', x: 300, y: 300, w: 24, h: 80, open: false };
    const state = makeState({
      gates: [gate],
      receivers: [new Receiver({ id: 'R1', x: 500, y: 300 })]
    });
    beam.trace(state, 0.016);
    assert(!state.receivers[0].active, 'closed gate blocks beam');

    gate.open = true;
    beam.trace(state, 0.016);
    assert(state.receivers[0].active, 'open gate passes beam');
  });

  test('beam: splitter network deduplicates convergent rays without starving receivers', () => {
    const beam = new LightBeam();
    const state = makeState({
      mirrors: [
        new Mirror({ id: 'M1', x: 300, y: 300, rotation: 225, kind: 'splitter', isSplitter: true }),
        new Mirror({ id: 'M2', x: 300, y: 180, rotation: 45, kind: 'standard' }),
        new Mirror({ id: 'M3', x: 500, y: 300, rotation: 225, kind: 'splitter', isSplitter: true })
      ],
      receivers: [
        new Receiver({ id: 'R1', x: 500, y: 180 }),
        new Receiver({ id: 'R2', x: 700, y: 300 })
      ]
    });
    beam.trace(state, 0.016);
    assert(beam.segments.length < 16, `convergent split branches stay bounded (${beam.segments.length} segments)`);
    assert(state.receivers[0].active && state.receivers[1].active, 'both receivers activate cleanly');
  });
})();
