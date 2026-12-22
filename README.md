# Angular Web Pet

Give your Angular 22 app a floating mascot that thinks while a request runs, celebrates a save and opens a chat on demand. Choose from eight animated SVG expressions or bring your own artwork.

[Run the demo](#run-the-demo) · [Explore the poses](#emotion-gallery) · [Add to an app](#add-web-pet-to-an-angular-app) · [API guide](projects/web-pet/README.md) · [Contribute](CONTRIBUTING.md)

[![Web Pet demo in Spanish with the floating robot, eight expressions and the Angular command for the idle pose](docs/images/web-pet-gallery.png)](#run-the-demo)

The standalone component supports keyboard and touch controls, reduced motion and optional position persistence. Your app can read state through Angular signals and supply its own chat provider. The demo replies locally without an account or API key.

## Run the demo

Use Node **24.23.0** and npm **11.21.3**. From a terminal, run

```bash
git clone https://github.com/PIM-Software/angular-web-pet.git
cd angular-web-pet
npm ci
npm start
```

Open the [local gallery](http://localhost:4200/). The interface is in Spanish.

1. Choose an emotion or press **Reproducir todas** to cycle through all eight. Copy the controller command below the gallery.
2. Select **Probar chat** and try a suggested prompt. Press Escape in the chat to return to the gallery.
3. Switch to [Modo flotante](http://localhost:4200/?widget). Drag the mascot along the right edge or focus it and press ↑ or ↓. Reload to see the saved position.

Try the [five-second sleep timer](http://localhost:4200/?example=inactivity) or [custom artwork](http://localhost:4200/?example=custom). The [demo guide](docs/demo.md) also covers image failures and recovery.

## Emotion gallery

Select a pose to open its animated SVG. Each pose ships with a still image for reduced motion.

| <a href="projects/web-pet/assets/emotions/web-pet-idle.svg"><img src="projects/web-pet/assets/emotions/web-pet-idle-still.svg" alt="Idle" width="110" /></a> | <a href="projects/web-pet/assets/emotions/web-pet-hover.svg"><img src="projects/web-pet/assets/emotions/web-pet-hover-still.svg" alt="Hover" width="110" /></a> | <a href="projects/web-pet/assets/emotions/web-pet-thinking.svg"><img src="projects/web-pet/assets/emotions/web-pet-thinking-still.svg" alt="Thinking" width="110" /></a> | <a href="projects/web-pet/assets/emotions/web-pet-talking.svg"><img src="projects/web-pet/assets/emotions/web-pet-talking-still.svg" alt="Talking" width="110" /></a> |
| :----------------------------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
|                                                                            `idle`                                                                            |                                                                             `hover`                                                                             |                                                                                `thinking`                                                                                |                                                                               `talking`                                                                               |

| <a href="projects/web-pet/assets/emotions/web-pet-success.svg"><img src="projects/web-pet/assets/emotions/web-pet-success-still.svg" alt="Success" width="110" /></a> | <a href="projects/web-pet/assets/emotions/web-pet-error.svg"><img src="projects/web-pet/assets/emotions/web-pet-error-still.svg" alt="Error" width="110" /></a> | <a href="projects/web-pet/assets/emotions/web-pet-confused.svg"><img src="projects/web-pet/assets/emotions/web-pet-confused-still.svg" alt="Confused" width="110" /></a> | <a href="projects/web-pet/assets/emotions/web-pet-sleeping.svg"><img src="projects/web-pet/assets/emotions/web-pet-sleeping-still.svg" alt="Sleeping" width="110" /></a> |
| :-------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
|                                                                               `success`                                                                               |                                                                             `error`                                                                             |                                                                                `confused`                                                                                |                                                                                `sleeping`                                                                                |

## Add Web Pet to an Angular app

Install `@pim-software/web-pet` from a local archive. It is not published on npm. The package currently requires Angular and CDK **22.3.0** and RxJS **7.8.2**.

From the repository root, build and pack the library.

```bash
npm run build:library
mkdir -p dist/artifacts
npm pack ./dist/web-pet --pack-destination ./dist/artifacts
```

The archive appears in `dist/artifacts/`. In the host app, [install it and configure the CDK overlay and SVG assets](projects/web-pet/README.md#installation). This example uses the guide’s `companion/` asset path. Mount one widget in the same provider scope as the controller.

```ts
import { Component, inject } from '@angular/core';
import {
  AssistantController,
  FloatingAssistantComponent,
  provideAssistant
} from '@pim-software/web-pet';

@Component({
  selector: 'app-root',
  imports: [FloatingAssistantComponent],
  providers: provideAssistant({
    name: 'Luma',
    assetBaseUrl: 'companion/',
    draggable: 'right-edge'
  }),
  template: `
    <button (click)="pet.temporaryEmotion('success')">Celebrate</button>
    <pim-floating-assistant />
  `
})
export class App {
  readonly pet = inject(AssistantController);
}
```

Use `pet.setEmotion('thinking')` while work is in progress and `pet.resetEmotion()` when it finishes. Read `pet.emotion()` in a template to follow the current state.

### Customize a single reaction

Add these options to `provideAssistant` to enable sleep and replace just the thinking pose. Serve both custom images from your app. The other seven poses keep their defaults.

```ts
provideAssistant({
  assetBaseUrl: 'companion/',
  inactivity: { enabled: true, timeoutMs: 60_000 },
  assets: {
    thinking: { src: 'art/thinking.svg', staticSrc: 'art/thinking-still.svg' }
  }
});
```

Explore the [working consumer app](integration/consumer-host/), [animation system](docs/architecture/animation-system.md) and [package API](projects/web-pet/README.md) for chat integration, host actions and artwork options.

## Verify changes

```bash
npx playwright install chromium --only-shell
npm run check
```

This checks formatting, lint, production builds, asset budgets, unit tests and Chromium flows on desktop and an emulated phone. A separate Angular host installs the local archive outside the checkout and exercises the public API.

See [development setup](docs/development/getting-started.md), [architecture](docs/architecture/overview.md), [roadmap](ROADMAP.md), [contributing](CONTRIBUTING.md) and [security](SECURITY.md).

## Code and artwork

Created by [PIM Software Studio](https://pimsoftware.com.ar/).

The [MIT license](LICENSE) covers the code and all 16 SVGs in the [original mascot pack](projects/web-pet/assets/emotions/). You can reuse the images separately from Angular Web Pet. Include the copyright and permission notices when redistributing them. See the [asset inventory](docs/assets.md) for the files covered.
