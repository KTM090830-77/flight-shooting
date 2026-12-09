import {Download, Maximize2, Minimize2, WifiOff, X} from 'lucide-react';
import {useState} from 'react';
import {useOnlineStatus} from '../hooks/useOnlineStatus.ts';
import {usePWAInstall} from '../hooks/usePWAInstall.ts';

interface DesktopHudShellProps {
  inFlight: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function DesktopHudShell({
  inFlight,
  isFullscreen,
  onToggleFullscreen,
}: DesktopHudShellProps) {
  const {canInstall, isIOS, promptInstall} = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIosGuide, setShowIosGuide] = useState(false);

  return (
    <>
      {!inFlight && (
        <div
          className="fixed top-2.5 right-3 z-40 flex items-center gap-2 font-mono text-[11px] tracking-wider select-none"
          role="toolbar"
          aria-label="앱 및 화면 제어"
        >
          {canInstall && (
            <button
              type="button"
              onClick={() => {
                void promptInstall();
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#06120e]/90 hover:bg-[#0d281f] text-[#7dff8a] border border-[#7dff8a]/50 hover:border-[#7dff8a] transition-colors cursor-pointer"
              title="브라우저 주소창 없는 독립 실행 앱으로 설치"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>앱 설치</span>
            </button>
          )}

          {!canInstall && isIOS && (
            <button
              type="button"
              onClick={() => setShowIosGuide(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#06120e]/90 hover:bg-[#0d281f] text-[#7dff8a] border border-[#7dff8a]/50 hover:border-[#7dff8a] transition-colors cursor-pointer"
              title="홈 화면에 독립 실행 앱으로 추가"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>앱 설치</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#06120e]/90 hover:bg-[#0c212c] text-[#9be7ff] border border-[#58d8ff]/45 hover:border-[#58d8ff] transition-colors cursor-pointer"
            title="전체화면 전환 (F11 / Alt+Enter)"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>창 모드</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>전체화면</span>
              </>
            )}
          </button>
        </div>
      )}

      {!isOnline && (
        <div
          className="fixed bottom-3 left-3 z-40 flex items-center gap-2 px-3 py-1.5 bg-[#1a1306]/92 border border-[#ffb84d]/60 text-[#ffd280] font-mono text-[11px] tracking-wide pointer-events-none select-none"
          role="status"
          aria-live="polite"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#ffb84d]" aria-hidden="true" />
          <span>오프라인 모드 — 로컬 캐시 · 내장 전술 분석 활성</span>
        </div>
      )}

      {showIosGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 font-mono"
          role="dialog"
          aria-modal="true"
          aria-label="iOS 홈 화면 추가 안내"
        >
          <div className="w-full max-w-sm bg-[#06120e] border border-[#7dff8a]/55 text-[#d8ffe0] p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#7dff8a]/25 pb-2 mb-3">
              <span className="text-xs font-bold tracking-widest text-[#7dff8a]">
                STANDALONE APP INSTALL (iOS)
              </span>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="p-1 text-[#9be7ff] hover:text-white cursor-pointer"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2 text-xs leading-relaxed text-[#cce8d4] list-decimal list-inside">
              <li>Safari 하단 또는 상단의 공유 버튼을 탭하세요.</li>
              <li>메뉴에서 &lsquo;홈 화면에 추가&rsquo;를 선택하세요.</li>
              <li>홈 화면 아이콘으로 실행하면 주소창 없이 독립 실행됩니다.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-4 w-full py-1.5 text-xs font-bold bg-[#0d2a1f] hover:bg-[#143d2d] text-[#7dff8a] border border-[#7dff8a]/50 cursor-pointer"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </>
  );
}
