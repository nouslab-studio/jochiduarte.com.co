// A plain script, not a module: it has to run before anything is drawn. It opens the main screen in the language of
// whoever arrives, keeps what is chosen with the button to the other language, and leads the old `#privacy` to its page.
{
  // The site has always used this key, so nobody loses what they chose.
  const CHOICE_KEY = 'language';
  const HOMES = { en: '/', es: '/es/' };
  const PRIVACY = 'privacy/';
  // The privacy page used to be a place of the main screen.
  const OLD_PRIVACY_PLACE = '#privacy';
  // Where an older site had its English pages. They move here by script, so they are the page the visitor comes from.
  const OLD_ENGLISH_ADDRESS = '/en/';

  /** The page that a path opens, without its query. GitHub Pages also serves each one as `index.html`. */
  const readPage = (path) => path.split('?')[0].replace(/\/index\.html$/, '/');

  /** The page of this site that the visitor comes from. Empty when they come from anywhere else. */
  const readPreviousPage = () => {
    const isFromThisSite = document.referrer.startsWith(`${location.origin}/`);
    return isFromThisSite ? readPage(document.referrer.slice(location.origin.length)) : '';
  };

  /** What the visitor chose. Null when it is nothing, or nothing that the site has. */
  const readChoice = () => {
    try {
      const choice = localStorage.getItem(CHOICE_KEY);
      return Object.hasOwn(HOMES, choice) ? choice : null;
    } catch {
      // A browser that blocks site data has no choice to give.
      return null;
    }
  };

  const saveChoice = (language) => {
    try {
      localStorage.setItem(CHOICE_KEY, language);
    } catch {
      // A browser that blocks site data cannot keep it, and the link still works.
    }
  };

  const readDeviceLanguage = () => (navigator.language.split('-')[0] === 'es' ? 'es' : 'en');

  const chooseLanguage = () => {
    const previousPage = readPreviousPage();
    // Whoever comes from either has just asked for English, even if that could not be saved.
    if (previousPage === HOMES.es || previousPage.startsWith(OLD_ENGLISH_ADDRESS)) return 'en';
    // The name on the main screen leads to that same screen, so it is also a page to come from.
    const wasReadingInEnglish = [HOMES.en, HOMES.en + PRIVACY].includes(previousPage);
    return readChoice() ?? (wasReadingInEnglish ? 'en' : readDeviceLanguage());
  };

  const leaveTo = (address) => {
    const { style } = document.documentElement;
    // The browser keeps drawing this page until the other one answers, and its styles could undo visibility.
    style.display = 'none';
    // It can also bring this page back from its memory just as it was left: hidden.
    globalThis.addEventListener('pageshow', (event) => {
      if (event.persisted) style.display = '';
    });
    location.replace(address);
  };

  const openWantedPage = () => {
    const page = readPage(location.pathname);
    // Any other address already says which page it is, and in which language.
    if (page !== HOMES.en && page !== HOMES.es) return;
    const home = page === HOMES.es ? page : HOMES[chooseLanguage()];
    if (location.hash === OLD_PRIVACY_PLACE) leaveTo(home + PRIVACY + location.search);
    else if (home !== page) leaveTo(home + location.search + location.hash);
  };

  document.addEventListener('click', (event) => {
    const link = event.target.closest('#other-language');
    if (link) saveChoice(link.hreflang);
  });
  openWantedPage();
}
