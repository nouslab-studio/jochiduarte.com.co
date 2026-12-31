# jochiduarte.com.co

Jochi Duarte's personal site: a dark room, a line that says `sudo open cv`, and behind it his CV, a way to write to him
and NousLab. HTML, CSS and JavaScript modules, with no framework and no dependencies.

GitHub Pages serves the `main` branch from the root, so every merge goes live.

- `src/` is what is edited. Every text is in `src/i18n/`.
- `node scripts/build.mjs` builds the site into the root: `index.html`, `es/`, `assets/` and the rest. It is kept in
  the repository and never edited by hand.
- `node --test` runs the tests, and `node scripts/build.mjs --check` says whether what is built is up to date.

## The new site

`web/` has the site that replaces it: a workshop at night, in Angular, built whole into plain files, in English at `/`
and in Spanish at `/es/`. It needs the Node version of `web/.nvmrc`. Inside `web/`:

- `npm ci --ignore-scripts` installs what it needs, and `npm start` opens it while it is edited.
- `npm test` and `npm run test:scripts` run the tests, and `npm run lint` checks the style.
- `npm run site` builds it and leaves in `web/dist/publish` everything that is published: the site, a page for each old
  address, and the files that the site of before still asks for. It stops when something is missing or too heavy.
- `npm run e2e` tests that folder in real browsers. It runs in GitHub with each pull request.
- The English texts are in the pages, and `npm run texts` takes them out to `web/src/locale/messages.json`. The Spanish ones
  are written in `messages.es.json`, beside it.

`.github/workflows/publish.yml` publishes it, once Settings → Pages → Source says «GitHub Actions». Until then, GitHub
Pages goes on serving the site of before from the root.

What the site is for and how it is built (its PRD and its architecture) are kept outside this public repository, in the
board and the folder of the project.
