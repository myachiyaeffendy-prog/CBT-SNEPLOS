import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  UserCheck,
  GraduationCap,
  AlertCircle,
  ArrowRight,
  Lock,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { examService } from '../../services/examService';
import { isSupabaseActive } from '../../services/supabaseClient';
import { getLoginTheme } from '../../utils/loginThemes';
import { SchoolLogo } from '../common/SchoolLogo';
import type { Exam, User } from '../../types/cbt';

interface LoginUjianProps {
  onStudentAuthenticated: (user: User, exam: Exam) => void;
  onAdminAuthenticated: (user: User) => void;
}

type NameLookupState =
  | null
  | { status: 'found'; user: User; exam?: Exam }
  | { status: 'not_found'; message: string };

export const LoginUjian: React.FC<LoginUjianProps> = ({
  onStudentAuthenticated,
  onAdminAuthenticated,
}) => {
  const [roleMode, setRoleMode] = useState<'student' | 'guru' | 'admin'>('student');
  const [syncTick, setSyncTick] = useState(0);

  // Student form state (Nama Lengkap + Kata Sandi + Token Ujian)
  const [fullName, setFullName] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showStudentPass, setShowStudentPass] = useState(true);
  const [token, setToken] = useState('');
  const [lookupState, setLookupState] = useState<NameLookupState>(null);

  // Guru & Proktor form state
  const [nip, setNip] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [isAuthenticatingAdmin, setIsAuthenticatingAdmin] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const unsub = examService.subscribeStoreChanges(() => {
      setSyncTick((t) => t + 1);
    });
    if (isSupabaseActive()) {
      void examService.pullStoreFromSupabase().then((res) => {
        if (res.ok) setSyncTick((t) => t + 1);
      });
    }
    return unsub;
  }, []);

  // Pencarian otomatis Nama Lengkap di tabel database peserta
  useEffect(() => {
    if (roleMode !== 'student') return;

    const trimmed = fullName.trim();
    if (!trimmed) {
      setLookupState(null);
      setStudentPassword('');
      return;
    }

    const res = examService.findStudentByFullName(trimmed, token);
    if (res.status === 'found') {
      setLookupState({ status: 'found', user: res.user, exam: res.exam });
      setStudentPassword(res.user.password);
      setShowStudentPass(true);
    } else if (res.status === 'not_found') {
      setLookupState({ status: 'not_found', message: res.message });
      setStudentPassword('');
    } else {
      setLookupState(null);
      setStudentPassword('');
    }
  }, [fullName, token, roleMode, syncTick]);

  // Jika Supabase aktif dan nama belum ditemukan di cache lokal, tarik pembaruan terbaru secara debounced
  useEffect(() => {
    if (
      roleMode !== 'student' ||
      !isSupabaseActive() ||
      lookupState?.status !== 'not_found'
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void examService.pullStoreFromSupabase().then((res) => {
        if (res.ok) setSyncTick((t) => t + 1);
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [fullName, roleMode, lookupState?.status]);

  const schoolSettings = examService.getSchoolSettings();
  const theme = getLoginTheme(schoolSettings.loginTheme);

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!fullName.trim() || !studentPassword.trim() || !token.trim()) {
      setErrorMsg('Lengkapi Nama Lengkap, Kata Sandi, dan Token Ujian.');
      return;
    }

    if (isSupabaseActive()) {
      const pulled = await examService.pullStoreFromSupabase();
      if (pulled.ok) {
        setSyncTick((t) => t + 1);
      }
    }

    const res = examService.authenticateStudentWithToken(
      fullName,
      studentPassword,
      token
    );
    if ('error' in res) {
      setErrorMsg(res.error);
      return;
    }
    onStudentAuthenticated(res.user, res.exam);
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (roleMode === 'student') return;
    setErrorMsg('');
    setIsAuthenticatingAdmin(true);

    try {
      const res = await examService.authenticateStaffWithSync(
        nip,
        adminPassword,
        roleMode
      );
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      onAdminAuthenticated(res.user);
    } finally {
      setIsAuthenticatingAdmin(false);
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${theme.pageBgClass}`}
    >
      {/* Top Bar Contract: 3 zones */}
      <header className={`px-6 py-4 ${theme.headerClass}`}>
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
          <span
            className={`font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 ${theme.brandTextClass}`}
          >
            UjianKu CBT
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setRoleMode('student');
                setErrorMsg('');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                roleMode === 'student'
                  ? theme.navLinkActiveClass
                  : theme.navLinkIdleClass
              }`}
            >
              Portal Siswa
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleMode('guru');
                setErrorMsg('');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                roleMode === 'guru'
                  ? theme.navLinkActiveClass
                  : theme.navLinkIdleClass
              }`}
            >
              Portal Guru
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleMode('admin');
                setErrorMsg('');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                roleMode === 'admin'
                  ? theme.navLinkActiveClass
                  : theme.navLinkIdleClass
              }`}
            >
              Portal Proktor
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setRoleMode(
                  roleMode === 'student'
                    ? 'guru'
                    : roleMode === 'guru'
                      ? 'admin'
                      : 'student'
                );
                setErrorMsg('');
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.headerSwitchBtnClass}`}
            >
              {roleMode === 'student'
                ? 'Masuk Guru'
                : roleMode === 'guru'
                  ? 'Masuk Proktor'
                  : 'Masuk Siswa'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Kolom Kiri: Panel Showcase Instansi & Panduan */}
          <section
            style={theme.heroPanelStyle}
            className={`lg:col-span-6 rounded-2xl p-7 sm:p-9 flex flex-col justify-between ${theme.heroPanelClass}`}
          >
            <div>
              <div className="flex items-center gap-4">
                <SchoolLogo
                  logoUrl={schoolSettings.logoUrl}
                  schoolName={schoolSettings.schoolName}
                  size="lg"
                />
                <div className="min-w-0">
                  <p
                    className={`text-xs font-medium leading-snug ${theme.heroEyebrowClass}`}
                  >
                    {schoolSettings.eventName} · Tahun Pelajaran{' '}
                    {schoolSettings.academicYear}
                  </p>
                </div>
              </div>

              <h1
                className={`mt-6 text-2xl sm:text-3xl font-bold leading-tight max-w-md [text-wrap:balance] ${theme.heroTitleClass}`}
              >
                {schoolSettings.schoolName}
              </h1>

              <p
                className={`mt-3 text-sm sm:text-base leading-relaxed max-w-prose ${theme.heroDescClass}`}
              >
                Portal ujian berbasis komputer terpadu dengan tampilan rumus
                eksakta KaTeX yang presisi, penyimpanan jawaban otomatis, serta
                pemantauan proktor secara langsung.
              </p>

              <div
                className={`mt-7 pt-6 border-t space-y-3.5 text-sm ${theme.heroDividerClass}`}
              >
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className={`w-4 h-4 shrink-0 mt-0.5 ${theme.heroIconClass}`}
                  />
                  <span className={theme.heroFeatureTextClass}>
                    Pengamanan layar penuh, deteksi perpindahan tab, dan kunci
                    pintasan sistem selama sesi berlangsung.
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <GraduationCap
                    className={`w-4 h-4 shrink-0 mt-0.5 ${theme.heroIconClass}`}
                  />
                  <span className={theme.heroFeatureTextClass}>
                    Mendukung Pilihan Ganda, PG Kompleks, Benar/Salah, Esai
                    Singkat, serta notasi Matematika, Fisika, dan Kimia.
                  </span>
                </div>
              </div>
            </div>

            <div
              className={`mt-8 pt-6 border-t text-xs space-y-1.5 ${theme.heroDividerClass}`}
            >
              <div className={`font-semibold ${theme.heroGuideTitleClass}`}>
                {roleMode === 'student'
                  ? 'Petunjuk Masuk Peserta Ujian (Siswa)'
                  : roleMode === 'guru'
                    ? 'Akses Role Guru (Khusus Kelas Binaan)'
                    : 'Akses Penuh Administrator / Proktor'}
              </div>
              <p className={`leading-relaxed ${theme.heroGuideTextClass}`}>
                {roleMode === 'student' ? (
                  <>
                    Ketikkan <strong>Nama Lengkap</strong> Anda sesuai daftar
                    peserta ujian untuk menampilkan kata sandi secara
                    otomatis, lalu masukkan <strong>Token Ujian</strong> 6
                    karakter dari Proktor.
                  </>
                ) : roleMode === 'guru' ? (
                  <>
                    Masuk menggunakan ID/NIP Guru untuk mengelola sesi ujian,
                    bank soal, pemantauan langsung, serta rekap nilai khusus
                    untuk <strong>kelas binaan Anda</strong>.
                  </>
                ) : (
                  <>
                    Gunakan kredensial Proktor untuk akses penuh ke seluruh
                    kelas, manajemen akun Guru, pengaturan sekolah, tema
                    halaman login, dan integrasi database Supabase.
                  </>
                )}
              </p>
            </div>
          </section>

          {/* Kolom Kanan: Form Autentikasi Siswa, Guru & Proktor */}
          <section
            className={`lg:col-span-6 rounded-2xl p-7 sm:p-9 flex flex-col justify-center ${theme.authCardClass}`}
          >
            {/* Identitas Logo & Nama Sekolah/Madrasah */}
            <div
              className={`flex items-center gap-3.5 pb-5 mb-5 border-b ${theme.authDividerClass}`}
            >
              <SchoolLogo
                logoUrl={schoolSettings.logoUrl}
                schoolName={schoolSettings.schoolName}
                size="md"
              />
              <div className="min-w-0">
                <div
                  className={`text-sm font-bold truncate ${theme.authTitleClass}`}
                >
                  {schoolSettings.schoolName}
                </div>
                <div
                  className={`text-xs truncate mt-0.5 ${theme.authSubtitleClass}`}
                >
                  {roleMode === 'student'
                    ? 'Masuk Peserta Ujian (Siswa)'
                    : roleMode === 'guru'
                      ? 'Masuk Guru (Akses per Kelas)'
                      : 'Masuk Administrator / Proktor'}{' '}
                  · TP {schoolSettings.academicYear}
                </div>
              </div>
            </div>

            <div
              className={`grid grid-cols-3 gap-1 p-1 rounded-xl mb-6 ${theme.tabContainerClass}`}
            >
              <button
                type="button"
                onClick={() => {
                  setRoleMode('student');
                  setErrorMsg('');
                }}
                className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  roleMode === 'student'
                    ? theme.tabActiveClass
                    : theme.tabInactiveClass
                }`}
              >
                Siswa
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleMode('guru');
                  setErrorMsg('');
                }}
                className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  roleMode === 'guru'
                    ? theme.tabActiveClass
                    : theme.tabInactiveClass
                }`}
              >
                Guru
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleMode('admin');
                  setErrorMsg('');
                }}
                className={`py-2 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  roleMode === 'admin'
                    ? theme.tabActiveClass
                    : theme.tabInactiveClass
                }`}
              >
                Proktor
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {roleMode === 'student' ? (
              <form onSubmit={handleStudentSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="student-name-input"
                    className={`block text-sm font-medium mb-1.5 ${theme.labelClass}`}
                  >
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <UserCheck
                      className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.inputIconClass}`}
                    />
                    <input
                      id="student-name-input"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="Ketikkan nama lengkap sesuai daftar peserta"
                      className={`w-full pl-10 pr-4 py-2.5 text-sm border rounded-lg focus:outline-none transition-colors ${theme.inputClass}`}
                      autoComplete="name"
                    />
                  </div>

                  {lookupState?.status === 'found' && (
                    <div
                      role="status"
                      className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">
                          Nama terdaftar ({lookupState.user.kelas})
                        </span>
                        <span className="block text-emerald-800 mt-0.5">
                          Kata sandi otomatis:{' '}
                          <code className="font-mono font-bold">
                            {lookupState.user.password}
                          </code>
                        </span>
                      </div>
                    </div>
                  )}

                  {lookupState?.status === 'not_found' && (
                    <div
                      role="status"
                      className="mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span className="font-medium">{lookupState.message}</span>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="student-pass"
                    className={`block text-sm font-medium mb-1.5 ${theme.labelClass}`}
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock
                      className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.inputIconClass}`}
                    />
                    <input
                      id="student-pass"
                      type={showStudentPass ? 'text' : 'password'}
                      value={studentPassword}
                      onChange={(e) => setStudentPassword(e.target.value)}
                      placeholder="Otomatis muncul setelah nama lengkap ditemukan"
                      className={`w-full pl-10 pr-10 py-2.5 text-sm font-mono border rounded-lg focus:outline-none transition-colors ${theme.inputClass}`}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStudentPass((s) => !s)}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${theme.inputIconClass} hover:opacity-80`}
                      aria-label="Tampilkan atau sembunyikan kata sandi"
                    >
                      {showStudentPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="exam-token"
                    className={`block text-sm font-medium mb-1.5 ${theme.labelClass}`}
                  >
                    Token Ujian (6 Karakter)
                  </label>
                  <div className="relative">
                    <KeyRound
                      className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${theme.inputIconClass}`}
                    />
                    <input
                      id="exam-token"
                      type="text"
                      maxLength={6}
                      value={token}
                      onChange={(e) => setToken(e.target.value.toUpperCase())}
                      placeholder="Masukkan token sesi dari Proktor"
                      className={`w-full pl-10 pr-4 py-2.5 text-base font-mono tracking-widest uppercase border rounded-lg focus:outline-none transition-colors ${theme.inputClass}`}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className={`w-full mt-2 py-3 px-4 text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer ${theme.primaryBtnClass}`}
                >
                  <span>Verifikasi &amp; Lanjutkan</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleStaffSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-nip"
                    className={`block text-sm font-medium mb-1.5 ${theme.labelClass}`}
                  >
                    {roleMode === 'guru' ? 'ID / NIP Guru' : 'ID Proktor / NIP'}
                  </label>
                  <input
                    id="admin-nip"
                    type="text"
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder={
                      roleMode === 'guru'
                        ? 'Masukkan ID atau NIP Guru'
                        : 'Masukkan ID Proktor / NIP'
                    }
                    className={`w-full px-4 py-2.5 text-sm font-mono border rounded-lg focus:outline-none transition-colors ${theme.inputClass}`}
                    autoComplete="username"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-pass"
                    className={`block text-sm font-medium mb-1.5 ${theme.labelClass}`}
                  >
                    {roleMode === 'guru'
                      ? 'Kata Sandi Guru'
                      : 'Kata Sandi Proktor'}
                  </label>
                  <div className="relative">
                    <input
                      id="admin-pass"
                      type={showAdminPass ? 'text' : 'password'}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder={
                        roleMode === 'guru'
                          ? 'Masukkan kata sandi guru'
                          : 'Masukkan kata sandi proktor'
                      }
                      className={`w-full pl-4 pr-10 py-2.5 text-sm border rounded-lg focus:outline-none transition-colors ${theme.inputClass}`}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass((s) => !s)}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${theme.inputIconClass} hover:opacity-80`}
                      aria-label="Tampilkan atau sembunyikan kata sandi"
                    >
                      {showAdminPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isAuthenticatingAdmin}
                  className={`w-full mt-2 py-3 px-4 text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${theme.adminBtnClass}`}
                >
                  <span>
                    {isAuthenticatingAdmin
                      ? 'Memverifikasi Akun...'
                      : roleMode === 'guru'
                        ? 'Masuk Dashboard Guru'
                        : 'Masuk Dashboard Proktor'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
