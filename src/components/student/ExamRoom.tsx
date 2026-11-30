import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid,
  CheckCircle2,
  CloudCheck,
  Send,
  AlertTriangle,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import { examService } from '../../services/examService';
import { exitExamFullscreen } from '../../utils/antiCheat';
import { AntiCheatGuard } from './AntiCheatGuard';
import { NavigationGrid, isQuestionAnswered } from './NavigationGrid';
import { QuestionRenderer } from './QuestionRenderer';
import { SchoolLogo } from '../common/SchoolLogo';
import type {
  CheatEventType,
  Exam,
  Question,
  StudentAnswerValue,
  Submission,
  User,
} from '../../types/cbt';

interface ExamRoomProps {
  user: User;
  exam: Exam;
  initialSubmission: Submission;
  questions: Question[];
  onFinishExit: () => void;
}

function formatCountdown(secondsLeft: number): string {
  const safe = Math.max(0, Math.floor(secondsLeft));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export const ExamRoom: React.FC<ExamRoomProps> = ({
  user,
  exam,
  initialSubmission,
  questions,
  onFinishExit,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, StudentAnswerValue>>(
    initialSubmission.answers || {}
  );
  const [doubtfulIds, setDoubtfulIds] = useState<string[]>(
    initialSubmission.doubtfulIds || []
  );
  const [violationCount, setViolationCount] = useState<number>(
    initialSubmission.violationCount || 0
  );
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [syncState, setSyncState] = useState<'saved' | 'syncing'>('saved');
  const [completedSubmission, setCompletedSubmission] =
    useState<Submission | null>(
      initialSubmission.status === 'submitted' ||
        initialSubmission.status === 'force_submitted'
        ? initialSubmission
        : null
    );

  // Countdown akurat berbasis timestamp mulai agar tahan refresh halaman
  const deadlineMs = useMemo(() => {
    const start = initialSubmission.startedAt || Date.now();
    return start + exam.durationMinutes * 60 * 1000;
  }, [initialSubmission.startedAt, exam.durationMinutes]);

  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000))
  );

  const answersRef = useRef(answers);
  const doubtfulRef = useRef(doubtfulIds);
  const debounceTimerRef = useRef<number | null>(null);
  const hasSubmittedRef = useRef(Boolean(completedSubmission));

  answersRef.current = answers;
  doubtfulRef.current = doubtfulIds;

  const flushSyncNow = useCallback(() => {
    if (hasSubmittedRef.current) return;
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    examService.syncSubmissionProgress(
      initialSubmission.id,
      answersRef.current,
      doubtfulRef.current
    );
    setSyncState('saved');
  }, [initialSubmission.id]);

  const scheduleDebouncedSync = useCallback(() => {
    setSyncState('syncing');
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      examService.syncSubmissionProgress(
        initialSubmission.id,
        answersRef.current,
        doubtfulRef.current
      );
      setSyncState('saved');
      debounceTimerRef.current = null;
    }, 1500);
  }, [initialSubmission.id]);

  const finalizeSubmit = useCallback(
    (mode: 'submitted' | 'force_submitted' = 'submitted') => {
      if (hasSubmittedRef.current) return;
      hasSubmittedRef.current = true;
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      const res = examService.submitExamFinal(
        initialSubmission.id,
        answersRef.current,
        doubtfulRef.current,
        mode
      );
      void exitExamFullscreen();
      if (res) {
        setCompletedSubmission(res);
      }
      setConfirmModalOpen(false);
    },
    [initialSubmission.id]
  );

  // Timer countdown & deteksi Force Submit oleh Proktor secara real-time
  useEffect(() => {
    if (completedSubmission) return;

    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        finalizeSubmit('force_submitted');
      }
    }, 1000);

    const unsubscribe = examService.subscribeStoreChanges(() => {
      const roster = examService.getLiveMonitorRoster(exam.id);
      const mine = roster.find((r) => r.studentId === user.id);
      if (
        mine &&
        (mine.status === 'force_submitted' || mine.status === 'submitted') &&
        !hasSubmittedRef.current
      ) {
        hasSubmittedRef.current = true;
        void exitExamFullscreen();
        setCompletedSubmission(mine);
      }
    });

    return () => {
      window.clearInterval(interval);
      unsubscribe();
      flushSyncNow();
    };
  }, [
    completedSubmission,
    deadlineMs,
    exam.id,
    user.id,
    finalizeSubmit,
    flushSyncNow,
  ]);

  const currentQuestion = questions[currentIndex];

  const handleChangeAnswer = (val: StudentAnswerValue) => {
    if (!currentQuestion || completedSubmission) return;
    setAnswers((prev) => {
      const next = { ...prev, [currentQuestion.id]: val };
      answersRef.current = next;
      return next;
    });
    scheduleDebouncedSync();
  };

  const handleToggleDoubtful = () => {
    if (!currentQuestion || completedSubmission) return;
    setDoubtfulIds((prev) => {
      const exists = prev.includes(currentQuestion.id);
      const next = exists
        ? prev.filter((id) => id !== currentQuestion.id)
        : [...prev, currentQuestion.id];
      doubtfulRef.current = next;
      return next;
    });
    scheduleDebouncedSync();
  };

  const handleViolation = useCallback(
    (type: CheatEventType, detail: string) => {
      if (hasSubmittedRef.current) return;
      const res = examService.recordCheatViolation(
        { ...initialSubmission, violationCount },
        type,
        detail
      );
      setViolationCount(res.updatedCount);
    },
    [initialSubmission, violationCount]
  );

  // Tampilan Setelah Ujian Selesai
  if (completedSubmission) {
    const scoreValue = completedSubmission.score ?? 0;
    const isPassed = scoreValue >= exam.kkm;

    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>

          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            {completedSubmission.status === 'force_submitted'
              ? 'Ujian Dihentikan & Dikirim Otomatis'
              : 'Ujian Telah Berhasil Diselesaikan'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Lembar jawaban <strong>{user.nama}</strong> ({user.nisnOrNip}) telah
            terekam dengan aman pada sistem.
          </p>

          <div className="mt-6 p-5 rounded-xl bg-slate-50 border border-slate-200 text-left space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Paket Ujian</span>
              <span className="font-semibold text-slate-900 text-right">
                {exam.title}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Waktu Pengiriman</span>
              <span className="font-mono tabular-nums text-slate-800">
                {completedSubmission.submittedAt
                  ? new Date(completedSubmission.submittedAt).toLocaleTimeString(
                      'id-ID'
                    )
                  : '-'}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Catatan Pelanggaran</span>
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {completedSubmission.violationCount}x
              </span>
            </div>

            {exam.showScoreAfterSubmit ? (
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Nilai Akhir Sementara</div>
                  <div className="text-xs font-medium text-slate-600 mt-0.5">
                    KKM: {exam.kkm} ·{' '}
                    <span
                      className={
                        isPassed
                          ? 'text-emerald-700 font-semibold'
                          : 'text-amber-700 font-semibold'
                      }
                    >
                      {isPassed ? 'Tuntas' : 'Perlu Remedial / Tinjauan Esai'}
                    </span>
                  </div>
                </div>
                <div className="text-3xl font-mono tabular-nums font-bold text-blue-700">
                  {scoreValue.toFixed(1)}
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-slate-200 text-xs text-slate-500">
                Nilai akan diumumkan secara resmi oleh Guru / Proktor setelah
                seluruh sesi berakhir.
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onFinishExit}
            className="mt-6 w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar ke Halaman Awal</span>
          </button>
        </div>
      </div>
    );
  }

  const isCriticalTime = secondsLeft <= 300;
  const answeredCount = questions.filter((q) =>
    isQuestionAnswered(answers[q.id])
  ).length;
  const isCurrentDoubtful = currentQuestion
    ? doubtfulIds.includes(currentQuestion.id)
    : false;

  return (
    <AntiCheatGuard
      active={!completedSubmission}
      policy={exam.antiCheatPolicy}
      maxViolations={exam.maxViolations}
      violationCount={violationCount}
      onViolation={handleViolation}
      onAutoSubmit={() => finalizeSubmit('force_submitted')}
    >
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        {/* Header Ruang Ujian Ergonomis */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <SchoolLogo
                logoUrl={examService.getSchoolSettings().logoUrl}
                schoolName={examService.getSchoolSettings().schoolName}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-xs text-slate-500 truncate">
                  {examService.getSchoolSettings().schoolName} ·{' '}
                  {examService.getSchoolSettings().eventName} · TP{' '}
                  {examService.getSchoolSettings().academicYear}
                </div>
                <div className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {user.nama}{' '}
                  <span className="font-mono font-normal text-xs text-slate-500">
                    · {user.nisnOrNip} · {user.kelas}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4 shrink-0">
              {/* Pengatur Ukuran Font */}
              <div
                className="hidden sm:flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                role="group"
                aria-label="Ukuran teks soal"
              >
                {(['sm', 'md', 'lg'] as const).map((sz, i) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setFontSize(sz)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      fontSize === sz
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {i === 0 ? 'A-' : i === 1 ? 'A' : 'A+'}
                  </button>
                ))}
              </div>

              {/* Indikator Autosave */}
              <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-600">
                <CloudCheck
                  className={`w-4 h-4 ${
                    syncState === 'saved'
                      ? 'text-emerald-600'
                      : 'text-amber-600'
                  }`}
                />
                <span>
                  {syncState === 'saved' ? 'Tersimpan' : 'Menyimpan...'}
                </span>
              </div>

              {/* Peringatan Pelanggaran */}
              {violationCount > 0 && (
                <div className="flex items-center gap-1 text-xs font-mono tabular-nums font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-lg">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{violationCount}x</span>
                </div>
              )}

              {/* Countdown Timer */}
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono tabular-nums text-sm font-bold ${
                  isCriticalTime
                    ? 'bg-red-50 border-red-300 text-red-700'
                    : 'bg-slate-900 border-slate-900 text-white'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatCountdown(secondsLeft)}</span>
              </div>

              {/* Tombol Drawer Mobile */}
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                aria-label="Buka navigasi nomor soal"
              >
                <Grid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Konten Utama: Panel Soal + Sidebar Navigasi */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex items-start gap-6">
          <div className="flex-1 min-w-0 space-y-5">
            {currentQuestion ? (
              <>
                <QuestionRenderer
                  question={currentQuestion}
                  questionNumber={currentIndex + 1}
                  totalQuestions={questions.length}
                  answer={answers[currentQuestion.id]}
                  fontSize={fontSize}
                  onChangeAnswer={handleChangeAnswer}
                />

                {/* Toolbar Aksi Bawah */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => {
                      flushSyncNow();
                      setCurrentIndex((i) => Math.max(0, i - 1));
                    }}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Sebelumnya</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleDoubtful}
                    className={`px-4 py-2.5 rounded-lg border text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      isCurrentDoubtful
                        ? 'bg-amber-400 border-amber-500 text-slate-950'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-amber-50'
                    }`}
                  >
                    <Flag className="w-4 h-4" />
                    <span>
                      {isCurrentDoubtful ? 'Ditandai Ragu-ragu' : 'Ragu-ragu'}
                    </span>
                  </button>

                  {currentIndex < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        flushSyncNow();
                        setCurrentIndex((i) =>
                          Math.min(questions.length - 1, i + 1)
                        );
                      }}
                      className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Berikutnya</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        flushSyncNow();
                        setConfirmModalOpen(true);
                      }}
                      className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>Kirim Ujian</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-600">
                Tidak ada butir soal pada sesi ujian ini.
              </div>
            )}
          </div>

          <NavigationGrid
            questions={questions}
            currentIndex={currentIndex}
            answers={answers}
            doubtfulIds={doubtfulIds}
            onSelectQuestion={(idx) => {
              flushSyncNow();
              setCurrentIndex(idx);
            }}
            onRequestSubmit={() => {
              flushSyncNow();
              setConfirmModalOpen(true);
            }}
            mobileOpen={mobileNavOpen}
            onCloseMobile={() => setMobileNavOpen(false)}
          />
        </main>

        {/* Modal Konfirmasi Pengiriman Ujian */}
        {confirmModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-40 bg-slate-950/60 flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 shadow-xl">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-50 text-amber-700 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Konfirmasi Selesai Ujian
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Setelah dikirim, Anda tidak dapat mengubah jawaban lagi.
                  </p>
                </div>
              </div>

              <div className="mt-5 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Soal Terjawab</span>
                  <span className="font-mono tabular-nums font-bold text-emerald-700">
                    {answeredCount} dari {questions.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Ditandai Ragu-ragu</span>
                  <span className="font-mono tabular-nums font-bold text-amber-700">
                    {doubtfulIds.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Belum Dijawab</span>
                  <span className="font-mono tabular-nums font-bold text-slate-800">
                    {questions.length - answeredCount}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Periksa Kembali
                </button>
                <button
                  type="button"
                  onClick={() => finalizeSubmit('submitted')}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Ya, Kirim Jawaban
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AntiCheatGuard>
  );
};
