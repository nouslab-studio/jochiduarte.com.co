// A plain script, not a module: it has to run before the page is drawn.
{
  const SPANISH_ADDRESS = 'es/';
  // Where the old site had its English pages.
  const OLD_ENGLISH_ADDRESS = 'en/';
  const CHOICE_KEY = 'language';

  const readChoice = () => {
    try {
      return localStorage.getItem(CHOICE_KEY);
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

  const readDeviceLanguage = () => navigator.language.split('-')[0];

  const openWantedLanguage = () => {
    // The Spanish address already says its language.
    if (document.documentElement.lang !== 'en') return;
    const spanishPage = new URL(SPANISH_ADDRESS, location.href).href;
    const oldEnglishPages = new URL(OLD_ENGLISH_ADDRESS, location.href).href;
    // Whoever comes from it, or from an old English page, asked for English, even if that could not be saved.
    if (document.referrer === spanishPage || document.referrer.startsWith(oldEnglishPages)) return;
    if ((readChoice() ?? readDeviceLanguage()) !== 'es') return;
    // The browser keeps drawing this page until the other one answers, and its styles could undo visibility.
    document.documentElement.style.display = 'none';
    location.replace(spanishPage + location.hash);
  };

  document.addEventListener('click', (event) => {
    const link = event.target.closest('#other-language');
    if (link) saveChoice(link.hreflang);
  });
  openWantedLanguage();
}
