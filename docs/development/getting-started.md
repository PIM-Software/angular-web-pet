# Getting Started

## Runtime and installation

Use Node **24.23.0**, pinned in `.nvmrc` and read by CI, with npm **11.21.3**. Package `engines` restricts tooling to the compatible Node 24/npm 11 lines. `.nvmrc` is the reproducibility pin; engines alone are not an exact pin. With nvm installed:

```bash
nvm install
nvm use
node --version
npm --version
npm ci
npx playwright install chromium --only-shell
```

Expected versions: `v24.23.0` and `11.21.3`. Another version manager is fine if it selects these versions. Use the committed `package-lock.json`; routine setup must not regenerate it. No credentials or environment configuration are needed for the frontend demo.

## Demo

```bash
npm start
```

Open <http://localhost:4200>. If occupied, use `npm start -- --port 4202`. The dev server stays running until Ctrl+C. A production build is `npm run build`; the static output is `dist/angular-web-pet-demo/browser`. `npm start` builds the library first, then serves the demo with hot reload. It does not watch library source; use npm run build:library -- --watch separately.

The [demo guide](../demo.md) covers the emotion gallery, the persistent widget at `/?widget` and the host examples.

Chromium tests use local preview ports 4208 and 4209. Override them with `PREVIEW_PORT` and `INTEGRATION_PORT`. On machines where IPv4 loopback is unavailable, use `PREVIEW_IPV6=1 npm run check` to bind both previews to `::1`.

## Verification

```bash
npm run check
```

Individual checks:

| Command                | Purpose                                                                       |
| ---------------------- | ----------------------------------------------------------------------------- |
| `npm run lint`         | ESLint recommended TypeScript and Angular-template rules                      |
| `npm run format:check` | Prettier check of supported repository text files                             |
| `npm run format`       | Apply that formatting                                                         |
| `npm run build`        | Angular production build, including strict template checks and bundle budgets |
| `npm test`             | Builds library then runs Angular/Vitest and Node guards without watch         |

TestBed uses zoneless change detection; the actual application uses Zone.js. Browser QA remains necessary for drag, layout, actual image loading and the application environment. Angular and production Chromium suites cover the emotional system and opt-in inactivity.

CI runs `npm ci`, lint/format/build, asset guards, unit tests, strict browser-spec type checking and Chromium acceptance as mandatory steps on pushes to `main` and PRs targeting it. Failures stop the job; there is no `--if-present` or `continue-on-error` on required checks. Unit-test discovery with no tests also fails.

## Testing dependency compatibility

Angular build 22.3.0 supports Vitest ^4.0.8 and ^5.0.0. The workspace pins Vitest 4.1.12 and runs the Angular unit suite in jsdom.

## Contribution workflow

Branch from the latest `main` and target `main` in your pull request. Link the issue and record the commands, results and environment you tested. [CONTRIBUTING](../../CONTRIBUTING.md) and the PR template define the evidence to include.

## Independent package consumer

npm run test:integration builds/packs the library, copies integration/consumer-host outside the checkout, installs its own lock and the archive, checks public API restrictions and runs desktop/mobile Chromium under /integration/. The host has no alias to repository sources. npm run check includes this validation; CI retains the reports and archive provenance as workflow artifacts. [Package guide](../../projects/web-pet/README.md).
