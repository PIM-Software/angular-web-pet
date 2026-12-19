# @pim-software/web-pet

Angular Web Pet is a standalone Angular widget with chat, expressive characters, host commands and optional inactivity detection. Install the private package from a local archive. Version 0.2.0 was tested with Angular and CDK 22.3.0, RxJS 7.8.2, TypeScript 6.0.3, Node 24.23.0 and npm 11.21.3.

The MIT license in the included `LICENSE` file covers both the code and the 16 original mascot SVGs in `assets/emotions/`. You can reuse or modify those images separately. Include the copyright and permission notices when redistributing them. Custom artwork supplied by a host retains its own licensing terms.

## Installation

Build/pack from the repository, then in an independent Angular application:

```bash
npm install /path/to/pim-software-web-pet-0.2.0.tgz
```

Angular common/core/platform-browser, CDK and RxJS are peer dependencies and must match the exact versions above. Keep a single Angular runtime. Add CDK structural overlay styles to the host build:

```json
"styles": ["node_modules/@angular/cdk/overlay-prebuilt.css", "src/styles.css"]
```

Copy all sixteen packaged SVG files to a URL chosen by the host, for example in Angular assets:

```json
{
  "glob": "*.svg",
  "input": "node_modules/@pim-software/web-pet/assets/emotions",
  "output": "companion/emotions"
}
```

Use `assetBaseUrl: 'companion/'`. With a /integration/ base href this requests /integration/companion/emotions/..., not the demo's root assets. Default assetBaseUrl is assets/. Custom src overrides are preserved as supplied; the host must serve those files itself.

## Embed and configure

```ts
import { Component, inject } from '@angular/core';
import {
  AssistantController,
  FloatingAssistantComponent,
  provideAssistant
} from '@pim-software/web-pet';

@Component({
  selector: 'host-screen',
  standalone: true,
  imports: [FloatingAssistantComponent],
  providers: provideAssistant({
    name: 'Luma',
    storageKey: 'my-host:assistant',
    persistence: false,
    draggable: false,
    initialPosition: { x: 80, y: 120 },
    assetBaseUrl: 'companion/',
    inactivity: { enabled: true, timeoutMs: 60000 }
  }),
  template: `<button (click)="assistant.setEmotion('thinking')">Pensar</button
    ><pim-floating-assistant />`
})
export class HostScreen {
  readonly assistant = inject(AssistantController);
}
```

Application-level providers also work. Put the controller consumer and widget in the configured host scope. Configuration is a snapshot per mount; runtime configuration mutation is unsupported. Use one widget per host scope; multiple widgets sharing a scope are unsupported.

| Option          | Default / behavior                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| name            | `Web Pet`. Sets the heading, assistant messages and accessible widget labels. Blank names use the default.                                                          |
| storageKey      | angular-web-pet:state; blank uses default. Custom keys isolate preferences.                                                                                         |
| persistence     | true, preserving the demo. false performs no localStorage read, write or getter access; existing data is retained untouched.                                        |
| draggable       | `true` allows free movement. `'right-edge'` docks to the right and allows vertical dragging or Up/Down keys. `false` disables user movement.                        |
| initialPosition | Bottom-right if omitted/nonfinite. Finite input is copied and clamped to the real viewport. A valid saved position wins; invalid/blocked storage falls back safely. |
| assetBaseUrl    | assets/. Relative paths respect the host base URL. Custom src is not prefixed.                                                                                      |
| assets          | Partial string or src/staticSrc/preload overrides; unaffected defaults are preserved. Idle/Hover preload by default.                                                |
| inactivity      | Disabled by default. A positive integer up to 2147483647 ms is accepted. Invalid durations fall back to 60000 ms. Strong/transient/drag states retain priority.     |

## Controller

Commands: setEmotion, temporaryEmotion (1800ms default), resetEmotion, hide, show, minimize, restore and setPosition. setPosition ignores nonfinite coordinates and clamps finite coordinates to the viewport. Show restores a hidden widget to idle but is idempotent while already visible. Minimize collapses controls without showing a hidden widget or changing emotion. Restore shows and expands controls. Hide collapses and cancels transient state.

