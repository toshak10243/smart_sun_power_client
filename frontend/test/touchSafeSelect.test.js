import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installTouchSafeSelectGuard } from '../src/touchSafeSelect.js';

function harness() {
  const handlers = new Map();
  const doc = {
    addEventListener: (type, fn) => handlers.set(type, fn),
    removeEventListener: (type) => handlers.delete(type),
  };
  const cleanup = installTouchSafeSelectGuard(doc);
  const option = {};
  option.closest = (selector) => selector.includes('listbox') ? {} : option;
  const outside = { closest: () => null };
  const send = (type, target = outside, detail = 1) => {
    const event = { target, detail, button: 0, blocked: false,
      preventDefault() {}, stopImmediatePropagation() { this.blocked = true; } };
    handlers.get(type)?.(event);
    return event.blocked;
  };
  return { option, outside, send, cleanup, handlers };
}

test('opening release cannot invoke MUI mouseup selection, including delayed releases', () => {
  const { option, send } = harness();
  send('pointerdown');
  send('mousedown');
  // No timer: protection must remain until another press starts.
  assert.equal(send('mouseup', option), true);
  assert.equal(send('click', option), true);
});

test('separate option press permits mouse and touch compatibility clicks', () => {
  const { option, send } = harness();
  send('pointerdown');
  assert.equal(send('mouseup', option), true);
  send('pointerdown', option);
  send('mousedown', option);
  assert.equal(send('mouseup', option), false);
  assert.equal(send('click', option), false);
});

test('keyboard, unrelated controls and cleanup remain functional', () => {
  const { option, send, cleanup, handlers } = harness();
  send('keydown');
  assert.equal(send('click', option, 0), false);
  assert.equal(send('mouseup'), false);
  assert.equal(send('click'), false);
  cleanup();
  assert.equal(handlers.size, 0);
});
