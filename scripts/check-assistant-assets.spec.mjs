import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { packPaths, validatePack, validatePackageFiles } from './check-assistant-assets.mjs';
const base = JSON.parse(
  readFileSync(new URL('../projects/web-pet/src/lib/assistant-asset-pack.json', import.meta.url))
);
const still = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><circle r="4"/></svg>'
);
const motion = Buffer.from(
  still
    .toString()
    .replace(
      '<circle',
      '<style>@media(prefers-reduced-motion:no-preference){circle{animation:a 1s}@keyframes a{to{opacity:.5}}}</style><circle'
    )
);
const fresh = () => ({
  policy: structuredClone(base),
  files: new Map(packPaths(base).map((src) => [src, src.endsWith('-still.svg') ? still : motion]))
});
test('budgets both variants and the larger initial selection', () => {
  const { policy, files } = fresh();
  const report = validatePack(policy, files, 1000);
  assert.equal(report.assets.length, 16);
  assert.equal(report.packBytes, 8 * (still.length + motion.length));
  assert.equal(report.initialTotalBytes, 1000 + 2 * motion.length);
});
for (const [name, mutate, pattern] of [
  ['missing Confused', ({ policy }) => delete policy.emotions.confused, /eight visible/],
  [
    'unnecessary hidden image',
    ({ policy }) => (policy.emotions.hidden = { src: 'assets/hidden.webp', preload: false }),
    /eight visible/
  ],
  ['missing file', ({ files }) => files.delete(base.emotions.idle.src), /Missing/],
  [
    'shared file for two visible emotions',
    ({ policy }) => (policy.emotions.hover.src = policy.emotions.idle.src),
    /Duplicate/
  ],
  ['wrong dimensions', ({ policy }) => (policy.edge = 104), /viewBox/],
  ['missing still', ({ files }) => files.delete(base.emotions.hover.staticSrc), /Missing/],
  ['animated still', ({ files }) => files.set(base.emotions.hover.staticSrc, motion), /motion/],
  ['static motion', ({ files }) => files.set(base.emotions.hover.src, still), /motion/],
  [
    'script',
    ({ files }) =>
      files.set(
        base.emotions.hover.staticSrc,
        Buffer.from(still.toString().replace('circle', 'script'))
      ),
    /element/
  ],
  [
    'external image',
    ({ files }) =>
      files.set(
        base.emotions.hover.staticSrc,
        Buffer.from(still.toString().replace('circle', 'use href="outside.svg"'))
      ),
    /attribute/
  ],
  [
    'different pose',
    ({ files }) =>
      files.set(
        base.emotions.hover.staticSrc,
        Buffer.from(still.toString().replace('r="4"', 'r="5"'))
      ),
    /Mismatched/
  ],
  ['per-image budget', ({ policy }) => (policy.budgets.perAssetBytes = 29), /per-asset/],
  ['pack budget', ({ policy }) => (policy.budgets.packBytes = 239), /pack budget/],
  [
    'initial image budget',
    ({ policy }) => (policy.budgets.initialImagesBytes = 59),
    /initial images/
  ],
  [
    'HTML plus JS CSS and image budget',
    ({ policy }) => (policy.budgets.initialTotalBytes = 1059),
    /initial total/
  ],
  ['unlisted extra file', ({ files }) => files.set('assets/emotions/extra.svg', still), /Unlisted/]
])
  test('rejects ' + name, () => {
    const data = fresh();
    mutate(data);
    assert.throws(() => validatePack(data.policy, data.files, 1000), pattern);
  });

test('rejects original PNG and animated GIF deployment even when not in the pack', async () => {
  const { validateDeployedFiles } = await import('./check-assistant-assets.mjs');
  const files = packPaths(base);
  assert.doesNotThrow(() =>
    validateDeployedFiles(base, [...files, 'assets/demo/host-thinking.svg'])
  );
  for (const extra of ['assets/emotions/web-pet-iddle.png', 'assets/demo/renderer-animated.gif'])
    assert.throws(() => validateDeployedFiles(base, [...files, extra]), /Unlisted runtime/);
});

const packageFiles = [
  'package.json',
  'LICENSE',
  'README.md',
  'types/pim-software-web-pet.d.ts',
  'types/pim-software-web-pet.d.ts.map',
  'fesm2022/pim-software-web-pet.mjs',
  'fesm2022/pim-software-web-pet.mjs.map',
  ...packPaths(base)
];
test('packs the compiled library with one character and its documentation', () => {
  assert.doesNotThrow(() => validatePackageFiles(base, packageFiles));
});
test('rejects extra characters, screenshots and local configuration in the archive', () => {
  for (const extra of ['assets/other/idle.webp', 'docs/screen.png', '.env']) {
    assert.throws(
      () => validatePackageFiles(base, [...packageFiles, extra]),
      /Unexpected package file/
    );
  }
});
test('requires all approved emotions, README and license in the archive', () => {
  for (const missing of ['LICENSE', 'README.md', base.emotions.thinking.src]) {
    assert.throws(
      () =>
        validatePackageFiles(
          base,
          packageFiles.filter((file) => file !== missing)
        ),
      /Missing package files/
    );
  }
});
