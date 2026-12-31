// A plain script, not a module: it has to run before anything is drawn. One veil covers the scene until all its drawings
// arrive, so it is never seen half done. If one is missing, the whole scene goes away and the texts stay. It does not
// need the rest of the code, which may never arrive. Without scripts there is no class, and so no veil.
{
  const states = document.documentElement.classList;

  const waitFor = (image) =>
    new Promise((resolve, reject) => {
      image.addEventListener('load', resolve, { once: true });
      image.addEventListener('error', reject, { once: true });
      // It may have ended before this script listens to it, and then it says no more. One that failed has no width.
      if (image.complete && image.naturalWidth) resolve();
      if (image.complete && !image.naturalWidth) reject(new Error('A drawing of the scene did not arrive'));
    });

  const waitForScene = () =>
    Promise.all([...document.querySelectorAll('.scene img')].map(waitFor))
      .catch(() => states.add('no-scene'))
      .finally(() => states.remove('loading'));

  states.add('loading');
  // The first change says that the page has been read. DOMContentLoaded comes later: it waits for the rest of the code.
  document.addEventListener('readystatechange', waitForScene, { once: true });
}
