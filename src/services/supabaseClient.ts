import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { normalizeLoginTheme } from '../utils/loginThemes';
import type {
  CheatLog,
  Exam,
  Question,
  SchoolSettings,
  Submission,
  User,
} from '../types/cbt';

const SUPABASE_SETTINGS_KEY = 'ujianku_supabase_config_v1';

export interface SupabaseConnectionConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
  lastTestedAt?: number;
  lastTestOk?: boolean;
}

export interface SupabaseTableCheck {
  table: string;
  ready: boolean;
  rowCount?: number;
  error?: string;
}

export interface SupabaseTestResult {
  ok: boolean;
  message: string;
  tables: SupabaseTableCheck[];
}

function getEnvSupabaseConfig(): SupabaseConnectionConfig {
  return {
    url: (import.meta.env.VITE_SUPABASE_URL || '').trim(),
    anonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
    enabled: Boolean(
      import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
    ),
  };
}

export function getSupabaseConfigSource(): 'env' | 'local' | 'none' {
  try {
    const raw = localStorage.getItem(SUPABASE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConnectionConfig>;
      if (String(parsed.url || '').trim() && String(parsed.anonKey || '').trim()) {
        return 'local';
      }
    }
  } catch {
    // Abaikan error parse
  }
  const envCfg = getEnvSupabaseConfig();
  if (envCfg.url && envCfg.anonKey) return 'env';
  return 'none';
}

export function getSavedSupabaseConfig(): SupabaseConnectionConfig {
  try {
    const raw = localStorage.getItem(SUPABASE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConnectionConfig>;
      const parsedUrl = String(parsed.url || '').trim();
      const parsedKey = String(parsed.anonKey || '').trim();
      if (parsedUrl && parsedKey) {
        return {
          url: parsedUrl,
          anonKey: parsedKey,
          enabled: Boolean(parsed.enabled),
          lastTestedAt: parsed.lastTestedAt,
          lastTestOk: parsed.lastTestOk,
        };
      }
    }
  } catch {
    // Abaikan error parse
  }
  return getEnvSupabaseConfig();
}

