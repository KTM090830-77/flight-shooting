#!/usr/bin/env node
'use strict';

/**
 * TUA Manuals HTML -> PDF Builder
 * Zero external npm dependencies: uses local Google Chrome or Microsoft Edge headless --print-to-pdf.
 *
 * Usage:
 *   node scripts/build_manual_pdf.cjs                       (Technical + Training 2권 일괄 빌드)
 *   node scripts/build_manual_pdf.cjs --in=docs/A.html --out=docs/A.pdf
 *   node scripts/build_manual_pdf.cjs --browser="C:\Program Files\Google\Chrome\Application\chrome.exe"
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

const DEFAULT_JOBS = [
  {
    name: 'Technical Manual (TO 1F-TUA-1)',
    inFile: path.join(ROOT, 'docs', 'TUA-Technical-Manual.html'),
    outFile: path.join(ROOT, 'docs', 'TUA-Technical-Manual.pdf'),
  },
  {
    name: 'Training Manual (TO 1F-TUA-34)',
    inFile: path.join(ROOT, 'docs', 'TUA-Training-Manual.html'),
    outFile: path.join(ROOT, 'docs', 'TUA-Training-Manual.pdf'),
  },
];

function parseArgs(argv) {
  const opts = { inFile: null, outFile: null, browser: null };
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

function buildOne(job, browsers) {
  if (!fs.existsSync(job.inFile)) {
    throw new Error(`입력 HTML 파일이 존재하지 않습니다: ${job.inFile}`);
  }

  fs.mkdirSync(path.dirname(job.outFile), { recursive: true });
  const fileUrl = pathToFileURL(job.inFile).href;

  console.log(`\n[PDF BUILD] === ${job.name} ===`);
  console.log(`[PDF BUILD] Input   : ${job.inFile}`);
  console.log(`[PDF BUILD] Output  : ${job.outFile}`);

  let built = false;
  for (const browserPath of browsers) {
    console.log(`[PDF BUILD] Trying  : ${browserPath}`);
    if (fs.existsSync(job.outFile)) {
      try { fs.unlinkSync(job.outFile); } catch {}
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
      `--print-to-pdf=${job.outFile}`,
      fileUrl,
    ];

    try {
      execFileSync(browserPath, args, { stdio: 'inherit', timeout: 60000 });
    } catch {
      // 다음 브라우저 후보로 폴백
    } finally {
      try { fs.rmSync(tmpProfile, { recursive: true, force: true }); } catch {}
    }

    if (fs.existsSync(job.outFile) && fs.statSync(job.outFile).size >= 1024) {
      built = true;
      break;
    }
  }

  if (!built) {
    throw new Error(`사용 가능한 브라우저로 PDF 파일을 생성하지 못했습니다: ${job.outFile}`);
  }

  const stats = fs.statSync(job.outFile);
  console.log(`[PDF BUILD] SUCCESS — ${(stats.size / 1024).toFixed(1)} KB written to ${job.outFile}`);
}

function main() {
  const opts = parseArgs(process.argv);
  const browsers = findBrowsers(opts.browser);

  const jobs = (opts.inFile || opts.outFile)
    ? [{
        name: 'Custom Manual',
        inFile: opts.inFile || DEFAULT_JOBS[0].inFile,
        outFile: opts.outFile || (opts.inFile ? opts.inFile.replace(/\.html?$/i, '.pdf') : DEFAULT_JOBS[0].outFile),
      }]
    : DEFAULT_JOBS;

  for (const job of jobs) {
    buildOne(job, browsers);
  }
}

try {
  main();
} catch (err) {
  console.error(`[PDF BUILD] FAILED: ${err.message}`);
  process.exit(1);
}
