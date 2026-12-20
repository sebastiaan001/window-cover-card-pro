# Tests

Tests for Window Cover Card Pro. You don't need any of this to use the card.

```bash
npm install
npx playwright install chromium
npm test                                   # checks and functional tests
npm run test:visual -- path/to/old-card.js # also compare every visual page with an older card
```

- **Checks** (in `run.mjs`): every language has every English text, the version has a changelog entry, `hacs.json` points to the card, and every YAML example in the README loads.
- **Functional tests** (`functional/*.html`): pages that mount the card with a fake Home Assistant, act on it (keys, taps, buttons, the editor) and check the result. They use `lib/harness.js`.
- **Visual pages** (`visual/*.html`): pages that only show cards. `--visual` renders each one with an older card and with the current one and reports every page that differs, with before/after/diff images in `test-results/visual`. A difference is not a failure: a change can be on purpose.

GitHub runs all of this on every pull request (`.github/workflows/tests.yaml`) and puts the summary on the run's page.

To add a functional test, copy a page in `functional/`, mount a card with `mount(config, fakeHass([...]))`, and check with `T.eq(name, actual, expected)` or `T.ok(name, condition)` inside `T.run(async () => { ... })`.
