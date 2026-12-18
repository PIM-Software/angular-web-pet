# Project scope

The [Angular library](projects/web-pet/README.md) provides the floating widget, chat UI, emotion controls and asset loading. The [demo](docs/demo.md) runs locally. An independent Angular application installs the archive and exercises the public API.

## Integration priorities

- Keep the widget usable with keyboard navigation, reduced motion and missing images.
- Support host-owned characters and message providers through the public API.
- Check packaging and browser behavior in a separate application before expanding compatibility.

Hosts supply credentials, authorization, network adapters and any AI services. The [product vision](docs/product/vision.md) describes possible directions beyond the current implementation.
