// Only the privacy page imports this file, so the e-mail and the phone never travel with the main screen.

/** Where to write to Jochi about somebody's data. */
export const CONTACT_EMAIL = 'info@jochiduarte.com.co';

/** His phone: `shown` is how it is read, and `dialled` the same number as a `tel:` link takes it, with no spaces. */
export const CONTACT_PHONE = { shown: '+57 300 657 3177', dialled: '+573006573177' } as const;
