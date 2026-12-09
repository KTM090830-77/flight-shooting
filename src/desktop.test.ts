import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');

function readPngDimensions(filePath: string): {width: number; height: number} {
  const buf = fs.readFileSync(filePath);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(buf.length > 24, `${filePath} must be larger than PNG header`);
  assert.ok(buf.subarray(0, 8).equals(sig), `${filePath} must start with valid PNG magic bytes`);
  assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR', `${filePath} must have IHDR chunk`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test('PWA icon assets exist as valid PNGs with exact required dimensions', () => {
  const expected: Array<[string, number, number]> = [
    ['public/apple-touch-icon.png', 180, 180],
    ['public/pwa-192x192.png', 192, 192],
    ['public/pwa-512x512.png', 512, 512],
    ['public/pwa-maskable-512x512.png', 512, 512],
  ];

  for (const [rel, w, h] of expected) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing icon asset: ${rel}`);
    const dims = readPngDimensions(abs);
    assert.equal(dims.width, w, `${rel} width mismatch`);
    assert.equal(dims.height, h, `${rel} height mismatch`);
  }

  assert.ok(fs.existsSync(path.join(ROOT, 'public/icon.svg')), 'Missing public/icon.svg');
});

test('Vite PWA config, HTML head, and tsconfig meet standalone offline PWA requirements', () => {
  const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf-8');
  assert.match(viteCfg, /VitePWA\(/);
  assert.match(viteCfg, /id:\s*'\/'/);
  assert.match(viteCfg, /short_name:\s*'Unsung Ace'/);
  assert.match(viteCfg, /display:\s*'standalone'/);
  assert.match(viteCfg, /purpose:\s*'any'/);
  assert.match(viteCfg, /purpose:\s*'maskable'/);
  assert.match(viteCfg, /maximumFileSizeToCacheInBytes:\s*5\s*\*\s*1024\s*\*\s*1024/);
  assert.match(viteCfg, /devOptions:\s*\{[\s\S]*enabled:\s*true/);

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
  assert.match(html, /name="theme-color"/);
  assert.match(html, /name="apple-mobile-web-app-capable"/);
  assert.match(html, /rel="apple-touch-icon"\s+href="\/apple-touch-icon\.png"/);

  const tsconfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf-8'));
  assert.ok(
    Array.isArray(tsconfig.compilerOptions?.types) &&
      tsconfig.compilerOptions.types.includes('vite-plugin-pwa/client'),
    'tsconfig.json must include vite-plugin-pwa/client in compilerOptions.types',
  );
});

test('Electron security helpers strictly enforce BGM folder boundaries and audio allowlist', () => {
  const sec = require(path.join(ROOT, 'electron/security.cjs'));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'unsung-ace-bgm-'));
  try {
    const mp3Path = path.join(tmpDir, '01_Zero_Ace.mp3');
    const flacPath = path.join(tmpDir, 'Alicorn_Hero.flac');
    const txtPath = path.join(tmpDir, 'notes.txt');
    const subDir = path.join(tmpDir, 'nested');
    fs.writeFileSync(mp3Path, 'fake-mp3');
    fs.writeFileSync(flacPath, 'fake-flac');
    fs.writeFileSync(txtPath, 'not-audio');
    fs.mkdirSync(subDir);
    fs.writeFileSync(path.join(subDir, 'sub.mp3'), 'nested-mp3');

    assert.equal(sec.resolveSafeBgmFilePath(tmpDir, '01_Zero_Ace.mp3'), path.resolve(mp3Path));
    assert.equal(sec.resolveSafeBgmFilePath(tmpDir, 'Alicorn_Hero.flac'), path.resolve(flacPath));

    // Path traversal, nested paths, non-audio extensions, and null bytes must be blocked
    assert.equal(sec.resolveSafeBgmFilePath(tmpDir, '../etc/passwd'), null);
    assert.equal(sec.resolveSafeBgmFilePath(tmpDir, '..\\secret.mp3'), null);
    assert.equal(sec.resolveSafeBgmFilePath(tmpDir, 'nested/sub.mp3'), null);
    assert.equal(sec.resolveSafeBgmFilePath(tmpDir, 'notes.txt'), null);
    assert.equal(sec.resolveSafeBgmFilePath(tmpDir, 'payload.exe'), null);
    assert.equal(sec.resolveSafeBgmFilePath(tmpDir, 'zero.mp3\0.png'), null);
    assert.equal(sec.resolveSafeBgmFilePath('', '01_Zero_Ace.mp3'), null);

    // Static asset traversal must be blocked
    assert.equal(sec.resolveSafeStaticFilePath(tmpDir, '/../../etc/passwd'), null);
    assert.equal(
      sec.resolveSafeStaticFilePath(tmpDir, '/game/index.html'),
      path.resolve(tmpDir, 'game/index.html'),
    );

    // Loopback origin check
    assert.equal(sec.isAllowedLoopbackOrigin('http://127.0.0.1:41739/game/index.html', 'http://127.0.0.1:41739'), true);
    assert.equal(sec.isAllowedLoopbackOrigin('https://evil.example/phish', 'http://127.0.0.1:41739'), false);

    // Directory scan returns only allowed top-level audio files
    const listed = sec.listSafeBgmFiles(tmpDir);
    assert.deepEqual(
      listed.map((f: {name: string}) => f.name),
      ['01_Zero_Ace.mp3', 'Alicorn_Hero.flac'],
    );
    assert.ok(listed.every((f: {url: string}) => f.url.startsWith('/__desktop_bgm__/')));
  } finally {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});

test('Electron main and preload enforce isolated sandbox and packaging targets', () => {
  const mainSrc = fs.readFileSync(path.join(ROOT, 'electron/main.cjs'), 'utf-8');
  const preloadSrc = fs.readFileSync(path.join(ROOT, 'electron/preload.cjs'), 'utf-8');
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'));

  assert.match(mainSrc, /contextIsolation:\s*true/);
  assert.match(mainSrc, /nodeIntegration:\s*false/);
  assert.match(mainSrc, /sandbox:\s*true/);
  assert.match(mainSrc, /Menu\.setApplicationMenu\(null\)/);
  assert.match(mainSrc, /setWindowOpenHandler\(\(\)\s*=>\s*\(\{action:\s*'deny'\}\)\)/);
  assert.match(mainSrc, /will-navigate/);
  assert.match(preloadSrc, /contextBridge\.exposeInMainWorld\('desktopApp'/);

  assert.equal(pkg.main, 'electron/main.cjs');
  assert.ok(pkg.scripts['dist:win'], 'Missing dist:win script');
  assert.ok(pkg.scripts['dist:win:portable'], 'Missing dist:win:portable script');
  assert.ok(pkg.scripts['dist:mac'], 'Missing dist:mac script');
  assert.equal(pkg.build?.appId, 'com.unsungace.desktop');
});

test('bgm.js links desktop folder tracks with folder > custom > static priority', () => {
  const bgmCode = fs.readFileSync(path.join(ROOT, 'public/game/bgm.js'), 'utf-8');
  const sandbox: Record<string, unknown> = {
    console,
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Promise,
    Set,
    Map,
  };
  vm.createContext(sandbox);
  vm.runInContext(bgmCode + '\nglobalThis.__BGM = BGM;', sandbox);
  const BGM = sandbox.__BGM as {
    applyDesktopFolderScan: (res: unknown) => {folderPath: string | null; matchedCount: number; totalFiles: number};
    getTrackStatus: (id: string) => {kind: string; fileName: string};
    getTrackSources: (id: string) => string[];
    getReadyCount: () => number;
  };

  const scan = BGM.applyDesktopFolderScan({
    folderPath: 'C:\\Music\\AceBGM',
    files: [
      {name: 'Ace Combat Zero - Zero.mp3', url: '/__desktop_bgm__/Ace%20Combat%20Zero%20-%20Zero.mp3', size: 4200000},
      {name: 'Daredevil_OST.flac', url: '/__desktop_bgm__/Daredevil_OST.flac', size: 12000000},
      {name: 'random_unmatched_track.mp3', url: '/__desktop_bgm__/random_unmatched_track.mp3', size: 1000000},
    ],
  });

  assert.equal(scan.matchedCount, 2);
  assert.equal(scan.totalFiles, 3);
  assert.equal(BGM.getTrackStatus('zero').kind, 'folder');
  assert.equal(BGM.getTrackStatus('daredevil').kind, 'folder');
  assert.equal(BGM.getTrackSources('zero')[0], '/__desktop_bgm__/Ace%20Combat%20Zero%20-%20Zero.mp3');
  assert.equal(BGM.getReadyCount(), 2);

  // Clearing folder removes linked folder tracks cleanly
  BGM.applyDesktopFolderScan({folderPath: null, files: []});
  assert.equal(BGM.getTrackStatus('zero').kind, 'missing');
  assert.equal(BGM.getReadyCount(), 0);
});

test('render.js pause menu exposes fullscreen toggle and Electron-only desktop quit button', () => {
  const renderSrc = fs.readFileSync(path.join(ROOT, 'public/game/render.js'), 'utf-8');
  const mainSrc = fs.readFileSync(path.join(ROOT, 'public/game/main.js'), 'utf-8');

  assert.match(renderSrc, /act:\s*'cycleGraphicsQuality'/);
  assert.match(renderSrc, /act:\s*'toggleFullscreen'/);
  assert.match(renderSrc, /act:\s*'quitDesktopApp'/);
  assert.match(mainSrc, /h\.act === 'toggleFullscreen'/);
  assert.match(mainSrc, /h\.act === 'quitDesktopApp'/);
  assert.match(mainSrc, /e\.code === 'F11'/);
});
