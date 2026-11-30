import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, Maximize2, AlertTriangle } from 'lucide-react';
import {
  enterExamFullscreen,
  getCheatEventLabel,
  isForbiddenShortcut,
  playViolationAlertSound,
} from '../../utils/antiCheat';
import type { AntiCheatPolicy, CheatEventType } from '../../types/cbt';

interface AntiCheatGuardProps {
  active: boolean;
  policy: AntiCheatPolicy;
  maxViolations: number;
  violationCount: number;
  onViolation: (type: CheatEventType, detail: string) => void;
  onAutoSubmit: () => void;
  children: React.ReactNode;
}

export const AntiCheatGuard: React.FC<AntiCheatGuardProps> = ({
  active,
  policy,
  maxViolations,
  violationCount,
  onViolation,
  onAutoSubmit,
  children,
}) => {
  const [warningModal, setWarningModal] = useState<{
    open: boolean;
    type: CheatEventType;
    detail: string;
  } | null>(null);

  const graceUntilRef = useRef<number>(Date.now() + 2000);
  const lastEventTsRef = useRef<number>(0);
  const autoSubmitFiredRef = useRef<boolean>(false);

  const triggerViolation = (type: CheatEventType, detail: string) => {
    if (!active) return;
    const now = Date.now();
    if (now < graceUntilRef.current) return;
    // Debounce event ganda yang muncul bersamaan (misal blur + visibilitychange)
    if (now - lastEventTsRef.current < 1200) return;
    lastEventTsRef.current = now;

    playViolationAlertSound();
    onViolation(type, detail);
    setWarningModal({ open: true, type, detail });
  };

  useEffect(() => {
    if (violationCount < maxViolations) {
      autoSubmitFiredRef.current = false;
      return;
    }
    if (
      active &&
      policy === 'strict_auto_submit' &&
      violationCount >= maxViolations &&
      !autoSubmitFiredRef.current
    ) {
      autoSubmitFiredRef.current = true;
      onAutoSubmit();
    }
  }, [active, policy, violationCount, maxViolations, onAutoSubmit]);

  useEffect(() => {
    if (!active) return;
    graceUntilRef.current = Date.now() + 2000;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerViolation(
          'tab_switch',
          'Peserta berpindah tab atau meminimalkan browser ujian.'
        );
      }
    };

    const handleWindowBlur = () => {
      if (!document.hidden) {
        triggerViolation(
          'window_blur',
          'Fokus jendela ujian berpindah ke aplikasi lain atau mode split-screen.'
        );
      }
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        triggerViolation(
          'fullscreen_exit',
          'Peserta keluar dari mode layar penuh saat ujian masih berjalan.'
        );
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      triggerViolation(
        'context_menu',
        'Percobaan membuka menu konteks (klik kanan) diblokir.'
      );
    };

    const handleClipboard = (e: ClipboardEvent) => {
      e.preventDefault();
      triggerViolation(
        'shortcut_blocked',
        `Percobaan aktivitas clipboard (${e.type}) diblokir sistem.`
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const check = isForbiddenShortcut(e);
      if (check.blocked) {
        e.preventDefault();
        e.stopPropagation();
        triggerViolation(
          'shortcut_blocked',
          `Pintasan keyboard terlarang (${check.label}) diblokir.`
        );
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleClipboard);
    document.addEventListener('cut', handleClipboard);
    document.addEventListener('paste', handleClipboard);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleClipboard);
      document.removeEventListener('cut', handleClipboard);
      document.removeEventListener('paste', handleClipboard);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [active]);

  const handleResumeFullscreen = async () => {
    graceUntilRef.current = Date.now() + 1800;
    await enterExamFullscreen();
    setWarningModal(null);
  };

  return (
    <div className="cbt-no-select min-h-screen">
      {children}

      {warningModal?.open && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-red-200 rounded-xl p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-red-50 text-red-600 shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Peringatan Keamanan Ujian
                </h2>
                <p className="text-xs font-medium text-red-700 mt-0.5">
                  {getCheatEventLabel(warningModal.type)}
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-700 leading-relaxed">
              {warningModal.detail} Aktivitas ini telah dicatat ke laporan
              Proktor secara otomatis.
            </p>

            <div className="mt-4 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-medium text-red-900">
                <AlertTriangle className="w-4 h-4 text-red-600" />
                <span>Total Peringatan</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-red-700">
                {violationCount}
                {policy === 'strict_auto_submit' ? ` / ${maxViolations}` : 'x'}
              </span>
            </div>

            {policy === 'strict_auto_submit' && (
              <p className="mt-3 text-xs text-slate-500">
                Jika peringatan mencapai {maxViolations} kali, ujian akan
                dikunci dan dikirim otomatis oleh sistem.
              </p>
            )}

            <button
              type="button"
              onClick={handleResumeFullscreen}
              className="mt-5 w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Kembali ke Layar Penuh &amp; Lanjutkan</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
