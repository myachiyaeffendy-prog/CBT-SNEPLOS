import React, { useRef, useState } from 'react';
import {
  Plus,
  ImagePlus,
  FileSpreadsheet,
  Download,
  Trash2,
  Edit3,
  Check,
  Sigma,
  X,
} from 'lucide-react';
import { examService } from '../../services/examService';
import { QUICK_MATH_SYMBOLS } from '../../utils/mathParser';
import { compressQuestionImage } from '../../utils/imageCompressor';
import {
  downloadQuestionTemplateExcel,
  parseQuestionsFromExcel,
} from '../../utils/excelHelper';
import { MathText } from '../common/MathText';
import type { Exam, Question, QuestionOption, QuestionType } from '../../types/cbt';

interface SoalEditorProps {
  examId: string;
  exams: Exam[];
  questions: Question[];
  onSelectExam: (examId: string) => void;
  onDataChanged: () => void;
}

const DEFAULT_PG_OPTIONS: QuestionOption[] = [
  { id: 'A', text: '' },
  { id: 'B', text: '' },
  { id: 'C', text: '' },
  { id: 'D', text: '' },
  { id: 'E', text: '' },
];

export const SoalEditor: React.FC<SoalEditorProps> = ({
  examId,
  exams,
  questions,
  onSelectExam,
  onDataChanged,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<QuestionType>('pg');
  const [prompt, setPrompt] = useState('');
  const [questionImage, setQuestionImage] = useState<string | undefined>(undefined);
  const [imageStats, setImageStats] = useState<string>('');
  const [options, setOptions] = useState<QuestionOption[]>(DEFAULT_PG_OPTIONS);
  const [optionCount, setOptionCount] = useState<4 | 5>(5);
  const [correctSingle, setCorrectSingle] = useState<string>('A');
  const [correctComplex, setCorrectComplex] = useState<string[]>(['A']);
  const [correctEssayKeywords, setCorrectEssayKeywords] = useState('');
  const [points, setPoints] = useState<number>(10);

  const [mathCategory, setMathCategory] = useState<
    'matematika' | 'fisika' | 'kimia'
  >('matematika');
  const [activeTargetField, setActiveTargetField] = useState<
    'prompt' | number
  >('prompt');
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setType('pg');
    setPrompt('');
    setQuestionImage(undefined);
    setImageStats('');
    setOptions(DEFAULT_PG_OPTIONS.map((o) => ({ ...o })));
    setOptionCount(5);
    setCorrectSingle('A');
    setCorrectComplex(['A']);
    setCorrectEssayKeywords('');
    setPoints(10);
  };

  const handleLoadEdit = (q: Question) => {
    setEditingId(q.id);
    setType(q.type);
    setPrompt(q.prompt);
    setQuestionImage(q.imageUrl);
    setImageStats('');
    setPoints(q.points);

    if (q.type === 'pg' || q.type === 'pg_kompleks') {
      const base = ['A', 'B', 'C', 'D', 'E'].map((letter) => {
        const found = q.options.find((o) => o.id === letter);
        return found ? { ...found } : { id: letter, text: '' };
      });
      setOptions(base);
      setOptionCount(q.options.length <= 4 ? 4 : 5);
      if (q.type === 'pg') {
        setCorrectSingle(String(q.correctAnswer || 'A'));
      } else {
        setCorrectComplex(
          Array.isArray(q.correctAnswer) ? q.correctAnswer : ['A']
        );
      }
    } else if (q.type === 'benar_salah') {
      setCorrectSingle(String(q.correctAnswer || 'BENAR'));
    } else {
      setCorrectEssayKeywords(String(q.correctAnswer || ''));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const insertMathSnippet = (snippet: string) => {
    if (activeTargetField === 'prompt') {
      const el = promptTextareaRef.current;
      if (el) {
        const start = el.selectionStart ?? prompt.length;
        const end = el.selectionEnd ?? prompt.length;
        const updated =
          prompt.slice(0, start) + snippet + prompt.slice(end);
        setPrompt(updated);
        window.setTimeout(() => {
          el.focus();
          el.setSelectionRange(start + snippet.length, start + snippet.length);
        }, 0);
      } else {
        setPrompt((prev) => `${prev} ${snippet}`.trim());
      }
    } else if (typeof activeTargetField === 'number') {
      setOptions((prev) =>
        prev.map((opt, idx) =>
          idx === activeTargetField
            ? { ...opt, text: `${opt.text} ${snippet}`.trim() }
            : opt
        )
      );
    }
  };

  const handleUploadQuestionImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await compressQuestionImage(file);
      setQuestionImage(res.dataUrl);
      setImageStats(
        `Dikompres: ${res.originalSizeKb} KB → ${res.compressedSizeKb} KB (${res.width}×${res.height}px)`
      );
    } catch (err) {
      setStatusMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunggah gambar.',
      });
    }
    e.target.value = '';
  };

  const handleUploadOptionImage = async (
    optIndex: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await compressQuestionImage(file, {
        maxWidth: 640,
        maxHeight: 480,
        quality: 0.76,
      });
      setOptions((prev) =>
        prev.map((o, idx) =>
          idx === optIndex ? { ...o, imageUrl: res.dataUrl } : o
        )
      );
    } catch (err) {
      setStatusMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunggah gambar opsi.',
      });
    }
    e.target.value = '';
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setStatusMessage({
        kind: 'err',
        text: 'Teks pertanyaan tidak boleh kosong.',
      });
      return;
    }

    let finalOptions: QuestionOption[] = [];
    let finalCorrect: string | string[] = 'A';

    if (type === 'pg' || type === 'pg_kompleks') {
      finalOptions = options
        .slice(0, optionCount)
        .map((o) => ({ ...o, text: o.text.trim() }));
      finalCorrect =
        type === 'pg'
          ? correctSingle
          : correctComplex.length > 0
            ? correctComplex
            : ['A'];
    } else if (type === 'benar_salah') {
      finalOptions = [
        { id: 'BENAR', text: 'Benar' },
        { id: 'SALAH', text: 'Salah' },
      ];
      finalCorrect = correctSingle === 'SALAH' ? 'SALAH' : 'BENAR';
    } else {
      finalOptions = [];
      finalCorrect = correctEssayKeywords.trim();
    }

    const payload: Question = {
      id: editingId || `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      examId,
      orderIndex: editingId
        ? questions.find((q) => q.id === editingId)?.orderIndex || questions.length + 1
        : questions.length + 1,
      type,
      prompt: prompt.trim(),
      imageUrl: questionImage,
      options: finalOptions,
      correctAnswer: finalCorrect,
      points: Math.max(1, Number(points) || 10),
    };

    examService.saveQuestion(payload);
    setStatusMessage({
      kind: 'ok',
      text: editingId
        ? 'Butir soal berhasil diperbarui.'
        : 'Butir soal baru berhasil ditambahkan ke bank soal.',
    });
    resetForm();
    onDataChanged();
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await parseQuestionsFromExcel(
        file,
        examId,
        questions.length + 1
      );
      examService.bulkAddQuestions(imported);
      setStatusMessage({
        kind: 'ok',
        text: `${imported.length} soal berhasil diimpor dari file Excel.`,
      });
      onDataChanged();
    } catch (err) {
      setStatusMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Gagal membaca file Excel.',
      });
    }
    e.target.value = '';
  };

  const filteredSymbols = QUICK_MATH_SYMBOLS.filter(
    (s) => s.category === mathCategory
  );
  const currentExam = exams.find((e) => e.id === examId);
  const otherExamsWithQuestions = exams.filter(
    (e) => e.id !== examId && examService.getQuestionsByExam(e.id).length > 0
  );

  const handleCopyFromExam = (sourceId: string) => {
    if (!sourceId) return;
    const count = examService.copyQuestionsToExam(sourceId, examId);
    if (count > 0) {
      setStatusMessage({
        kind: 'ok',
        text: `${count} butir soal berhasil disalin ke sesi "${currentExam?.title || ''}".`,
      });
      onDataChanged();
    }
  };

  return (
    <div className="space-y-6">
      {/* Bar Koneksi Sesi Ujian & Token Aktif */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">
              Bank Soal &amp; Editor Rumus Eksakta ({questions.length} Butir)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Terhubung ke sesi:{' '}
              <span className="font-semibold text-slate-800">
                {currentExam?.title || '-'}
              </span>{' '}
              · Token:{' '}
              <span className="font-mono font-semibold text-blue-700">
                {currentExam?.token || '-'}
              </span>{' '}
              · {currentExam?.isActive ? 'Aktif' : 'Nonaktif'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={downloadQuestionTemplateExcel}
              className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Template .xlsx</span>
            </button>

            <button
              type="button"
              onClick={() => excelInputRef.current?.click()}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Impor Soal Excel (.xlsx)</span>
            </button>
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
              className="hidden"
            />
          </div>
        </div>

        {/* Pemilih Sesi Ujian & Salin Soal Antar Sesi */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Target Sesi Ujian &amp; Token
            </label>
            <select
              value={examId}
              onChange={(e) => {
                resetForm();
                onSelectExam(e.target.value);
              }}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
            >
              {exams.map((ex) => {
                const count = examService.getQuestionsByExam(ex.id).length;
                return (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} · Token: {ex.token} ({count} Soal)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Salin Soal dari Sesi Lain (Opsional)
            </label>
            <select
              value=""
              disabled={otherExamsWithQuestions.length === 0}
              onChange={(e) => handleCopyFromExam(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg text-slate-800 disabled:opacity-50"
            >
              <option value="">
                {otherExamsWithQuestions.length > 0
                  ? 'Pilih sesi sumber untuk menyalin seluruh soal...'
                  : 'Belum ada sesi lain yang memiliki soal'}
              </option>
              {otherExamsWithQuestions.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  Salin {examService.getQuestionsByExam(ex.id).length} soal dari:{' '}
                  {ex.title} ({ex.token})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-center justify-between ${
            statusMessage.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Rich Soal Editor */}
      <form
        onSubmit={handleSaveQuestion}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Butir Soal' : 'Tambah Butir Soal Baru'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Batalkan Edit
            </button>
          )}
        </div>

        {/* Tipe Soal & Bobot */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tipe Soal
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as QuestionType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="pg">Pilihan Ganda (1 Jawaban)</option>
              <option value="pg_kompleks">
                Pilihan Ganda Kompleks (Multi Jawaban)
              </option>
              <option value="benar_salah">Benar / Salah</option>
              <option value="esai">Esai Singkat</option>
            </select>
          </div>

          {(type === 'pg' || type === 'pg_kompleks') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jumlah Opsi Pilihan
              </label>
              <select
                value={optionCount}
                onChange={(e) =>
                  setOptionCount(Number(e.target.value) === 4 ? 4 : 5)
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value={4}>4 Opsi (A – D)</option>
                <option value={5}>5 Opsi (A – E)</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bobot Poin
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={points}
              onChange={(e) => setPoints(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {/* Quick Math Toolbar (KaTeX) */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <Sigma className="w-4 h-4 text-blue-700" />
              <span>
                Quick Math Toolbar (Sisipkan ke:{' '}
                {activeTargetField === 'prompt'
                  ? 'Badan Soal'
                  : `Opsi ${String.fromCharCode(65 + activeTargetField)}`}
                )
              </span>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-lg">
              {(['matematika', 'fisika', 'kimia'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMathCategory(cat)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                    mathCategory === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filteredSymbols.map((sym) => (
              <button
                key={sym.label}
                type="button"
                onClick={() => insertMathSnippet(sym.snippet)}
                title={sym.snippet}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-blue-600 text-xs text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="font-mono font-semibold text-blue-700">
                  {sym.preview}
                </span>
                <span className="text-slate-500">{sym.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Editor Teks Soal + Live Preview KaTeX */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Teks Pertanyaan (LaTeX/KaTeX)
            </label>
            <textarea
              ref={promptTextareaRef}
              rows={5}
              value={prompt}
              onFocus={() => setActiveTargetField('prompt')}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Hitunglah nilai $\int_{0}^{2} 3x^2\,dx$..."
              className="w-full p-3.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Unggah Gambar Soal (Auto-Kompres)</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadQuestionImage}
                  className="hidden"
                />
              </label>
              {imageStats && (
                <span className="text-xs font-mono text-emerald-700">
                  {imageStats}
                </span>
              )}
              {questionImage && (
                <button
                  type="button"
                  onClick={() => {
                    setQuestionImage(undefined);
                    setImageStats('');
                  }}
                  className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                >
                  Hapus Gambar
                </button>
              )}
            </div>
          </div>

          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-xs font-semibold text-slate-500 mb-2">
              Pratinjau Langsung Soal (KaTeX)
            </div>
            <div className="text-sm text-slate-900 min-h-[5rem]">
              {prompt ? (
                <MathText text={prompt} />
              ) : (
                <span className="text-slate-400 italic">
                  Pratinjau rumus matematika, fisika, atau kimia akan tampil di
                  sini secara langsung...
                </span>
              )}
            </div>
            {questionImage && (
              <img
                src={questionImage}
                alt="Pratinjau gambar soal"
                referrerPolicy="no-referrer"
                className="mt-3 max-h-40 rounded-lg border border-slate-200 object-contain bg-white"
              />
            )}
          </div>
        </div>

        {/* Editor Opsi Jawaban */}
        {(type === 'pg' || type === 'pg_kompleks') && (
          <div className="space-y-3 pt-2">
            <div className="text-xs font-semibold text-slate-700">
              Opsi Jawaban &amp; Kunci{' '}
              {type === 'pg_kompleks'
                ? '(Centang lebih dari satu kunci benar)'
                : '(Pilih satu kunci benar)'}
            </div>
            {options.slice(0, optionCount).map((opt, idx) => {
              const isChecked =
                type === 'pg'
                  ? correctSingle === opt.id
                  : correctComplex.includes(opt.id);

              return (
                <div
                  key={opt.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer shrink-0">
                      <input
                        type={type === 'pg' ? 'radio' : 'checkbox'}
                        name="correct-key"
                        checked={isChecked}
                        onChange={() => {
                          if (type === 'pg') {
                            setCorrectSingle(opt.id);
                          } else {
                            setCorrectComplex((prev) =>
                              prev.includes(opt.id)
                                ? prev.filter((k) => k !== opt.id)
                                : [...prev, opt.id]
                            );
                          }
                        }}
                        className="w-4 h-4 text-emerald-600"
                      />
                      <span className="font-mono">Kunci {opt.id}</span>
                    </label>

                    <input
                      type="text"
                      value={opt.text}
                      onFocus={() => setActiveTargetField(idx)}
                      onChange={(e) =>
                        setOptions((prev) =>
                          prev.map((o, i) =>
                            i === idx ? { ...o, text: e.target.value } : o
                          )
                        )
                      }
                      placeholder={`Teks opsi ${opt.id} (mendukung $LaTeX$)`}
                      className="flex-1 min-w-[200px] px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                    />

                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Foto</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleUploadOptionImage(idx, e)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {(opt.text.includes('$') || opt.imageUrl) && (
                    <div className="pl-6 flex flex-wrap items-center gap-4 text-xs text-slate-700">
                      {opt.text.includes('$') && (
                        <div>
                          <span className="text-slate-400 mr-1.5">
                            Pratinjau:
                          </span>
                          <MathText text={opt.text} />
                        </div>
                      )}
                      {opt.imageUrl && (
                        <div className="flex items-center gap-2">
                          <img
                            src={opt.imageUrl}
                            alt={`Opsi ${opt.id}`}
                            referrerPolicy="no-referrer"
                            className="h-14 rounded border border-slate-200 object-contain bg-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setOptions((prev) =>
                                prev.map((o, i) =>
                                  i === idx ? { ...o, imageUrl: undefined } : o
                                )
                              )
                            }
                            className="text-red-600 hover:underline cursor-pointer"
                          >
                            Hapus Foto
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {type === 'benar_salah' && (
          <div className="flex items-center gap-6 pt-2">
            <span className="text-xs font-semibold text-slate-700">
              Kunci Jawaban Benar/Salah:
            </span>
            {(['BENAR', 'SALAH'] as const).map((val) => (
              <label
                key={val}
                className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer"
              >
                <input
                  type="radio"
                  name="bs-key"
                  checked={correctSingle === val}
                  onChange={() => setCorrectSingle(val)}
                />
                <span>{val === 'BENAR' ? 'Benar' : 'Salah'}</span>
              </label>
            ))}
          </div>
        )}

        {type === 'esai' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kata Kunci Penilaian Otomatis (pisahkan dengan koma)
            </label>
            <input
              type="text"
              value={correctEssayKeywords}
              onChange={(e) => setCorrectEssayKeywords(e.target.value)}
              placeholder="Contoh: kloroplas, plastida"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        )}

        <div className="pt-3 flex justify-end gap-3">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {editingId ? (
              <>
                <Check className="w-4 h-4" />
                <span>Perbarui Soal</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Simpan ke Bank Soal</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Daftar Butir Soal Tersimpan */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900">
          Daftar Butir Soal ({questions.length})
        </h3>
        {questions.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Belum ada soal pada sesi ujian ini. Tambahkan soal di atas atau
            impor dari Excel.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {questions.map((q, idx) => (
              <div key={q.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-bold text-slate-900">
                      #{idx + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase font-semibold">{q.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {q.points} Poin
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-emerald-700 font-semibold">
                      Kunci:{' '}
                      {Array.isArray(q.correctAnswer)
                        ? q.correctAnswer.join(', ')
                        : q.correctAnswer}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleLoadEdit(q)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        examService.deleteQuestion(q.id);
                        onDataChanged();
                      }}
                      className="px-2.5 py-1 rounded-md border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>

                <div className="text-sm text-slate-900">
                  <MathText text={q.prompt} />
                </div>

                {q.imageUrl && (
                  <img
                    src={q.imageUrl}
                    alt={`Soal ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="max-h-32 rounded-lg border border-slate-200 object-contain"
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