Read-only Signals: emotion, hidden, collapsed, dragging and position. Position values are frozen copies, so consumers cannot mutate internal coordinates. Mutable state/storage services and widget signal fields are not public API. Only import the package entry point; internal/deep imports are unsupported and blocked by package exports. These type/API constraints prevent accidental bypass, not malicious JavaScript or a security boundary.

The entry point also exposes typed asset configuration/provider contracts, renderer replacement token/contracts, preloader results/service and inactivity configuration. A custom renderer owns and releases its resources. Image failure recovers through configured Idle, then a badge derived from the configured name; it does not rewrite requested emotion or disable controls. The default pack uses animated SVG images with a matching static SVG per emotion. Hosts migrating from the WebP pack must update the copy glob above. The host may override individual images or provide a complete pack.

## Validation and limits

The repository's npm run test:integration packs the library, installs it in a copied host outside the checkout with its own lock, verifies a single Angular runtime, compiles the host, checks forbidden API writes/imports and runs Chromium under /integration/ on desktop/mobile emulation. No registry publication, deployment, physical-device, cross-browser or full screen-reader acceptance is implied. The fixture adds the archive to a temporary copy of its lockfile and runs `npm ci`. The checked-in lockfile stays unchanged.

The package provides the chat interface and a replaceable provider. The host handles network calls, authentication and any AI integration.

## Host-owned sprite packs

The package includes only the default mascot. To use your own images, serve two WebP files per visible emotion from your host. For example, provide `thinking.webp` and a reduced-motion alternative named `thinking-still.webp`. Repeat for idle, hover, talking, success, error, confused and sleeping.

```ts
import { provideAssistant, spriteAssetConfig } from '@pim-software/web-pet';

const providers = provideAssistant(spriteAssetConfig('companion/sprites/'));
```

The helper requires the host URL. Idle and Hover preload by default. The renderer and preloader prefer `staticSrc` for reduced motion. The renderer also responds to live preference changes. If you supply just one override, set `assets` directly on `provideAssistant` and keep the packaged defaults for other emotions.

## Host chat provider

Override the public token in the same injector scope as the widget. The default provider keeps the local 600ms demonstration response.

```ts
import {
  ASSISTANT_CHAT_PROVIDER,
  AssistantChatProvider,
  provideAssistant
} from '@pim-software/web-pet';

const hostChat: AssistantChatProvider = {
  async reply({ text, signal }) {
    signal.throwIfAborted();
    return { kind: 'message', text: 'Respuesta del host: ' + text };
  }
};

const providers = [
  ...provideAssistant({ persistence: false }),
  { provide: ASSISTANT_CHAT_PROVIDER, useValue: hostChat }
];
```

`AssistantChatRequest` contains trimmed text, a frozen snapshot of the conversation and an AbortSignal. Messages have readonly author/text/timestamp fields; timestamps are ISO strings. The provider returns `{ kind: 'message', text }` or `{ kind: 'empty' }`, as well as the product response below. Throw/reject to report failure. The widget displays a safe error and a retry action; the provider's raw exception is not shown. Retry repeats the failed request without appending the user message again.

Pass the signal through the host's HTTP adapter and stop its subscription/work on abort. The widget aborts on explicit cancellation and destruction. It also ignores late resolutions/rejections from providers that disregard abort. It clears its own in-memory history when destroyed; closing the chat preserves history for that widget mount.

The library owns pending/error/empty UI and prevents parallel duplicate sends. The host owns authorization, session lifecycle, URLs, credentials and response mapping. On logout or a change in privileges, unmount the widget and dispose of host-owned data. For example, a catalog host can map a product ID to its own inventory service and check access on the server before returning stock.

The independent consumer's `?case=chat` fixture imports only the installed package and exercises error, retry, empty, cancellation and unmount/remount. Its deliberately noncooperative slow response tests stale-reply isolation.

### Suggested queries and chat reactions

The chat includes a “¿Qué puedo hacer?” chip by default. The built-in demo provider answers it with guidance on using the chat. An installed host can replace the suggestions and answer each prompt through its own provider:

```ts
provideAssistant({
  wakeOn: 'assistant',
  name: 'Luma',
  inactivity: { enabled: true },
  chat: {
    subtitle: 'Consultas del catálogo',
    conversationLabel: 'Conversación del catálogo',
    suggestions: [
      { label: '¿Qué puedo hacer?', text: 'ayuda' },
      { label: 'Ver opciones', text: 'opciones' }
    ]
  }
});
```

