export interface DesktopBgmScanFile {
  name: string;
  url: string;
  size: number;
}

export interface DesktopBgmScanResult {
  folderPath: string | null;
  files: DesktopBgmScanFile[];
  canceled?: boolean;
  error?: string;
}

export interface DesktopAppInfo {
  isElectron: true;
  platform: string;
  version: string;
  isFullscreen: boolean;
  bgmFolderPath: string | null;
}

export interface DesktopAppBridge {
  readonly isElectron: true;
  readonly platform: string;
  getInfo: () => Promise<DesktopAppInfo>;
  toggleFullscreen: () => Promise<{isFullscreen: boolean}>;
  setFullscreen: (enabled: boolean) => Promise<{isFullscreen: boolean}>;
  quit: () => Promise<void>;
  selectBgmFolder: () => Promise<DesktopBgmScanResult>;
  scanBgmFolder: () => Promise<DesktopBgmScanResult>;
  clearBgmFolder: () => Promise<{folderPath: null; files: []}>;
  openBgmFolder: () => Promise<{ok: boolean}>;
  onFullscreenChange: (callback: (isFullscreen: boolean) => void) => () => void;
}

declare global {
  interface Window {
    desktopApp?: DesktopAppBridge;
  }
}
