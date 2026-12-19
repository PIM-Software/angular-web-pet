# Angular Web Pet demo

The Angular application is an internal demo of the @pim-software/web-pet library. A separate integration host installs its local archive outside this checkout. The local chat uses a demo provider. [Getting started](development/getting-started.md) covers Node 24.23.0/npm 11.21.3, `npm ci`, `npm start` and all required checks.

## Embed inside this Angular workspace

```ts
import { FloatingAssistantComponent } from '@pim-software/web-pet';
```

Add it to a standalone component's imports, then render:

```html
<pim-floating-assistant />
```

The root AppComponent consumes the compiled entry point. [Package setup](../projects/web-pet/README.md) covers provideAssistant, peers, overlay styles, packaged asset copying and the independent host. Use one widget per host scope.

## Manual demo flow

1. Start with `npm start` and open <http://localhost:4200>. Select an emotion to see its animation and controller command. **Reproducir todas** or the large mascot cycles through the gallery. Pause, select a pose or copy the command to stop playback. The gallery follows changes to the system's reduced-motion preference.
2. Choose **Probar chat**. Type a message or try a suggested query. Suggestions fold after the first message and can be reopened in the same panel. Escape inside the chat returns to the gallery. Gallery preferences stay in memory for this visit.
3. Choose **Modo flotante** (`/?widget`) for a persistent widget. Click the small mascot or press Enter or Space on it to open the chat. Drag along the right edge or focus the mascot and press Up or Down (20px per press). Reload to restore its height.
4. Minimize or press Escape inside the panel to return to the mascot. Use the close button to hide it. **Mostrar** restores the mascot and keyboard focus. This mode remembers visibility on reload.
5. Open `/?example=emotions` for manual controls alongside the floating widget.

The panel uses a CDK connected overlay to stay within viewport bounds at all four corners. In short viewports it scrolls internally so every control stays reachable. Resize/orientation and reload re-evaluate the mascot/overlay position. Reset preferences by removing `angular-web-pet:state` from local storage.

## Executable acceptance host

The normal demo links to `/?example=custom`. Choose a whitelisted case; changing the link reloads the host and keeps saved visibility/position preferences:

| Query    | What the host changes                                                                  | Expected result after Pensar                                                              |
| -------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| emotions | Select any of the eight emotions, including Hover on touch screens.                    | Each emotion uses its still when reduced motion is enabled.                               |
| custom   | Local provider selects the shipped static Thinking SVG and preloads it; Hover is lazy. | Custom image, requested state thinking; preload outcomes visible.                         |
| lookup   | Public provider contract returns no Thinking metadata.                                 | Configured Idle image while the requested state stays thinking.                           |
| missing  | Thinking points at an intentionally absent file.                                       | Real404 from the preview server; failed preload is reported, visible image recovers Idle. |
| terminal | Thinking and Idle point at absent files.                                               | `Web` badge, no broken image; host and widget controls stay usable.                       |

Use **Mostrar asistente** first if it was hidden. **Pensar**, **Confirmar brevemente**, **Volver a reposo**, **Ocultar asistente** and **Mostrar asistente** call the public state commands. Confirmation resets after the existing 1.8-second default. Preload counts come from the child component's readonly preloadResult Promise, not a second preload call. Scenario copy is explicitly the expected outcome, not an automated pass indicator.

`src/app/demo/` imports the compiled assistant package entry point; the provider is scoped to that host. AppComponent renders the example instead of the normal widget, preserving the single-widget limitation. This is executable consumption within the Angular workspace, separate from the independent installed-archive host. Static host overrides follow the approved visual policy. Missing URLs are intentional only in the opt-in failure examples; they are not copied to the build.

### Repeatable acceptance

```bash
npm ci
npx playwright install chromium --only-shell
npm run check
```

On Linux without browser system packages, use `npx playwright install --with-deps chromium --only-shell`. For only the browser suite, use `npm run test:acceptance`; with an already built/checked production bundle, use `npm run test:acceptance:built`. The latter also type-checks browser specs.

