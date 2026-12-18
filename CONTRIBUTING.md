# Contributing

Thank you for helping improve Angular Web Pet. This repository is intended to stay easy to review, safe to operate, and welcoming to long-term maintainers.

## Development Workflow

1. Open or reference an issue for meaningful changes.
2. Create a focused branch from `develop`.
3. Keep commits small, tested, and documented.
4. Open a pull request early when feedback would reduce rework.
5. Address review comments before requesting final approval.

## Branching Strategy

- `main` is the stable release branch.
- `develop` is the integration branch for active work.
- Use short-lived branches such as `feat/context-events`, `fix/widget-focus`, or `docs/security-policy`.
- Release tags follow Semantic Versioning.

## Commit Conventions

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat: add widget shell
fix: prevent duplicate context events
docs: clarify local setup
```

Prefer one logical change per commit and include a body when the rationale is not obvious.

## Pull Request Guidelines

Pull requests should:

- describe the problem and solution clearly;
- link related issues;
- include tests or explain why they are not applicable;
- update documentation when behavior, setup, or configuration changes;
- stay focused enough to review in one sitting.

## Code Review Expectations

Reviewers should optimize for correctness, maintainability, security, and user impact. Authors are expected to respond to comments, resolve discussions, and avoid merging with known failing checks.

## Local Setup

Use Node 24.23.0/npm 11.21.3, `npm ci`, `npm start` and `npm run check`. See [getting started](docs/development/getting-started.md) for details.

For every PR, link the tracking issue and map each claimed acceptance criterion to a test, command/result or browser evidence with environment and viewport. Known defects outside the PR scope must be linked and described. Do not close an issue for local-only changes or present a build as feature acceptance.

## Testing Expectations

- Add automated tests for new behavior and bug fixes.
- Keep fast unit tests close to the implementation.
- Add integration coverage for API boundaries and high-risk flows.
- Do not merge code with known broken tests unless the exception is explicitly documented.

## Formatting and Linting

- Respect `.editorconfig`.
- Keep generated code and source formatting deterministic.
- Add lint and format commands to every workspace that contains executable code.
- Run the same checks locally that CI runs remotely.

## Documentation

Update documentation when you change:

- public APIs;
- configuration;
- architecture or data flow;
- deployment steps;
- security-sensitive behavior.

Prefer concise explanations, examples that can be executed, and links to the canonical source of truth.

## GitHub Delivery Tracking

Use issues to track delivery and dependencies. Keep setup, usage and architecture in the repository.

Each actionable issue must state the observed problem, baseline, scope/exclusions, acceptance criteria, dependencies, and how each criterion will be verified. Distinguish confirmed defects from hypotheses requiring reproduction.

For closure, link the PR/commit and record exact commands, results and environment. For UI, add viewport and visual evidence. Complete an acceptance-to-evidence table in the PR/issue; missing tests or skipped checks are not passes. A local build, a checklist tick, or issue creation alone does not establish delivery.

Close trackers after their children and the aggregate acceptance are verified. Milestone issue counts measure tracked closure, not test coverage or an automatic product-completion percentage. Record scope changes and phase-advance decisions in the tracker.
