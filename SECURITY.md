# Security Policy

## Supported Versions

This project is in development. Report issues against the current development branch and include the exact commit or local package version. There is no supported public release yet.

## Reporting a Vulnerability

Send a private email using the [PIM Software Studio contact page](https://pimsoftware.com.ar/#pim-contact). Use the subject `Angular Web Pet security report`. Avoid public issues, production data and credentials. Ask for a secure transfer channel before sending sensitive attachments.

Include:

- affected component and version;
- reproduction steps or proof of concept;
- impact assessment;
- any suggested remediation.

## Responsible Disclosure

We ask reporters to:

- avoid public disclosure until a fix or coordinated disclosure plan exists;
- avoid accessing data that is not their own;
- avoid service disruption, destructive testing, or social engineering;
- act in good faith and give maintainers reasonable time to respond.

## Response Targets

| Event                                 | Target                  |
| ------------------------------------- | ----------------------- |
| Acknowledge report                    | within 3 business days  |
| Initial triage                        | within 7 business days  |
| Remediation plan for confirmed issues | within 14 business days |
| Coordinated disclosure target         | case by case            |

## Secret Management

- Never commit API keys, tokens, certificates, passwords, or production connection strings.
- Keep credentials in approved secret stores or local ignored files.
- Provide `.env.example` files with safe sample values only.
- Rotate any credential that may have been exposed, including values found in git history.
- Prefer least privilege, short-lived credentials, and separate keys per environment.

## If a Secret Is Exposed

1. Revoke or rotate it immediately.
2. Remove it from current files.
3. Assess and, when appropriate, rewrite git history.
4. Audit access logs and dependent systems.
5. Document the incident and preventive follow-up.
