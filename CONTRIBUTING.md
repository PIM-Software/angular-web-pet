# Contributing to Angular Web Pet

Start with [the local demo](README.md#run-the-demo) or the [standalone consumer](integration/consumer-host/) to see how the widget behaves in an Angular app.

## Choose where to start

- **Bug or feature** — Search [existing issues](https://github.com/PIM-Software/angular-web-pet/issues) first. Include a minimal reproduction for bugs or a concrete use case for proposals. Agree on scope before starting a large change.
- **Usage question** — Open a question with your Angular version and the smallest example you can share. Remove credentials and personal data.
- **Security concern** — Follow the [private reporting process](SECURITY.md). Keep sensitive details out of issues and pull requests.

Please follow our [code of conduct](CODE_OF_CONDUCT.md).

## Make a change

1. Fork the repository if you need write access. Create a short-lived branch from the latest `main`, such as `fix/chat-focus`.
2. Follow [the development setup](docs/development/getting-started.md) for Node, npm and Chromium. Use `npm start` to run the demo. Rebuild the library after changing its source.
3. Add regression coverage for fixes and tests for new behavior. Update the relevant examples or documentation when the public API changes.
4. Use [Conventional Commits](https://www.conventionalcommits.org/), for example `fix: restore focus when chat closes`. Keep unrelated changes separate.
5. Open a pull request against `main`. Link the tracking issue and use the [PR template](.github/PULL_REQUEST_TEMPLATE.md). A draft is welcome for early feedback.

## Show what you verified

Run `npm run check` before requesting review. It covers formatting, lint, builds, asset budgets, unit tests, Chromium flows and the independent Angular consumer.

| Change               | Helpful evidence                                                               |
| -------------------- | ------------------------------------------------------------------------------ |
| Widget or gallery    | Desktop and mobile viewport sizes, screenshots and keyboard behavior           |
| Animation or artwork | Both motion preferences, asset checks and permission to redistribute the files |
| Package API          | An example in the independent consumer and the corresponding contract tests    |
| Documentation        | Commands you tried and links or examples you verified                          |

Match each acceptance criterion to a command, test or screenshot. Include your environment, failures and any checks you skipped. Explain why a check does not apply when appropriate. Link known defects and follow-up work.

## Review and closure

Respond to review comments and resolve failing checks before merging. Before implementation, record the baseline, scope, exclusions, dependencies and acceptance criteria on the issue. Keep scope changes there and link the completed PR and verification results before closing. Use closing keywords only when the change satisfies every criterion. Close a tracker once its child issues and the combined behavior have been verified. Release tags follow Semantic Versioning.
