# Product Goals

## Primary Goals

| Goal                                          | Why it matters                                                    |
| --------------------------------------------- | ----------------------------------------------------------------- |
| Create a reusable assistant widget foundation | Establish the product surface before adding AI complexity         |
| Make the assistant feel visually responsive   | Build trust and personality through interaction feedback          |
| Keep integration friction low                 | Encourage adoption inside existing applications                   |
| Preserve architectural headroom               | Avoid rewriting the widget when chat, context, or AI arrive later |
| Support enterprise customization over time    | Allow future theming and client-specific presentation             |

## Current Phase Goals

Phase 1 should produce:

- a floating assistant shell;
- emotional animation support;
- hover, click, drag, minimize, hide, and inactivity behavior;
- position persistence;
- typed extension points for later phases.

## Non-Goals Right Now

- shipping a generic chatbot;
- building a backend;
- sending prompts to AI providers;
- autonomous workflows;
- authentication and tenancy;
- knowledge retrieval;
- broad enterprise administration.

## Success Signals

- The assistant can be embedded in a demo host app with little setup.
- The widget feels intentional rather than ornamental.
- The codebase has obvious seams for future chat, context, and AI work.
- The first public API is small enough to understand quickly.
