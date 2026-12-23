const LONGEST_WAIT_MS = 5000;

/** Resolves when the picture can be shown, or after a while if the network is too slow. */
export function waitForPicture(picture) {
  if (picture.complete) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, LONGEST_WAIT_MS);
    picture.addEventListener('load', resolve, { once: true });
    picture.addEventListener('error', resolve, { once: true });
  });
}
