import React, { useState } from 'react';
import {
  Database,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Download,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  Eye,
  EyeOff,
  Unplug,
  Layers,
  BookOpen,
  ShieldCheck,
  Share2,
} from 'lucide-react';
import {
  buildSupabaseShareUrl,
  clearSupabaseConfig,
  getSavedSupabaseConfig,
  getSupabaseConfigSource,
  isSupabaseActive,
  saveSupabaseConfig,
  testSupabaseConnection,
  validateSupabaseConfigInput,
  type SupabaseTestResult,
} from '../../services/supabaseClient';
import {
  RELATIONAL_SCHEMA_SPECS,
  SUPABASE_SCHEMA_SQL,
} from '../../services/supabaseBlueprint';
import { examService } from '../../services/examService';

interface SupabaseIntegrationProps {
  onDataChanged: () => void;
}

type IntegrationSubTab = 'connection' | 'blueprint' | 'guide';

export const SupabaseIntegration: React.FC<SupabaseIntegrationProps> = ({
  onDataChanged,
}) => {
  const initialCfg = getSavedSupabaseConfig();
  const [subTab, setSubTab] = useState<IntegrationSubTab>('connection');

  const [url, setUrl] = useState(initialCfg.url);
  const [anonKey, setAnonKey] = useState(initialCfg.anonKey);
  const [enabled, setEnabled] = useState(initialCfg.enabled);
  const [showKey, setShowKey] = useState(false);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<SupabaseTestResult | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const activeNow = isSupabaseActive();
  const configSource = getSupabaseConfigSource();
  const shareUrl = buildSupabaseShareUrl(url, anonKey);

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const validation = validateSupabaseConfigInput(url, anonKey);
    if (!validation.valid) {
      setFeedback({
        kind: 'err',
        text: validation.error || 'Konfigurasi tidak valid.',
      });
      return;
    }

    setBusyAction('testing');
    const res = await testSupabaseConnection(
      validation.cleanUrl,
      validation.cleanKey
    );
    setTestResult(res);

    const nextEnabled =
      res.ok && (!initialCfg.url || !initialCfg.enabled) ? true : enabled;
    if (nextEnabled !== enabled) {
      setEnabled(nextEnabled);
    }

    saveSupabaseConfig({
      url: validation.cleanUrl,
      anonKey: validation.cleanKey,
      enabled: nextEnabled,
      lastTestedAt: Date.now(),
      lastTestOk: res.ok,
    });

    setFeedback({
      kind: res.ok ? 'ok' : 'err',
      text: res.ok
        ? `${res.message} Sinkronisasi otomatis diaktifkan.`
        : res.message,
    });
    setBusyAction(null);
    onDataChanged();
  };

  const handlePushToSupabase = async () => {
    setBusyAction('push');
    setFeedback(null);
    const res = await examService.pushStoreToSupabase();
    setFeedback({ kind: res.ok ? 'ok' : 'err', text: res.message });
    if (res.ok) {
      const retest = await testSupabaseConnection(url, anonKey);
      setTestResult(retest);
    }
    setBusyAction(null);
  };

  const handlePullFromSupabase = async () => {
    setBusyAction('pull');
    setFeedback(null);
    const res = await examService.pullStoreFromSupabase();
    setFeedback({ kind: res.ok ? 'ok' : 'err', text: res.message });
    if (res.ok) {
      onDataChanged();
    }
    setBusyAction(null);
  };

  const handleDisconnect = () => {
    clearSupabaseConfig();
    setUrl('');
    setAnonKey('');
    setEnabled(false);
    setTestResult(null);
    setFeedback({
      kind: 'ok',
      text: 'Koneksi Supabase diputus. Sistem kembali menggunakan Mode Demo Lokal.',
    });
    onDataChanged();
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Abaikan jika clipboard ditolak
    }
  };

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2500);
    } catch {
      // Abaikan jika clipboard ditolak
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([SUPABASE_SCHEMA_SQL], {
      type: 'application/sql;charset=utf-8',
    });
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = 'supabase_cbt_schema.sql';
    a.click();
    URL.revokeObjectURL(objUrl);
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tab Navigasi */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Database className="w-5 h-5 text-blue-700" />
            <span>Integrasi Supabase &amp; Cetak Biru Basis Data</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Mode Aktif Saat Ini:{' '}
            <span
              className={`font-semibold ${
                activeNow ? 'text-emerald-700' : 'text-slate-700'
              }`}
            >
              {activeNow
                ? 'Terhubung ke Supabase PostgreSQL (Sinkronisasi Aktif)'
                : 'Mode Demo Lokal (LocalStorage)'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('connection')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'connection'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Setting Koneksi API</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('blueprint')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'blueprint'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Cetak Biru &amp; Skema SQL</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('guide')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'guide'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Panduan Setup</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-sm flex flex-col gap-3 ${
            feedback.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedback.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>

          {feedback.kind === 'err' &&
            (feedback.text.toLowerCase().includes('pgrst205') ||
              feedback.text.toLowerCase().includes('schema cache') ||
              feedback.text.toLowerCase().includes('could not find the table') ||
              feedback.text.toLowerCase().includes('belum dibuat') ||
              feedback.text.toLowerCase().includes('tabel yang ditemukan')) && (
              <div className="pl-6.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="px-3 py-1.5 rounded-lg bg-white border border-red-300 hover:bg-red-100/60 text-xs font-semibold text-red-900 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>SQL Tersalin! Tempel di SQL Editor Supabase</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Skrip SQL Sekarang</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('blueprint')}
                  className="px-3 py-1.5 rounded-lg bg-red-800 hover:bg-red-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Lihat Skrip &amp; Panduan Tabel</span>
                </button>
              </div>
            )}
        </div>
      )}

      {/* TAB 1: SETTING KONEKSI API SUPABASE */}
      {subTab === 'connection' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveAndTest}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">
                Konfigurasi Kredensial Klien Supabase
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Masukkan Project URL dan Anon / Publishable Key dari menu
                Project Settings &rarr; API di dashboard Supabase Anda.
              </p>
            </div>

            <div>
              <label
                htmlFor="sb-url"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Supabase Project URL
              </label>
              <input
                id="sb-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://abcdefghijklmnop.supabase.co"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="sb-anon"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Supabase Anon / Publishable Key (Public Key)
              </label>
              <div className="relative">
                <input
                  id="sb-anon"
                  type={showKey ? 'text' : 'password'}
                  value={anonKey}
                  onChange={(e) => setAnonKey(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... atau sb_publishable_..."
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Tampilkan atau sembunyikan key"
                >
                  {showKey ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Gunakan hanya <strong>Anon / Publishable Key</strong>. Jangan
                  pernah memasukkan <code className="font-mono">service_role</code>{' '}
                  secret key di browser.
                </span>
              </p>
            </div>

            <label className="flex items-center gap-2.5 pt-1 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-blue-700"
              />
              <span className="font-medium text-slate-800">
                Aktifkan sinkronisasi otomatis ke Supabase saat ujian berjalan
              </span>
            </label>

            <div className="pt-3 flex flex-wrap items-center gap-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={busyAction !== null}
                className="px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    busyAction === 'testing' ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  {busyAction === 'testing'
                    ? 'Menguji Koneksi...'
                    : 'Simpan & Uji Koneksi'}
                </span>
              </button>

              <button
                type="button"
                disabled={!activeNow || busyAction !== null}
                onClick={handlePushToSupabase}
                className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>
                  {busyAction === 'push'
                    ? 'Mengunggah...'
                    : 'Push Data Lokal → Supabase'}
                </span>
              </button>

              <button
                type="button"
                disabled={!activeNow || busyAction !== null}
                onClick={handlePullFromSupabase}
                className="px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <DownloadCloud className="w-3.5 h-3.5" />
                <span>
                  {busyAction === 'pull'
                    ? 'Menarik...'
                    : 'Tarik Data Supabase → Lokal'}
                </span>
              </button>

              {url && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="px-3.5 py-2.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ml-auto"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  <span>Putuskan</span>
                </button>
              )}
            </div>

            {activeNow && shareUrl && (
              <div className="mt-2 p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-blue-950 flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-blue-700" />
                    <span>Bagikan ke Akun / Browser / Perangkat Lain</span>
                  </div>
                  <span className="text-[11px] font-medium text-blue-800">
                    Sumber:{' '}
                    {configSource === 'env'
                      ? 'Environment Build (.env)'
                      : 'Browser Lokal Ini'}
                  </span>
                </div>
                <p className="text-xs text-blue-900 leading-relaxed">
                  Kredensial yang diisi di form ini hanya tersimpan di browser ini. Agar akun atau perangkat lain langsung memuat data terbaru (bukan data demo lama), bagikan tautan terhubung di bawah ini setelah Anda menekan{' '}
                  <strong>Push Data Lokal &rarr; Supabase</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    aria-label="Tautan portal terhubung Supabase"
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-[200px] px-3 py-2 text-xs font-mono bg-white border border-blue-200 rounded-lg text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copiedShareLink ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Tautan Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Tautan Terhubung</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </form>

          {/* Status Pemeriksaan Tabel Relasional */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Status Tabel PostgreSQL Supabase
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik &ldquo;Simpan &amp; Uji Koneksi&rdquo; untuk memverifikasi
                kesiapan 6 tabel relasional CBT.
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {(
                testResult?.tables || [
                  { table: 'cbt_settings', ready: false },
                  { table: 'cbt_users', ready: false },
                  { table: 'cbt_exams', ready: false },
                  { table: 'cbt_questions', ready: false },
                  { table: 'cbt_submissions', ready: false },
                  { table: 'cbt_cheat_logs', ready: false },
                ]
              ).map((tbl) => (
                <div
                  key={tbl.table}
                  className="py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      public.{tbl.table}
                    </div>
                    {tbl.error && (
                      <div className="text-xs text-red-600 mt-0.5">
                        {tbl.error}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    {testResult ? (
                      tbl.ready ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span className="font-mono tabular-nums">
                            Siap ({tbl.rowCount ?? 0} baris)
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Belum Siap</span>
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-slate-400">
                        Belum Diuji
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CETAK BIRU ARSITEKTUR & SKEMA BASIS DATA RELASIONAL */}
      {subTab === 'blueprint' && (
        <div className="space-y-6">
          {/* Diagram Arsitektur & Relasi ERD */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-bold text-slate-900">
              Cetak Biru Arsitektur &amp; Diagram Relasi Entitas (ERD)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Rancangan relasional normalisasi tingkat tinggi dengan indeks
              terarah untuk mendukung 100–500+ peserta ujian secara bersamaan.
            </p>

            <pre className="mt-4 p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
{`┌─────────────────────────────────────────────────────────────────────────────┐
│                    UJIANKU CBT — ARSITEKTUR HYBRID RELASIONAL               │
│  [Browser Siswa / Proktor] ──▶ [ExamService Cache + Debounce Sync]          │
│                                      │                                      │
│                  ┌───────────────────┴───────────────────┐                  │
│                  ▼                                       ▼                  │
│       [LocalStorage Cache]                 [Supabase PostgreSQL + Realtime] │
│   • Bundel Soal (1x Read/Sesi)             • PostgREST API (HTTPS + RLS)    │
│   • Autosave Instan (<5ms)                 • Realtime CDC untuk Proktor     │
└─────────────────────────────────────────────────────────────────────────────┘

RELASI TABEL POSTGRESQL (FOREIGN KEY & CARDINALITY):
┌───────────────────────────┐         ┌───────────────┐        1 : N        ┌────────────────────┐
│       cbt_settings        │         │   cbt_exams   ├────────────────────▶│   cbt_questions    │
│  PK: id ('default')       │         │  PK: id       │  ON DELETE CASCADE  │  FK: exam_id       │
│  Sekolah, Kegiatan, Logo  │         └───────┬───────┘                     └────────────────────┘
└───────────────────────────┘                 │ 1 : N
                                              ▼
                                      ┌───────────────────────┐      N : 1      ┌───────────────┐
                                      │    cbt_submissions    │◀────────────────┤   cbt_users   │
                                      │  PK: id               │                 │  PK: id       │
                                      │  UQ: (exam_id, stu)   │                 │  UQ: nisn_nip │
                                      └───────────────────────┘                 └───────┬───────┘
                                              ▲                                         │
                                              │        1 : N (Log Append-Only)          │
                                              └─────────────[ cbt_cheat_logs ]◀─────────┘`}
            </pre>
          </div>

          {/* Detail Kolom Setiap Tabel Relasional */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {RELATIONAL_SCHEMA_SPECS.map((tbl) => (
              <div
                key={tbl.tableName}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {tbl.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    {tbl.description}
                  </p>

                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-semibold">Kolom</th>
                          <th className="py-2 pr-3 font-semibold">Tipe</th>
                          <th className="py-2 font-semibold">Constraint</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tbl.columns.map((col) => (
                          <tr key={col.name}>
                            <td className="py-1.5 pr-3 font-mono font-semibold text-slate-900">
                              {col.name}
                            </td>
                            <td className="py-1.5 pr-3 font-mono text-blue-700">
                              {col.type}
                            </td>
                            <td className="py-1.5 font-mono text-slate-600">
                              {col.constraint}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 font-mono">
                  Index: {tbl.indexes.join(' · ')}
                </div>
              </div>
            ))}
          </div>

          {/* Skrip SQL Lengkap Siap Eksekusi */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Skrip SQL Migrasi Supabase (supabase/schema.sql)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Salin dan jalankan skrip ini pada menu SQL Editor di dashboard
                  Supabase Anda.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>SQL Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin SQL</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSql}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh .sql</span>
                </button>
              </div>
            </div>

            <pre className="mt-4 p-4 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto max-h-96 leading-relaxed">
              {SUPABASE_SCHEMA_SQL}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 3: PANDUAN SETUP BERTAHAP */}
      {subTab === 'guide' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Panduan Konfigurasi &amp; Koneksi Langsung ke Supabase (Bertahap)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Ikuti urutan 6 langkah berikut untuk menghubungkan UjianKu CBT ke
              database PostgreSQL Supabase Anda.
            </p>
          </div>

          <ol className="space-y-4 text-sm text-slate-700">
            <li className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="font-bold text-slate-900">
                Tahap 1 — Buat Proyek Baru di Supabase
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Masuk ke dashboard Supabase (<code className="font-mono">supabase.com</code>), klik{' '}
                <strong>New Project</strong>, pilih organisasi, isi nama proyek
                (misal <code className="font-mono">ujianku-cbt-sekolah</code>), buat kata sandi database yang kuat, dan pilih region terdekat seperti{' '}
                <strong>Southeast Asia (Singapore)</strong> agar latensi peserta ujian di Indonesia sangat rendah.
              </p>
            </li>

            <li className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="font-bold text-slate-900">
                Tahap 2 — Jalankan Skrip SQL Skema Relasional
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Buka menu <strong>SQL Editor &rarr; New Query</strong> di sidebar kiri Supabase. Salin seluruh skrip dari tab{' '}
                <strong>Cetak Biru &amp; Skema SQL</strong> (atau file{' '}
                <code className="font-mono">supabase/schema.sql</code>), tempel ke editor, lalu klik <strong>Run</strong>. Skrip ini otomatis membuat 6 tabel relasional, indeks performa, kebijakan RLS, serta mengaktifkan publikasi Realtime.
              </p>
            </li>

            <li className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="font-bold text-slate-900">
                Tahap 3 — Ambil Project URL &amp; Anon / Publishable Key
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Masuk ke menu <strong>Project Settings &rarr; API</strong>. Salin nilai{' '}
                <strong>Project URL</strong> (<code className="font-mono">https://xxxx.supabase.co</code>) dan kunci publik{' '}
                <strong>anon / public</strong> (atau <code className="font-mono">sb_publishable_...</code>). Jangan pernah menyalin atau memasukkan{' '}
                <code className="font-mono">service_role</code> key ke frontend.
              </p>
            </li>

            <li className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="font-bold text-slate-900">
                Tahap 4 — Masukkan Kredensial &amp; Uji Koneksi di Admin
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Buka tab <strong>Setting Koneksi API</strong> di halaman ini, tempel Project URL dan Anon Key, centang{' '}
                <em>Aktifkan sinkronisasi otomatis</em>, lalu klik{' '}
                <strong>Simpan &amp; Uji Koneksi</strong>. Pastikan seluruh 6 tabel berstatus <strong>Siap</strong>.
              </p>
            </li>

            <li className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="font-bold text-slate-900">
                Tahap 5 — Migrasi Awal Data Soal &amp; Akun (Push ke Supabase)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Klik tombol <strong>Push Data Lokal &rarr; Supabase</strong> untuk mengunggah daftar siswa, paket ujian aktif, dan seluruh butir soal KaTeX ke database PostgreSQL Supabase Anda secara instan.
              </p>
            </li>

            <li className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="font-bold text-slate-900">
                Tahap 6 — Konfigurasi Produksi (.env) &amp; Deployment
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Agar seluruh perangkat siswa otomatis terhubung ke Supabase tanpa input manual, tambahkan{' '}
                <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> pada file{' '}
                <code className="font-mono">.env</code> atau Environment Variables di Vercel / Cloudflare Pages sebelum menjalankan{' '}
                <code className="font-mono">npm run build</code>.
              </p>
            </li>
          </ol>
        </div>
      )}
    </div>
  );
};
