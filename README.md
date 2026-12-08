# FreeToolBox

Eight free, browser-only tools: invoice PDF generator, image compressor, JSON
formatter, QR code generator, profit calculator, subtitle converter, PDF merger,
and password generator. No account, database, analytics, upload endpoint, or
paid APIs. Only the color theme is stored locally.

## Development

Node 22+ and npm are required.

```sh
npm ci
npm run dev
```

Open http://localhost:3000/freetoolbox/. Build with `npm run build`; the deployable
static export goes into `out/`. The GitHub Pages project base path is
`/freetoolbox`, and the dedicated public demo is https://je26.github.io/freetoolbox/.

```sh
node --test tests/*.test.mjs
npx playwright install chromium
npm run test:e2e
```

The browser suite uses the local static build, unless `TEST_URL` points to the
deployed demo. Synthetic test inputs only. A browser already installed on the
machine can be selected with `CHROMIUM_PATH`.
