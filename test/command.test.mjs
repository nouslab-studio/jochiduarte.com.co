import assert from 'node:assert/strict';
import test from 'node:test';
import { readCommand } from '../src/js/command.js';

const LINE = 'sudo open cv';

test('the line opens the door, whatever its capitals and spaces', () => {
  for (const text of [LINE, '  SUDO   open  CV ', 'Sudo Open Cv']) assert.equal(readCommand(text, LINE), 'enter');
});

test('without sudo the permission is denied', () => {
  assert.equal(readCommand('open cv', LINE), 'denied');
});

test('anything else, or nothing, is an unknown command', () => {
  for (const text of ['', '   ', 'ls', 'sudo', 'sudo open', 'sudo sudo open cv']) {
    assert.equal(readCommand(text, LINE), 'unknown');
  }
});
