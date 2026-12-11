'use strict';

const {app, BrowserWindow, Menu, ipcMain, dialog, shell} = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const {
  AUDIO_MIME_TYPES,
  STATIC_MIME_TYPES,
  resolveSafeBgmFilePath,
  resolveSafeStaticFilePath,
  isAllowedLoopbackOrigin,
  listSafeBgmFiles,
} = require('./security.cjs');
const {
  startStandaloneLanHost,
  listLocalNetworkAddresses,
} = require('./mp-server.cjs');

const PREFERRED_LOOPBACK_PORT = 41739;
const DEFAULT_MP_HOST_PORT = 41740;
const BGM_ROUTE_PREFIX = '/__desktop_bgm__/';

let mainWindow = null;
let localServer = null;
let mpHostServer = null;
let allowedOrigin = '';
let desktopConfig = {
  windowBounds: {width: 1440, height: 900, maximized: false},
  fullscreen: false,
  bgmFolderPath: null,
};

function getConfigPath() {
  return path.join(app.getPath('userData'), 'desktop-config.json');
}

function loadDesktopConfig() {
  try {
    const file = getConfigPath();
    if (!fs.existsSync(file)) return;
    const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
    if (raw && typeof raw === 'object') {
      if (raw.windowBounds && typeof raw.windowBounds === 'object') {
        const wb = raw.windowBounds;
        desktopConfig.windowBounds = {
          x: typeof wb.x === 'number' && Number.isFinite(wb.x) ? wb.x : undefined,
          y: typeof wb.y === 'number' && Number.isFinite(wb.y) ? wb.y : undefined,
          width: typeof wb.width === 'number' && wb.width >= 960 ? wb.width : 1440,
          height: typeof wb.height === 'number' && wb.height >= 600 ? wb.height : 900,
          maximized: Boolean(wb.maximized),
        };
      }
      desktopConfig.fullscreen = Boolean(raw.fullscreen);
      desktopConfig.bgmFolderPath =
        typeof raw.bgmFolderPath === 'string' && raw.bgmFolderPath.trim()
          ? raw.bgmFolderPath
          : null;
    }
  } catch {
    // Fallback to defaults if config file is missing or unreadable
  }
}

function saveDesktopConfig() {
  try {
    const file = getConfigPath();
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, JSON.stringify(desktopConfig, null, 2), 'utf-8');
  } catch {
    // Non-fatal persistence failure
  }
}

function streamFileWithRange(req, res, filePath, contentType) {
  let stat;
  try {
    stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
  } catch {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const total = stat.size;
  const range = req.headers.range;

  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'no-cache');

  if (req.method === 'HEAD') {
    res.writeHead(200, {'Content-Length': total});
    res.end();
    return;
  }

  if (range && /^bytes=\d*-\d*$/.test(range)) {
    const [startStr, endStr] = range.replace('bytes=', '').split('-');
    const start = startStr ? parseInt(startStr, 10) : 0;
    const end = endStr ? Math.min(parseInt(endStr, 10), total - 1) : total - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
      res.writeHead(416, {'Content-Range': `bytes */${total}`});
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': end - start + 1,
    });
    fs.createReadStream(filePath, {start, end}).pipe(res);
    return;
  }

  res.writeHead(200, {'Content-Length': total});
  fs.createReadStream(filePath).pipe(res);
}