Clicking the mascot opens the conversation and its suggestions in one panel. Escape minimizes it and returns focus to the mascot. Minimizing keeps the current conversation and draft. Emotion controls are available in the repository's technical demo (`/?example=emotions`); hosts can still drive them via `AssistantController`.

To migrate an existing host, put its shortcuts in `chat.suggestions` and remove the separate launcher or suggestions menu. `chat.launcherLabel` is deprecated and no longer displayed; `chat.subtitle` and `chat.conversationLabel` still work.

Up to six suggestions appear in an inline disclosure in the chat. It starts open and folds after the first message. An empty array hides the chips. A chip sends its `text` through the same cancellable provider as a typed message. Hosts can call `FloatingAssistantComponent.sendQuery(text)` to send a prompt and open the chat. It returns false when a prompt is blank, too long, or another request is pending.

The chat shows thinking while awaiting the provider. It briefly shows talking after a reply, confused for empty results, and error for a failure. An explicit host emotion takes precedence. Cancellation clears the automatic reaction and stale replies are ignored.

With `wakeOn: 'assistant'`, activity elsewhere on the page leaves the character asleep. Interacting with the mascot or chat wakes it. This is the setting returned by `spriteAssetConfig`. The default without the helper is `wakeOn: 'page'`.

### Product options and actions

A host can return up to **5** `AssistantChatProduct` options. Distinguish presentation/variant in the supplied labels and use a stable, opaque `id` for each exact option. Repeated names are allowed; repeated IDs within a response are rejected. This contract uses actions, without constructing navigation URLs:

```ts
const hostProducts: AssistantChatProvider = {
  async reply({ action, signal }) {
    signal.throwIfAborted();
    if (action) {
      // The host routes action.productId + action.actionId to its own adapter.
      return { kind: 'message', text: 'Opción elegida: ' + action.productId };
    }
    return {
      kind: 'products',
      text: 'Elegí una opción.',
      products: [
        {
          id: 'pot-blue-10',
          name: 'Maceta de cerámica',
          presentation: '10 L',
          priceLabel: '$ 3.200',
          variant: 'Azul noche',
          imageUrl: 'host-assets/pot.svg',
          actions: [{ id: 'stock', label: 'Consultar stock' }],
          availability: [
            { code: 'north', label: 'Norte', status: 'available' },
            { code: 'south', label: 'Sur', status: 'unknown' }
          ]
        }
      ]
    };
  }
};
```

`request.action` is a frozen `AssistantChatAction` with exactly `productId` and `actionId`. Only a listed action can dispatch. The widget appends a user entry, locks all product actions while pending and routes it through the same provider. Retry preserves the selected IDs and does not append that entry twice. Cancel/destroy discard late action responses too. Responses append immutable snapshots; earlier cards remain history, rather than silently changing stock. The host may return another product response with fresh availability.

Each product requires 1–3 actions and accepts up to 8 physical locations. Availability has distinct `available`, `out_of_stock`, `unknown`, `pending` and `error` states; an optional `reason` explains partial failure without converting it into no stock. An empty product array uses the empty-result UI. Invalid/duplicate IDs or unknown states fail safely with retry. IDs must be nonblank, unpadded strings of at most 128 characters; product names, presentation, variant, price labels and reasons at most 300; action and location labels at most 120. The host should return its best five matches rather than an unbounded catalog.

All labels render as escaped text. Optional image URLs allow HTTPS or relative paths resolved against the host base URL (maximum 2048 characters); HTTP, protocol-relative, data, blob, JavaScript, backslashes and control characters are omitted. Missing or broken images leave the full card width for the product details. The optional `priceLabel` is formatted by the host. Image requests send no referrer; URLs are not an access-control mechanism, so the host still controls its origins/CSP and must avoid secrets in URLs. No arbitrary HTML, routing code, host-specific DTOs or API keys enter the card contract.

`?case=products` in the installed independent host uses synthetic options with the same name and distinct variants/IDs. It exercises selection, retry of a stock action, partial per-location failure, cancellation, a missing image, escaped labels and empty results. All product data and stock responses are local fixtures.
