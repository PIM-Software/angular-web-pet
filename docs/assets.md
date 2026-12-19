# Asset inventory

The [MIT license](../LICENSE) covers the code and all 16 SVGs in the original Web Pet pack, including the eight animated poses and their matching stills. You can use or modify individual images independently of the library. Include the copyright and permission notices when redistributing them. Host-supplied artwork retains its own licensing terms.

| Scope               | Files                                                                         | Use                                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Library and demo    | Eight SVG pairs under [assets/emotions](../projects/web-pet/assets/emotions/) | Default character with a 200 × 200 SVG viewBox. The [manifest](../projects/web-pet/src/lib/assistant-asset-pack.json) defines paths and budgets. |
| Demo                | [host-thinking.svg](../assets/demo/host-thinking.svg)                         | Example of a local SVG override.                                                                                                                 |
| Integration fixture | [thinking.svg and pot.svg](../integration/consumer-host/public/host-assets/)  | Synthetic host images.                                                                                                                           |

Keep source art, generation prompts, screenshots and third-party characters outside the distributable tree. Hosts supply any optional sprite packs and their static alternatives. See [host configuration](../projects/web-pet/README.md#host-owned-sprite-packs).

After a production build, `npm run assets:check` compares the deployed SVGs with the source files and checks size budgets. The integration suite checks the actual npm archive file list and compares each installed SVG with its source. Neither check grants permission to use replacement artwork.
