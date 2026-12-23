import { Place } from './place.js?v=b83ca11c';

const LONGEST_SEND_MS = 15000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isMissing = ({ type, value }) => (type === 'email' ? !EMAIL.test(value.trim()) : value.trim() === '');

function markField(field, isWrong) {
  field.setAttribute('aria-invalid', isWrong);
  if (isWrong) field.setAttribute('aria-describedby', `${field.id}-missing`);
  else field.removeAttribute('aria-describedby');
}

/** Hands the form to the service that mails it, and says if it got there. */
async function deliver(form) {
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
      signal: AbortSignal.timeout(LONGEST_SEND_MS),
    });
    const { success } = await response.json();
    return response.ok && success === true;
  } catch {
    // Without network, too slow or with an answer that makes no sense, the visitor is told the same: it did not go.
    return false;
  }
}

/** The message, on the monitor in the centre. What was written stays until it is sent. */
export class Message extends Place {
  #texts;
  #form = document.getElementById('message-form');
  #trap = document.getElementById('message-trap');
  #fields = ['name', 'email', 'text'].map((name) => document.getElementById(`message-${name}`));
  #says = document.getElementById('message-says');
  #otherWay = document.getElementById('other-way');
  #isSending = false;

  constructor({ element, texts }) {
    super(element);
    this.#texts = texts;
    // Without scripts the browser checks the fields by itself.
    this.#form.noValidate = true;
    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.#submit();
    });
    // From here on the answer is given in this page, so the service has nowhere to bring the visitor back to.
    // The page a browser kept from the release before may not have it.
    document.getElementById('message-return')?.remove();
  }

  /** While a message is on its way the answer is still to come, and waits here for whoever left. */
  hide() {
    if (!this.#isSending) this.#clearAnswer();
  }

  async #submit() {
    if (this.#isSending) return;
    this.#clearAnswer();
    const missing = this.#fields.filter(isMissing);
    if (missing.length > 0) {
      for (const field of missing) markField(field, true);
      this.#says.textContent = this.#texts.missing;
      missing[0].focus();
      return;
    }
    this.goToTop();
    this.#setSending(true);
    this.#says.textContent = this.#texts.sending;
    // Only a robot fills what nobody sees.
    const isSent = !this.#trap.checked && (await deliver(this.#form));
    this.#setSending(false);
    this.#answer(isSent);
  }

  #answer(isSent) {
    this.#says.textContent = isSent ? this.#texts.sent : this.#texts.failed;
    this.#otherWay.hidden = isSent;
    if (!isSent) return;
    for (const field of this.#fields) field.value = '';
  }

  #setSending(isSending) {
    this.#isSending = isSending;
    for (const field of this.#fields) field.readOnly = isSending;
  }

  #clearAnswer() {
    this.#says.textContent = this.#texts.says;
    this.#otherWay.hidden = true;
    for (const field of this.#fields) markField(field, false);
  }
}
