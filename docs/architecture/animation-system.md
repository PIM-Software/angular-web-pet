# Emotional Image System

## Asset resolution

`FloatingAssistantComponent` creates a renderer through `ASSISTANT_ANIMATION_RENDERER_FACTORY` for its visual host, then sends only emotion commands. The factory receives the current injector's `ASSISTANT_ANIMATION_ASSET_PROVIDER`, preserving component-local packs. The controller does not select image paths or formats.

`AssistantAnimationRendererFactory.create(host, assets)` returns an `AssistantAnimationRenderer` with `render(emotion)` and `destroy()`. The default image renderer owns one img, its sizing, native image decoding, labels from `ASSISTANT_EMOTION_LABELS` and Angular URL sanitization. Repeated commands with the same source do not rewrite src, so they do not restart native animation. Hiding disposes the renderer; showing creates a new instance. Widget destruction also disposes it. Destruction removes its own image/badge, source and native handlers without clearing unrelated host content. Retained callbacks from old sources or destroyed instances are ignored. Alternative renderers must release their own timers, listeners and resources in destroy; no additional animation engine is installed.

`AssistantAnimationAssetProvider` exposes `getAsset(emotion)` and `getPreloadAssets()`. Its default implementation snapshots the configured pack when DI constructs it, merges partial overrides into defaults, and returns read-only metadata. Changing the caller's object after construction does not update the pack. Missing values from another implementation can return undefined; the image renderer handles that lookup outcome rather than changing the provider or controller.

The root token works without configuration. `provideAssistantAssets(config)` overrides the token at its injector, including component-local providers, so sibling hosts can resolve different packs without changing parent defaults. See [host configuration](../demo.md#configure-assets-from-the-host).

## Pack policy and budgets

Each emotion has an animated SVG and a matching still. Both use a 200 × 200 viewBox and scale to 104px on desktop and 88px on mobile. Idle, Thinking and Sleeping loop. Other gestures settle into the still pose. Hidden is a visibility mode with a restore button, not a ninth image; its sleeping metadata alias remains for API compatibility.

`assistant-asset-pack.json` is the canonical source for the eight pairs of emotion paths, default preload flags and budgets. The runtime registry/provider and `scripts/check-assistant-assets.mjs` consume the same file. Idle/Hover preload by default; all other emotions are lazy. Overrides accept a string or `{ src?, staticSrc?, preload? }`; omitted source preserves the default, and explicit flags win without mutating input.

| Budget                                                        |   Limit |
| ------------------------------------------------------------- | ------: |
| Per SVG                                                       |  16 KiB |
| All sixteen SVGs                                              |  96 KiB |
| Initial preloaded images                                      |  24 KiB |
| Production HTML + all root JS/CSS + initial images            | 384 KiB |
| Gallery HTML + all root JS/CSS + eight stills + animated Idle | 448 KiB |

The widget bound conservatively includes every root JS/CSS bundle, including future lazy ones. It is based on raw file bytes, not compressed transfer size or a timing benchmark. The guard compares source and built SVGs, checks the viewBox and matching poses, and rejects unexpected files or budget overages. Widget image cost uses the larger of the two preload sets. The gallery has a separate limit in the build guard. It starts with all eight still thumbnails and reuses the Idle still for the large preview when reduced motion is enabled. Browser tests verify native decoding and movement. `npm run assets:check` requires a production build; `npm run check` and CI run it after build.

The build copies only the emotion SVG pairs and the static host SVG example. Authoring PNGs, design sheets, historical GIF/WebP format fixtures and workflow documents are not deployed. The normal demo uses the full default pack. Generic native-format renderer tests remain lower-level compatibility tests; they do not certify arbitrary host animations for reduced motion.

Reduced motion disables CSS float and transitions. The preloader and renderer prefer the configured `staticSrc` when reduced motion is requested. The renderer listens for live preference changes and retains a sleeping still until the emotion changes.

## Gallery playback

The gallery starts the timer for each pose when its image loads. Idle, Thinking and Sleeping get one complete loop. Single gestures have a short hold after the motion ends. The gallery keeps at most one outgoing pose for a brief crossfade. Each visit has a separate identity so late image events cannot restart a stopped or superseded sequence. Reduced motion skips the crossfade and uses stills. The gallery timings do not affect chat or controller timeouts.

## Preloader behavior

The widget passes its injector's provider candidates to `AssistantAssetPreloaderService.preload(candidates)` and exposes `preloadResult`. The root demo no longer makes a second preload call. An explicit service consumer can preload another pack in the same service instance. Only candidates not explicitly disabled are requested; an empty list returns an empty result. No implicit global pack is used.

The service deduplicates identical src strings within a batch and shares pending/successful requests across batches. New sources in another pack are requested. A failed request is evicted for a later explicit retry; there is no automatic retry. Deduplication lasts for the service instance, not across reloads, and does not promise browser-cache residency or deduplicate the renderer's independent visible-image requests.

Each batch returns a Promise of immutable results per unique requested src, in candidate order: loaded; failed with error or timeout; or skipped with image-unavailable. A missing Image API settles immediately without requesting anything or poisoning future calls. Individual load errors, Image construction/source errors and a 15-second deadline settle as results without rejecting the whole batch. Handlers and timers are cleared on settlement; a timed-out image also loses its source. Successful entries remain memoized. Results describe image load completion rather than full animation decoding, transfer size or a performance budget.

The floating demo (`/?widget`) initially preloads only Idle/Hover SVGs. The other six emotions load when selected; it does not preload or request old PNGs or animated fixtures. The caller may await results without blocking widget controls; see [the usage example](../demo.md#observe-configured-preloading).

Recording a failed preload does not itself replace a visible asset; the image renderer independently reacts to lookup/native image failures as described below.

## Visible-image recovery

The renderer uses configured Idle when an emotion has no source (including blank strings) or its native img emits error, including initial image decode failures. It does not change the controller's selected emotion. The fallback image label describes Idle; the panel continues to show the requested emotion. Failed sources are remembered for that renderer instance, including Idle aliases, so they are not retried on repeated renders or looped into themselves.

If Idle is absent or fails, the renderer removes the img/source and displays a `Web` badge inside the existing named mascot button. The badge also covers the first load and recovery after a failed request. During a normal swap, the browser keeps the decoded image visible until its replacement arrives. A 150 ms opacity and position animation settles the new pose. A new source, motion preference change or teardown cancels the effect. Another valid emotion can restore image rendering. Hide/show creates a fresh renderer and permits a new attempt; no retry timer or new timeout policy is added to the renderer. The preloader keeps its independent 15-second deadline/results.

Native handlers are scoped to the active source and removed on destruction. Same-source commands keep the image without restarting GIF playback. Development-only Angular Web Pet warnings are deduplicated and capped at five per renderer, without including configured URLs in those messages. Sanitized results are memoized per source so repeated renders of the same unsafe URL do not amplify Angular diagnostics. Other browser/network/framework diagnostics have their own behavior. No Angular Web Pet warnings are emitted by the production renderer.

See the [asset inventory](../assets.md) for distribution boundaries.