function startLoopbackServer(distRoot) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'POST') {
        res.writeHead(405);
        res.end('Method not allowed');
        return;
      }

      let pathname = '/';
      try {
        pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
      } catch {
        res.writeHead(400);
        res.end('Bad request');
        return;
      }

      // Local-only offline fallback for AI debrief endpoint so replay.js uses
      // its built-in deterministic tactical debrief engine immediately.
      if (pathname === '/api/ai/debrief-replay') {
        res.writeHead(503, {'Content-Type': 'application/json; charset=utf-8'});
        res.end(
          JSON.stringify({
            error: 'API_KEY_MISSING',
            offline: true,
            message: 'Standalone desktop offline mode: using local tactical debrief engine.',
          }),
        );
        return;
      }

      // User-linked custom BGM folder streaming with strict boundary validation
      if (pathname.startsWith(BGM_ROUTE_PREFIX)) {
        const rawName = pathname.slice(BGM_ROUTE_PREFIX.length);
        const safePath = resolveSafeBgmFilePath(desktopConfig.bgmFolderPath || '', rawName);
        if (!safePath) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        const ext = path.extname(safePath).toLowerCase();
        streamFileWithRange(req, res, safePath, AUDIO_MIME_TYPES[ext] || 'application/octet-stream');
        return;
      }

      // Static dist/ assets
      let safeStatic = resolveSafeStaticFilePath(distRoot, pathname);
      if (!safeStatic) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      try {
        if (fs.existsSync(safeStatic) && fs.statSync(safeStatic).isDirectory()) {
          safeStatic = path.join(safeStatic, 'index.html');
        }
      } catch {
        // Fall through to 404 check
      }

      if (!fs.existsSync(safeStatic)) {
        const fallbackIndex = path.join(distRoot, 'index.html');
        if (!path.extname(pathname) && fs.existsSync(fallbackIndex)) {
          safeStatic = fallbackIndex;
        } else {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
      }

      const ext = path.extname(safeStatic).toLowerCase();
      streamFileWithRange(req, res, safeStatic, STATIC_MIME_TYPES[ext] || 'application/octet-stream');
    });

    const listenOnPort = (port) => {
      server.once('error', (err) => {
        if (err && err.code === 'EADDRINUSE' && port !== 0) {
          listenOnPort(0);
        } else {
          reject(err);
        }
      });
      server.listen(port, '127.0.0.1', () => {
        const addr = server.address();
        const boundPort = typeof addr === 'object' && addr ? addr.port : port;
        localServer = server;
        resolve(`http://127.0.0.1:${boundPort}`);
      });
    };

    listenOnPort(PREFERRED_LOOPBACK_PORT);
  });
}

function registerIpcHandlers() {
  ipcMain.handle('desktop:get-info', () => ({
    isElectron: true,
    platform: process.platform,
    version: app.getVersion(),
    isFullscreen: Boolean(mainWindow && mainWindow.isFullScreen()),
    bgmFolderPath: desktopConfig.bgmFolderPath,
  }));

  ipcMain.handle('desktop:toggle-fullscreen', () => {
    if (!mainWindow) return {isFullscreen: false};
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    desktopConfig.fullscreen = next;
    saveDesktopConfig();
    return {isFullscreen: next};
  });

  ipcMain.handle('desktop:set-fullscreen', (_event, enabled) => {
    if (!mainWindow) return {isFullscreen: false};
    const next = Boolean(enabled);
    mainWindow.setFullScreen(next);
    desktopConfig.fullscreen = next;
    saveDesktopConfig();
    return {isFullscreen: next};
  });

  ipcMain.handle('desktop:quit', () => {
    app.quit();
  });

  ipcMain.handle('desktop:select-bgm-folder', async () => {
    if (!mainWindow) return {folderPath: null, files: [], canceled: true};
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '커스텀 BGM 폴더 선택 (The Unsung Ace)',
      defaultPath: desktopConfig.bgmFolderPath || app.getPath('music'),
      properties: ['openDirectory'],
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return {
        folderPath: desktopConfig.bgmFolderPath,
        files: desktopConfig.bgmFolderPath ? listSafeBgmFiles(desktopConfig.bgmFolderPath) : [],
        canceled: true,
      };
    }
    const chosen = path.resolve(result.filePaths[0]);
    desktopConfig.bgmFolderPath = chosen;
    saveDesktopConfig();
    return {
      folderPath: chosen,
      files: listSafeBgmFiles(chosen),
      canceled: false,
    };
  });

  ipcMain.handle('desktop:scan-bgm-folder', () => {
    if (!desktopConfig.bgmFolderPath) {
      return {folderPath: null, files: []};
    }
    if (!fs.existsSync(desktopConfig.bgmFolderPath)) {
      return {
        folderPath: desktopConfig.bgmFolderPath,
        files: [],
        error: 'FOLDER_NOT_FOUND',
      };
    }
    return {
      folderPath: desktopConfig.bgmFolderPath,
      files: listSafeBgmFiles(desktopConfig.bgmFolderPath),
    };
  });

  ipcMain.handle('desktop:clear-bgm-folder', () => {
    desktopConfig.bgmFolderPath = null;
    saveDesktopConfig();
    return {folderPath: null, files: []};
  });

  ipcMain.handle('desktop:open-bgm-folder', async () => {
    if (!desktopConfig.bgmFolderPath || !fs.existsSync(desktopConfig.bgmFolderPath)) {
      return {ok: false};
    }
    const err = await shell.openPath(desktopConfig.bgmFolderPath);
    return {ok: err === ''};
  });

  ipcMain.handle('desktop:mp-get-local-ips', () => ({
    localIps: listLocalNetworkAddresses(),
    hosting: Boolean(mpHostServer),
    port: mpHostServer ? mpHostServer.port : DEFAULT_MP_HOST_PORT,
  }));

  ipcMain.handle('desktop:mp-host-start', async (_event, reqPort) => {
    const port = Number.isInteger(reqPort) && reqPort >= 1024 && reqPort <= 65535 ? reqPort : DEFAULT_MP_HOST_PORT;
    if (mpHostServer) {
      return {
        ok: true,
        hosting: true,
        port: mpHostServer.port,
        localIps: listLocalNetworkAddresses(),
      };
    }
    try {
      mpHostServer = await startStandaloneLanHost(port);
      return {
        ok: true,
        hosting: true,
        port: mpHostServer.port,
        localIps: mpHostServer.localIps,
      };
    } catch (err) {
      return {
        ok: false,
        hosting: false,
        error: err && err.message ? String(err.message) : 'LAN 호스트 서버 시작 실패',
        localIps: listLocalNetworkAddresses(),
      };
    }
  });

  ipcMain.handle('desktop:mp-host-stop', async () => {
    if (mpHostServer) {
      try {
        await mpHostServer.close();
      } catch {
        // ignore close error
      }
      mpHostServer = null;
    }
    return {ok: true, hosting: false, localIps: listLocalNetworkAddresses()};
  });
}

