# Frontend Architecture

| Concern          | Implemented                                                                        |
| ---------------- | ---------------------------------------------------------------------------------- |
| Framework        | Angular 22.3.0, standalone components                                              |
| Change detection | OnPush; Zone.js in application bootstrap                                           |
| State            | Private Signals/computed/effect; readonly public controller                        |
| Styling          | SCSS, CSS custom properties and reduced-motion media query (float/transitions off) |
| Drag             | Angular CDK 22.3.0 (DragDrop and connected overlay)                                |
| Tests            | Angular unit-test builder, Vitest 4/jsdom, zoneless TestBed                        |
| Packaging        | Angular partial/APF library, local private .tgz                                    |

`FloatingAssistantComponent` owns the visual host, emotion controls and drag/keyboard handling. A replaceable renderer factory owns the visual implementation; the default renderer resolves assets and manages one native image plus an owned `Web` badge while loading or when Idle recovery also fails. Image failures do not change controller state or disable the named mascot button. The component creates it when visible, sends emotion changes and disposes it on hide/destruction. Its panel is rendered in the CDK overlay container rather than inside the transformed drag surface; the overlay is disposed with the widget. `AppComponent` is the internal demo host. Its optional acceptance screen mounts one host-local provider and one widget, consumes the public barrel and observes preloadResult. Whitelisted query cases exercise custom configuration and recovery without changing assistant internals; the separate integration fixture validates an installed package; neither example establishes multi-widget support. The mascot opens the chat panel. The example page provides separate controls for testing emotions. Templates use Angular `@if` and `@for` with explicit tracking.

See the [folder structure](../development/folder-structure.md) for the project layout.

Types/API are exported by projects/web-pet/src/public-api.ts and consumed through @pim-software/web-pet. provideAssistant snapshots host configuration and scopes state/storage/controller to the injector. Asset sources, base URL and preload metadata are configurable; storageKey, persistence opt-out, draggable and initialPosition are applied. Internal state/storage are excluded from package exports; the widget's mutable fields are protected and the controller exposes frozen coordinate snapshots. [Package guide](../../projects/web-pet/README.md) covers setup and limits.

The widget supports arrow keys, focus restoration and reduced-motion preferences. Chromium tests exercise viewport constraints and scrolling. Full assistive-technology and cross-browser audits remain outside their scope.
