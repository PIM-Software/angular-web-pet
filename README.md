# Angular Web Pet

An animated companion for Angular 22 apps by [PIM Software Studio](https://pimsoftware.com.ar/).

Web Pet reacts to conversations with eight emotions. Each animation has a still alternative for people who prefer reduced motion. Move the mascot with a pointer or keyboard, send a message, or try a suggested prompt. The demo responds locally. Your application can supply its own chat provider and product actions.

## Run the demo

Use Node **24.23.0** (.nvmrc) and npm **11.21.3**:

```bash
npm ci
npm start
```

`npm start` builds the library and serves the Angular demo at <http://localhost:4200>. For another port: `npm start -- --port 4202`. The demo imports the compiled package from dist/web-pet. Rebuild the library after editing it; for concurrent development use `npm run build:library -- --watch` in another terminal.

Select the mascot to open the chat. Drag it along the right edge or use the Up and Down keys. Try `/?example=emotions` for manual emotion controls. Use `/?example=custom`, `lookup`, `missing` or `terminal` to test asset overrides and recovery. The `inactivity` example sets a five-second timer. [Usage guide](docs/demo.md).

## Build and consume the library

```bash
npm run build:library
mkdir -p dist/artifacts
npm pack ./dist/web-pet --pack-destination ./dist/artifacts
```

Install that .tgz in an Angular host and import from `@pim-software/web-pet`. Configure with `provideAssistant`, use `AssistantController` commands/read-only Signals, import `FloatingAssistantComponent`, copy packaged assets and include CDK overlay styles. [Complete package setup](projects/web-pet/README.md). The package is private and packable locally; these commands do not publish it.

## Required checks

```bash
npx playwright install chromium --only-shell
npm run check
```

This runs lint/format, library and demo production builds, SVG and initial-load budgets, non-watch Angular/Vitest and Node suites, strict browser-spec type checking, normal Chromium acceptance, and independent-host integration. `npm test` also builds the library first; `test:unit:built` uses the existing compiled library.

`npm run test:acceptance` builds the normal demo for Chromium; `test:acceptance:built` uses its existing build. `npm run test:integration` builds the library, packs it, creates a temporary Angular host **outside the checkout**, installs that archive, compiles it and checks its public API and browser behavior. The host has its own lockfile and no source aliases/imports to this repository. A dependency tree check rejects a linked package or a duplicated Angular runtime. Its nested base URL /integration/ and relocated companion/ assets exercise host-relative URLs.

The preview servers listen on localhost at ports 4208 and 4209. Override them with `PREVIEW_PORT` and `INTEGRATION_PORT`. Chromium tests use a desktop viewport (1280×720) and an emulated phone (375×667, DPR 3). Angular unit tests run in zoneless jsdom. CI retains browser reports, the archive and integration evidence for 14 days.

## Structure and configuration

- projects/web-pet/ — library, public API, tests, eight animated SVGs, matching stills and a package guide.
- src/app/: internal demo consuming the built package, including executable asset/inactivity examples.
- integration/consumer-host/: separate Angular fixture with its own package/lock; integration/tests/ verifies the installed archive.
- scripts/: asset guard, confined previews and reproducible pack/install/API checks.

`provideAssistant` snapshots storageKey, persistence, draggable, initialPosition, assetBaseUrl, custom assets and inactivity. Its state/storage/controller belong to the host injector. The demo uses `draggable: 'right-edge'` for vertical mouse, touch and keyboard movement. Use the close control on the mascot to hide it and the Mostrar tab to restore it. Suggestions fold inside the conversation after the first message. The default retains localStorage at angular-web-pet:state and drag; persistence:false performs no storage access. Signals are read-only and position values are frozen copies. State/storage services are implementation details, not public imports. One widget per host scope remains the supported setup. [Architecture](docs/architecture/overview.md).

## Project scope and contribution

Read the [roadmap](ROADMAP.md) for project scope and the [asset inventory](docs/assets.md) for packaging boundaries.

Start from `develop` and keep PRs scoped with verification evidence. See [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md) and the [documentation index](docs/development.md).
