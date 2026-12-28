# Deployment

## GitHub Pages demo

The [live demo](https://pim-software.github.io/angular-web-pet/) runs entirely in the browser. GitHub Pages serves the root of the `gh-pages` branch over HTTPS. Updates are manual.

From a clean checkout of `main`, build for the project URL.

```sh
npm ci
npm run build:library
npx ng build angular-web-pet-demo --configuration production --base-href /angular-web-pet/
```

In a separate checkout of `gh-pages`, replace the previous demo files with the contents of `dist/angular-web-pet-demo/browser/`. Keep an empty `.nojekyll` file and copy `LICENSE` and `dist/angular-web-pet-demo/3rdpartylicenses.txt` to the branch root. Review the diff, commit with the source revision and push to `gh-pages`. After deployment, verify the gallery, chat and floating mode at the live URL.

## Proposed backend topology

The following sections describe a future backend. The demo uses local replies.

- Static or CDN-hosted widget assets.
- ASP.NET Core API deployed behind HTTPS termination.
- Managed PostgreSQL database.
- Environment-scoped secret management.

## Deployment Expectations

- Separate development, staging, and production environments.
- Use migrations as part of controlled release workflows.
- Require health checks, structured logging, and rollback plans.
- Keep provider credentials out of client bundles.

## Release Hygiene

- Use Semantic Versioning.
- Record notable changes in `CHANGELOG.md`.
- Tag release commits from `main`.
- Verify configuration, database migrations, and monitoring before promotion.
