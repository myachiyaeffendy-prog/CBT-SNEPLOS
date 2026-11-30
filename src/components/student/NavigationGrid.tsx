import React from 'react';
import { Check, Flag, X, Send } from 'lucide-react';
import type { Question, StudentAnswerValue } from '../../types/cbt';

interface NavigationGridProps {
  questions: Question[];
  currentIndex: number;
  answers: Record<string, StudentAnswerValue>;
  doubtfulIds: string[];
  onSelectQuestion: (index: number) => void;
  onRequestSubmit: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function isQuestionAnswered(val: StudentAnswerValue | undefined): boolean {
  if (val === undefined || val === null) return false;
  if (Array.isArray(val)) return val.length > 0;
  return String(val).trim().length > 0;
}

export const NavigationGrid: React.FC<NavigationGridProps> = ({
  questions,
  currentIndex,
  answers,
  doubtfulIds,
  onSelectQuestion,
  onRequestSubmit,
  mobileOpen,
  onCloseMobile,
}) => {
  const answeredCount = questions.filter((q) =>
    isQuestionAnswered(answers[q.id])
  ).length;
  const doubtfulCount = questions.filter((q) =>
    doubtfulIds.includes(q.id)
  ).length;
  const unansweredCount = questions.length - answeredCount;

  const panelBody = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Navigasi Soal</h2>
          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {answeredCount}/{questions.length} Terjawab
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          aria-label="Tutup panel navigasi"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Ringkasan & Legenda Warna + Teks Eksplisit */}
      <div className="grid grid-cols-2 gap-2 py-3 text-xs border-b border-slate-100">
        <div className="flex items-center gap-2 text-slate-700">
          <span className="w-3 h-3 rounded bg-blue-700 shrink-0" />
          <span>Aktif</span>
        </div>
        <div className="flex items-center gap-2 text-slate-700">
          <span className="w-3 h-3 rounded bg-emerald-600 shrink-0" />
          <span className="tabular-nums">Dijawab ({answeredCount})</span>
        </div>
        <div className="flex items-center gap-2 text-slate-700">
          <span className="w-3 h-3 rounded bg-amber-400 shrink-0" />
          <span className="tabular-nums">Ragu ({doubtfulCount})</span>
        </div>
        <div className="flex items-center gap-2 text-slate-700">
          <span className="w-3 h-3 rounded bg-white border border-slate-300 shrink-0" />
          <span className="tabular-nums">Kosong ({unansweredCount})</span>
        </div>
      </div>

      {/* Grid Nomor Soal */}
      <div className="py-4 flex-1 overflow-y-auto">
        <div className="grid grid-cols-5 gap-2">
          {questions.map((q, idx) => {
            const isActive = idx === currentIndex;
            const isDoubtful = doubtfulIds.includes(q.id);
            const isAnswered = isQuestionAnswered(answers[q.id]);

            let styleClass =
              'bg-white text-slate-700 border-slate-300 hover:border-slate-500';
            if (isDoubtful) {
              styleClass =
                'bg-amber-400 text-slate-950 border-amber-500 hover:bg-amber-500';
            } else if (isAnswered) {
              styleClass =
                'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700';
            }

            if (isActive) {
              styleClass =
                'bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300';
            }

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  onSelectQuestion(idx);
                  onCloseMobile();
                }}
                aria-label={`Soal nomor ${idx + 1}${isActive ? ' sedang aktif' : ''}${isDoubtful ? ' ditandai ragu-ragu' : isAnswered ? ' sudah dijawab' : ' belum dijawab'}`}
                className={`relative h-10 rounded-lg border text-xs font-mono tabular-nums font-bold transition-colors flex items-center justify-center cursor-pointer ${styleClass}`}
              >
                <span>{idx + 1}</span>
                {isDoubtful && !isActive && (
                  <Flag className="w-2.5 h-2.5 absolute top-1 right-1" />
                )}
                {isAnswered && !isDoubtful && !isActive && (
                  <Check className="w-2.5 h-2.5 absolute top-1 right-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={onRequestSubmit}
          className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>Selesaikan Ujian</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 bg-white border border-slate-200 rounded-xl p-5 sticky top-24 max-h-[calc(100vh-7.5rem)]">
        {panelBody}
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex justify-end bg-slate-950/50">
          <div className="w-80 max-w-[85vw] bg-white h-full p-5 shadow-xl">
            {panelBody}
          </div>
        </div>
      )}
    </>
  );
};
