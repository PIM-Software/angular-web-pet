# Project scope

The [Angular library](projects/web-pet/README.md) provides the floating widget, chat UI, emotion controls and asset loading. Try the [live demo](https://pim-software.github.io/angular-web-pet/) or [run it locally](docs/demo.md). An independent Angular application installs the archive and exercises the public API.

## Integration priorities

- Keep the widget usable with keyboard navigation, reduced motion and missing images.
- Support host-owned characters and message providers through the public API.
- Check packaging and browser behavior in a separate application before expanding compatibility.

Hosts supply credentials, authorization, network adapters and any AI services. The [product vision](docs/product/vision.md) describes possible directions beyond the current implementation.
