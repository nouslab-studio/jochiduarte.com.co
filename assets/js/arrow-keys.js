const STEPS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Moves the focus to the next or the previous of the elements, and from anywhere else to the first one. */
export function moveWithArrows(event, elements) {
  const step = STEPS[event.key];
  if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
  const from = elements.indexOf(event.target);
  const to = from < 0 ? 0 : (from + step + elements.length) % elements.length;
  elements[to].focus({ preventScroll: true });
  event.preventDefault();
}
