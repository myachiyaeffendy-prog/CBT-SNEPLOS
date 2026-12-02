import React, { useEffect, useMemo, useState } from 'react';
import { ZoomIn, X, CheckSquare, Square, Link2, ArrowRight } from 'lucide-react';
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
  menjodohkan: 'Menjodohkan (Pasangkan Kiri dengan Kanan)',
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
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedLeftId(null);
  }, [question.id]);

  const leftItems = useMemo(
    () =>
      question.type === 'menjodohkan'
        ? question.options.filter((o) => o.id.startsWith('L'))
        : [],
    [question.type, question.options]
  );

  const rightItems = useMemo(
    () =>
      question.type === 'menjodohkan'
        ? question.options.filter((o) => o.id.startsWith('R'))
        : [],
    [question.type, question.options]
  );

  const matchMap = useMemo(() => {
    const map = new Map<string, string>();
    if (question.type === 'menjodohkan' && Array.isArray(answer)) {
      for (const entry of answer) {
        const [lId, rId] = String(entry).split(':');
        if (lId && rId) {
          map.set(lId, rId);
        }
      }
    }
    return map;
  }, [question.type, answer]);

  const reverseMatchMap = useMemo(() => {
    const rev = new Map<string, string>();
    matchMap.forEach((rId, lId) => {
      if (!rev.has(rId)) rev.set(rId, lId);
    });
    return rev;
  }, [matchMap]);

  const setMatchPair = (leftId: string, rightId: string | null) => {
    const next = new Map(matchMap);
    if (!rightId) {
      next.delete(leftId);
    } else {
      // Jaga 1-ke-1 apabila opsi kanan mencukupi agar siswa tidak memilih huruf sama ganda
      if (rightItems.length >= leftItems.length) {
        for (const [existingL, existingR] of next.entries()) {
          if (existingR === rightId && existingL !== leftId) {
            next.delete(existingL);
          }
        }
      }
      next.set(leftId, rightId);
    }

    const serialized = leftItems
      .map((l) => {
        const r = next.get(l.id);
        return r ? `${l.id}:${r}` : null;
      })
      .filter((v): v is string => Boolean(v));
    onChangeAnswer(serialized);

    if (rightId) {
      const nextUnpaired = leftItems.find(
        (l) => l.id !== leftId && !next.has(l.id)
      );
      setSelectedLeftId(nextUnpaired ? nextUnpaired.id : null);
    }
  };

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

        {question.type === 'menjodohkan' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <Link2 className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                <span>
                  Klik pernyataan di kolom kiri lalu klik pasangannya di kolom kanan, atau pilih langsung melalui daftar pilihan.
                </span>
              </span>
              <span className="font-mono tabular-nums font-semibold text-blue-700">
                {matchMap.size}/{leftItems.length} Terpasang
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {/* Kolom Kiri: Pernyataan */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
                  Kolom Pernyataan
                </div>
                {leftItems.map((leftOpt, idx) => {
                  const pairedRightId = matchMap.get(leftOpt.id) || '';
                  const pairedRightIdx = pairedRightId
                    ? rightItems.findIndex((r) => r.id === pairedRightId)
                    : -1;
                  const pairedLetter =
                    pairedRightIdx >= 0
                      ? String.fromCharCode(65 + pairedRightIdx)
                      : '';
                  const isActiveLeft = selectedLeftId === leftOpt.id;

                  return (
                    <div
                      key={leftOpt.id}
                      onClick={() =>
                        setSelectedLeftId(isActiveLeft ? null : leftOpt.id)
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedLeftId(isActiveLeft ? null : leftOpt.id);
                        }
                      }}
                      className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2.5 ${
                        isActiveLeft
                          ? 'bg-blue-50/90 border-blue-700 ring-2 ring-blue-200'
                          : pairedRightId
                            ? 'bg-emerald-50/50 border-emerald-300 hover:border-emerald-400'
                            : 'bg-white border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                            isActiveLeft
                              ? 'bg-blue-700 text-white'
                              : pairedRightId
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className={`flex-1 min-w-0 ${FONT_SIZE_CLASSES[fontSize]}`}>
                          <MathText text={leftOpt.text} />
                        </div>
                      </div>

                      <div
                        className="pl-10 flex flex-wrap items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <select
                          aria-label={`Pilih pasangan untuk pernyataan ${idx + 1}`}
                          value={pairedRightId}
                          onChange={(e) =>
                            setMatchPair(leftOpt.id, e.target.value || null)
                          }
                          className={`flex-1 min-w-[140px] px-2.5 py-1.5 text-xs font-medium rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                            pairedRightId
                              ? 'border-emerald-300 text-emerald-900'
                              : 'border-slate-300 text-slate-600'
                          }`}
                        >
                          <option value="">-- Pilih Pasangan --</option>
                          {rightItems.map((rOpt, rIdx) => {
                            const letter = String.fromCharCode(65 + rIdx);
                            const plainPreview = rOpt.text.replace(/\$/g, '');
                            return (
                              <option key={rOpt.id} value={rOpt.id}>
                                {letter}. {plainPreview.slice(0, 60)}
                                {plainPreview.length > 60 ? '...' : ''}
                              </option>
                            );
                          })}
                        </select>
                        {pairedLetter && (
                          <button
                            type="button"
                            onClick={() => setMatchPair(leftOpt.id, null)}
                            title="Lepas pasangan"
                            aria-label={`Lepas pasangan pernyataan ${idx + 1}`}
                            className="px-2 py-1 rounded-md bg-white border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-mono font-bold text-emerald-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>{pairedLetter}</span>
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Kolom Kanan: Pilihan Pasangan */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
                  Kolom Pilihan Pasangan{' '}
                  {selectedLeftId && (
                    <span className="normal-case font-semibold text-blue-700">
                      (Klik salah satu untuk No.{' '}
                      {leftItems.findIndex((l) => l.id === selectedLeftId) + 1})
                    </span>
                  )}
                </div>
                {rightItems.map((rightOpt, rIdx) => {
                  const displayLetter = String.fromCharCode(65 + rIdx);
                  const pairedLeftId = reverseMatchMap.get(rightOpt.id);
                  const pairedLeftIdx = pairedLeftId
                    ? leftItems.findIndex((l) => l.id === pairedLeftId)
                    : -1;
                  const isPairedToSelected =
                    Boolean(selectedLeftId) &&
                    matchMap.get(selectedLeftId || '') === rightOpt.id;

                  return (
                    <button
                      key={rightOpt.id}
                      type="button"
                      onClick={() => {
                        if (selectedLeftId) {
                          setMatchPair(selectedLeftId, rightOpt.id);
                        }
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                        selectedLeftId ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        isPairedToSelected
                          ? 'bg-blue-50 border-blue-700 text-slate-900'
                          : pairedLeftIdx >= 0
                            ? 'bg-emerald-50/50 border-emerald-300 text-slate-900'
                            : selectedLeftId
                              ? 'bg-white border-blue-300 hover:border-blue-600 hover:bg-blue-50/40 text-slate-800'
                              : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                            pairedLeftIdx >= 0
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {displayLetter}
                        </span>
                        <div className={`flex-1 min-w-0 ${FONT_SIZE_CLASSES[fontSize]}`}>
                          <MathText text={rightOpt.text} />
                        </div>
                      </div>

                      {pairedLeftIdx >= 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-mono text-xs font-bold shrink-0 mt-0.5">
                          No. {pairedLeftIdx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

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
