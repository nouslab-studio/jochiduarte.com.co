/** What some browsers say of the connection. Safari and Firefox say nothing. */
interface DataSavingNavigator {
  readonly connection?: EventTarget & { readonly saveData?: boolean };
}

/**
 * Says if the gestures may be asked for: every layer of the scene has arrived, and the device asks neither for less motion
 * nor for saving data. It says it now, and again when any of them changes, until `until` is aborted.
 */
export function watchGesturePermission(onAnswer: (isAllowed: boolean) => void, until: AbortSignal): void {
  const root = document.documentElement;
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const { connection } = navigator as DataSavingNavigator;

  const answer = () => {
    const hasArrived = !root.classList.contains('loading') && !root.classList.contains('no-scene');
    onAnswer(hasArrived && !lessMotion.matches && !connection?.saveData);
  };

  // `public/loading.js` works on its own, before Angular: its classes are the only thing it says.
  const states = new MutationObserver(answer);
  states.observe(root, { attributeFilter: ['class'] });
  until.addEventListener('abort', () => states.disconnect(), { once: true });
  lessMotion.addEventListener('change', answer, { signal: until });
  connection?.addEventListener('change', answer, { signal: until });
  answer();
}
