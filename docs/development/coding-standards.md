# Coding Standards

## General Principles

- Prefer small, explicit modules with one clear responsibility.
- Keep public APIs typed and intentionally narrow.
- Avoid future-phase abstractions unless Phase 1 already needs the seam.
- Favor readability over cleverness.
- Keep behavior testable without rendering a full widget when possible.

## Angular Direction

- Use standalone components.
- Prefer signals for local reactive state.
- Keep orchestration logic out of templates.
- Use dependency injection for replaceable providers such as animation assets and storage adapters.
- Use Angular CDK only where it directly supports needed behavior, such as dragging.

## Styling

- Follow the implemented SCSS conventions and CSS custom properties; Tailwind is not configured.
- Keep future theming in mind by avoiding hard-coded brand assumptions in reusable layers.
- Preserve the existing CSS reduced-motion behavior and test any new animated-asset policy.

## Testing

- Unit-test state transitions and fallback behavior.
- Add component tests around public interaction behavior.
- Add manual/demo verification for drag, minimize, hide, and wake flows.
- Avoid snapshot-heavy tests that make animation assets difficult to evolve.

## Documentation

- Update docs when public APIs, folder ownership, or phase scope changes.
- Track backlog, scope, pending decisions, acceptance criteria and validation evidence in GitHub issues. Do not duplicate issue checklists or live status in Markdown.
- Record implementation decisions in the issue/PR; update architecture guides to explain the resulting behavior.

## Commit Hygiene

- Use Conventional Commits.
- Keep changes focused.
- Avoid mixing architectural decisions, assets, and unrelated refactors in one change when they can be separated.
