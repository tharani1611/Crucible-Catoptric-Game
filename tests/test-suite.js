/* ==========================================================================
   CRUCIBLE CATOPTRIC — Zero-Dependency Browser Test Runner
   ========================================================================== */

(() => {
  'use strict';

  const resultsEl = document.getElementById('results');
  const summaryEl = document.getElementById('summary');
  const tests = [];

  function test(name, fn) {
    tests.push({ name, fn });
  }

  function assert(cond, msg) {
    if (!cond) {
      throw new Error(msg || 'Assertion failed');
    }
  }

  function assertClose(actual, expected, eps = 1e-4, msg = '') {
    if (Math.abs(actual - expected) > eps) {
      throw new Error(`${msg} (expected ${expected}, got ${actual})`);
    }
  }

  window.CrucibleTestHarness = { test, assert, assertClose };

  window.addEventListener('DOMContentLoaded', () => {
    let passed = 0;
    let failed = 0;

    for (const t of tests) {
      const li = document.createElement('li');
      try {
        t.fn();
        passed += 1;
        li.className = 'pass';
        li.textContent = `PASS: ${t.name}`;
      } catch (err) {
        failed += 1;
        li.className = 'fail';
        li.textContent = `FAIL: ${t.name} — ${err && err.message ? err.message : err}`;
      }
      resultsEl.appendChild(li);
    }

    summaryEl.textContent = `TOTAL: ${tests.length} | PASSED: ${passed} | FAILED: ${failed}`;
    summaryEl.className = failed === 0 ? 'pass' : 'fail';
    window.__TEST_RESULTS__ = { total: tests.length, passed, failed };
  });
})();
