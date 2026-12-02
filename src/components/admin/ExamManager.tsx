import React, { useEffect, useRef, useState } from 'react';
import {
  RefreshCw,
  Plus,
  Copy,
  Check,
  KeyRound,
  UserPlus,
  Settings2,
  X,
  FileText,
  MonitorCheck,
  Wand2,
  Download,
  FileSpreadsheet,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { examService, generateRandomToken } from '../../services/examService';
import {
  downloadMemberTemplateExcel,
  exportMembersToExcel,
  parseMembersFromExcel,
} from '../../utils/excelHelper';
import {
  canTeacherDeleteExam,
  matchesTeacherClass,
  normalizeClassList,
} from '../../utils/roleAccess';
import type { AntiCheatPolicy, Exam, User } from '../../types/cbt';

interface ExamManagerProps {
  exams: Exam[];
  selectedExamId: string;
  teacherClass?: string;
  onSelectExam: (examId: string) => void;
  onOpenQuestions: (examId: string) => void;
  onOpenMonitor: (examId: string) => void;
  onDataChanged: () => void;
}

export const ExamManager: React.FC<ExamManagerProps> = ({
  exams,
  selectedExamId,
  teacherClass,
  onSelectExam,
  onOpenQuestions,
  onOpenMonitor,
  onDataChanged,
}) => {
  const teacherClasses = normalizeClassList(teacherClass);
  const primaryTeacherClass = teacherClasses[0] || '';

  const activeExam = exams.find((e) => e.id === selectedExamId) || exams[0];
  const schoolSettings = examService.getSchoolSettings();
  const rawStudents = activeExam
    ? examService.getStudentsByExam(activeExam.id)
    : [];
  const students = teacherClass
    ? rawStudents.filter((s) => matchesTeacherClass(teacherClass, s.kelas))
    : rawStudents;
  const activeQuestionCount = activeExam
    ? examService.getQuestionsByExam(activeExam.id).length
    : 0;
  const canDeleteExam = (ex: Exam) =>
    !teacherClass ||
    canTeacherDeleteExam(
      teacherClass,
      ex,
      examService.getStudentsByExam(ex.id)
    );

  const [copiedToken, setCopiedToken] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [examToDelete, setExamToDelete] = useState<Exam | null>(null);
  const [saveNotice, setSaveNotice] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [studentNotice, setStudentNotice] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const newTitleInputRef = useRef<HTMLInputElement | null>(null);
  const memberExcelInputRef = useRef<HTMLInputElement | null>(null);
  const newStuNameInputRef = useRef<HTMLInputElement | null>(null);

  // Form state untuk edit sesi terpilih
  const [title, setTitle] = useState(activeExam?.title || '');
  const [subject, setSubject] = useState(activeExam?.subject || '');
  const [classLevel, setClassLevel] = useState(activeExam?.classLevel || 'XII IPA');
  const [schoolName, setSchoolName] = useState(
    activeExam?.schoolName || schoolSettings.schoolName
  );
  const [durationMinutes, setDurationMinutes] = useState(
    activeExam?.durationMinutes || 90
  );
  const [kkm, setKkm] = useState(activeExam?.kkm || 75);
  const [shuffleQuestions, setShuffleQuestions] = useState(
    activeExam?.shuffleQuestions ?? true
  );
  const [shuffleOptions, setShuffleOptions] = useState(
    activeExam?.shuffleOptions ?? true
  );
  const [showScoreAfterSubmit, setShowScoreAfterSubmit] = useState(
    activeExam?.showScoreAfterSubmit ?? true
  );
  const [antiCheatPolicy, setAntiCheatPolicy] = useState<AntiCheatPolicy>(
    activeExam?.antiCheatPolicy || 'strict_auto_submit'
  );
  const [maxViolations, setMaxViolations] = useState(
    activeExam?.maxViolations || 3
  );
  const [isActive, setIsActive] = useState(activeExam?.isActive ?? true);

  // Form state khusus modal Buat Sesi Ujian Baru
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newClassLevel, setNewClassLevel] = useState(
    primaryTeacherClass || 'XII IPA'
  );
  const [newSchoolName, setNewSchoolName] = useState(schoolSettings.schoolName);
  const [newDurationMinutes, setNewDurationMinutes] = useState(90);
  const [newKkm, setNewKkm] = useState(75);
  const [newShuffleQuestions, setNewShuffleQuestions] = useState(true);
  const [newShuffleOptions, setNewShuffleOptions] = useState(true);
  const [newShowScoreAfterSubmit, setNewShowScoreAfterSubmit] = useState(true);
  const [newAntiCheatPolicy, setNewAntiCheatPolicy] =
    useState<AntiCheatPolicy>('strict_auto_submit');
  const [newMaxViolations, setNewMaxViolations] = useState(3);
  const [newIsActive, setNewIsActive] = useState(true);
  const [newAutoGenerateMembers, setNewAutoGenerateMembers] = useState(true);
  const [newAutoMemberCount, setNewAutoMemberCount] = useState(5);
  const [newAutoPasswordMode, setNewAutoPasswordMode] = useState<
    'random' | 'fixed'
  >('random');
  const [newCopyQuestionsFromId, setNewCopyQuestionsFromId] = useState('');

  // Quick Add Student & Auto-Generate controls
  const [newStuName, setNewStuName] = useState('');
  const [newStuNisn, setNewStuNisn] = useState('');
  const [newStuClass, setNewStuClass] = useState(
    primaryTeacherClass || activeExam?.classLevel || 'XII IPA 1'
  );
  const [newStuPass, setNewStuPass] = useState('');
  const [autoGenCount, setAutoGenCount] = useState(5);
  const [autoGenPassMode, setAutoGenPassMode] = useState<'random' | 'fixed'>(
    'random'
  );
  const [importReplaceExisting, setImportReplaceExisting] = useState(false);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setSaveNotice({ kind, text });
    window.setTimeout(() => setSaveNotice(null), 4500);
  };

  const showStudentFeedback = (kind: 'ok' | 'err', text: string) => {
    setStudentNotice({ kind, text });
    window.setTimeout(() => setStudentNotice(null), 5000);
  };

  const syncFormFromExam = (ex: Exam) => {
    setTitle(ex.title);
    setSubject(ex.subject);
    setClassLevel(ex.classLevel);
    setSchoolName(ex.schoolName);
    setDurationMinutes(ex.durationMinutes);
    setKkm(ex.kkm);
    setShuffleQuestions(ex.shuffleQuestions);
    setShuffleOptions(ex.shuffleOptions);
    setShowScoreAfterSubmit(ex.showScoreAfterSubmit);
    setAntiCheatPolicy(ex.antiCheatPolicy);
    setMaxViolations(ex.maxViolations);
    setIsActive(ex.isActive);
    setNewStuClass(
      teacherClass
        ? primaryTeacherClass || 'XII IPA 1'
        : ex.classLevel || 'XII IPA 1'
    );
  };

  useEffect(() => {
    if (activeExam) {
      syncFormFromExam(activeExam);
    }
  }, [activeExam?.id, activeExam?.schoolName]);

  useEffect(() => {
    if (!showCreateModal) return;
    const focusTimer = window.setTimeout(() => {
      newTitleInputRef.current?.focus();
    }, 30);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCreateModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showCreateModal]);

  const handleOpenCreateModal = () => {
    const latestSchool = examService.getSchoolSettings().schoolName;
    setNewTitle('');
    setNewSubject('');
    setNewClassLevel(primaryTeacherClass || 'XII IPA');
    setNewSchoolName(latestSchool);
    setNewDurationMinutes(90);
    setNewKkm(75);
    setNewShuffleQuestions(true);
    setNewShuffleOptions(true);
    setNewShowScoreAfterSubmit(true);
    setNewAntiCheatPolicy('strict_auto_submit');
    setNewMaxViolations(3);
    setNewIsActive(true);
    setNewAutoGenerateMembers(true);
    setNewAutoMemberCount(5);
    setNewAutoPasswordMode('random');
    setNewCopyQuestionsFromId('');
    setShowCreateModal(true);
  };

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSubject.trim()) return;

    const effectiveClassLevel = teacherClass
      ? teacherClasses.includes(newClassLevel.trim())
        ? newClassLevel.trim()
        : primaryTeacherClass || 'Umum'
      : newClassLevel.trim() || 'Umum';

    const examPayload: Exam = {
      id: `exam_${Date.now()}`,
      title: newTitle.trim(),
      subject: newSubject.trim(),
      classLevel: effectiveClassLevel,
      schoolName: newSchoolName.trim() || schoolSettings.schoolName,
      durationMinutes: Math.max(5, Number(newDurationMinutes) || 60),
      kkm: Math.min(100, Math.max(0, Number(newKkm) || 75)),
      token: generateRandomToken(6),
      tokenUpdatedAt: Date.now(),
      isActive: newIsActive,
      shuffleQuestions: newShuffleQuestions,
      shuffleOptions: newShuffleOptions,
      showScoreAfterSubmit: newShowScoreAfterSubmit,
      antiCheatPolicy: newAntiCheatPolicy,
      maxViolations: Math.max(1, Number(newMaxViolations) || 3),
      createdAt: Date.now(),
    };

    examService.saveExam(examPayload);

    let copiedCount = 0;
    if (newCopyQuestionsFromId) {
      copiedCount = examService.copyQuestionsToExam(
        newCopyQuestionsFromId,
        examPayload.id
      );
    }

    let generatedCount = 0;
    if (newAutoGenerateMembers) {
      const createdStudents = examService.generateStudentsForExam(
        examPayload.id,
        {
          count: newAutoMemberCount,
          passwordMode: newAutoPasswordMode,
          className: effectiveClassLevel,
        }
      );
      generatedCount = createdStudents.length;
    }

    onSelectExam(examPayload.id);
    syncFormFromExam(examPayload);
    setShowCreateModal(false);

    const extras: string[] = [];
    if (generatedCount > 0) extras.push(`${generatedCount} akun peserta dibuat otomatis`);
    if (copiedCount > 0) extras.push(`${copiedCount} soal disalin`);

    showToast(
      'ok',
      `Sesi "${examPayload.title}" berhasil dibuat (Token: ${examPayload.token})${
        extras.length > 0 ? ` · ${extras.join(' & ')}.` : '.'
      }`
    );
    onDataChanged();
  };

  const handleSelectExamItem = (ex: Exam) => {
    onSelectExam(ex.id);
    syncFormFromExam(ex);
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subject.trim()) return;

    const id = activeExam?.id || `exam_${Date.now()}`;

    const examPayload: Exam = {
      id,
      title: title.trim(),
      subject: subject.trim(),
      classLevel: teacherClass
        ? activeExam?.classLevel || primaryTeacherClass || 'Umum'
        : classLevel.trim() || 'Umum',
      schoolName: schoolName.trim() || schoolSettings.schoolName,
      durationMinutes: Math.max(5, Number(durationMinutes) || 60),
      kkm: Math.min(100, Math.max(0, Number(kkm) || 75)),
      token: activeExam?.token || generateRandomToken(6),
      tokenUpdatedAt: activeExam?.tokenUpdatedAt || Date.now(),
      isActive,
      shuffleQuestions,
      shuffleOptions,
      showScoreAfterSubmit,
      antiCheatPolicy,
      maxViolations: Math.max(1, Number(maxViolations) || 3),
      createdAt: activeExam?.createdAt || Date.now(),
    };

    examService.saveExam(examPayload);
    onSelectExam(examPayload.id);
    showToast('ok', 'Pengaturan sesi ujian berhasil disimpan.');
    onDataChanged();
  };

  const handleConfirmDeleteExam = () => {
    if (!examToDelete) return;
    const deletedTitle = examToDelete.title;
    const res = examService.deleteExam(examToDelete.id);
    setExamToDelete(null);
    if (res.ok) {
      const nextExam = res.remainingExams[0];
      onSelectExam(nextExam?.id || '');
      if (nextExam) {
        syncFormFromExam(nextExam);
      }
      showToast(
        'ok',
        `Sesi "${deletedTitle}" beserta soal dan pesertanya berhasil dihapus.`
      );
      onDataChanged();
    }
  };

  const handleRegenerateToken = () => {
    if (!activeExam) return;
    examService.regenerateExamToken(activeExam.id);
    onDataChanged();
  };

  const handleCopyToken = async () => {
    if (!activeExam) return;
    try {
      await navigator.clipboard.writeText(activeExam.token);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 1800);
    } catch {
      // Abaikan jika clipboard dibatasi
    }
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExam) {
      showStudentFeedback('err', 'Pilih atau buat sesi ujian terlebih dahulu.');
      return;
    }

    const cleanName = newStuName.trim();
    if (!cleanName) {
      showStudentFeedback('err', 'Nama Lengkap Siswa wajib diisi.');
      newStuNameInputRef.current?.focus();
      return;
    }

    const cleanNisn =
      newStuNisn.trim() ||
      `2026${String(students.length + 1).padStart(3, '0')}${Math.floor(
        10 + Math.random() * 89
      )}`;
    const pass = newStuPass.trim() || generateRandomToken(6);

    const targetStudentClass = teacherClass
      ? teacherClasses.includes(newStuClass.trim())
        ? newStuClass.trim()
        : primaryTeacherClass || activeExam.classLevel || 'Umum'
      : newStuClass.trim() || activeExam.classLevel || 'Umum';

    examService.addStudentUser({
      nama: cleanName,
      nisnOrNip: cleanNisn,
      kelas: targetStudentClass,
      password: pass,
      schoolName: activeExam.schoolName || schoolSettings.schoolName,
      examId: activeExam.id,
    });

    setNewStuName('');
    setNewStuNisn('');
    setNewStuPass('');
    showStudentFeedback('ok', 'Tambah Siswa Sukses');
    showToast('ok', 'Tambah Siswa Sukses');
    onDataChanged();
    newStuNameInputRef.current?.focus();
  };

  const handleGenerateStudents = () => {
    if (!activeExam) return;
    const targetClass = teacherClass
      ? teacherClasses.includes(newStuClass.trim())
        ? newStuClass.trim()
        : primaryTeacherClass || activeExam.classLevel
      : activeExam.classLevel;
    const created = examService.generateStudentsForExam(activeExam.id, {
      count: autoGenCount,
      passwordMode: autoGenPassMode,
      className: targetClass,
    });
    const msg = `${created.length} akun peserta otomatis berhasil dibuat untuk sesi "${activeExam.title}" (Token: ${activeExam.token}).`;
    showStudentFeedback('ok', msg);
    showToast('ok', msg);
    onDataChanged();
  };

  const handleImportMembersExcel = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !activeExam) return;
    try {
      const defaultImportClass = teacherClass
        ? primaryTeacherClass || activeExam.classLevel || 'Umum'
        : activeExam.classLevel || 'Umum';
      const parsed = await parseMembersFromExcel(
        file,
        activeExam.id,
        defaultImportClass,
        activeExam.schoolName || schoolSettings.schoolName
      );
      const scopedParsed = teacherClass
        ? parsed.map((stu) => ({
            ...stu,
            kelas: matchesTeacherClass(teacherClass, stu.kelas)
              ? stu.kelas
              : defaultImportClass,
          }))
        : parsed;
      const { added, updated } = examService.bulkImportStudentsForExam(
        activeExam.id,
        scopedParsed,
        importReplaceExisting ? 'replace' : 'append',
        teacherClass
      );
      const msg = `Impor anggota selesai untuk sesi "${activeExam.title}": ${added} peserta ditambahkan, ${updated} diperbarui.`;
      showStudentFeedback('ok', msg);
      showToast('ok', msg);
      onDataChanged();
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : 'Gagal mengimpor file Excel anggota.';
      showStudentFeedback('err', errMsg);
      showToast('err', errMsg);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {saveNotice && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            saveNotice.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span className="flex items-center gap-2">
            {saveNotice.kind === 'ok' ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{saveNotice.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setSaveNotice(null)}
            className="hover:opacity-75 cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bar Atas: Daftar Sesi & Token Aktif */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daftar Sesi Ujian Paralel ({exams.filter((e) => e.isActive).length}{' '}
                Aktif)
              </h2>
              <p className="text-xs text-slate-500">
                Setiap sesi memiliki Token, Bank Soal, dan Daftar Peserta sendiri
                untuk pelaksanaan ujian bersamaan
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Sesi Ujian Baru</span>
            </button>
          </div>

          <div className="mt-4 space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {exams.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                Belum ada sesi ujian. Klik tombol <strong>Sesi Ujian Baru</strong> untuk membuat sesi ujian pertama.
              </div>
            ) : (
              exams.map((ex) => {
                const selected = ex.id === activeExam?.id;
                const qCount = examService.getQuestionsByExam(ex.id).length;
                const allExStudents = examService.getStudentsByExam(ex.id);
                const sCount = teacherClass
                  ? allExStudents.filter((s) =>
                      matchesTeacherClass(teacherClass, s.kelas)
                    ).length
                  : allExStudents.length;
                const allowDelete = canDeleteExam(ex);
                return (
                  <div
                    key={ex.id}
                    onClick={() => handleSelectExamItem(ex)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectExamItem(ex);
                      }
                    }}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'border-blue-700 bg-blue-50/50'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900">
                        {ex.title}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold ${
                            ex.isActive ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {ex.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                        {allowDelete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExamToDelete(ex);
                            }}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            title={`Hapus sesi ${ex.title}`}
                            aria-label={`Hapus sesi ${ex.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-1.5 text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span>{ex.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>Kelas {ex.classLevel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {ex.durationMinutes} Menit
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-slate-700">
                        Token: {ex.token}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-blue-700 font-medium">
                        {qCount} Soal · {sCount} Peserta
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Kartu Token Ujian 6 Karakter & Tautan Langsung ke Bank Soal */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <KeyRound className="w-4 h-4 text-blue-700" />
              <span>Token &amp; Akses Cepat Sesi Terpilih</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Bagikan token 6 karakter ini khusus kepada peserta sesi terpilih.
            </p>

            <div className="mt-4 p-5 rounded-xl bg-slate-900 text-white text-center">
              <div className="text-xs text-slate-400 truncate">
                {activeExam?.title || 'Belum ada sesi'}
              </div>
              <div className="mt-2 text-4xl font-mono tabular-nums font-bold tracking-[0.22em]">
                {activeExam?.token || '------'}
              </div>
              <div className="mt-2 text-xs text-slate-400 font-mono tabular-nums">
                {activeQuestionCount} Soal · {students.length} Peserta · Diperbarui{' '}
                {activeExam?.tokenUpdatedAt
                  ? new Date(activeExam.tokenUpdatedAt).toLocaleTimeString(
                      'id-ID'
                    )
                  : '-'}
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyToken}
                className="py-2.5 px-3 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedToken ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Token</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleRegenerateToken}
                className="py-2.5 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Acak Token Baru</span>
              </button>
            </div>

            {activeExam && (
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onOpenQuestions(activeExam.id)}
                  className="py-2 px-3 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-xs font-semibold text-blue-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Bank Soal ({activeQuestionCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenMonitor(activeExam.id)}
                  className="py-2 px-3 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MonitorCheck className="w-3.5 h-3.5" />
                  <span>Live Monitor ({students.length})</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Form Konfigurasi Sesi Ujian Terpilih */}
      <form
        onSubmit={handleSaveExam}
        className="bg-white border border-slate-200 rounded-xl p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-slate-700" />
            <h3 className="text-base font-bold text-slate-900">
              Konfigurasi Sesi Ujian Terpilih
            </h3>
          </div>
          {activeExam && (
            <span className="text-xs font-mono text-slate-500">
              Token: {activeExam.token} · {activeQuestionCount} Soal Terhubung
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Judul Ujian
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Penilaian Akhir Tahun — Matematika Peminatan"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mata Pelajaran
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Contoh: Matematika"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tingkat / Kelas
            </label>
            <input
              type="text"
              value={classLevel}
              readOnly={Boolean(teacherClass)}
              onChange={(e) => setClassLevel(e.target.value)}
              placeholder="Contoh: XII IPA"
              className={`w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                teacherClass ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : ''
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Identitas Sekolah / Madrasah
            </label>
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Durasi (Menit)
              </label>
              <input
                type="number"
                min={5}
                max={360}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nilai KKM
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={kkm}
                onChange={(e) => setKkm(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kebijakan Anti-Kecurangan
            </label>
            <select
              value={antiCheatPolicy}
              onChange={(e) =>
                setAntiCheatPolicy(e.target.value as AntiCheatPolicy)
              }
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="strict_auto_submit">
                Ketat (Peringatan lalu Auto-Submit)
              </option>
              <option value="log_only">
                Catat Log Pelanggaran Saja
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Batas Maksimal Peringatan
            </label>
            <input
              type="number"
              min={1}
              max={10}
              disabled={antiCheatPolicy !== 'strict_auto_submit'}
              value={maxViolations}
              onChange={(e) => setMaxViolations(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded text-blue-700"
            />
            <span className="text-slate-700 font-medium">Sesi Ujian Aktif</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
              className="w-4 h-4 rounded text-blue-700"
            />
            <span className="text-slate-700 font-medium">Acak Urutan Soal</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
              className="w-4 h-4 rounded text-blue-700"
            />
            <span className="text-slate-700 font-medium">Acak Opsi Jawaban</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showScoreAfterSubmit}
              onChange={(e) => setShowScoreAfterSubmit(e.target.checked)}
              className="w-4 h-4 rounded text-blue-700"
            />
            <span className="text-slate-700 font-medium">
              Tampilkan Nilai Siswa
            </span>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {activeExam && canDeleteExam(activeExam) ? (
            <button
              type="button"
              onClick={() => setExamToDelete(activeExam)}
              className="px-4 py-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Sesi Ini</span>
            </button>
          ) : (
            <div className="text-xs text-slate-500">
              {activeExam && teacherClass
                ? 'Sesi gabungan lintas kelas hanya dapat dihapus oleh Proktor.'
                : ''}
            </div>
          )}
          <button
            type="submit"
            disabled={!activeExam}
            className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
          >
            Simpan Perubahan
          </button>
        </div>
      </form>

      {/* Modal Konfirmasi Hapus Sesi Ujian */}
      {examToDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setExamToDelete(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-delete-exam-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md p-6"
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-red-50 text-red-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="modal-delete-exam-title"
                  className="text-base font-bold text-slate-900"
                >
                  Hapus Sesi Ujian?
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Sesi <strong>{examToDelete.title}</strong> (Token:{' '}
                  <code className="font-mono font-semibold">{examToDelete.token}</code>) beserta{' '}
                  <strong>{examService.getQuestionsByExam(examToDelete.id).length} soal</strong> dan{' '}
                  <strong>{examService.getStudentsByExam(examToDelete.id).length} akun peserta</strong>{' '}
                  di dalamnya akan dihapus permanen.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setExamToDelete(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteExam}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Ya, Hapus Sesi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Dialog: Buat Sesi Ujian Baru */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setShowCreateModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-create-exam-title"
        >
          <form
            onSubmit={handleCreateExam}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6"
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3
                  id="modal-create-exam-title"
                  className="text-base font-bold text-slate-900"
                >
                  Buat Sesi Ujian Baru
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Token unik, bank soal terpisah, dan akun peserta sesi dibuat otomatis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label="Tutup modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Ujian
                </label>
                <input
                  ref={newTitleInputRef}
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Contoh: Penilaian Akhir Semester — Biologi Kelas XI"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mata Pelajaran
                </label>
                <input
                  type="text"
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Contoh: Biologi"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tingkat / Kelas
                </label>
                {teacherClass && teacherClasses.length > 1 ? (
                  <select
                    value={newClassLevel}
                    onChange={(e) => setNewClassLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {teacherClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={newClassLevel}
                    readOnly={Boolean(teacherClass)}
                    onChange={(e) => setNewClassLevel(e.target.value)}
                    placeholder="Contoh: XI IPA 1"
                    className={`w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                      teacherClass
                        ? 'bg-slate-100 text-slate-600 cursor-not-allowed'
                        : ''
                    }`}
                  />
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Identitas Sekolah / Madrasah
                </label>
                <input
                  type="text"
                  value={newSchoolName}
                  onChange={(e) => setNewSchoolName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Durasi (Menit)
                </label>
                <input
                  type="number"
                  min={5}
                  max={360}
                  value={newDurationMinutes}
                  onChange={(e) => setNewDurationMinutes(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nilai KKM
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={newKkm}
                  onChange={(e) => setNewKkm(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kebijakan Anti-Kecurangan
                </label>
                <select
                  value={newAntiCheatPolicy}
                  onChange={(e) =>
                    setNewAntiCheatPolicy(e.target.value as AntiCheatPolicy)
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="strict_auto_submit">
                    Ketat (Peringatan lalu Auto-Submit)
                  </option>
                  <option value="log_only">
                    Catat Log Pelanggaran Saja
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Batas Maksimal Peringatan
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  disabled={newAntiCheatPolicy !== 'strict_auto_submit'}
                  value={newMaxViolations}
                  onChange={(e) => setNewMaxViolations(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sumber Bank Soal Awal
                </label>
                <select
                  value={newCopyQuestionsFromId}
                  onChange={(e) => setNewCopyQuestionsFromId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">
                    Bank Soal Kosong (Isi / Impor Excel di tab Bank Soal)
                  </option>
                  {exams.map((ex) => {
                    const count = examService.getQuestionsByExam(ex.id).length;
                    return (
                      <option key={ex.id} value={ex.id} disabled={count === 0}>
                        Salin {count} soal dari: {ex.title} ({ex.token})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Pengaturan Otomatis Akun Peserta Sesi Baru */}
            <div className="mt-5 p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAutoGenerateMembers}
                  onChange={(e) => setNewAutoGenerateMembers(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-700"
                />
                <span className="font-semibold text-slate-900">
                  Buat daftar akun peserta otomatis untuk sesi ujian ini
                </span>
              </label>

              {newAutoGenerateMembers && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Jumlah Akun Otomatis
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={newAutoMemberCount}
                      onChange={(e) =>
                        setNewAutoMemberCount(Number(e.target.value))
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mode Kata Sandi Peserta
                    </label>
                    <select
                      value={newAutoPasswordMode}
                      onChange={(e) =>
                        setNewAutoPasswordMode(
                          e.target.value as 'random' | 'fixed'
                        )
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="random">
                        PIN Acak 6 Karakter (Unik tiap siswa)
                      </option>
                      <option value="fixed">
                        Password Seragam (123456)
                      </option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newIsActive}
                  onChange={(e) => setNewIsActive(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-700"
                />
                <span className="text-slate-700 font-medium">
                  Aktifkan Sesi Sekarang
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newShuffleQuestions}
                  onChange={(e) => setNewShuffleQuestions(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-700"
                />
                <span className="text-slate-700 font-medium">
                  Acak Urutan Soal
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newShuffleOptions}
                  onChange={(e) => setNewShuffleOptions(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-700"
                />
                <span className="text-slate-700 font-medium">
                  Acak Opsi Jawaban
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newShowScoreAfterSubmit}
                  onChange={(e) => setNewShowScoreAfterSubmit(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-700"
                />
                <span className="text-slate-700 font-medium">
                  Tampilkan Nilai Siswa
                </span>
              </label>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
              >
                Simpan Sesi Baru
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manajemen Daftar Akun Peserta Khusus Sesi Terpilih */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Daftar Akun Peserta Sesi Ini ({students.length} Siswa)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Khusus sesi{' '}
              <span className="font-semibold text-slate-700">
                {activeExam?.title || '-'}
              </span>{' '}
              (Token:{' '}
              <span className="font-mono font-semibold text-slate-700">
                {activeExam?.token || '-'}
              </span>
              ). Setiap sesi memiliki daftar peserta masing-masing agar ujian
              berbeda bisa berjalan serentak.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                downloadMemberTemplateExcel(
                  activeExam?.title,
                  teacherClass ? primaryTeacherClass : activeExam?.classLevel
                )
              }
              className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Contoh Template (.xlsx)</span>
            </button>

            <input
              ref={memberExcelInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportMembersExcel}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => memberExcelInputRef.current?.click()}
              disabled={!activeExam}
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Impor Daftar Anggota</span>
            </button>

            <button
              type="button"
              disabled={!activeExam || students.length === 0}
              onClick={() => {
                if (activeExam) exportMembersToExcel(activeExam, students);
              }}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Kartu Akun</span>
            </button>
          </div>
        </div>

        {/* Bar Generator Otomatis & Opsi Impor */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-blue-700" />
              <span>Buat Peserta Otomatis:</span>
            </span>
            <input
              type="number"
              min={1}
              max={100}
              value={autoGenCount}
              onChange={(e) => setAutoGenCount(Number(e.target.value))}
              aria-label="Jumlah peserta otomatis"
              className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
            />
            <select
              value={autoGenPassMode}
              onChange={(e) =>
                setAutoGenPassMode(e.target.value as 'random' | 'fixed')
              }
              aria-label="Mode password otomatis"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="random">PIN Acak Unik</option>
              <option value="fixed">Password: 123456</option>
            </select>
            <button
              type="button"
              disabled={!activeExam}
              onClick={handleGenerateStudents}
              className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
            >
              + Generate Akun
            </button>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={importReplaceExisting}
              onChange={(e) => setImportReplaceExisting(e.target.checked)}
              className="w-3.5 h-3.5 rounded text-blue-700"
            />
            <span>Ganti daftar peserta lama saat impor Excel</span>
          </label>
        </div>

        {studentNotice && (
          <div
            role="status"
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
              studentNotice.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            <span className="flex items-center gap-2">
              {studentNotice.kind === 'ok' ? (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{studentNotice.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setStudentNotice(null)}
              className="hover:opacity-75 cursor-pointer"
              aria-label="Tutup pesan peserta"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tambah Peserta Manual */}
        <form
          noValidate
          onSubmit={handleAddStudent}
          className="grid grid-cols-1 sm:grid-cols-6 gap-3"
        >
          <input
            type="text"
            value={newStuNisn}
            onChange={(e) => setNewStuNisn(e.target.value)}
            placeholder="NISN (opsional / otomatis)"
            className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
          />
          <input
            ref={newStuNameInputRef}
            type="text"
            value={newStuName}
            onChange={(e) => setNewStuName(e.target.value)}
            placeholder="Nama Lengkap Siswa"
            className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          {teacherClass && teacherClasses.length > 1 ? (
            <select
              value={newStuClass}
              onChange={(e) => setNewStuClass(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {teacherClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={newStuClass}
              readOnly={Boolean(teacherClass)}
              onChange={(e) => setNewStuClass(e.target.value)}
              placeholder="Kelas"
              className={`px-3 py-2 text-sm border border-slate-300 rounded-lg ${
                teacherClass ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : ''
              }`}
            />
          )}
          <input
            type="text"
            value={newStuPass}
            onChange={(e) => setNewStuPass(e.target.value)}
            placeholder="Password (kosong = acak)"
            className="px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={!activeExam}
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Tambah Siswa</span>
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-3 font-semibold w-10">No</th>
                <th className="py-2.5 pr-4 font-semibold">NISN / No. Peserta</th>
                <th className="py-2.5 pr-4 font-semibold">Nama Peserta</th>
                <th className="py-2.5 pr-4 font-semibold">Kelas</th>
                <th className="py-2.5 pr-4 font-semibold">Kata Sandi</th>
                <th className="py-2.5 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs text-slate-500"
                  >
                    Belum ada peserta terdaftar pada sesi ujian ini. Klik{' '}
                    <strong>+ Generate Akun</strong> atau{' '}
                    <strong>Impor Daftar Anggota</strong>.
                  </td>
                </tr>
              ) : (
                students.map((stu: User, idx) => (
                  <tr key={stu.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-700">
                      {stu.nisnOrNip}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {stu.nama}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{stu.kelas}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-700">
                      {stu.password}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          examService.deleteStudentUser(stu.id);
                          onDataChanged();
                        }}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        title="Hapus peserta dari sesi ini"
                        aria-label={`Hapus ${stu.nama}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
