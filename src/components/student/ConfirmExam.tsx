import React, { useState } from 'react';
import {
  Clock,
  FileText,
  ShieldAlert,
  Maximize2,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { examService } from '../../services/examService';
import { enterExamFullscreen } from '../../utils/antiCheat';
import { SchoolLogo } from '../common/SchoolLogo';
import type { Exam, User } from '../../types/cbt';

interface ConfirmExamProps {
  user: User;
  exam: Exam;
  questionCount: number;
  onStartExam: () => void;
  onBackToLogin: () => void;
}

export const ConfirmExam: React.FC<ConfirmExamProps> = ({
  user,
  exam,
  questionCount,
  onStartExam,
  onBackToLogin,
}) => {
  const [starting, setStarting] = useState(false);
  const schoolSettings = examService.getSchoolSettings();

  const handleStart = async () => {
    setStarting(true);
    await enterExamFullscreen();
    onStartExam();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-3.5 min-w-0">
            <SchoolLogo
              logoUrl={schoolSettings.logoUrl}
              schoolName={schoolSettings.schoolName}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 truncate">
                {schoolSettings.schoolName} · {schoolSettings.eventName} · TP{' '}
                {schoolSettings.academicYear}
              </p>
              <h1 className="mt-0.5 text-xl sm:text-2xl font-bold text-slate-900">
                Konfirmasi Data Peserta &amp; Paket Ujian
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToLogin}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg border border-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ganti Akun</span>
          </button>
        </div>

        {/* Grid Identitas & Detail Ujian */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Identitas Peserta
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Nama Lengkap</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {user.nama}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">NISN / Peserta</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {user.nisnOrNip}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Kelas / Rombel</dt>
                <dd className="font-medium text-slate-900">{user.kelas}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Token Sesi</dt>
                <dd className="font-mono font-bold text-blue-700 tracking-wider">
                  {exam.token}
                </dd>
              </div>
            </dl>
          </div>

          <div className="p-5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Detail Ujian</h2>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-slate-500 text-xs">Judul Sesi</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {exam.title}
                </dd>
              </div>
              <div className="flex justify-between gap-4 pt-1">
                <dt className="text-slate-500 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Mata Pelajaran</span>
                </dt>
                <dd className="font-medium text-slate-900 text-right">
                  {exam.subject}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Durasi &amp; Soal</span>
                </dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {exam.durationMinutes} Menit · {questionCount} Soal
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Batas Ketuntasan (KKM)</dt>
                <dd className="font-mono tabular-nums font-semibold text-emerald-700">
                  {exam.kkm}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Tata Tertib Anti-Kecurangan */}
        <div className="mt-6 p-5 rounded-lg border border-amber-200 bg-amber-50/60">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm text-slate-800 space-y-2">
              <p className="font-bold text-slate-900">
                Ketentuan Keamanan Ujian (Mode Pengawasan Ketat)
              </p>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Ujian wajib dijalankan dalam <strong>mode layar penuh</strong>{' '}
                    hingga selesai.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Berpindah tab, membuka aplikasi lain, mengecilkan layar,
                    atau menekan pintasan salin/inspeksi akan tercatat otomatis
                    di dashboard Proktor.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    {exam.antiCheatPolicy === 'strict_auto_submit'
                      ? `Jika pelanggaran mencapai ${exam.maxViolations} kali, sistem akan mengunci dan mengirim jawaban Anda secara otomatis.`
                      : 'Seluruh aktivitas keluar tab atau layar penuh dicatat secara real-time untuk evaluasi Proktor.'}
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 pt-5 border-t border-slate-200">
          <p className="text-xs text-slate-500">
            Jawaban tersimpan otomatis di perangkat Anda setiap kali Anda
            memilih opsi.
          </p>
          <button
            type="button"
            disabled={starting || questionCount === 0}
            onClick={handleStart}
            className="w-full sm:w-auto px-6 py-3 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-4 h-4" />
            <span>
              {questionCount === 0
                ? 'Soal Belum Tersedia'
                : starting
                  ? 'Memuat Ruang Ujian...'
                  : 'Mulai Ujian & Masuk Layar Penuh'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
