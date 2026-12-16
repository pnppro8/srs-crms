import { pbkdf2Sync, randomBytes } from 'node:crypto';
import readline from 'node:readline';

const ITERATIONS = 600_000;
const KEY_BYTES = 32;
const stdin = process.stdin;

if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
  console.error('Run this in an interactive terminal so the password is not echoed.');
  process.exit(1);
}

readline.emitKeypressEvents(stdin);
stdin.setRawMode(true);
stdin.resume();
process.stdout.write('Password (input hidden): ');

let password = '';
stdin.on('keypress', (character, key = {}) => {
  if (key.ctrl && key.name === 'c') {
    process.stdout.write('\nCancelled.\n');
    stdin.setRawMode(false);
    process.exit(130);
  }

  if (key.name === 'return' || key.name === 'enter') {
    stdin.setRawMode(false);
    stdin.pause();
    process.stdout.write('\n');
    if (!password) {
      console.error('Password cannot be empty.');
      process.exit(1);
    }

    const salt = randomBytes(16);
    const derived = pbkdf2Sync(password, salt, ITERATIONS, KEY_BYTES, 'sha256');
    password = '';
    console.log(`pbkdf2_sha256$${ITERATIONS}$${salt.toString('base64')}$${derived.toString('base64')}`);
    return;
  }

  if (key.name === 'backspace') {
    password = password.slice(0, -1);
  } else if (character && !key.ctrl && !key.meta) {
    password += character;
  }
});
