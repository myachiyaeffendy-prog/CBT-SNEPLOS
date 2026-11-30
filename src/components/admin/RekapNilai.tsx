import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Award,
  BarChart3,
  Edit3,
  X,
  CheckCircle2,
} from 'lucide-react';
import {
  calculateItemAnalysis,
  examService,
} from '../../services/examService';
import { exportExamReportToExcel } from '../../utils/excelHelper';
import { MathText } from '../common/MathText';
import type { Exam, Question, Submission } from '../../types/cbt';

interface RekapNilaiProps {
  exam: Exam;
  questions: Question[];
  roster: Submission[];
  onDataChanged: () => void;
}

export const RekapNilai: React.FC<RekapNilaiProps> = ({
  exam,
  questions,
  roster,
  onDataChanged,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'scores' | 'analysis'>(
    'scores'
  );
  const [inspectingSub, setInspectingSub] = useState<Submission | null>(null);

  const completed = useMemo(
    () =>
      roster.filter(
        (s) => s.status === 'submitted' || s.status === 'force_submitted'
      ),
    [roster]
  );

  const stats = useMemo(() => {
    const scores = completed
      .map((s) => s.score)
      .filter((v): v is number => typeof v === 'number');
    if (scores.length === 0) {
      return { highest: 0, lowest: 0, average: 0, passRate: 0 };
    }
    const highest = Math.max(...scores);
    const lowest = Math.min(...scores);
    const average = scores.reduce((acc, v) => acc + v, 0) / scores.length;
    const passed = scores.filter((s) => s >= exam.kkm).length;
    const passRate = (passed / scores.length) * 100;
    return { highest, lowest, average, passRate };
  }, [completed, exam.kkm]);

  const analysisRows = useMemo(
    () => calculateItemAnalysis(questions, roster),
    [questions, roster]
  );

  const essayQuestions = useMemo(
    () => questions.filter((q) => q.type === 'esai'),
    [questions]
  );

  const handleSaveEssayScore = (
    subId: string,
    questionId: string,
    points: number
  ) => {
    examService.updateEssayManualScore(subId, questionId, points);
    onDataChanged();
    const updatedRoster = examService.getLiveMonitorRoster(exam.id);
    const refreshed = updatedRoster.find((r) => r.id === subId);
    if (refreshed) setInspectingSub(refreshed);
  };

  return (
    <div className="space-y-6">
      {/* KPI Statistik Nilai */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Peserta Selesai</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-900">
            {completed.length}{' '}
            <span className="text-sm font-normal text-slate-500">
              / {roster.length}
            </span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Nilai Tertinggi</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-emerald-700">
            {stats.highest.toFixed(1)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Nilai Terendah</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-amber-700">
            {stats.lowest.toFixed(1)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">
            Rata-Rata (Tuntas {stats.passRate.toFixed(0)}%)
          </div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-blue-700">
            {stats.average.toFixed(1)}
          </div>
        </div>
      </div>

      {/* Panel Utama Rekap & Analisis */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveSubTab('scores')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                activeSubTab === 'scores'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Rekap Nilai Peserta</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('analysis')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                activeSubTab === 'analysis'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Analisis Butir Soal</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportExamReportToExcel(exam, roster, analysisRows)}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Laporan Excel (.xlsx)</span>
          </button>
        </div>

        {activeSubTab === 'scores' ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 pr-4 font-semibold">NISN</th>
                  <th className="py-3 pr-4 font-semibold">Nama Peserta</th>
                  <th className="py-3 pr-4 font-semibold">Kelas</th>
                  <th className="py-3 pr-4 font-semibold">Status</th>
                  <th className="py-3 pr-4 font-semibold text-right">
                    Nilai Akhir
                  </th>
                  <th className="py-3 pr-4 font-semibold">Keterangan KKM</th>
                  <th className="py-3 font-semibold text-right">
                    Koreksi Esai
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roster.map((sub) => {
                  const isDone =
                    sub.status === 'submitted' ||
                    sub.status === 'force_submitted';
                  const score = sub.score ?? 0;
                  const passed = isDone && score >= exam.kkm;

                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600">
                        {sub.nisn}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-slate-900">
                        {sub.studentName}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600">
                        {sub.kelas}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-700">
                        {sub.status === 'submitted'
                          ? 'Selesai'
                          : sub.status === 'force_submitted'
                            ? 'Paksa Selesai'
                            : sub.status === 'in_progress'
                              ? 'Sedang Mengerjakan'
                              : 'Belum Login'}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {sub.score !== null ? score.toFixed(1) : '-'}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {isDone ? (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              passed ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {passed ? 'Tuntas KKM' : 'Belum Tuntas'}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">Menunggu</span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          disabled={!isDone || essayQuestions.length === 0}
                          onClick={() => setInspectingSub(sub)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Tinjau Esai</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 pr-4 font-semibold">No</th>
                  <th className="py-3 pr-4 font-semibold">Tipe</th>
                  <th className="py-3 pr-4 font-semibold">Cuplikan Soal</th>
                  <th className="py-3 pr-4 font-semibold text-right">
                    Penjawab
                  </th>
                  <th className="py-3 pr-4 font-semibold text-right">Benar</th>
                  <th className="py-3 pr-4 font-semibold text-right">
                    Persentase
                  </th>
                  <th className="py-3 font-semibold">Tingkat Kesukaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analysisRows.map((row) => (
                  <tr key={row.questionId} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-mono tabular-nums font-bold text-slate-900">
                      #{row.number}
                    </td>
                    <td className="py-3 pr-4 uppercase text-xs font-mono text-slate-600">
                      {row.type}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-700 max-w-md truncate">
                      {row.promptPreview}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs">
                      {row.totalAttempts}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs font-semibold text-emerald-700">
                      {row.correctCount}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs font-bold">
                      {(row.correctRate * 100).toFixed(0)}%
                    </td>
                    <td className="py-3 text-xs font-semibold">
                      <span
                        className={
                          row.difficultyLabel === 'Mudah'
                            ? 'text-emerald-700'
                            : row.difficultyLabel === 'Sedang'
                              ? 'text-blue-700'
                              : 'text-red-700'
                        }
                      >
                        {row.difficultyLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Koreksi Manual Esai Singkat */}
      {inspectingSub && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl p-6 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Koreksi Jawaban Esai — {inspectingSub.studentName}
                </h3>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {inspectingSub.nisn} · Nilai Saat Ini:{' '}
                  {(inspectingSub.score ?? 0).toFixed(1)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingSub(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {essayQuestions.map((q, idx) => {
                const studentAns = String(inspectingSub.answers[q.id] || '-');
                const currentManual =
                  inspectingSub.essayManualScores?.[q.id] ?? '';

                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5"
                  >
                    <div className="text-xs font-semibold text-slate-500">
                      Esai #{idx + 1} · Bobot Maksimal {q.points} Poin
                    </div>
                    <div className="text-sm text-slate-900">
                      <MathText text={q.prompt} />
                    </div>
                    <div className="p-3 rounded-lg bg-white border border-slate-200 text-sm">
                      <div className="text-xs text-slate-500 mb-1">
                        Jawaban Siswa:
                      </div>
                      <div className="font-medium text-slate-900">
                        {studentAns}
                      </div>
                    </div>
                    <div className="text-xs text-slate-500">
                      Kata kunci referensi:{' '}
                      <span className="font-mono text-slate-800">
                        {String(q.correctAnswer)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 pt-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Poin Diberikan (0 – {q.points}):
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={q.points}
                        value={currentManual}
                        onChange={(e) =>
                          handleSaveEssayScore(
                            inspectingSub.id,
                            q.id,
                            Number(e.target.value)
                          )
                        }
                        placeholder="Otomatis"
                        className="w-28 px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectingSub(null)}
                className="px-5 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
