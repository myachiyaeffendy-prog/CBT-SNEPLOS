import React, { useMemo, useState } from 'react';
import {
  RotateCcw,
  StopCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Clock,
  MinusCircle,
} from 'lucide-react';
import { examService } from '../../services/examService';
import { getCheatEventLabel } from '../../utils/antiCheat';
import type { CheatLog, Submission } from '../../types/cbt';

interface LiveMonitorProps {
  examId: string;
  totalQuestions: number;
  roster: Submission[];
  cheatLogs: CheatLog[];
  teacherClass?: string;
  onDataChanged: () => void;
}

type StatusFilter =
  | 'all'
  | 'not_started'
  | 'in_progress'
  | 'violations'
  | 'submitted';

export const LiveMonitor: React.FC<LiveMonitorProps> = ({
  examId,
  totalQuestions,
  roster,
  cheatLogs,
  teacherClass,
  onDataChanged,
}) => {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const showMonitorNotice = (text: string) => {
    setNoticeMsg(text);
    window.setTimeout(() => setNoticeMsg(null), 4500);
  };

  const counts = useMemo(() => {
    return {
      all: roster.length,
      not_started: roster.filter((r) => r.status === 'not_started').length,
      in_progress: roster.filter((r) => r.status === 'in_progress').length,
      violations: roster.filter((r) => r.violationCount > 0).length,
      submitted: roster.filter(
        (r) => r.status === 'submitted' || r.status === 'force_submitted'
      ).length,
    };
  }, [roster]);

  const filteredRoster = useMemo(() => {
    return roster.filter((row) => {
      if (filter === 'not_started' && row.status !== 'not_started') return false;
      if (filter === 'in_progress' && row.status !== 'in_progress') return false;
      if (filter === 'violations' && row.violationCount === 0) return false;
      if (
        filter === 'submitted' &&
        row.status !== 'submitted' &&
        row.status !== 'force_submitted'
      ) {
        return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          row.studentName.toLowerCase().includes(q) ||
          row.nisn.toLowerCase().includes(q) ||
          row.kelas.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [roster, filter, searchTerm]);

  const renderStatusCell = (row: Submission) => {
    if (row.status === 'submitted' || row.status === 'force_submitted') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>
            {row.status === 'force_submitted' ? 'Paksa Selesai' : 'Selesai'}
          </span>
        </span>
      );
    }
    if (row.status === 'in_progress') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
          <Clock className="w-3.5 h-3.5" />
          <span>Sedang Mengerjakan</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <MinusCircle className="w-3.5 h-3.5" />
        <span>Belum Login</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Ringkasan Status */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Belum Login</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-slate-700">
            {counts.not_started}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Sedang Mengerjakan</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-blue-700">
            {counts.in_progress}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Terdeteksi Pelanggaran</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-red-700">
            {counts.violations}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Selesai</div>
          <div className="mt-1 text-2xl font-mono tabular-nums font-bold text-emerald-700">
            {counts.submitted}
          </div>
        </div>
      </div>

      {noticeMsg && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-900 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{noticeMsg}</span>
        </div>
      )}

      {/* Tabel Monitoring Real-Time */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['all', `Semua (${counts.all})`],
                ['in_progress', `Mengerjakan (${counts.in_progress})`],
                ['violations', `Pelanggaran (${counts.violations})`],
                ['submitted', `Selesai (${counts.submitted})`],
                ['not_started', `Belum Login (${counts.not_started})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {counts.violations > 0 && (
              <button
                type="button"
                onClick={() => {
                  const allowedIds = teacherClass
                    ? new Set(roster.map((r) => r.studentId))
                    : undefined;
                  const totalReset = examService.resetAllViolationsForExam(
                    examId,
                    allowedIds
                  );
                  if (totalReset > 0) {
                    showMonitorNotice(
                      `Pelanggaran ${totalReset} peserta direset ke 0x. Siswa dapat login kembali dan melanjutkan pengerjaan soal.`
                    );
                    onDataChanged();
                  }
                }}
                className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-900 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
                <span>Reset Semua Pelanggaran</span>
              </button>
            )}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama, NISN, atau kelas..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-3 pr-4 font-semibold">NISN</th>
                <th className="py-3 pr-4 font-semibold">Nama Peserta</th>
                <th className="py-3 pr-4 font-semibold">Kelas</th>
                <th className="py-3 pr-4 font-semibold">Status Ujian</th>
                <th className="py-3 pr-4 font-semibold text-right">Progres</th>
                <th className="py-3 pr-4 font-semibold text-right">
                  Pelanggaran
                </th>
                <th className="py-3 font-semibold text-right">Aksi Proktor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRoster.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    Tidak ada peserta yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredRoster.map((row) => {
                  const answered = Object.keys(row.answers || {}).filter((k) => {
                    const v = row.answers[k];
                    return Array.isArray(v)
                      ? v.length > 0
                      : String(v || '').trim().length > 0;
                  }).length;

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600">
                        {row.nisn}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-slate-900">
                        {row.studentName}
                      </td>
                      <td className="py-3 pr-4 text-slate-600 text-xs">
                        {row.kelas}
                      </td>
                      <td className="py-3 pr-4">{renderStatusCell(row)}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs text-slate-700">
                        {answered}/{totalQuestions}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs">
                        {row.violationCount > 0 ? (
                          <span className="inline-flex items-center gap-1 font-bold text-red-700">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>{row.violationCount}x</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={
                              row.violationCount === 0 &&
                              row.status !== 'force_submitted' &&
                              row.status !== 'submitted'
                            }
                            onClick={() => {
                              const ok = examService.resetStudentViolations(
                                examId,
                                row.studentId
                              );
                              if (ok) {
                                showMonitorNotice(
                                  `Pelanggaran ${row.studentName} direset ke 0x. Siswa dapat login kembali dan melanjutkan soal.`
                                );
                                onDataChanged();
                              }
                            }}
                            title="Reset hitungan pelanggaran ke 0 dan izinkan siswa login & mengerjakan kembali"
                            className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-xs font-semibold text-amber-900 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <ShieldCheck className="w-3 h-3 text-amber-700" />
                            <span>Reset Pelanggaran</span>
                          </button>
                          <button
                            type="button"
                            disabled={row.status === 'not_started'}
                            onClick={() => {
                              examService.resetStudentLogin(
                                examId,
                                row.studentId
                              );
                              showMonitorNotice(
                                `Kunci perangkat ${row.studentName} direset. Siswa dapat login kembali.`
                              );
                              onDataChanged();
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reset Login</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              row.status === 'submitted' ||
                              row.status === 'force_submitted'
                            }
                            onClick={() => {
                              examService.forceSubmitStudent(
                                examId,
                                row.studentId
                              );
                              onDataChanged();
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-xs font-semibold text-red-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <StopCircle className="w-3 h-3" />
                            <span>Paksa Selesai</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Kejadian Anti-Kecurangan */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-base font-bold text-slate-900">
          Log Deteksi Pelanggaran Real-Time ({cheatLogs.length})
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Tercatat otomatis jika siswa keluar layar penuh, berpindah tab, atau
          mencoba pintasan terlarang.
        </p>

        <div className="mt-4 space-y-2 max-h-72 overflow-y-auto">
          {cheatLogs.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              Belum ada pelanggaran keamanan yang tercatat pada sesi ini.
            </div>
          ) : (
            cheatLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {log.studentName}{' '}
                      <span className="font-mono font-normal text-slate-500">
                        · {log.nisn} · {log.kelas}
                      </span>
                    </div>
                    <div className="text-red-700 font-medium mt-0.5">
                      {getCheatEventLabel(log.type)} —{' '}
                      <span className="text-slate-600 font-normal">
                        {log.detail}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-slate-500">
                  {new Date(log.timestamp).toLocaleTimeString('id-ID')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
