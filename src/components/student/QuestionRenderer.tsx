import React, { useState } from 'react';
import { ZoomIn, X, CheckSquare, Square } from 'lucide-react';
import { MathText } from '../common/MathText';
import type { Question, StudentAnswerValue } from '../../types/cbt';

interface QuestionRendererProps {
  question: Question;
  questionNumber: number;
  totalQuestions: number;
  answer: StudentAnswerValue | undefined;
  fontSize: 'sm' | 'md' | 'lg';
  onChangeAnswer: (value: StudentAnswerValue) => void;
}

const FONT_SIZE_CLASSES = {
  sm: 'text-sm leading-relaxed',
  md: 'text-base leading-relaxed',
  lg: 'text-lg leading-relaxed',
};

const TYPE_LABELS: Record<Question['type'], string> = {
  pg: 'Pilihan Ganda',
  pg_kompleks: 'Pilihan Ganda Kompleks (Pilih lebih dari satu)',
  benar_salah: 'Benar / Salah',
  esai: 'Esai Singkat',
};

export const QuestionRenderer: React.FC<QuestionRendererProps> = ({
  question,
  questionNumber,
  totalQuestions,
  answer,
  fontSize,
  onChangeAnswer,
}) => {
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  const handleToggleComplex = (optId: string) => {
    const current = Array.isArray(answer) ? answer : [];
    if (current.includes(optId)) {
      onChangeAnswer(current.filter((id) => id !== optId));
    } else {
      onChangeAnswer([...current, optId]);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
      {/* Header Metadata Butir Soal (Unboxed text + separators) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
            Soal {questionNumber} / {totalQuestions}
          </span>
          <span aria-hidden="true">·</span>
          <span>{TYPE_LABELS[question.type]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Bobot {question.points} Poin
          </span>
        </div>
      </div>

      {/* Badan Pertanyaan */}
      <div className={`mt-5 text-slate-900 ${FONT_SIZE_CLASSES[fontSize]}`}>
        <MathText text={question.prompt} />
      </div>

      {/* Gambar Soal (Opsional + Zoom Lightbox) */}
      {question.imageUrl && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => setZoomedImage(question.imageUrl || null)}
            className="group relative inline-block rounded-lg border border-slate-200 overflow-hidden bg-slate-50 cursor-zoom-in"
          >
            <img
              src={question.imageUrl}
              alt={`Ilustrasi soal nomor ${questionNumber}`}
              referrerPolicy="no-referrer"
              className="max-h-72 w-auto object-contain"
            />
            <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md bg-slate-900/80 text-white text-xs font-medium inline-flex items-center gap-1.5 opacity-90 group-hover:opacity-100">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Perbesar</span>
            </span>
          </button>
        </div>
      )}

      {/* Pilihan Jawaban / Input Jawaban */}
      <div className="mt-6 space-y-3">
        {(question.type === 'pg' || question.type === 'benar_salah') &&
          question.options.map((opt, idx) => {
            const displayLetter =
              question.type === 'benar_salah'
                ? opt.id === 'BENAR'
                  ? 'B'
                  : 'S'
                : String.fromCharCode(65 + idx);
            const isSelected = String(answer || '') === opt.id;

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeAnswer(opt.id)}
                className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                  isSelected
                    ? 'bg-blue-50/80 border-blue-700 text-slate-900'
                    : 'bg-white border-slate-200 hover:border-slate-400 text-slate-800'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                    isSelected
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  {displayLetter}
                </span>
                <div className={`flex-1 min-w-0 ${FONT_SIZE_CLASSES[fontSize]}`}>
                  <MathText text={opt.text} />
                  {opt.imageUrl && (
                    <div className="mt-2.5">
                      <img
                        src={opt.imageUrl}
                        alt={`Gambar opsi ${displayLetter}`}
                        referrerPolicy="no-referrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomedImage(opt.imageUrl || null);
                        }}
                        className="max-h-40 rounded-lg border border-slate-200 object-contain cursor-zoom-in"
                      />
                    </div>
                  )}
                </div>
              </button>
            );
          })}

        {question.type === 'pg_kompleks' &&
          question.options.map((opt, idx) => {
            const displayLetter = String.fromCharCode(65 + idx);
            const selectedArr = Array.isArray(answer) ? answer : [];
            const isSelected = selectedArr.includes(opt.id);

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleToggleComplex(opt.id)}
                className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                  isSelected
                    ? 'bg-blue-50/80 border-blue-700 text-slate-900'
                    : 'bg-white border-slate-200 hover:border-slate-400 text-slate-800'
                }`}
              >
                <span className="mt-0.5 shrink-0 text-blue-700">
                  {isSelected ? (
                    <CheckSquare className="w-5 h-5" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-400" />
                  )}
                </span>
                <span className="font-mono text-xs font-bold text-slate-500 mt-1 shrink-0">
                  {displayLetter}.
                </span>
                <div className={`flex-1 min-w-0 ${FONT_SIZE_CLASSES[fontSize]}`}>
                  <MathText text={opt.text} />
                  {opt.imageUrl && (
                    <div className="mt-2.5">
                      <img
                        src={opt.imageUrl}
                        alt={`Gambar opsi ${displayLetter}`}
                        referrerPolicy="no-referrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomedImage(opt.imageUrl || null);
                        }}
                        className="max-h-40 rounded-lg border border-slate-200 object-contain cursor-zoom-in"
                      />
                    </div>
                  )}
                </div>
              </button>
            );
          })}

        {question.type === 'esai' && (
          <div className="space-y-2">
            <label
              htmlFor={`essay-${question.id}`}
              className="block text-xs font-medium text-slate-600"
            >
              Ketik jawaban singkat Anda di bawah ini:
            </label>
            <textarea
              id={`essay-${question.id}`}
              rows={4}
              value={typeof answer === 'string' ? answer : ''}
              onChange={(e) => onChangeAnswer(e.target.value)}
              placeholder="Tuliskan jawaban singkat yang jelas dan tepat..."
              className={`w-full p-4 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 ${FONT_SIZE_CLASSES[fontSize]}`}
            />
          </div>
        )}
      </div>

      {/* Lightbox Zoom Gambar */}
      {zoomedImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setZoomedImage(null)}
            className="absolute top-5 right-5 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Tutup pratinjau gambar"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={zoomedImage}
            alt="Perbesaran gambar soal"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-lg bg-white p-2 object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