function createMainWindow(startUrl) {
  const wb = desktopConfig.windowBounds || {};
  const iconPath = path.join(__dirname, '..', 'public', 'pwa-512x512.png');

  mainWindow = new BrowserWindow({
    x: wb.x,
    y: wb.y,
    width: wb.width || 1440,
    height: wb.height || 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'The Unsung Ace',
    backgroundColor: '#06120e',
    autoHideMenuBar: true,
    show: false,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: Boolean(process.env.ELECTRON_DEV_URL),
    },
  });

  Menu.setApplicationMenu(null);

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    if (desktopConfig.fullscreen) {
      mainWindow.setFullScreen(true);
    } else if (wb.maximized) {
      mainWindow.maximize();
    }
    mainWindow.show();
  });

  const persistBounds = () => {
    if (!mainWindow || mainWindow.isFullScreen()) return;
    const maximized = mainWindow.isMaximized();
    if (!maximized) {
      const b = mainWindow.getBounds();
      desktopConfig.windowBounds = {
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        maximized: false,
      };
    } else {
      desktopConfig.windowBounds = {
        ...(desktopConfig.windowBounds || {width: 1440, height: 900}),
        maximized: true,
      };
    }
    saveDesktopConfig();
  };

  mainWindow.on('resize', persistBounds);
  mainWindow.on('move', persistBounds);
  mainWindow.on('close', persistBounds);

  mainWindow.on('enter-full-screen', () => {
    desktopConfig.fullscreen = true;
    saveDesktopConfig();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('desktop:fullscreen-changed', true);
    }
  });
  mainWindow.on('leave-full-screen', () => {
    desktopConfig.fullscreen = false;
    saveDesktopConfig();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('desktop:fullscreen-changed', false);
    }
  });

  // Intercept browser-style shortcuts at the native Chromium input level
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = (input.key || '').toLowerCase();
    const ctrlOrMeta = input.control || input.meta;

    // Native fullscreen toggle: F11 or Alt+Enter
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      event.preventDefault();
      if (mainWindow) {
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
      }
      return;
    }

    // Block accidental tab close, page reload, find/save/print dialogs during flight
    if (
      input.key === 'F5' ||
      (ctrlOrMeta && ['w', 'r', 'n', 't', 'p', 's', 'f'].includes(key))
    ) {
      event.preventDefault();
    }
  });

  // Prevent external navigation and popups
  mainWindow.webContents.setWindowOpenHandler(() => ({action: 'deny'}));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedLoopbackOrigin(targetUrl, allowedOrigin)) {
      event.preventDefault();
    }
  });

  mainWindow.loadURL(startUrl);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    loadDesktopConfig();
    registerIpcHandlers();

    const devUrl = process.env.ELECTRON_DEV_URL;
    if (devUrl) {
      allowedOrigin = new URL(devUrl).origin;
      createMainWindow(devUrl);
    } else {
      const distRoot = path.join(__dirname, '..', 'dist');
      const origin = await startLoopbackServer(distRoot);
      allowedOrigin = origin;
      createMainWindow(origin + '/');
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0 && allowedOrigin) {
        createMainWindow(allowedOrigin + '/');
      }
    });
  });

  app.on('window-all-closed', () => {
    if (mpHostServer) {
      void mpHostServer.close();
      mpHostServer = null;
    }
    if (localServer) {
      localServer.close();
      localServer = null;
    }
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
