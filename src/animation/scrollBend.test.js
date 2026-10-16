import test from 'node:test';
import assert from 'node:assert/strict';
import { getScrollBend } from './scrollBend.js';

const frame = { height: 200, viewportHeight: 800, scroll: 1000, maxScroll: 4000 };

test('surfaces intersecting the central reading area stay flat', () => {
  for (const top of [950, 1000, 1300, 1600, 1650]) {
    assert.deepEqual(getScrollBend({ ...frame, top }), { angle: 0, scale: 1, origin: 50 });
  }
});

test('both viewport edges bend toward the viewer around opposite hinges', () => {
  const upper = getScrollBend({ ...frame, top: 840 });
  const lower = getScrollBend({ ...frame, top: 1760 });
  const upperEdgeZ = -frame.height * Math.sin(upper.angle * Math.PI / 180);
  const lowerEdgeZ = frame.height * Math.sin(lower.angle * Math.PI / 180);
  assert.ok(upperEdgeZ > 0 && lowerEdgeZ > 0);
  assert.equal(upper.origin, 100);
  assert.equal(lower.origin, 0);
  assert.equal(upper.angle, -lower.angle);
});

test('the beginning and end of the document flatten', () => {
  assert.equal(getScrollBend({ ...frame, top: 0, scroll: 0 }).angle, 0);
  assert.equal(getScrollBend({ ...frame, top: 4700, scroll: 4000 }).angle, 0);
});

test('folds stay bounded and are gentler on small screens', () => {
  const desktop = getScrollBend({ ...frame, top: -10000 });
  const mobile = getScrollBend({ ...frame, top: -10000, compact: true });
  assert.ok(Math.abs(desktop.angle) <= 46 && desktop.scale >= 0.965);
  assert.ok(Math.abs(mobile.angle) > 0 && Math.abs(mobile.angle) < Math.abs(desktop.angle));
});
