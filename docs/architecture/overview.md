# Architecture Overview

The Angular package lives in projects/web-pet. Its public-api.ts exports a controller with read-only Signals, explicit commands, a standalone widget and typed configuration/provider seams. The mutable state/storage implementation is private. The internal demo imports the compiled dist entry point; the independent host installs a local .tgz outside the checkout.

provideAssistant snapshots host options and provides state/storage/controller in that injector. The widget resolves those services plus local assets/inactivity, owns its renderer and inactivity lifecycle, and uses a connected CDK overlay for controls. A public controller cannot expose writable state or a mutable coordinate alias. Multiple widgets sharing a scope remain unsupported.

The default renderer owns one native image, recovers missing/failed assets through Idle and then a `Web` badge, and never changes requested emotion. The preloader deduplicates provider candidates per source, exposes immutable outcomes and bounds load completion. The package includes eight SVG pairs. Host assetBaseUrl relocates defaults relative to the host's base URL; custom src remains explicit.

Persistence stores only position/collapsed/hidden under the configured key. Opt-out avoids storage entirely, while viewport calculations remain independent of storage availability. Inactivity is optional, protects strong/transient/drag states and cleans up on hide/unmount. [State](assistant-state-machine.md), [lifecycle](widget-lifecycle.md), [images](animation-system.md) and [frontend](frontend.md) describe these details.

The [package guide](../../projects/web-pet/README.md) covers chat, product options and typed actions. The [independent host](../../integration/consumer-host/) verifies the installed archive. Hosts provide authentication, backend services and optional AI integrations.
