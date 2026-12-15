#!/usr/bin/env node
'use strict';

/**
 * TUA Technical Manual HTML -> PDF Builder
 * Zero external npm dependencies: uses local Microsoft Edge or Google Chrome headless --print-to-pdf.
 *
 * Usage:
 *   node scripts/build_manual_pdf.cjs
 *   node scripts/build_manual_pdf.cjs --in=docs/TUA-Technical-Manual.html --out=docs/TUA-Technical-Manual.pdf
 *   node scripts/build_manual_pdf.cjs --browser="C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const opts = {
    inFile: path.join(ROOT, 'docs', 'TUA-Technical-Manual.html'),
    outFile: path.join(ROOT, 'docs', 'TUA-Technical-Manual.pdf'),
    browser: null,
  };
  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--in=')) opts.inFile = path.resolve(ROOT, arg.slice(5));
    else if (arg.startsWith('--out=')) opts.outFile = path.resolve(ROOT, arg.slice(6));
    else if (arg.startsWith('--browser=')) opts.browser = arg.slice(10);
  }
  return opts;
}

function findBrowsers(explicitPath) {
  if (explicitPath) {
    if (fs.existsSync(explicitPath)) return [explicitPath];
    throw new Error(`지정한 브라우저 경로를 찾을 수 없습니다: ${explicitPath}`);
  }

  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        ]
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/usr/bin/microsoft-edge',
        ];

  const found = candidates.filter((p) => fs.existsSync(p));
  if (found.length === 0) {
    throw new Error('PDF 변환에 사용할 Chrome 또는 Edge 실행 파일을 찾지 못했습니다. --browser=<경로>로 지정하십시오.');
  }
  return found;
}

function main() {
  const opts = parseArgs(process.argv);

  if (!fs.existsSync(opts.inFile)) {
    throw new Error(`입력 HTML 파일이 존재하지 않습니다: ${opts.inFile}`);
  }

  fs.mkdirSync(path.dirname(opts.outFile), { recursive: true });
  const browsers = findBrowsers(opts.browser);
  const fileUrl = pathToFileURL(opts.inFile).href;
  const os = require('os');

  console.log(`[PDF BUILD] Input   : ${opts.inFile}`);
  console.log(`[PDF BUILD] Output  : ${opts.outFile}`);

  let built = false;
  for (const browserPath of browsers) {
    console.log(`[PDF BUILD] Trying  : ${browserPath}`);
    if (fs.existsSync(opts.outFile)) {
      try { fs.unlinkSync(opts.outFile); } catch {}
    }
    const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'tua-pdf-'));
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-crash-reporter',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${tmpProfile}`,
      '--no-pdf-header-footer',
      `--print-to-pdf=${opts.outFile}`,
      fileUrl,
    ];

    try {
      execFileSync(browserPath, args, { stdio: 'inherit', timeout: 60000 });
    } catch {
      // 다음 브라우저 후보로 폴백
    } finally {
      try { fs.rmSync(tmpProfile, { recursive: true, force: true }); } catch {}
    }

    if (fs.existsSync(opts.outFile) && fs.statSync(opts.outFile).size >= 1024) {
      built = true;
      break;
    }
  }

  if (!built) {
    throw new Error('사용 가능한 브라우저로 PDF 파일을 생성하지 못했습니다.');
  }

  const stats = fs.statSync(opts.outFile);
  console.log(`[PDF BUILD] SUCCESS — ${(stats.size / 1024).toFixed(1)} KB written to ${opts.outFile}`);
}

try {
  main();
} catch (err) {
  console.error(`[PDF BUILD] FAILED: ${err.message}`);
  process.exit(1);
}
