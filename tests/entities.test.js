(() => {
  'use strict';

  const { test, assert, assertClose } = window.CrucibleTestHarness;
  const { Mirror, Switch, Receiver, SlagHazard } = window.CrucibleCatoptric;

  test('entities: Mirror normal and segment rotate accurately by 45 degrees', () => {
    const m = new Mirror({ id: 'M1', x: 100, y: 100, rotation: 0, size: 40 });
    let n = m.getNormal();
    assertClose(n.x, 1, 1e-4, '0 deg nx');
    assertClose(n.y, 0, 1e-4, '0 deg ny');

    m.rotateBy(-45);
    assert(m.rotation === 315, 'normalized to 315');
    n = m.getNormal();
    assertClose(n.x, Math.SQRT1_2, 1e-4, '315 deg nx');
    assertClose(n.y, -Math.SQRT1_2, 1e-4, '315 deg ny');
  });

  test('entities: Switch timed countdown expires and invokes callback', () => {
    let expired = false;
    const sw = new Switch({ id: 'SW_T', x: 50, y: 50, timedDuration: 2.0, isOn: true });
    sw.timeRemaining = 2.0;

    sw.update(1.5, () => { expired = true; });
    assert(!expired && sw.isOn, 'should still be active at 1.5s');

    sw.update(0.6, () => { expired = true; });
    assert(expired && !sw.isOn, 'should expire after 2.0s');
  });

  test('entities: Receiver charges when active and discharges when inactive', () => {
    const rec = new Receiver({ id: 'R1', x: 200, y: 200 });
    const dummyAudio = { playReceiverHit() {}, playReceiverCharged() {} };
    const dummyParticles = { spawnRing() {}, spawnBurst() {} };

    rec.active = true;
    rec.update(0.3, dummyAudio, dummyParticles, false);
    assert(rec.charge > 0.5, 'receiver should charge');

    rec.update(0.4, dummyAudio, dummyParticles, false);
    assertClose(rec.charge, 1, 1e-4, 'receiver reaches 100%');

    rec.active = false;
    rec.update(0.5, dummyAudio, dummyParticles, false);
    assert(rec.charge < 0.5, 'receiver discharges when unlit');
  });

  test('entities: SlagHazard moving and timed modes transition accurately', () => {
    const moving = new SlagHazard({ id: 'S_M', x: 100, y: 100, endX: 100, endY: 300, mode: 'moving', movePeriod: 4 });
    moving.update(2.0, null, false);
    assertClose(moving.y, 300, 1e-2, 'moving slag reaches endY at half-period');

    const timed = new SlagHazard({ id: 'S_T', x: 100, y: 100, mode: 'timed', dormantDuration: 3, activeDuration: 2, active: false });
    timed.update(2.2, null, false);
    assert(!timed.active && timed.isPreWarning, 'timed slag enters pre-warning before ignition');
    timed.update(1.0, null, false);
    assert(timed.active, 'timed slag ignites past dormantDuration');
  });
})();
