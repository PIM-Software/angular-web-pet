import {
  cpSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { packPaths, validatePackageFiles } from './check-assistant-assets.mjs';
import { checkConsumerApi } from './check-consumer-api.mjs';

const root = process.cwd();
const library = join(root, 'dist/web-pet');
const manifest = JSON.parse(readFileSync(join(library, 'package.json'), 'utf8'));
if (manifest.name !== '@pim-software/web-pet') throw new Error('Unexpected package');
const artifacts = join(root, 'dist/artifacts');
mkdirSync(artifacts, { recursive: true });
const host = mkdtempSync(join(tmpdir(), 'pim-consumer-'));
if (realpathSync(host).startsWith(realpathSync(root) + sep))
  throw new Error('Consumer must be outside checkout');
cpSync(join(root, 'integration/consumer-host'), host, {
  recursive: true,
  filter: (path) => !path.split(sep).includes('node_modules') && !path.split(sep).includes('dist')
});
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
function run(args, cwd, capture = false) {
  const result = spawnSync(npm, args, {
    cwd,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit'
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('npm ' + args.join(' ') + ' failed: ' + result.status);
  return result.stdout;
}
const packed = JSON.parse(
  run(['pack', library, '--pack-destination', artifacts, '--json'], root, true)
)[0];
const policy = JSON.parse(
  readFileSync(join(root, 'projects/web-pet/src/lib/assistant-asset-pack.json'), 'utf8')
);
validatePackageFiles(
  policy,
  packed.files.map((file) => file.path)
);
const tarball = join(artifacts, packed.filename);
run(
  [
    'install',
    '--offline=false',
    '--prefer-offline',
    '--package-lock-only',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    tarball
  ],
  host
);
run(['ci', '--offline=false', '--prefer-offline', '--no-audit', '--no-fund'], host);
const require = createRequire(join(host, 'package.json'));
const installedPath = dirname(require.resolve('@pim-software/web-pet/package.json'));
if (
  lstatSync(installedPath).isSymbolicLink() ||
  !realpathSync(installedPath).startsWith(realpathSync(host) + sep)
)
  throw new Error('Expected installed archive, not a workspace link');
const installed = JSON.parse(readFileSync(join(installedPath, 'package.json'), 'utf8'));
const libraryRequire = createRequire(join(installedPath, 'package.json'));
const peers = {};
for (const name of Object.keys(installed.peerDependencies)) {
  const peerManifest = name + '/package.json';
  const hostPeerPath = realpathSync(require.resolve(peerManifest));
  if (hostPeerPath !== realpathSync(libraryRequire.resolve(peerManifest)))
    throw new Error('Duplicated peer: ' + name);
  peers[name] = JSON.parse(readFileSync(hostPeerPath, 'utf8')).version;
}
for (const src of packPaths(policy)) {
  const source = readFileSync(join(root, 'projects/web-pet', src));
  if (!source.equals(readFileSync(join(installedPath, src))))
    throw new Error('Installed image differs from source: ' + src);
}
run(['run', 'build'], host);
const output = join(root, 'dist/integration-host');
rmSync(output, { recursive: true, force: true });
cpSync(join(host, 'dist/consumer-host'), output, { recursive: true });
const api = checkConsumerApi(host);
const evidence = {
  package: installed.name,
  version: installed.version,
  tarball: packed.filename,
  integrity: packed.integrity,
  installedPath: relative(realpathSync(host), realpathSync(installedPath)),
  sharedAngularRuntime: true,
  peers,
  output: relative(root, output),
  api
};
writeFileSync(
  join(root, 'dist/integration-evidence.json'),
  JSON.stringify(evidence, null, 2) + '\n'
);
console.log('[integration] Evidence:', JSON.stringify(evidence, null, 2));
if (api.some((r) => !r.passed)) throw new Error('Consumer API permits an unsupported bypass');
