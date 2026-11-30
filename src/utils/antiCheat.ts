import type { CheatEventType } from '../types/cbt';

let audioCtx: AudioContext | null = null;

/**
 * Memutar suara peringatan singkat menggunakan Web Audio API
 * tanpa bergantung pada file audio eksternal.
 */
export function playViolationAlertSound(): void {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const beeps = [0, 0.18];

    beeps.forEach((offset) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now + offset);
      osc.frequency.exponentialRampToValueAtTime(520, now + offset + 0.14);

      gain.gain.setValueAtTime(0.18, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });
  } catch {
    // Abaikan jika browser memblokir autoplay audio sebelum interaksi
  }
}

export async function enterExamFullscreen(): Promise<boolean> {
  try {
    const el = document.documentElement;
    if (document.fullscreenElement) return true;
    if (el.requestFullscreen) {
      await el.requestFullscreen();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function exitExamFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // Abaikan jika sudah keluar dari layar penuh
  }
}

export function isForbiddenShortcut(e: KeyboardEvent): { blocked: boolean; label: string } {
  const key = e.key.toUpperCase();
  const ctrlOrMeta = e.ctrlKey || e.metaKey;

  if (key === 'F12') {
    return { blocked: true, label: 'F12 (DevTools)' };
  }
  if (ctrlOrMeta && e.shiftKey && ['I', 'J', 'C'].includes(key)) {
    return { blocked: true, label: `Ctrl+Shift+${key}` };
  }
  if (ctrlOrMeta && ['C', 'V', 'X', 'U', 'P', 'S'].includes(key)) {
    return { blocked: true, label: `Ctrl+${key}` };
  }
  if (e.altKey && key === 'TAB') {
    return { blocked: true, label: 'Alt+Tab' };
  }
  return { blocked: false, label: '' };
}

export function getCheatEventLabel(type: CheatEventType): string {
  switch (type) {
    case 'fullscreen_exit':
      return 'Keluar Mode Layar Penuh';
    case 'tab_switch':
      return 'Berpindah Tab / Meminimalkan Browser';
    case 'window_blur':
      return 'Fokus Jendela Hilang / Split Screen';
    case 'shortcut_blocked':
      return 'Percobaan Pintasan Keyboard Terlarang';
    case 'context_menu':
      return 'Percobaan Klik Kanan';
    default:
      return 'Pelanggaran Keamanan';
  }
}
