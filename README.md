# jochiduarte.com.co

Jochi Duarte's personal site: a dark room, a line that says `sudo open cv`, and behind it his CV, a way to write to him
and NousLab. HTML, CSS and JavaScript modules, with no framework and no dependencies.

GitHub Pages serves the `main` branch from the root, so every merge goes live.

- `src/` is what is edited. Every text is in `src/i18n/`.
- `node scripts/build.mjs` builds the site into the root: `index.html`, `es/`, `assets/` and the rest. It is kept in
  the repository and never edited by hand.
- `node --test` runs the tests, and `node scripts/build.mjs --check` says whether what is built is up to date.
