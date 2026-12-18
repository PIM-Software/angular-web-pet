# Deployment

> Future-phase note: deployment concerns become relevant once backend and publishable frontend artifacts exist. They are not part of the active Phase 1 implementation scope.

## Current State

`npm run build` creates a static Angular demo at `dist/angular-web-pet-demo/browser`. No hosted demo or deployment workflow is established. The topology below is a historical future proposal; backend/database infrastructure is not implemented.

## Target Topology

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
