import { moveWithArrows } from './arrow-keys.js';
import { readCommand } from './command.js';

const IDLE_MS = 12000;
const LETTER_MS = 95;

/** The dark room with the line «sudo open cv», which writes itself and can be typed. */
export class Entrance {
  #texts;
  #calm;
  #onEnter;
  #command = document.getElementById('command');
  #caret = document.getElementById('caret');
  #enter = document.getElementById('enter');
  #hint = document.getElementById('hint');
  #typing = 0;
  #idle = 0;

  constructor({ texts, calm, onEnter }) {
    this.#texts = texts;
    this.#calm = calm;
    this.#onEnter = onEnter;
    this.#enter.addEventListener('click', onEnter);
    this.#command.addEventListener('focus', () => this.#finishLine());
    this.#command.addEventListener('input', () => this.#onInput());
  }

  show() {
    this.say('');
    this.#writeLine();
    this.#waitForVisitor();
  }

  hide() {
    this.#stopTyping();
    clearTimeout(this.#idle);
  }

  say(text) {
    clearTimeout(this.#idle);
    this.#hint.textContent = text;
  }

  onKey(event) {
    const { key, target } = event;
    const isEditing = target === this.#command;
    if (key === 'Enter' && target !== this.#enter) {
      event.preventDefault();
      if (!event.repeat) this.#run();
      return;
    }
    if (isEditing && (key === 'ArrowLeft' || key === 'ArrowRight')) return;
    moveWithArrows(event, [this.#command, this.#enter]);
  }

  #run() {
    this.#finishLine();
    const answer = readCommand(this.#command.value, this.#texts.line);
    if (answer === 'enter') {
      this.#onEnter();
      return;
    }
    this.say(this.#texts[answer]);
    if (answer === 'unknown') this.#writeLine();
    this.#waitForVisitor();
  }

  #onInput() {
    this.#stopTyping();
    this.#placeCaret();
    this.say('');
    this.#waitForVisitor();
  }

  #waitForVisitor() {
    clearTimeout(this.#idle);
    this.#idle = setTimeout(() => this.say(this.#texts.idle), IDLE_MS);
  }

  #writeLine() {
    this.#stopTyping();
    const { line } = this.#texts;
    let length = this.#calm.matches ? line.length : 0;
    this.#setLine(line.slice(0, length));
    if (length === line.length) return;
    this.#typing = setInterval(() => {
      length += 1;
      this.#setLine(line.slice(0, length));
      if (length === line.length) this.#stopTyping();
    }, LETTER_MS);
  }

  /** Completes the line if it was still writing itself; what the visitor typed stays. */
  #finishLine() {
    if (!this.#typing) return;
    this.#stopTyping();
    this.#setLine(this.#texts.line);
  }

  #stopTyping() {
    clearInterval(this.#typing);
    this.#typing = 0;
  }

  #setLine(text) {
    this.#command.value = text;
    this.#placeCaret();
  }

  #placeCaret() {
    this.#caret.style.setProperty('--letters', this.#command.value.length);
  }
}