Angular acceptance in `src/app/demo/assistant-system.acceptance.spec.ts` mounts the real host/widget, verifies local DI, defaults, preload outcomes, commands, lookup/native-event fallback, terminal controls, missing Image and renderer replacement through public tokens. Image loading is controlled in jsdom; it does not prove real decode/network behavior. Playwright `e2e/assistant-acceptance.spec.ts` uses the production build and genuine local HTTP404 responses with no network interception. It runs desktop 1280×720 and mobile 375×667/DPR3 and rejects uncaught page errors. Tests also preserve default pack selection and reduced-motion behavior.

The preview server serves only dist/angular-web-pet-demo/browser on 127.0.0.1, does not fall back to index.html for missing images, and refuses paths outside that directory. It is a test utility, not a production deployment server. Port 4208 must be free, or set PREVIEW_PORT consistently for the test command. Browser contexts are isolated; the artifact guard certifies the normal default pack, not arbitrary host configurations.

Reports, traces on failure and case screenshots are generated under playwright-report/ and test-results/ (Git-ignored). CI uploads them for 14 days.

## Controller API

`AssistantController` exposes read-only emotion/hidden/collapsed/dragging/position Signals and explicit commands:

```ts
setEmotion(emotion: AssistantEmotion): void;
temporaryEmotion(emotion: AssistantEmotion, durationMs?: number): void;
resetEmotion(): void;
show(): void;
hide(): void;
minimize(): void;
restore(): void;
setPosition(position: Readonly<AssistantPosition>): void;
```

The emotion vocabulary is `idle | hover | thinking | talking | success | error | confused | sleeping | hidden`. Position is a frozen copy and Signals have no setter. Mutable state/storage and widget signal fields are private/protected. provideAssistant applies storageKey, persistence, draggable, initialPosition, assetBaseUrl, assets and inactivity. See the host example below.

## Configure assets from the host

