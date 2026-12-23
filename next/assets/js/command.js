const SUDO = 'sudo ';

/** What a typed command gets: 'enter' for the line that opens the door, 'denied' without its sudo, or 'unknown'. */
export function readCommand(text, line) {
  const command = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (command === line) return 'enter';
  return SUDO + command === line ? 'denied' : 'unknown';
}
