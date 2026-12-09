'use strict';

const fs = require('fs');
const path = require('path');

const ALLOWED_AUDIO_EXTS = new Set(['.mp3', '.ogg', '.wav', '.m4a', '.flac']);

const AUDIO_MIME_TYPES = {
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
};

const STATIC_MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  ...AUDIO_MIME_TYPES,
};

/**
 * Strictly resolves a single filename within the user's linked BGM folder.
 * Rejects path traversal, nested paths, null bytes, and non-audio extensions.
 * @param {string} baseDir
 * @param {string} rawFileName
 * @returns {string | null}
 */
function resolveSafeBgmFilePath(baseDir, rawFileName) {
  if (typeof baseDir !== 'string' || !baseDir.trim()) return null;
  if (typeof rawFileName !== 'string' || !rawFileName.trim()) return null;

  let decoded;
  try {
    decoded = decodeURIComponent(rawFileName);
  } catch {
    return null;
  }

  if (
    decoded.includes('\0') ||
    decoded.includes('/') ||
    decoded.includes('\\') ||
    decoded.includes('..') ||
    path.basename(decoded) !== decoded
  ) {
    return null;
  }

  const ext = path.extname(decoded).toLowerCase();
  if (!ALLOWED_AUDIO_EXTS.has(ext)) {
    return null;
  }

  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, decoded);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    return null;
  }

  return resolved;
}

/**
 * Resolves a request pathname inside the built dist/ directory without
 * allowing directory escape.
 * @param {string} distRoot
 * @param {string} rawPathname
 * @returns {string | null}
 */
function resolveSafeStaticFilePath(distRoot, rawPathname) {
  if (typeof distRoot !== 'string' || !distRoot.trim()) return null;
  if (typeof rawPathname !== 'string') return null;

  let decoded;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    return null;
  }

  if (decoded.includes('\0')) return null;

  const cleanRel = decoded.replace(/^\/+/, '');
  const normalizedRoot = path.resolve(distRoot);
  const candidate = path.resolve(normalizedRoot, cleanRel || 'index.html');

  if (candidate !== normalizedRoot && !candidate.startsWith(normalizedRoot + path.sep)) {
    return null;
  }

  return candidate;
}

/**
 * Verifies a navigation target stays strictly on the allowed loopback origin.
 * @param {string} targetUrl
 * @param {string} allowedOrigin
 * @returns {boolean}
 */
function isAllowedLoopbackOrigin(targetUrl, allowedOrigin) {
  try {
    const parsed = new URL(targetUrl);
    return parsed.origin === allowedOrigin;
  } catch {
    return false;
  }
}

/**
 * Lists top-level audio files inside a user-linked BGM directory.
 * @param {string} folderPath
 * @returns {Array<{ name: string, url: string, size: number }>}
 */
function listSafeBgmFiles(folderPath) {
  if (typeof folderPath !== 'string' || !folderPath.trim()) return [];
  const normalizedBase = path.resolve(folderPath);
  if (!fs.existsSync(normalizedBase)) return [];

  const stat = fs.statSync(normalizedBase);
  if (!stat.isDirectory()) return [];

  const entries = fs.readdirSync(normalizedBase, {withFileTypes: true});
  const results = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_AUDIO_EXTS.has(ext)) continue;

    const resolved = resolveSafeBgmFilePath(normalizedBase, entry.name);
    if (!resolved) continue;

    let size = 0;
    try {
      size = fs.statSync(resolved).size;
    } catch {
      continue;
    }

    results.push({
      name: entry.name,
      url: '/__desktop_bgm__/' + encodeURIComponent(entry.name),
      size,
    });
  }

  results.sort((a, b) => a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}));
  return results;
}

module.exports = {
  ALLOWED_AUDIO_EXTS,
  AUDIO_MIME_TYPES,
  STATIC_MIME_TYPES,
  resolveSafeBgmFilePath,
  resolveSafeStaticFilePath,
  isAllowedLoopbackOrigin,
  listSafeBgmFiles,
};
