/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useCallback, useEffect, useRef, useState} from 'react';
import {DesktopHudShell} from './components/DesktopHudShell.tsx';

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [inFlight, setInFlight] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (window.desktopApp?.isElectron) {
        const res = await window.desktopApp.toggleFullscreen();
        setIsFullscreen(Boolean(res?.isFullscreen));
        return;
      }
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen request can fail if blocked by browser policy
    }
  }, []);

  useEffect(() => {
    let cleanupElectronFs: (() => void) | undefined;

    if (window.desktopApp?.isElectron) {
      window.desktopApp
        .getInfo()
        .then((info) => {
          setIsFullscreen(Boolean(info?.isFullscreen));
        })
        .catch(() => {});
      cleanupElectronFs = window.desktopApp.onFullscreenChange((fs) => {
        setIsFullscreen(Boolean(fs));
      });
    }

    const handleFsChange = () => {
      if (!window.desktopApp?.isElectron) {
        setIsFullscreen(Boolean(document.fullscreenElement));
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'unsungAce:uiState') {
        setInFlight(Boolean(data.inFlight));
      } else if (data.type === 'unsungAce:toggleFullscreen') {
        void toggleFullscreen();
      }
    };
    window.addEventListener('message', handleMessage);

    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === 'F11' || (e.altKey && e.key === 'Enter')) {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && ['w', 'r', 'n', 't', 's', 'p', 'f'].includes(k))) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handleKeyDown, {capture: true});

    return () => {
      cleanupElectronFs?.();
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('keydown', handleKeyDown, {capture: true});
    };
  }, [toggleFullscreen]);

  return (
    <main className="fixed inset-0 w-screen h-screen bg-[#06120e] overflow-hidden">
      <iframe
        ref={iframeRef}
        src="/game/index.html"
        title="The Unsung Ace"
        className="w-full h-full border-0 block bg-black"
        allow="autoplay; pointer-lock; fullscreen"
        allowFullScreen
      />
      <DesktopHudShell
        inFlight={inFlight}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => {
          void toggleFullscreen();
        }}
      />
    </main>
  );
}