export function validateSupabaseConfigInput(
  url: string,
  anonKey: string
): { valid: boolean; error?: string; cleanUrl: string; cleanKey: string } {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();

  if (!cleanUrl || !cleanKey) {
    return {
      valid: false,
      error: 'Project URL dan Anon / Publishable Key wajib diisi.',
      cleanUrl,
      cleanKey,
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(cleanUrl);
  } catch {
    return {
      valid: false,
      error: 'Format Project URL tidak valid (harus diawali https://).',
      cleanUrl,
      cleanKey,
    };
  }

  if (parsedUrl.protocol !== 'https:') {
    return {
      valid: false,
      error: 'Koneksi Supabase wajib menggunakan protokol HTTPS.',
      cleanUrl,
      cleanKey,
    };
  }

  // Tolak jika pengguna tidak sengaja memasukkan service_role secret key di sisi klien
  if (cleanKey.startsWith('eyJ') && cleanKey.split('.').length === 3) {
    try {
      const payloadJson = atob(
        cleanKey.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
      );
      const payload = JSON.parse(payloadJson) as { role?: string };
      if (payload.role === 'service_role') {
        return {
          valid: false,
          error:
            'Dilarang memasukkan service_role secret key pada pengaturan browser! Gunakan Anon / Publishable Key saja.',
          cleanUrl,
          cleanKey,
        };
      }
    } catch {
      // Abaikan jika bukan JWT standar (misal format sb_publishable_...)
    }
  }

  return { valid: true, cleanUrl, cleanKey };
}

let cachedClient: { key: string; client: SupabaseClient } | null = null;

export function saveSupabaseConfig(config: SupabaseConnectionConfig): void {
  try {
    localStorage.setItem(SUPABASE_SETTINGS_KEY, JSON.stringify(config));
  } catch {
    // Abaikan jika localStorage dibatasi
  }
  cachedClient = null;
}

export function clearSupabaseConfig(): void {
  try {
    localStorage.removeItem(SUPABASE_SETTINGS_KEY);
  } catch {
    // Abaikan jika localStorage dibatasi
  }
  cachedClient = null;
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(encoded: string): string {
  const padded =
    encoded.replace(/-/g, '+').replace(/_/g, '/') +
    '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildSupabaseShareUrl(
  urlOverride?: string,
  keyOverride?: string
): string | null {
  if (typeof window === 'undefined') return null;
  const cfg = getSavedSupabaseConfig();
  const targetUrl = (urlOverride ?? cfg.url).trim();
  const targetKey = (keyOverride ?? cfg.anonKey).trim();
  const validation = validateSupabaseConfigInput(targetUrl, targetKey);
  if (!validation.valid) return null;

  const payload = encodeBase64Url(
    JSON.stringify({ u: validation.cleanUrl, k: validation.cleanKey })
  );
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?sb=${encodeURIComponent(payload)}`;
}

export function bootstrapSupabaseFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const current = new URL(window.location.href);
    const rawSb = current.searchParams.get('sb');
    if (!rawSb) return false;

    const decoded = JSON.parse(decodeBase64Url(rawSb)) as {
      u?: string;
      k?: string;
      url?: string;
      anonKey?: string;
    };
    const validation = validateSupabaseConfigInput(
      String(decoded.u || decoded.url || ''),
      String(decoded.k || decoded.anonKey || '')
    );
    if (!validation.valid) return false;

    saveSupabaseConfig({
      url: validation.cleanUrl,
      anonKey: validation.cleanKey,
      enabled: true,
      lastTestedAt: Date.now(),
      lastTestOk: true,
    });

    current.searchParams.delete('sb');
    const cleanHref = `${current.pathname}${current.search}${current.hash}`;
    window.history.replaceState(null, '', cleanHref || '/');
    return true;
  } catch {
    return false;
  }
}

bootstrapSupabaseFromUrl();

export function isSupabaseActive(): boolean {
  const cfg = getSavedSupabaseConfig();
  return Boolean(cfg.enabled && cfg.url && cfg.anonKey);
}

export function getSupabaseClient(
  overrideConfig?: { url: string; anonKey: string }
): SupabaseClient | null {
  const cfg = overrideConfig || getSavedSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  if (!overrideConfig && !isSupabaseActive()) return null;

  const cacheKey = `${cfg.url}::${cfg.anonKey.slice(0, 12)}`;
  if (cachedClient && cachedClient.key === cacheKey) {
    return cachedClient.client;
  }

  const client = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  cachedClient = { key: cacheKey, client };
  return client;
}

const REQUIRED_TABLES = [
  'cbt_settings',
  'cbt_users',
  'cbt_exams',
  'cbt_questions',
  'cbt_submissions',
  'cbt_cheat_logs',
] as const;

export async function testSupabaseConnection(
  url: string,
  anonKey: string
): Promise<SupabaseTestResult> {
  const validation = validateSupabaseConfigInput(url, anonKey);
  if (!validation.valid) {
    return {
      ok: false,
      message: validation.error || 'Konfigurasi tidak valid.',
      tables: REQUIRED_TABLES.map((t) => ({ table: t, ready: false })),
    };
  }

  const client = getSupabaseClient({
    url: validation.cleanUrl,
    anonKey: validation.cleanKey,
  });

  if (!client) {
    return {
      ok: false,
      message: 'Gagal menginisialisasi klien Supabase.',
      tables: REQUIRED_TABLES.map((t) => ({ table: t, ready: false })),
    };
  }

  const tables: SupabaseTableCheck[] = [];
  for (const table of REQUIRED_TABLES) {
    try {
      const { count, error } = await client
        .from(table)
        .select('id', { count: 'exact', head: true });
      if (error) {
        tables.push({
          table,
          ready: false,
          error: error.message,
        });
      } else {
        tables.push({
          table,
          ready: true,
          rowCount: count ?? 0,
        });
      }
    } catch (err) {
      tables.push({
        table,
        ready: false,
        error: err instanceof Error ? err.message : 'Network error',
      });
    }
  }

  const allReady = tables.every((t) => t.ready);
  const readyCount = tables.filter((t) => t.ready).length;

  return {
    ok: allReady,
    message: allReady
      ? 'Koneksi ke Supabase berhasil dan seluruh 6 tabel relasional CBT siap digunakan.'
      : readyCount > 0
        ? `Terhubung ke Supabase, namun baru ${readyCount}/${REQUIRED_TABLES.length} tabel yang ditemukan. Jalankan SQL Skema pada SQL Editor.`
        : `Tidak dapat mengakses tabel CBT (${tables[0]?.error || 'Periksa URL, Anon Key, atau jalankan schema.sql'}).`,
    tables,
  };
}

// Mapper Model Aplikasi <-> Kolom PostgreSQL Snake Case
export function mapUserToRow(u: User) {
  return {
    id: u.id,
    nisn_or_nip: u.nisnOrNip,
    nama: u.nama,
    kelas: u.kelas,
    password_hash: u.password,
    role: u.role,
    school_name: u.schoolName,
    exam_id: u.examId || null,
  };
}

export function mapUserToLegacyRow(u: User) {
  return {
    id: u.id,
    nisn_or_nip: u.nisnOrNip,
    nama: u.nama,
    kelas: u.kelas,
    password_hash: u.password,
    role: u.role,
    school_name: u.schoolName,
  };
}

export function mapRowToUser(row: Record<string, unknown>): User {
  const rawRole = String(row.role || '').trim().toLowerCase();
  const role: User['role'] =
    rawRole === 'admin' ? 'admin' : rawRole === 'guru' ? 'guru' : 'student';
  return {
    id: String(row.id),
    nisnOrNip: String(row.nisn_or_nip),
    nama: String(row.nama),
    kelas: String(row.kelas || ''),
    password: String(row.password_hash || ''),
    role,
    schoolName: String(row.school_name || ''),
    examId: row.exam_id ? String(row.exam_id) : undefined,
  };
}

export function mapExamToRow(e: Exam) {
  const cleanToken = (e.token || 'EXM000')
    .trim()
    .toUpperCase()
    .slice(0, 6)
    .padEnd(6, 'X');
  return {
    id: e.id,
    title: e.title,
    subject: e.subject,
    class_level: e.classLevel || '',
    school_name: e.schoolName || '',
    duration_minutes: Math.min(360, Math.max(5, Math.round(Number(e.durationMinutes) || 90))),
    kkm: Math.min(100, Math.max(0, Number(e.kkm ?? 75))),
    token: cleanToken,
    token_updated_at: Math.round(Number(e.tokenUpdatedAt) || Date.now()),
    is_active: Boolean(e.isActive),
    shuffle_questions: Boolean(e.shuffleQuestions),
    shuffle_options: Boolean(e.shuffleOptions),
    show_score_after_submit: Boolean(e.showScoreAfterSubmit),
    anti_cheat_policy:
      e.antiCheatPolicy === 'log_only' ? 'log_only' : 'strict_auto_submit',
    max_violations: Math.min(20, Math.max(1, Math.round(Number(e.maxViolations) || 3))),
    created_at: Math.round(Number(e.createdAt) || Date.now()),
  };
}

export function mapRowToExam(row: Record<string, unknown>): Exam {
  return {
    id: String(row.id),
    title: String(row.title),
    subject: String(row.subject),
    classLevel: String(row.class_level || ''),
    schoolName: String(row.school_name || ''),
    durationMinutes: Number(row.duration_minutes || 90),
    kkm: Number(row.kkm ?? 75),
    token: String(row.token || ''),
    tokenUpdatedAt: Number(row.token_updated_at || Date.now()),
    isActive: Boolean(row.is_active),
    shuffleQuestions: Boolean(row.shuffle_questions),
    shuffleOptions: Boolean(row.shuffle_options),
    showScoreAfterSubmit: Boolean(row.show_score_after_submit),
    antiCheatPolicy:
      row.anti_cheat_policy === 'log_only' ? 'log_only' : 'strict_auto_submit',
    maxViolations: Number(row.max_violations ?? 3),
    createdAt: Number(row.created_at || Date.now()),
  };
}

export function mapQuestionToRow(q: Question) {
  return {
    id: q.id,
    exam_id: q.examId,
    order_index: Math.max(1, Math.round(Number(q.orderIndex) || 1)),
    type: q.type,
    prompt: q.prompt || '',
    image_url: q.imageUrl || null,
    options: Array.isArray(q.options) ? q.options : [],
    correct_answer: q.correctAnswer ?? '',
    points: Math.max(1, Number(q.points) || 10),
    explanation: q.explanation || null,
  };
}

export function mapRowToQuestion(row: Record<string, unknown>): Question {
  return {
    id: String(row.id),
    examId: String(row.exam_id),
    orderIndex: Number(row.order_index || 1),
    type: (row.type as Question['type']) || 'pg',
    prompt: String(row.prompt || ''),
    imageUrl: row.image_url ? String(row.image_url) : undefined,
    options: Array.isArray(row.options) ? (row.options as Question['options']) : [],
    correctAnswer: (row.correct_answer as Question['correctAnswer']) ?? 'A',
    points: Number(row.points ?? 10),
    explanation: row.explanation ? String(row.explanation) : undefined,
  };
}

export function mapSubmissionToRow(s: Submission) {
  return {
    id: s.id,
    exam_id: s.examId,
    student_id: s.studentId,
    student_name: s.studentName,
    nisn: s.nisn,
    kelas: s.kelas || '',
    status: s.status,
    started_at: s.startedAt !== null && s.startedAt !== undefined ? Math.round(Number(s.startedAt)) : null,
    last_sync_at: s.lastSyncAt !== null && s.lastSyncAt !== undefined ? Math.round(Number(s.lastSyncAt)) : null,
    submitted_at: s.submittedAt !== null && s.submittedAt !== undefined ? Math.round(Number(s.submittedAt)) : null,
    answers: s.answers || {},
    doubtful_ids: Array.isArray(s.doubtfulIds) ? s.doubtfulIds : [],
    violation_count: Math.max(0, Math.round(Number(s.violationCount) || 0)),
    score: s.score,
    max_possible_score: Number(s.maxPossibleScore ?? 100),
    essay_manual_scores: s.essayManualScores || {},
    device_session_id: s.deviceSessionId || '',
    question_order: Array.isArray(s.questionOrder) ? s.questionOrder : [],
    option_orders: s.optionOrders || {},
  };
}

export function mapRowToSubmission(row: Record<string, unknown>): Submission {
  return {
    id: String(row.id),
    examId: String(row.exam_id),
    studentId: String(row.student_id),
    studentName: String(row.student_name),
    nisn: String(row.nisn),
    kelas: String(row.kelas || ''),
    status: (row.status as Submission['status']) || 'not_started',
    startedAt: row.started_at ? Number(row.started_at) : null,
    lastSyncAt: row.last_sync_at ? Number(row.last_sync_at) : null,
    submittedAt: row.submitted_at ? Number(row.submitted_at) : null,
    answers: (row.answers as Submission['answers']) || {},
    doubtfulIds: Array.isArray(row.doubtful_ids)
      ? (row.doubtful_ids as string[])
      : [],
    violationCount: Number(row.violation_count ?? 0),
    score: row.score !== null && row.score !== undefined ? Number(row.score) : null,
    maxPossibleScore: Number(row.max_possible_score ?? 100),
    essayManualScores:
      (row.essay_manual_scores as Record<string, number>) || {},
    deviceSessionId: String(row.device_session_id || ''),
    questionOrder: Array.isArray(row.question_order)
      ? (row.question_order as string[])
      : [],
    optionOrders: (row.option_orders as Record<string, string[]>) || {},
  };
}

export function mapCheatLogToRow(l: CheatLog) {
  return {
    id: l.id,
    exam_id: l.examId,
    student_id: l.studentId,
    student_name: l.studentName,
    nisn: l.nisn,
    kelas: l.kelas || '',
    type: l.type,
    detail: l.detail || '',
    timestamp: Math.round(Number(l.timestamp) || Date.now()),
  };
}

export function mapRowToCheatLog(row: Record<string, unknown>): CheatLog {
  return {
    id: String(row.id),
    examId: String(row.exam_id),
    studentId: String(row.student_id),
    studentName: String(row.student_name),
    nisn: String(row.nisn),
    kelas: String(row.kelas || ''),
    type: (row.type as CheatLog['type']) || 'tab_switch',
    detail: String(row.detail || ''),
    timestamp: Number(row.timestamp || Date.now()),
  };
}

export function mapSchoolSettingsToRow(s: SchoolSettings) {
  return {
    id: s.id,
    school_name: s.schoolName,
    event_name: s.eventName,
    academic_year: s.academicYear,
    logo_url: s.logoUrl || '',
    login_theme: normalizeLoginTheme(s.loginTheme),
    updated_at_ms: Math.round(Number(s.updatedAt) || Date.now()),
  };
}

export function mapSchoolSettingsToLegacyRow(s: SchoolSettings) {
  return {
    id: s.id,
    school_name: s.schoolName,
    event_name: s.eventName,
    academic_year: s.academicYear,
    logo_url: s.logoUrl || '',
    updated_at_ms: Math.round(Number(s.updatedAt) || Date.now()),
  };
}

export function mapRowToSchoolSettings(
  row: Record<string, unknown>,
  fallbackTheme?: SchoolSettings['loginTheme']
): SchoolSettings {
  const hasTheme =
    typeof row.login_theme === 'string' && row.login_theme.trim().length > 0;
  return {
    id: String(row.id || 'default'),
    schoolName: String(row.school_name || ''),
    eventName: String(row.event_name || ''),
    academicYear: String(row.academic_year || ''),
    logoUrl: String(row.logo_url || ''),
    loginTheme: hasTheme
      ? normalizeLoginTheme(row.login_theme)
      : normalizeLoginTheme(fallbackTheme),
    updatedAt: Number(row.updated_at_ms || Date.now()),
  };
}
