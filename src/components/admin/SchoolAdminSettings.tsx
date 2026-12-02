import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  ImagePlus,
  Trash2,
  Save,
  UserCog,
  CheckCircle2,
  AlertCircle,
  Palette,
  Check,
  GraduationCap,
  UserPlus,
  Edit3,
} from 'lucide-react';
import { examService } from '../../services/examService';
import { compressQuestionImage } from '../../utils/imageCompressor';
import { LOGIN_THEME_LIST, getLoginTheme, normalizeLoginTheme } from '../../utils/loginThemes';
import { SchoolLogo } from '../common/SchoolLogo';
import type { LoginThemeId, User } from '../../types/cbt';

interface SchoolAdminSettingsProps {
  adminUser: User;
  onAdminUpdated: (updated: User) => void;
  onDataChanged: () => void;
}

export const SchoolAdminSettings: React.FC<SchoolAdminSettingsProps> = ({
  adminUser,
  onAdminUpdated,
  onDataChanged,
}) => {
  const initialSettings = examService.getSchoolSettings();

  const [schoolName, setSchoolName] = useState(initialSettings.schoolName);
  const [eventName, setEventName] = useState(initialSettings.eventName);
  const [academicYear, setAcademicYear] = useState(initialSettings.academicYear);
  const [logoUrl, setLogoUrl] = useState(initialSettings.logoUrl);
  const [loginTheme, setLoginTheme] = useState<LoginThemeId>(
    normalizeLoginTheme(initialSettings.loginTheme)
  );

  // Pengaturan Akun Admin
  const [adminNama, setAdminNama] = useState(adminUser.nama);
  const [adminNip, setAdminNip] = useState(adminUser.nisnOrNip);
  const [adminNewPassword, setAdminNewPassword] = useState('');

  // Manajemen Akun Guru (khusus Proktor)
  const [guruList, setGuruList] = useState<User[]>(() =>
    examService.getGuruUsers()
  );
  const [editingGuruId, setEditingGuruId] = useState<string | null>(null);
  const [guruNama, setGuruNama] = useState('');
  const [guruNip, setGuruNip] = useState('');
  const [guruKelas, setGuruKelas] = useState('');
  const [guruPassword, setGuruPassword] = useState('');

  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const activeTheme = getLoginTheme(loginTheme);

  const handleSelectLoginTheme = (themeId: LoginThemeId) => {
    setLoginTheme(themeId);
    examService.updateSchoolSettings({ loginTheme: themeId });
    const chosen = getLoginTheme(themeId);
    setFeedback({
      kind: 'ok',
      text: `Tema halaman login diubah ke "${chosen.name}".`,
    });
    onDataChanged();
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);

    try {
      const compressed = await compressQuestionImage(file, {
        maxWidth: 320,
        maxHeight: 320,
        quality: 0.85,
      });
      setLogoUrl(compressed.dataUrl);
      examService.updateSchoolSettings({ logoUrl: compressed.dataUrl });
      setFeedback({
        kind: 'ok',
        text: `Logo sekolah berhasil diperbarui (${compressed.compressedSizeKb} KB).`,
      });
      onDataChanged();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text:
          err instanceof Error ? err.message : 'Gagal memproses file logo.',
      });
    }
    e.target.value = '';
  };

  const handleRemoveLogo = () => {
    setLogoUrl('');
    examService.updateSchoolSettings({ logoUrl: '' });
    setFeedback({
      kind: 'ok',
      text: 'Logo kustom dihapus dan dikembalikan ke lambang standar.',
    });
    onDataChanged();
  };

  const handleSaveSchoolSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim() || !eventName.trim() || !academicYear.trim()) {
      setFeedback({
        kind: 'err',
        text: 'Nama Sekolah/Madrasah, Nama Kegiatan/Ujian, dan Tahun Pelajaran wajib diisi.',
      });
      return;
    }

    examService.updateSchoolSettings({
      schoolName: schoolName.trim(),
      eventName: eventName.trim(),
      academicYear: academicYear.trim(),
      logoUrl,
      loginTheme,
    });
    setFeedback({
      kind: 'ok',
      text: 'Pengaturan sekolah, tema login, kegiatan ujian, dan tahun pelajaran berhasil disimpan.',
    });
    onDataChanged();
  };

  const handleSaveAdminAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminNama.trim() || !adminNip.trim()) {
      setFeedback({
        kind: 'err',
        text: 'Nama Admin dan ID Proktor/NIP wajib diisi.',
      });
      return;
    }

    const updated = examService.updateAdminAccount(adminUser.id, {
      nama: adminNama,
      nisnOrNip: adminNip,
      password: adminNewPassword,
    });
    if (updated) {
      onAdminUpdated(updated);
      setAdminNewPassword('');
      setFeedback({
        kind: 'ok',
        text: 'Profil dan kredensial Admin/Proktor berhasil diperbarui.',
      });
      onDataChanged();
    }
  };

  const resetGuruForm = () => {
    setEditingGuruId(null);
    setGuruNama('');
    setGuruNip('');
    setGuruKelas('');
    setGuruPassword('');
  };

  const handleSaveGuru = (e: React.FormEvent) => {
    e.preventDefault();
    const res = examService.saveGuruUser({
      id: editingGuruId || undefined,
      nama: guruNama,
      nisnOrNip: guruNip,
      kelas: guruKelas,
      password: guruPassword,
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }
    setGuruList(examService.getGuruUsers());
    setFeedback({
      kind: 'ok',
      text: editingGuruId
        ? `Akun Guru "${res.user.nama}" (Kelas ${res.user.kelas}) berhasil diperbarui.`
        : `Akun Guru "${res.user.nama}" (Kelas ${res.user.kelas}) berhasil ditambahkan.`,
    });
    resetGuruForm();
    onDataChanged();
  };

  const handleEditGuru = (guru: User) => {
    setEditingGuruId(guru.id);
    setGuruNama(guru.nama);
    setGuruNip(guru.nisnOrNip);
    setGuruKelas(guru.kelas);
    setGuruPassword('');
  };

  const handleDeleteGuru = (guru: User) => {
    examService.deleteGuruUser(guru.id);
    setGuruList(examService.getGuruUsers());
    if (editingGuruId === guru.id) {
      resetGuruForm();
    }
    setFeedback({
      kind: 'ok',
      text: `Akun Guru "${guru.nama}" telah dihapus.`,
    });
    onDataChanged();
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-sm flex items-center gap-2.5 ${
            feedback.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Pengaturan Sekolah, Nama Kegiatan & Tahun Pelajaran */}
        <form
          onSubmit={handleSaveSchoolSettings}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Building2 className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-bold text-slate-900">
              Identitas Sekolah / Madrasah &amp; Kegiatan Ujian
            </h2>
          </div>

          <div>
            <label
              htmlFor="setting-school"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Nama Sekolah / Madrasah
            </label>
            <input
              id="setting-school"
              type="text"
              required
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="Contoh: MAN 1 Kota Bandung / SMAN 1 Nusantara"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="setting-event"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Nama Kegiatan / Ujian
            </label>
            <input
              id="setting-event"
              type="text"
              required
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              placeholder="Contoh: Penilaian Akhir Semester (PAS) Berbasis Komputer"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="setting-year"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Tahun Pelajaran
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="setting-year"
                type="text"
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="Contoh: 2026 / 2027"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Identitas Sekolah</span>
            </button>
          </div>
        </form>

        {/* Pengaturan Logo Sekolah / Madrasah */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              Pengaturan Logo Sekolah / Madrasah
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Logo dan nama instansi ditampilkan otomatis pada halaman Login
              Peserta, Login Proktor, dan Ruang Ujian.
            </p>
          </div>

          <div className="py-2 flex items-center gap-4">
            <SchoolLogo
              logoUrl={logoUrl}
              schoolName={schoolName}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-slate-900 truncate">
                {schoolName || 'Nama Sekolah / Madrasah'}
              </div>
              <div className="text-xs text-slate-600 truncate mt-0.5">
                {eventName || 'Nama Kegiatan Ujian'}
              </div>
              <div className="text-xs font-mono text-slate-500 mt-0.5">
                Tahun Pelajaran {academicYear || '2026 / 2027'}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
            <label className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
              <ImagePlus className="w-4 h-4" />
              <span>Unggah Logo (JPG/PNG/WebP)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadLogo}
                className="hidden"
              />
            </label>

            {logoUrl && (
              <button
                type="button"
                onClick={handleRemoveLogo}
                className="px-3.5 py-2.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Logo</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Pengaturan Tema Halaman Login */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-blue-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Tema Tampilan Halaman Login
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih palet warna halaman masuk Peserta &amp; Proktor. Perubahan
                langsung diterapkan secara otomatis.
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-600">
            Tema aktif: <strong className="text-slate-900">{activeTheme.name}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Pilihan Tema */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {LOGIN_THEME_LIST.map((theme) => {
              const selected = theme.id === loginTheme;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleSelectLoginTheme(theme.id)}
                  aria-pressed={selected}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    selected
                      ? 'border-blue-700 bg-blue-50/40 ring-1 ring-blue-700'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-flex rounded-md overflow-hidden border border-slate-300/80 shrink-0"
                        aria-hidden="true"
                      >
                        <span
                          className="w-3.5 h-5"
                          style={{ backgroundColor: theme.swatches.canvas }}
                        />
                        <span
                          className="w-3.5 h-5"
                          style={{ backgroundColor: theme.swatches.panel }}
                        />
                        <span
                          className="w-3.5 h-5"
                          style={{ backgroundColor: theme.swatches.accent }}
                        />
                      </span>
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {theme.name}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {theme.tagline}
                    </p>
                  </div>

                  {selected && (
                    <span className="w-5 h-5 rounded-full bg-blue-700 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Pratinjau Mini Halaman Login */}
          <div className="lg:col-span-5">
            <div className="text-xs font-semibold text-slate-600 mb-2">
              Pratinjau Halaman Login ({activeTheme.name})
            </div>
            <div
              className={`rounded-xl border border-slate-200 p-4 transition-colors ${activeTheme.pageBgClass}`}
            >
              <div className="grid grid-cols-12 gap-3 items-stretch">
                <div
                  style={activeTheme.heroPanelStyle}
                  className={`col-span-6 rounded-lg p-3.5 flex flex-col justify-between min-h-[148px] ${activeTheme.heroPanelClass}`}
                >
                  <div>
                    <div
                      className={`text-[10px] font-medium truncate ${activeTheme.heroEyebrowClass}`}
                    >
                      {eventName || 'Nama Kegiatan Ujian'}
                    </div>
                    <div
                      className={`text-xs font-bold mt-1 line-clamp-2 ${activeTheme.heroTitleClass}`}
                    >
                      {schoolName || 'Nama Sekolah'}
                    </div>
                  </div>
                  <div
                    className={`pt-2 border-t text-[10px] ${activeTheme.heroDividerClass} ${activeTheme.heroGuideTextClass}`}
                  >
                    TP {academicYear || '2026 / 2027'}
                  </div>
                </div>

                <div
                  className={`col-span-6 rounded-lg p-3.5 flex flex-col justify-between ${activeTheme.authCardClass}`}
                >
                  <div className="flex items-center gap-2">
                    <SchoolLogo
                      logoUrl={logoUrl}
                      schoolName={schoolName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div
                        className={`text-[11px] font-bold truncate ${activeTheme.authTitleClass}`}
                      >
                        Portal Masuk
                      </div>
                      <div
                        className={`text-[10px] truncate ${activeTheme.authSubtitleClass}`}
                      >
                        Siswa · Guru · Proktor
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 my-2.5">
                    <div
                      className={`h-5 rounded border text-[9px] px-2 flex items-center ${activeTheme.inputClass}`}
                    >
                      Nama Lengkap
                    </div>
                    <div
                      className={`h-5 rounded border text-[9px] px-2 flex items-center ${activeTheme.inputClass}`}
                    >
                      Token 6 Karakter
                    </div>
                  </div>

                  <div
                    className={`h-6 rounded text-[10px] font-semibold flex items-center justify-center ${activeTheme.primaryBtnClass}`}
                  >
                    Verifikasi &amp; Masuk
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pengaturan Akun Admin / Proktor */}
      <form
        onSubmit={handleSaveAdminAccount}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <UserCog className="w-4 h-4 text-slate-700" />
          <h2 className="text-base font-bold text-slate-900">
            Pengaturan Akun Admin / Proktor
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="admin-name-setting"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Nama Admin / Proktor
            </label>
            <input
              id="admin-name-setting"
              type="text"
              required
              value={adminNama}
              onChange={(e) => setAdminNama(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label
              htmlFor="admin-nip-setting"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              ID Proktor / NIP Login
            </label>
            <input
              id="admin-nip-setting"
              type="text"
              required
              value={adminNip}
              onChange={(e) => setAdminNip(e.target.value)}
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label
              htmlFor="admin-pass-setting"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Kata Sandi Baru (Opsional)
            </label>
            <input
              id="admin-pass-setting"
              type="password"
              value={adminNewPassword}
              onChange={(e) => setAdminNewPassword(e.target.value)}
              placeholder="Kosongkan jika tidak diubah"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Perbarui Akun Admin</span>
          </button>
        </div>
      </form>

      {/* Manajemen Akun Guru (Akses Khusus per Kelas) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-blue-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Manajemen Akun Guru (Akses Khusus per Kelas)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Akun Guru hanya dapat mengakses sesi ujian, peserta, live
                monitoring, bank soal, dan rekap nilai yang sesuai dengan{' '}
                <strong>Kelas Binaan</strong> yang ditetapkan di sini.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-600">
            {guruList.length} Akun Guru
          </span>
        </div>

        <form onSubmit={handleSaveGuru} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="guru-nama-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nama Lengkap Guru
              </label>
              <input
                id="guru-nama-input"
                type="text"
                required
                value={guruNama}
                onChange={(e) => setGuruNama(e.target.value)}
                placeholder="Contoh: Ibu Ratna Sari, M.Pd."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="guru-nip-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                ID / NIP Login Guru
              </label>
              <input
                id="guru-nip-input"
                type="text"
                required
                value={guruNip}
                onChange={(e) => setGuruNip(e.target.value)}
                placeholder="Contoh: GURU01 / NIP"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="guru-kelas-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Kelas Binaan (bisa pisah koma)
              </label>
              <input
                id="guru-kelas-input"
                type="text"
                required
                value={guruKelas}
                onChange={(e) => setGuruKelas(e.target.value)}
                placeholder="Contoh: XII IPA 1"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="guru-pass-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {editingGuruId ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi Login'}
              </label>
              <input
                id="guru-pass-input"
                type="text"
                required={!editingGuruId}
                value={guruPassword}
                onChange={(e) => setGuruPassword(e.target.value)}
                placeholder={
                  editingGuruId ? 'Kosongkan jika tetap' : 'Contoh: guru123'
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {editingGuruId && (
              <button
                type="button"
                onClick={resetGuruForm}
                className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal Edit
              </button>
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {editingGuruId ? (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Perubahan Guru</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Tambah Akun Guru</span>
                </>
              )}
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">ID / NIP</th>
                <th className="py-2.5 pr-4 font-semibold">Nama Guru</th>
                <th className="py-2.5 pr-4 font-semibold">Kelas Binaan</th>
                <th className="py-2.5 pr-4 font-semibold">Kata Sandi</th>
                <th className="py-2.5 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {guruList.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-6 text-center text-xs text-slate-500"
                  >
                    Belum ada akun Guru terdaftar. Tambahkan akun Guru di atas.
                  </td>
                </tr>
              ) : (
                guruList.map((guru) => (
                  <tr key={guru.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-mono text-xs font-semibold text-slate-800">
                      {guru.nisnOrNip}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {guru.nama}
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-semibold text-blue-800">
                      {guru.kelas}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                      {guru.password}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditGuru(guru)}
                          className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGuru(guru)}
                          className="px-2.5 py-1 rounded-md border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-700 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
