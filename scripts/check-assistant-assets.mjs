import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { JSDOM } from 'jsdom';

export function packPaths(policy) {
  return Object.values(policy.emotions).flatMap((a) => [a.src, a.staticSrc]);
}

function inspectSVG(data, edge, animated) {
  const dom = new JSDOM(data.toString(), { contentType: 'image/svg+xml' });
  try {
    const svg = dom.window.document.documentElement;
    if (
      svg.localName !== 'svg' ||
      svg.namespaceURI !== 'http://www.w3.org/2000/svg' ||
      svg.getAttribute('viewBox') !== '0 0 ' + edge + ' ' + edge
    )
      throw new Error('Invalid SVG viewBox');
    const allowed = new Set([
      'defs',
      'style',
      'g',
      'path',
      'ellipse',
      'circle',
      'use',
      'linearGradient',
      'radialGradient',
      'stop'
    ]);
    for (const node of [svg, ...svg.querySelectorAll('*')]) {
      if (node !== svg && !allowed.has(node.localName)) throw new Error('Unexpected SVG element');
      for (const attr of node.attributes) {
        if (
          /^on/i.test(attr.name) ||
          (attr.localName === 'href' && !attr.value.startsWith('#')) ||
          /animation|@import|url\((?!#)/i.test(attr.value)
        )
          throw new Error('Unexpected SVG attribute');
      }
    }
    const styles = svg.querySelectorAll('style');
    const css = styles[0]?.textContent ?? '';
    if (
      animated
        ? styles.length !== 1 ||
          !css.includes('prefers-reduced-motion:no-preference') ||
          !css.includes('@keyframes') ||
          !css.includes('animation:') ||
          /url\(|@import/i.test(css)
        : styles.length !== 0
    )
      throw new Error('Unexpected SVG motion');
    styles[0]?.remove();
    return svg.outerHTML.replace(/>\s+</g, '><');
  } finally {
    dom.window.close();
  }
}

export function validatePack(policy, files, shellBytes = 0) {
  const expected = [
    'idle',
    'hover',
    'thinking',
    'talking',
    'success',
    'error',
    'confused',
    'sleeping'
  ];
  if (Object.keys(policy.emotions).sort().join(',') !== expected.sort().join(','))
    throw new Error('Pack must contain exactly eight visible emotions; hidden has no file');
  const assets = [],
    sources = new Set();
  let packBytes = 0,
    initialMotion = 0,
    initialStill = 0;
  for (const [emotion, asset] of Object.entries(policy.emotions)) {
    if (typeof asset.preload !== 'boolean') throw new Error('Invalid asset metadata');
    const poses = [];
    for (const animated of [true, false]) {
      const src = animated ? asset.src : asset.staticSrc;
      if (sources.has(src)) throw new Error('Duplicate visible source');
      if (src !== 'assets/emotions/web-pet-' + emotion + (animated ? '' : '-still') + '.svg')
        throw new Error('Invalid asset metadata');
      sources.add(src);
      const data = files.get(src);
      if (!data) throw new Error('Missing ' + src);
      if (data.length > policy.budgets.perAssetBytes)
        throw new Error('Exceeded per-asset budget: ' + src);
      poses.push(inspectSVG(data, policy.edge, animated));
      assets.push({ emotion, src, animated, bytes: data.length, preload: asset.preload });
      packBytes += data.length;
      if (asset.preload) {
        if (animated) initialMotion += data.length;
        else initialStill += data.length;
      }
    }
    if (poses[0] !== poses[1]) throw new Error('Mismatched poses: ' + emotion);
  }
  const initialImagesBytes = Math.max(initialMotion, initialStill);
  for (const src of files.keys())
    if (!sources.has(src)) throw new Error('Unlisted pack file: ' + src);
  if (packBytes > policy.budgets.packBytes) throw new Error('Exceeded pack budget');
  if (initialImagesBytes > policy.budgets.initialImagesBytes)
    throw new Error('Exceeded initial images budget');
  const initialTotalBytes = shellBytes + initialImagesBytes;
  if (initialTotalBytes > policy.budgets.initialTotalBytes)
    throw new Error('Exceeded initial total budget');
  return {
    assets,
    packBytes,
    initialImagesBytes,
    shellBytes,
    initialTotalBytes,
    budgets: policy.budgets
  };
}

export function validateDeployedFiles(policy, files) {
  const allowed = new Set([...packPaths(policy), 'assets/demo/host-thinking.svg']);
  for (const file of files)
    if (!allowed.has(file)) throw new Error('Unlisted runtime asset: ' + file);
}
// Check the files npm actually packs, including images outside the assets directory.
export function validatePackageFiles(policy, files) {
  const expected = new Set([
    'package.json',
    'README.md',
    'LICENSE',
    'fesm2022/pim-software-web-pet.mjs',
    'fesm2022/pim-software-web-pet.mjs.map',
    'types/pim-software-web-pet.d.ts',
    'types/pim-software-web-pet.d.ts.map',
    ...packPaths(policy)
  ]);
  for (const file of files) {
    if (!expected.delete(file)) throw new Error('Unexpected package file: ' + file);
  }
  if (expected.size) throw new Error('Missing package files: ' + [...expected].join(', '));
}

function walk(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(path, e.name)) : [join(path, e.name)]
  );
}
export function checkBuiltAssets(
  root = process.cwd(),
  dist = join(root, 'dist/angular-web-pet-demo/browser')
) {
  const policy = JSON.parse(
    readFileSync(join(root, 'projects/web-pet/src/lib/assistant-asset-pack.json'), 'utf8')
  );
  const sourceFiles = new Map(
    readdirSync(join(root, 'projects/web-pet/assets/emotions')).map((f) => [
      'assets/emotions/' + f,
      readFileSync(join(root, 'projects/web-pet/assets/emotions', f))
    ])
  );
  validatePack(policy, sourceFiles);
  const deployed = walk(join(dist, 'assets')).map((f) => relative(dist, f).split('\\').join('/'));
  validateDeployedFiles(policy, deployed);
  const files = new Map(packPaths(policy).map((src) => [src, readFileSync(join(dist, src))]));
  for (const [src, data] of files)
    if (!data.equals(sourceFiles.get(src)))
      throw new Error('Built asset differs from source: ' + src);
  // Conservative upper bound: HTML + all root JS/CSS, including any future lazy bundles.
  const shellBytes = readdirSync(dist)
    .filter((f) => f === 'index.html' || /\.(js|css)$/.test(f))
    .reduce((sum, f) => sum + statSync(join(dist, f)).size, 0);
  const widget = validatePack(policy, files, shellBytes);
  // The gallery also shows all eight thumbnails. With reduced motion, Idle reuses its still.
  const galleryBytes = widget.assets
    .filter(({ animated, emotion }) => !animated || emotion === 'idle')
    .reduce((sum, asset) => sum + asset.bytes, shellBytes);
  const galleryBudget = 448 * 1024;
  if (galleryBytes > galleryBudget) throw new Error('Exceeded gallery budget');
  return { ...widget, galleryBytes, galleryBudget };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    console.log(JSON.stringify(checkBuiltAssets(), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