Configure the application (or a standalone component's providers) without editing the widget:

```ts
import { ApplicationConfig } from '@angular/core';
import { provideAssistantAssets } from '@pim-software/web-pet';

export const appConfig: ApplicationConfig = {
  providers: [
    ...provideAssistantAssets({
      assets: {
        thinking: { src: 'assets/demo/host-thinking.svg', preload: false }
      }
    })
  ]
};
```

This is an optional static host override example; the normal demo's app.config.ts uses the default pack. The static SVG example is available in the build. Supply the file and adjust the host build's asset copying when using another path. String overrides such as `idle: 'assets/host/idle.svg'` remain supported; unrelated defaults are preserved. A metadata-only `{ preload: false }` override keeps the default source. Supply a matching staticSrc when overriding an animated image. Generic GIF-format tests do not establish reduced-motion compliance for an animated host override.

Consumers can inspect the same resolved metadata:

```ts
import { inject } from '@angular/core';
import { ASSISTANT_ANIMATION_ASSET_PROVIDER } from '@pim-software/web-pet';

const assets = inject(ASSISTANT_ANIMATION_ASSET_PROVIDER);
const thinking = assets.getAsset('thinking');
const candidates = assets.getPreloadAssets();
```

The default provider resolves all nine emotions including confused/hidden. Hidden is still a visibility mode with a restore button. The provider snapshots configuration when constructed; returned metadata/candidate collections are read-only. Sibling injectors can configure independent packs, and each widget needs its own host scope for state and storage.

provideAssistantAssets configures assets/base URL only. Use provideAssistant for storage, drag, initial position and inactivity; use the renderer token for replacement. Configuration is a snapshot per mount, not live pack mutation.

## Configure automatic inactivity

The normal demo preserves manual sleeping. To opt in, provide a configuration on the application or the standalone host component containing the widget:

```ts
import { provideAssistantInactivity } from '@pim-software/web-pet';

// Add to the application/host component providers:
const inactivityProviders = provideAssistantInactivity({
  enabled: true,
  timeoutMs: 60000
});
```

Spread `...inactivityProviders` into providers, alongside other providers. `AssistantInactivityConfig`, `ASSISTANT_INACTIVITY_CONFIG` and the helper are exported from the package entry point. The default is disabled; enabling without a timeout uses 60000 ms. Durations must be positive integers up to 2147483647 ms; invalid values use 60000 ms, without implicitly enabling the feature. The helper takes an immutable snapshot. Direct token overrides are normalized when the widget mounts. Configuration is per injector/mount, with no runtime toggle API; use a new host scope to change it. State belongs to the provideAssistant host scope, with root fallback defaults. Multiple widgets sharing a scope remain unsupported.

Open `/?example=inactivity` for an opt-in **5000 ms** example. Leave the page untouched to see **durmiendo**, then move the pointer, tap/click or use a non-modifier key to wake it. Pensar preserves thinking across the deadline; Confirmar brevemente remains transient and then starts a new full inactivity interval. Hide stops tracking; show restores idle and starts a full interval. Existing custom/failure examples keep tracking disabled.

When enabled and visible, trusted document pointerdown/click, pointermove with nonzero movement, keydown except Shift/Control/Alt/Meta alone, and wheel restart the interval. This includes host content and the overlay. Focus/scroll events, synthetic dispatchEvent and repeated programmatic idle/show/position updates do not extend it. Browser isTrusted is an activity filter, not a security boundary. Existing explicit commands and mascot interactions keep their command semantics; calling them from a script is still a command, not evidence of human input.

Only idle or parked hover can automatically sleep. Thinking/talking/confused/success/error, every transient (even temporary idle/hover/sleeping), and dragging are protected. Returning from a protected state starts a new full interval. With the default `wakeOn: 'page'`, activity wakes the assistant without replacing protected emotions. With `wakeOn: 'assistant'`, activity outside the widget leaves it asleep. The internal state service’s readonly transient Signal allows internal lifecycle consumers to observe a temporary emotion even when the selected emotion does not change. Hide/destroy cancel the timer and detach document listeners; show/remount starts a fresh cycle. No input content, telemetry, session or backend state is collected.

The non-watch unit suite exercises exact deadlines and cancellation with fake timers. `e2e/assistant-inactivity.spec.ts` controls the browser clock, compares real input with synthetic dispatch, checks the normal opt-out demo, priority and hide/show on both configured viewports. Screenshots capture actual sleeping/awake/restored output.

## Replace the renderer

The internal barrel exports `AssistantAnimationRenderer`, `AssistantAnimationRendererFactory` and `ASSISTANT_ANIMATION_RENDERER_FACTORY`. Supply a factory at the application or component injector:

```ts
import {
  ASSISTANT_ANIMATION_RENDERER_FACTORY,
  AssistantAnimationRendererFactory
} from '@pim-software/web-pet';

const textRenderer: AssistantAnimationRendererFactory = {
  create(host, _assets) {
    const output = host.ownerDocument.createElement('span');
    host.appendChild(output);
    return {
      render(emotion) {
        output.textContent = emotion;
      },
      destroy() {
        output.remove();
      }
    };
  }
};

// Add to application/component providers:
const rendererProvider = {
  provide: ASSISTANT_ANIMATION_RENDERER_FACTORY,
  useValue: textRenderer
};
```

The widget sends the same emotion commands regardless of implementation. Each create call receives its own host and the widget's resolved asset provider. Hide destroys that renderer; show creates a fresh one at idle. Unmount destroys the active instance. A custom renderer must release its own nodes, timers, listeners and other resources in destroy. State and storage services remain shared; this seam does not establish multi-widget support.

The default implementation owns one img, sanitizes its source with Angular and avoids rewriting an unchanged source. It uses the browser's native PNG/GIF/WebP/SVG support. Replacement and teardown tests use an alternative renderer with an actual running interval, verifying that hide and destruction stop it. No engine-specific controller code is required.

## Observe configured preloading

Use the current injector's provider rather than passing a global registry:

```ts
import { inject } from '@angular/core';
import {
  ASSISTANT_ANIMATION_ASSET_PROVIDER,
  AssistantAssetPreloaderService,
  AssistantAssetPreloadResult
} from '@pim-software/web-pet';

const assets = inject(ASSISTANT_ANIMATION_ASSET_PROVIDER);
const preloader = inject(AssistantAssetPreloaderService);
const completion: Promise<readonly AssistantAssetPreloadResult[]> = preloader.preload(
  assets.getPreloadAssets()
);

completion.then((results) => {
  const failures = results.filter((result) => result.status === 'failed');
  // The host can record outcomes without delaying widget interaction.
  console.log(failures);
});
```

The widget already starts this operation and exposes its readonly `preloadResult` Promise for callers with a component reference. A second explicit service call reuses in-flight/successful identical sources; another provider can add new sources. Results are immutable snapshots per unique src string: `{ src, status: 'loaded' }`, `{ src, status: 'failed', reason: 'error' | 'timeout' }` or `{ src, status: 'skipped', reason: 'image-unavailable' }`. An empty/disabled list completes with `[]`. An individual failure does not reject the batch; every image has a 15-second deadline. Failed sources may be retried by a later explicit call; there is no automatic retry. A missing Image API is safe and does not cache a skipped result.

The per-service memoization does not guarantee persistent browser-cache residency or coordinate visible image requests made by the renderer. It reports load completion, not every animated frame's decoding or a performance score. Pending background preload work is bounded by the deadline and shared across widgets; hiding a widget only disposes its renderer. A failed preload does not directly trigger image replacement; the renderer handles its own native image events independently.

## Image failure recovery

A missing/blank emotion source or native load/decode error uses the configured Idle image. This only changes the visual: the requested state and selected panel action remain intact. If Idle is also missing, fails, or aliases the same failed URL, the broken img is removed and a visible `Web` badge keeps the existing mascot button recognizable. The badge covers the initial load and recovery after an error. During a normal pose change the previous image remains visible until the new one loads. The button's accessible name and keyboard commands still open/minimize the panel and move/hide/restore the widget.

A failed src is not retried during that renderer instance. Select another valid emotion to recover, or hide/show to create a fresh renderer and try again. Dev-only Angular Web Pet warnings are deduplicated, with a maximum of five per renderer; production emits none. Sanitized URL results are memoized per source so a suppressed unsafe URL does not repeatedly trigger Angular warnings. HTTP errors and other framework diagnostics are separate. There are no automatic retry timers; native errors drive recovery. Unmount removes the owned image, badge and handlers.

For a manual local test, temporarily replace the demo provider's assets with deliberately absent paths:

```ts
...provideAssistantAssets({
  assets: {
    thinking: { src: 'assets/demo/missing-thinking.svg', preload: false },
    idle: { src: 'assets/demo/missing-idle.png', preload: false },
    hover: { preload: false }
  }
})
```

First omit the idle override and select Thinking: the panel stays on Thinking while the default Idle image appears. Then add the idle override, reload and select Thinking: `Web` appears without a broken icon; minimize, Arrow keys, Hide and restore remain operable. Selecting another valid emotion restores its image. Restore the normal provider configuration after this deliberate failure test. These absent files are not shipped as part of the demo's normal pack.

## Images and persistence

`assistant-assets.ts` derives default paths from assistant-asset-pack.json and supplies labels; the image renderer resolves sources through the asset provider. Eight animated SVGs and eight matching stills live under projects/web-pet/assets/emotions and are copied into the package. The demo also copies a static host SVG. The widget preloads candidates resolved by its own provider; idle/hover are the defaults and other emotions are lazy unless preload true is explicit. The floating mode preloads only Idle/Hover SVGs and loads the other six emotions on demand. The gallery shows eight still thumbnails and one large preview. Missing/failed images recover through the renderer as described below.

localStorage uses key `angular-web-pet:state` and payload:

```json
{ "x": 200, "y": 150, "collapsed": true, "hidden": false }
```

Coordinates are rounded when written. Invalid JSON/types, offscreen positions and denied storage recover safely. Only these UI preferences persist; emotion restarts idle after a reload. provideAssistant configures storageKey and persistence. persistence:false performs no storage getter/read/write access; geometry still uses the viewport. Valid saved position wins over a configured initialPosition, while blocked/invalid storage falls back safely.

## Current limits

The widget supports one instance per host scope. The [package guide](../projects/web-pet/README.md) covers local chat and host providers. Hosts supply any backend, authentication or AI integration. The [asset budgets](architecture/animation-system.md#pack-policy-and-budgets) apply to the default pack. Browser tests use Chromium with desktop and mobile emulation.
