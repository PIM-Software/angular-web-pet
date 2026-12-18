# Folder Structure

```text
projects/web-pet/
  src/public-api.ts                 limited package exports
  src/lib/                          private widget/state/storage/rendering + colocated specs
  assets/emotions/                  eight animated SVGs and eight stills
  package.json                      package metadata and public entry point
  README.md, LICENSE                standalone package documentation/license
src/app/                            demo using the compiled package entry point
src/testing/providers.ts            zoneless Angular TestBed setup
integration/consumer-host/          independent Angular fixture with its own package/lock
integration/tests/                  installed-archive Chromium tests
assets/demo/                        static host SVG
scripts/                            guards, previews and independent pack/install/API harness
playwright*.config.mjs               normal/external browser configurations
.github/workflows/ci.yml             mandatory checks and artifacts
```

Build output is dist/web-pet for the library and dist/angular-web-pet-demo/browser for the demo. The demo's package alias resolves only the compiled dist entry point. The integration runner copies the fixture outside the checkout, installs the local .tgz without source aliases, and copies its build to dist/integration-host/browser for the confined preview. dist/integration-evidence.json records archive integrity, installed path, Angular deduplication and negative API checks.

The former src/app/shared/assistant implementation was extracted rather than duplicated. Source-internal index.ts is a test convenience, not the public package entry point. [Library guide](../../projects/web-pet/README.md) documents consumption.
