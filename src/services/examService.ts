import {
  collection,
  doc,
  getDocs,
  setDoc,
  writeBatch,
  query,
} from 'firebase/firestore';
import { firestoreDb, isFirebaseConfigured } from './firebaseConfig';
import {
  getSupabaseClient,
  mapCheatLogToRow,
  mapExamToRow,
  mapQuestionToRow,
  mapRowToCheatLog,
  mapRowToExam,
  mapRowToQuestion,
  mapRowToSchoolSettings,
  mapRowToSubmission,
  mapRowToUser,
  mapSchoolSettingsToLegacyRow,
  mapSchoolSettingsToRow,
  mapSubmissionToRow,
  mapUserToLegacyRow,
  mapUserToRow,
} from './supabaseClient';
import { matchesTeacherClass } from '../utils/roleAccess';
import type {
  CheatEventType,
  CheatLog,
  Exam,
  ItemAnalysisRow,
  Question,
  SchoolSettings,
  StudentAnswerValue,
  Submission,
  User,
} from '../types/cbt';

const STORAGE_KEY = 'ujianku_cbt_store_v1';
const EXAM_BUNDLE_PREFIX = 'ujianku_exam_bundle_';
const CHANNEL_NAME = 'ujianku_cbt_realtime_channel';

interface CbtStoreState {
  settings: SchoolSettings;
  users: User[];
  exams: Exam[];
  questions: Question[];
  submissions: Submission[];
  cheatLogs: CheatLog[];
}

const DEFAULT_SCHOOL = 'SMAN 1 Nusantara · MAN Unggulan';

const INITIAL_SETTINGS: SchoolSettings = {
  id: 'default',
  schoolName: DEFAULT_SCHOOL,
  eventName: 'Penilaian Akhir Semester (PAS) Berbasis Komputer',
  academicYear: '2026 / 2027',
  logoUrl: '',
  loginTheme: 'academic_blue',
  updatedAt: Date.now(),
};

const INITIAL_USERS: User[] = [
  {
    id: 'admin_1',
    nisnOrNip: 'PROKTOR01',
    nama: 'Budi Santoso, S.Pd.',
    kelas: 'Proktor Utama (Semua Kelas)',
    password: 'admin123',
    role: 'admin',
    schoolName: DEFAULT_SCHOOL,
  },
  {
    id: 'guru_1',
    nisnOrNip: 'GURU01',
    nama: 'Ratna Sari, M.Pd.',
    kelas: 'XII IPA 1',
    password: 'guru123',
    role: 'guru',
    schoolName: DEFAULT_SCHOOL,
  },
  {
    id: 'stu_1',
    nisnOrNip: '0084129001',
    nama: 'Aulia Rahmawati',
    kelas: 'XII IPA 1',
    password: '123456',
    role: 'student',
    schoolName: DEFAULT_SCHOOL,
    examId: 'exam_uas_ipa_2026',
  },
  {
    id: 'stu_2',
    nisnOrNip: '0084129002',
    nama: 'Muhammad Rizky Pratama',
    kelas: 'XII IPA 1',
    password: '123456',
    role: 'student',
    schoolName: DEFAULT_SCHOOL,
    examId: 'exam_uas_ipa_2026',
  },
  {
    id: 'stu_3',
    nisnOrNip: '0084129003',
    nama: 'Siti Nurhaliza Putri',
    kelas: 'XII IPA 2',
    password: '123456',
    role: 'student',
    schoolName: DEFAULT_SCHOOL,
    examId: 'exam_uas_ipa_2026',
  },
  {
    id: 'stu_4',
    nisnOrNip: '0084129004',
    nama: 'Dimas Aditya Wijaya',
    kelas: 'XII IPA 2',
    password: '123456',
    role: 'student',
    schoolName: DEFAULT_SCHOOL,
    examId: 'exam_uas_ipa_2026',
  },
  {
    id: 'stu_5',
    nisnOrNip: '0084129005',
    nama: 'Nadia Khairunnisa',
    kelas: 'XII IPA 3',
    password: '123456',
    role: 'student',
    schoolName: DEFAULT_SCHOOL,
    examId: 'exam_uas_ipa_2026',
  },
];

const INITIAL_EXAMS: Exam[] = [
  {
    id: 'exam_uas_ipa_2026',
    title: 'Penilaian Akhir Semester — Sains & Matematika Terpadu',
    subject: 'Matematika, Fisika & Kimia',
    classLevel: 'XII IPA',
    schoolName: DEFAULT_SCHOOL,
    durationMinutes: 90,
    kkm: 75,
    token: 'EXM924',
    tokenUpdatedAt: Date.now(),
    isActive: true,
    shuffleQuestions: true,
    shuffleOptions: true,
    showScoreAfterSubmit: true,
    antiCheatPolicy: 'strict_auto_submit',
    maxViolations: 3,
    createdAt: Date.now() - 86400000,
  },
];

const INITIAL_QUESTIONS: Question[] = [
  {
    id: 'q_1',
    examId: 'exam_uas_ipa_2026',
    orderIndex: 1,
    type: 'pg',
    prompt:
      'Diketahui fungsi $f(x) = 2x^3 - 3x^2 - 12x + 7$. Nilai maksimum fungsi $f(x)$ pada interval $-2 \\le x \\le 3$ adalah ...',
    options: [
      { id: 'A', text: '$14$' },
      { id: 'B', text: '$18$' },
      { id: 'C', text: '$20$' },
      { id: 'D', text: '$24$' },
      { id: 'E', text: '$27$' },
    ],
    correctAnswer: 'A',
    points: 12,
  },
  {
    id: 'q_2',
    examId: 'exam_uas_ipa_2026',
    orderIndex: 2,
    type: 'pg',
    prompt:
      'Hasil dari integral tentu berikut adalah: $$\\int_{0}^{2} (3x^2 + 2x - 1)\\,dx$$',
    options: [
      { id: 'A', text: '$8$' },
      { id: 'B', text: '$10$' },
      { id: 'C', text: '$12$' },
      { id: 'D', text: '$14$' },
      { id: 'E', text: '$16$' },
    ],
    correctAnswer: 'B',
    points: 12,
  },
  {
    id: 'q_3',
    examId: 'exam_uas_ipa_2026',
    orderIndex: 3,
    type: 'pg',
    prompt:
      'Jika matriks $A = \\begin{pmatrix} 2 & 1 \\\\ 5 & 3 \\end{pmatrix}$, maka invers dari matriks $A$ ($A^{-1}$) adalah ...',
    options: [
      { id: 'A', text: '$\\begin{pmatrix} 3 & -1 \\\\ -5 & 2 \\end{pmatrix}$' },
      { id: 'B', text: '$\\begin{pmatrix} 3 & 1 \\\\ 5 & 2 \\end{pmatrix}$' },
      { id: 'C', text: '$\\begin{pmatrix} -3 & 1 \\\\ 5 & -2 \\end{pmatrix}$' },
      { id: 'D', text: '$\\begin{pmatrix} 2 & -1 \\\\ -5 & 3 \\end{pmatrix}$' },
      { id: 'E', text: '$\\begin{pmatrix} 1 & -5 \\\\ -1 & 2 \\end{pmatrix}$' },
    ],
    correctAnswer: 'A',
    points: 12,
  },
  {
    id: 'q_4',
    examId: 'exam_uas_ipa_2026',
    orderIndex: 4,
    type: 'pg_kompleks',
    prompt:
      'Perhatikan reaksi kesetimbangan kimia berikut: $$\\text{N}_2(g) + 3\\text{H}_2(g) \\rightleftharpoons 2\\text{NH}_3(g) \\quad \\Delta H = -92\\text{ kJ}$$ Manakah pernyataan yang **benar** apabila dilakukan perlakuan terhadap sistem? *(Pilih lebih dari satu jawaban)*',
    options: [
      { id: 'A', text: 'Menurunkan suhu akan menggeser kesetimbangan ke arah $\\text{NH}_3$' },
      { id: 'B', text: 'Memperbesar tekanan menggeser kesetimbangan ke arah reaktan' },
      { id: 'C', text: 'Penambahan gas $\\text{N}_2$ meningkatkan produksi $\\text{NH}_3$' },
      { id: 'D', text: 'Penambahan katalis besi memperbesar nilai tetapan kesetimbangan $K_c$' },
    ],
    correctAnswer: ['A', 'C'],
    points: 16,
  },
  {
    id: 'q_5',
    examId: 'exam_uas_ipa_2026',
    orderIndex: 5,
    type: 'pg',
    prompt:
      'Sebuah benda bermassa $m = 4\\text{ kg}$ ditarik dengan gaya mendatar $F = 20\\text{ N}$ di atas lantai kasar dengan koefisien gesek kinetis $\\mu_k = 0{,}2$ ($g = 10\\text{ m/s}^2$). Percepatan benda adalah ...',
    options: [
      { id: 'A', text: '$2{,}0\\text{ m/s}^2$' },
      { id: 'B', text: '$3{,}0\\text{ m/s}^2$' },
      { id: 'C', text: '$4{,}0\\text{ m/s}^2$' },
      { id: 'D', text: '$5{,}0\\text{ m/s}^2$' },
      { id: 'E', text: '$6{,}0\\text{ m/s}^2$' },
    ],
    correctAnswer: 'B',
    points: 12,
  },
  {
    id: 'q_6',
    examId: 'exam_uas_ipa_2026',
    orderIndex: 6,
    type: 'benar_salah',
    prompt:
      'Pada rangkaian listrik seri RLC saat terjadi kondisi resonansi, besar reaktansi induktif sama dengan reaktansi kapasitif ($X_L = X_C$), sehingga impedansi total rangkaian mencapai nilai minimumnya ($Z = R$).',
    options: [
      { id: 'BENAR', text: 'Benar' },
      { id: 'SALAH', text: 'Salah' },
    ],
    correctAnswer: 'BENAR',
    points: 12,
  },
  {
    id: 'q_7',
    examId: 'exam_uas_ipa_2026',
    orderIndex: 7,
    type: 'pg',
    prompt:
      'Nilai dari $\\lim_{x \\to 0} \\frac{\\sin(4x)}{2x \\cdot \\cos(x)}$ adalah ...',
    options: [
      { id: 'A', text: '$1$' },
      { id: 'B', text: '$2$' },
      { id: 'C', text: '$4$' },
      { id: 'D', text: '$\\frac{1}{2}$' },
      { id: 'E', text: '$0$' },
    ],
    correctAnswer: 'B',
    points: 12,
  },
  {
    id: 'q_8',
    examId: 'exam_uas_ipa_2026',
    orderIndex: 8,
    type: 'esai',
    prompt:
      'Tuliskan nama hukum termodinamika yang menyatakan bahwa entropi suatu sistem terisolasi selalu cenderung meningkat pada setiap proses spontan (cukup tulis angka/nama singkat, misal: Hukum II Termodinamika):',
    options: [],
    correctAnswer: 'hukum ii termodinamika, hukum 2 termodinamika, kedua',
    points: 12,
  },
];

const INITIAL_SUBMISSIONS: Submission[] = [
  {
    id: 'exam_uas_ipa_2026_stu_2',
    examId: 'exam_uas_ipa_2026',
    studentId: 'stu_2',
    studentName: 'Muhammad Rizky Pratama',
    nisn: '0084129002',
    kelas: 'XII IPA 1',
    status: 'submitted',
    startedAt: Date.now() - 3600000,
    lastSyncAt: Date.now() - 1200000,
    submittedAt: Date.now() - 1200000,
    answers: {
      q_1: 'A',
      q_2: 'B',
      q_3: 'A',
      q_4: ['A', 'C'],
      q_5: 'B',
      q_6: 'BENAR',
      q_7: 'B',
      q_8: 'Hukum II Termodinamika',
    },
    doubtfulIds: [],
    violationCount: 0,
    score: 100,
    maxPossibleScore: 100,
    essayManualScores: {},
    deviceSessionId: 'dev_demo_stu_2',
    questionOrder: ['q_1', 'q_2', 'q_3', 'q_4', 'q_5', 'q_6', 'q_7', 'q_8'],
    optionOrders: {},
  },
  {
    id: 'exam_uas_ipa_2026_stu_3',
    examId: 'exam_uas_ipa_2026',
    studentId: 'stu_3',
    studentName: 'Siti Nurhaliza Putri',
    nisn: '0084129003',
    kelas: 'XII IPA 2',
    status: 'in_progress',
    startedAt: Date.now() - 900000,
    lastSyncAt: Date.now() - 15000,
    submittedAt: null,
    answers: {
      q_1: 'A',
      q_2: 'C',
      q_3: 'A',
      q_5: 'B',
    },
    doubtfulIds: ['q_2'],
    violationCount: 1,
    score: null,
    maxPossibleScore: 100,
    essayManualScores: {},
    deviceSessionId: 'dev_demo_stu_3',
    questionOrder: ['q_1', 'q_2', 'q_3', 'q_4', 'q_5', 'q_6', 'q_7', 'q_8'],
    optionOrders: {},
  },
  {
    id: 'exam_uas_ipa_2026_stu_4',
    examId: 'exam_uas_ipa_2026',
    studentId: 'stu_4',
    studentName: 'Dimas Aditya Wijaya',
    nisn: '0084129004',
    kelas: 'XII IPA 2',
    status: 'submitted',
    startedAt: Date.now() - 4200000,
    lastSyncAt: Date.now() - 1800000,
    submittedAt: Date.now() - 1800000,
    answers: {
      q_1: 'B',
      q_2: 'B',
      q_3: 'A',
      q_4: ['A'],
      q_5: 'C',
      q_6: 'BENAR',
      q_7: 'B',
      q_8: 'Hukum 2 Termodinamika',
    },
    doubtfulIds: [],
    violationCount: 2,
    score: 68,
    maxPossibleScore: 100,
    essayManualScores: {},
    deviceSessionId: 'dev_demo_stu_4',
    questionOrder: ['q_1', 'q_2', 'q_3', 'q_4', 'q_5', 'q_6', 'q_7', 'q_8'],
    optionOrders: {},
  },
];

const INITIAL_CHEAT_LOGS: CheatLog[] = [
  {
    id: 'log_seed_1',
    examId: 'exam_uas_ipa_2026',
    studentId: 'stu_3',
    studentName: 'Siti Nurhaliza Putri',
    nisn: '0084129003',
    kelas: 'XII IPA 2',
    type: 'tab_switch',
    detail: 'Peserta berpindah tab atau meminimalkan jendela ujian.',
    timestamp: Date.now() - 320000,
  },
  {
    id: 'log_seed_2',
    examId: 'exam_uas_ipa_2026',
    studentId: 'stu_4',
    studentName: 'Dimas Aditya Wijaya',
    nisn: '0084129004',
    kelas: 'XII IPA 2',
    type: 'fullscreen_exit',
    detail: 'Peserta keluar dari mode layar penuh saat mengerjakan soal.',
    timestamp: Date.now() - 2400000,
  },
];

let memoryStore: CbtStoreState | null = null;
let lastStorageError: string | null = null;

function ensureAdminInUsers(users: User[]): { users: User[]; restored: boolean } {
  if (users.some((u) => u.role === 'admin')) {
    return { users, restored: false };
  }
  const defaultAdmin = INITIAL_USERS.find((u) => u.role === 'admin');
  if (!defaultAdmin) return { users, restored: false };
  return { users: [{ ...defaultAdmin }, ...users], restored: true };
}

function getInitialStore(): CbtStoreState {
  if (memoryStore) {
    return memoryStore;
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CbtStoreState>;
      if (parsed.exams && parsed.questions && parsed.users) {
        const adminCheck = ensureAdminInUsers(parsed.users);
        const hydrated: CbtStoreState = {
          settings: parsed.settings || INITIAL_SETTINGS,
          users: adminCheck.users,
          exams: parsed.exams,
          questions: parsed.questions,
          submissions: parsed.submissions || [],
          cheatLogs: parsed.cheatLogs || [],
        };
        memoryStore = hydrated;
        if (adminCheck.restored) {
          saveStore(hydrated);
        }
        return hydrated;
      }
    }
  } catch {
    // Abaikan error parse dan gunakan seed default
  }

  const initial: CbtStoreState = {
    settings: INITIAL_SETTINGS,
    users: INITIAL_USERS,
    exams: INITIAL_EXAMS,
    questions: INITIAL_QUESTIONS,
    submissions: INITIAL_SUBMISSIONS,
    cheatLogs: INITIAL_CHEAT_LOGS,
  };
  saveStore(initial);
  return initial;
}

function broadcastUpdate(): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: 'CBT_STORE_UPDATED', ts: Date.now() });
      ch.close();
    }
  } catch {
    // BroadcastChannel opsional
  }
}

function saveStore(state: CbtStoreState): void {
  memoryStore = state;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    lastStorageError = null;
  } catch (err) {
    lastStorageError =
      err instanceof Error
        ? err.message
        : 'Penyimpanan browser penuh atau dibatasi.';
  }
  broadcastUpdate();
}

async function upsertSettingsToSupabase(
  sb: NonNullable<ReturnType<typeof getSupabaseClient>>,
  settings: SchoolSettings
): Promise<{ error: { message: string } | null }> {
  const res = await sb
    .from('cbt_settings')
    .upsert(mapSchoolSettingsToRow(settings));

  if (
    res.error &&
    res.error.message.toLowerCase().includes('login_theme')
  ) {
    // Fallback kompatibilitas jika tabel cbt_settings Supabase belum menambahkan kolom login_theme
    return sb
      .from('cbt_settings')
      .upsert(mapSchoolSettingsToLegacyRow(settings));
  }

  return res;
}

function formatSupabaseError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object') {
    const obj = err as {
      message?: unknown;
      details?: unknown;
      hint?: unknown;
      code?: unknown;
    };
    const parts = [obj.message, obj.details, obj.hint].filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0
    );
    if (parts.length > 0) {
      return obj.code
        ? `[${String(obj.code)}] ${parts.join(' — ')}`
        : parts.join(' — ');
    }
  }
  return String(err || 'Kesalahan tidak diketahui.');
}

async function upsertInChunks(
  sb: NonNullable<ReturnType<typeof getSupabaseClient>>,
  table: string,
  rows: Record<string, unknown>[],
  chunkSize = 25
): Promise<{ error: { message: string; code?: string; details?: string; hint?: string } | null }> {
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    const res = await sb.from(table).upsert(slice);
    if (res.error) {
      return { error: res.error };
    }
  }
  return { error: null };
}

/**
 * Menghasilkan urutan deterministik berdasarkan seed studentId + examId
 * sehingga urutan acak tetap konsisten bila browser siswa di-refresh.
 */
function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let i = arr.length - 1; i > 0; i--) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = Math.abs(hash) % (i + 1);
    const temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
  }
  return arr;
}

export function generateRandomToken(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Menghitung nilai otomatis untuk seluruh tipe soal (PG, PG Kompleks, Benar/Salah, Esai kata kunci + skor manual guru).
 */
export function evaluateSubmissionScore(
  questions: Question[],
  answers: Record<string, StudentAnswerValue>,
  essayManualScores: Record<string, number> = {}
): { score: number; maxPossibleScore: number } {
  if (questions.length === 0) return { score: 0, maxPossibleScore: 0 };

  let earned = 0;
  let totalPoints = 0;

  for (const q of questions) {
    const pts = q.points || 10;
    totalPoints += pts;
    const ans = answers[q.id];

    if (q.type === 'esai') {
      if (typeof essayManualScores[q.id] === 'number') {
        earned += Math.min(pts, Math.max(0, essayManualScores[q.id]));
      } else if (typeof ans === 'string' && ans.trim().length > 0) {
        const keywords = String(q.correctAnswer || '')
          .split(',')
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean);
        const studentText = ans.trim().toLowerCase();
        const matched = keywords.some((kw) => studentText.includes(kw));
        if (matched) earned += pts;
      }
      continue;
    }

    if (!ans) continue;

    if (q.type === 'pg' || q.type === 'benar_salah') {
      if (String(ans).toUpperCase() === String(q.correctAnswer).toUpperCase()) {
        earned += pts;
      }
    } else if (q.type === 'pg_kompleks') {
      const expected = Array.isArray(q.correctAnswer)
        ? q.correctAnswer.map((s) => s.toUpperCase()).sort()
        : [];
      const actual = Array.isArray(ans)
        ? ans.map((s) => s.toUpperCase()).sort()
        : [];

      if (expected.length > 0) {
        const exactMatch =
          expected.length === actual.length &&
          expected.every((val, idx) => val === actual[idx]);
        if (exactMatch) {
          earned += pts;
        } else {
          // Penilaian proporsional untuk PG Kompleks jika tidak ada opsi salah dipilih
          const wrongPicks = actual.filter((a) => !expected.includes(a)).length;
          const correctPicks = actual.filter((a) => expected.includes(a)).length;
          if (wrongPicks === 0 && correctPicks > 0) {
            earned += (pts * correctPicks) / expected.length;
          }
        }
      }
    } else if (q.type === 'menjodohkan') {
      const expected = Array.isArray(q.correctAnswer)
        ? q.correctAnswer.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
        : [];
      const actualSet = new Set(
        Array.isArray(ans)
          ? ans.map((s) => String(s).trim().toUpperCase()).filter(Boolean)
          : []
      );
      if (expected.length > 0) {
        const matchedCount = expected.filter((pair) => actualSet.has(pair)).length;
        if (matchedCount === expected.length) {
          earned += pts;
        } else if (matchedCount > 0) {
          earned += (pts * matchedCount) / expected.length;
        }
      }
    }
  }

  const normalizedScore = totalPoints > 0 ? Math.round((earned / totalPoints) * 1000) / 10 : 0;
  return { score: normalizedScore, maxPossibleScore: 100 };
}

export function calculateItemAnalysis(
  questions: Question[],
  submissions: Submission[]
): ItemAnalysisRow[] {
  const completed = submissions.filter(
    (s) => s.status === 'submitted' || s.status === 'force_submitted'
  );

  return questions
    .slice()
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((q, idx) => {
      let attempts = 0;
      let correctCount = 0;

      for (const sub of completed) {
        const ans = sub.answers[q.id];
        if (ans !== undefined && ans !== '' && (!Array.isArray(ans) || ans.length > 0)) {
          attempts++;
        }
        const singleEval = evaluateSubmissionScore([q], sub.answers, sub.essayManualScores);
        if (singleEval.score >= 99.5) {
          correctCount++;
        }
      }

      const rate = completed.length > 0 ? correctCount / completed.length : 0;
      const difficultyLabel: ItemAnalysisRow['difficultyLabel'] =
        rate >= 0.7 ? 'Mudah' : rate >= 0.35 ? 'Sedang' : 'Sukar';

      const cleanPreview = q.prompt.replace(/\$\$?[\s\S]*?\$\$?/g, '[Rumus]').slice(0, 72);

      return {
        questionId: q.id,
        number: idx + 1,
        type: q.type,
        promptPreview: cleanPreview + (q.prompt.length > 72 ? '...' : ''),
        totalAttempts: attempts,
        correctCount,
        correctRate: rate,
        difficultyLabel,
      };
    });
}

class ExamService {
  private getStore(): CbtStoreState {
    return getInitialStore();
  }

  public subscribeStoreChanges(callback: () => void): () => void {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) callback();
    };
    window.addEventListener('storage', onStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = () => callback();
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      if (channel) channel.close();
    };
  }

  public getStorageWarning(): string | null {
    return lastStorageError;
  }

  public getSchoolSettings(): SchoolSettings {
    const raw = this.getStore().settings || INITIAL_SETTINGS;
    return {
      ...INITIAL_SETTINGS,
      ...raw,
      loginTheme: raw.loginTheme || 'academic_blue',
    };
  }

  public updateSchoolSettings(
    partial: Partial<Omit<SchoolSettings, 'id' | 'updatedAt'>>
  ): SchoolSettings {
    const store = this.getStore();
    const updated: SchoolSettings = {
      ...(store.settings || INITIAL_SETTINGS),
      ...partial,
      id: 'default',
      updatedAt: Date.now(),
    };
    store.settings = updated;

    // Sinkronkan nama sekolah ke seluruh user & exam jika berubah
    if (partial.schoolName) {
      store.users = store.users.map((u) => ({
        ...u,
        schoolName: partial.schoolName || u.schoolName,
      }));
      store.exams = store.exams.map((ex) => ({
        ...ex,
        schoolName: partial.schoolName || ex.schoolName,
      }));
    }

    saveStore(store);

    const sb = getSupabaseClient();
    if (sb) {
      void upsertSettingsToSupabase(sb, updated);
      if (partial.schoolName) {
        if (store.users.length > 0) {
          void sb
            .from('cbt_users')
            .upsert(store.users.map(mapUserToRow))
            .then(() => {}, () => {});
        }
        if (store.exams.length > 0) {
          void sb
            .from('cbt_exams')
            .upsert(store.exams.map(mapExamToRow))
            .then(() => {}, () => {});
        }
      }
    }

    return updated;
  }

  public updateAdminAccount(
    adminId: string,
    payload: { nama: string; nisnOrNip: string; password?: string }
  ): User | null {
    const store = this.getStore();
    const target = store.users.find(
      (u) => u.id === adminId && u.role === 'admin'
    );
    if (!target) return null;

    target.nama = payload.nama.trim() || target.nama;
    target.nisnOrNip = payload.nisnOrNip.trim() || target.nisnOrNip;
    if (payload.password && payload.password.trim().length > 0) {
      target.password = payload.password.trim();
    }
    saveStore(store);

    const sb = getSupabaseClient();
    if (sb) {
      void sb
        .from('cbt_users')
        .upsert(mapUserToRow(target))
        .then(() => {}, () => {});
    }

    return { ...target };
  }

  public getGuruUsers(): User[] {
    return this.getStore().users.filter((u) => u.role === 'guru');
  }

  public saveGuruUser(payload: {
    id?: string;
    nama: string;
    nisnOrNip: string;
    kelas: string;
    password?: string;
  }): { ok: true; user: User } | { ok: false; error: string } {
    const nama = payload.nama.trim();
    const nisnOrNip = payload.nisnOrNip.trim();
    const kelas = payload.kelas.trim();
    const cleanPass = (payload.password || '').trim();

    if (!nama || !nisnOrNip || !kelas) {
      return {
        ok: false,
        error: 'Nama Guru, ID/NIP Login, dan Kelas Binaan wajib diisi.',
      };
    }

    const store = this.getStore();
    const duplicateStaff = store.users.find(
      (u) =>
        (u.role === 'admin' || u.role === 'guru') &&
        u.id !== payload.id &&
        u.nisnOrNip.trim().toLowerCase() === nisnOrNip.toLowerCase()
    );
    if (duplicateStaff) {
      return {
        ok: false,
        error: `ID/NIP "${nisnOrNip}" sudah dipakai oleh akun ${
          duplicateStaff.role === 'admin' ? 'Proktor' : 'Guru'
        } lain.`,
      };
    }

    let savedUser: User;
    if (payload.id) {
      const existing = store.users.find(
        (u) => u.id === payload.id && u.role === 'guru'
      );
      if (!existing) {
        return { ok: false, error: 'Akun Guru tidak ditemukan.' };
      }
      existing.nama = nama;
      existing.nisnOrNip = nisnOrNip;
      existing.kelas = kelas;
      if (cleanPass) {
        existing.password = cleanPass;
      }
      savedUser = { ...existing };
    } else {
      if (!cleanPass) {
        return {
          ok: false,
          error: 'Kata sandi awal wajib diisi untuk akun Guru baru.',
        };
      }
      savedUser = {
        id: `guru_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        nisnOrNip,
        nama,
        kelas,
        password: cleanPass,
        role: 'guru',
        schoolName: store.settings?.schoolName || DEFAULT_SCHOOL,
      };
      store.users.push(savedUser);
    }

    saveStore(store);

    const sb = getSupabaseClient();
    if (sb) {
      void sb
        .from('cbt_users')
        .upsert(mapUserToRow(savedUser))
        .then(() => {}, () => {});
    }

    return { ok: true, user: savedUser };
  }

  public deleteGuruUser(guruId: string): void {
    const store = this.getStore();
    store.users = store.users.filter(
      (u) => !(u.id === guruId && u.role === 'guru')
    );
    saveStore(store);

    const sb = getSupabaseClient();
    if (sb) {
      void sb
        .from('cbt_users')
        .delete()
        .eq('id', guruId)
        .eq('role', 'guru')
        .then(() => {}, () => {});
    }
  }

  private getLegacyDefaultExamId(store: CbtStoreState): string {
    return (
      store.exams.find((e) => e.id === 'exam_uas_ipa_2026')?.id ||
      store.exams[store.exams.length - 1]?.id ||
      ''
    );
  }

  private generateUniqueToken(store: CbtStoreState, excludeExamId?: string): string {
    const used = new Set(
      store.exams
        .filter((e) => e.id !== excludeExamId)
        .map((e) => e.token.toUpperCase())
    );
    let candidate = generateRandomToken(6);
    let guard = 0;
    while (used.has(candidate) && guard < 25) {
      candidate = generateRandomToken(6);
      guard++;
    }
    return candidate;
  }

  public getUsers(): User[] {
    return this.getStore().users;
  }

  public getDemoStudents(): User[] {
    return this.getStore().users.filter((u) => u.role === 'student');
  }

  public getStudentsByExam(examId: string): User[] {
    const store = this.getStore();
    const legacyId = this.getLegacyDefaultExamId(store);
    return store.users.filter(
      (u) =>
        u.role === 'student' &&
        (u.examId === examId || (!u.examId && examId === legacyId))
    );
  }

  public getDemoAdmin(): User | undefined {
    return this.getStore().users.find((u) => u.role === 'admin');
  }

  public authenticateStaff(
    nip: string,
    password: string,
    expectedRole: 'admin' | 'guru' = 'admin'
  ): User | null {
    const store = this.getStore();
    const cleanNip = nip.trim().toLowerCase();
    const cleanPass = password.trim();
    if (!cleanNip || !cleanPass) return null;

    const candidates = store.users.filter((u) => u.role === expectedRole);
    const found = candidates.find(
      (u) =>
        u.nisnOrNip.trim().toLowerCase() === cleanNip &&
        (u.password === password || u.password.trim() === cleanPass)
    );
    return found || null;
  }

  public authenticateAdmin(nip: string, password: string): User | null {
    return this.authenticateStaff(nip, password, 'admin');
  }

  public async authenticateStaffWithSync(
    nip: string,
    password: string,
    expectedRole: 'admin' | 'guru'
  ): Promise<
    | { ok: true; user: User }
    | {
        ok: false;
        reason: 'empty' | 'nip_not_found' | 'wrong_password' | 'wrong_role';
        error: string;
      }
  > {
    const roleLabel = expectedRole === 'admin' ? 'Proktor' : 'Guru';
    const cleanNip = nip.trim().toLowerCase();
    const cleanPass = password.trim();
    if (!cleanNip || !cleanPass) {
      return {
        ok: false,
        reason: 'empty',
        error: `Masukkan ID/${expectedRole === 'admin' ? 'Proktor' : 'NIP Guru'} dan Kata Sandi ${roleLabel}.`,
      };
    }

    const localMatch = this.authenticateStaff(nip, password, expectedRole);
    if (localMatch) {
      return { ok: true, user: localMatch };
    }

    const sb = getSupabaseClient();
    if (sb) {
      try {
        const { data, error } = await sb
          .from('cbt_users')
          .select('*')
          .in('role', ['admin', 'guru']);
        if (!error && Array.isArray(data) && data.length > 0) {
          const remoteStaff = data.map((r) =>
            mapRowToUser(r as Record<string, unknown>)
          );
          const store = this.getStore();
          const students = store.users.filter((u) => u.role === 'student');
          const merged = ensureAdminInUsers([...remoteStaff, ...students]).users;
          store.users = merged;
          saveStore(store);

          const remoteMatch = remoteStaff.find(
            (u) =>
              u.role === expectedRole &&
              u.nisnOrNip.trim().toLowerCase() === cleanNip &&
              (u.password === password || u.password.trim() === cleanPass)
          );
          if (remoteMatch) {
            return { ok: true, user: remoteMatch };
          }
        }
      } catch {
        // Fallback ke pengecekan lokal
      }
    }

    const store = this.getStore();
    const matchingRoleUsers = store.users.filter((u) => u.role === expectedRole);
    const nipInRole = matchingRoleUsers.some(
      (u) => u.nisnOrNip.trim().toLowerCase() === cleanNip
    );

    if (!nipInRole) {
      const otherRoleUser = store.users.find(
        (u) =>
          (u.role === 'admin' || u.role === 'guru') &&
          u.role !== expectedRole &&
          u.nisnOrNip.trim().toLowerCase() === cleanNip
      );
      if (otherRoleUser) {
        const actualPortal =
          otherRoleUser.role === 'admin' ? 'Portal Proktor' : 'Portal Guru';
        return {
          ok: false,
          reason: 'wrong_role',
          error: `Akun "${otherRoleUser.nisnOrNip}" terdaftar sebagai ${
            otherRoleUser.role === 'admin' ? 'Proktor' : 'Guru'
          }. Silakan pilih tab ${actualPortal} untuk masuk.`,
        };
      }

      return {
        ok: false,
        reason: 'nip_not_found',
        error:
          expectedRole === 'admin'
            ? 'ID Proktor/NIP tidak ditemukan. Pastikan Anda masuk menggunakan akun Proktor yang terdaftar.'
            : 'ID/NIP Guru tidak ditemukan. Hubungi Proktor untuk mendaftarkan akun Guru dan kelas binaan Anda.',
      };
    }

    return {
      ok: false,
      reason: 'wrong_password',
      error: `Kata sandi ${roleLabel} tidak sesuai. Periksa huruf besar/kecil atau kata sandi terbaru yang tersimpan.`,
    };
  }

  public async authenticateAdminWithSync(
    nip: string,
    password: string
  ): Promise<
    | { ok: true; user: User }
    | {
        ok: false;
        reason: 'empty' | 'nip_not_found' | 'wrong_password' | 'wrong_role';
        error: string;
      }
  > {
    return this.authenticateStaffWithSync(nip, password, 'admin');
  }

  public findStudentByFullName(
    fullName: string,
    token?: string
  ):
    | { status: 'empty' }
    | { status: 'found'; user: User; exam?: Exam }
    | { status: 'not_found'; message: string } {
    const cleanName = fullName.trim().toLowerCase();
    if (!cleanName) {
      return { status: 'empty' };
    }

    const store = this.getStore();
    const cleanToken = (token || '').trim().toUpperCase();

    if (cleanToken.length === 6) {
      const matchedExam = store.exams.find(
        (e) => e.token.toUpperCase() === cleanToken
      );
      if (matchedExam) {
        const examStudents = this.getStudentsByExam(matchedExam.id);
        const foundInExam = examStudents.find(
          (u) => u.nama.trim().toLowerCase() === cleanName
        );
        if (foundInExam) {
          return { status: 'found', user: foundInExam, exam: matchedExam };
        }
        return {
          status: 'not_found',
          message: 'Nama tidak terdaftar dalam peserta ujian',
        };
      }
    }

    const legacyId = this.getLegacyDefaultExamId(store);
    const matches = store.users.filter(
      (u) =>
        u.role === 'student' && u.nama.trim().toLowerCase() === cleanName
    );

    if (matches.length === 0) {
      return {
        status: 'not_found',
        message: 'Nama tidak terdaftar dalam peserta ujian',
      };
    }

    // Prioritaskan peserta yang terdaftar di sesi aktif
    const activeMatch = matches.find((u) => {
      const targetExamId = u.examId || legacyId;
      return store.exams.some((e) => e.id === targetExamId && e.isActive);
    });
    const chosen = activeMatch || matches[0];
    const exam = store.exams.find(
      (e) => e.id === (chosen.examId || legacyId)
    );

    return { status: 'found', user: chosen, exam };
  }

  public authenticateStudentWithToken(
    fullName: string,
    password: string,
    token: string
  ): { user: User; exam: Exam } | { error: string } {
    const store = this.getStore();
    const cleanToken = token.trim().toUpperCase();
    const matchedExam = store.exams.find(
      (e) => e.token.toUpperCase() === cleanToken
    );

    if (!matchedExam) {
      return {
        error: 'Token ujian tidak valid atau sesi ujian tidak ditemukan.',
      };
    }

    if (!matchedExam.isActive) {
      return {
        error: `Sesi ujian "${matchedExam.title}" belum diaktifkan oleh Proktor.`,
      };
    }

    const cleanName = fullName.trim().toLowerCase();
    const examStudents = this.getStudentsByExam(matchedExam.id);
    const userInExam = examStudents.find(
      (u) => u.nama.trim().toLowerCase() === cleanName
    );

    if (!userInExam) {
      return { error: 'Nama tidak terdaftar dalam peserta ujian' };
    }

    if (userInExam.password !== password) {
      return { error: 'Kata sandi peserta tidak sesuai.' };
    }

    const existingSub = store.submissions.find(
      (s) => s.examId === matchedExam.id && s.studentId === userInExam.id
    );

    if (
      existingSub &&
      (existingSub.status === 'submitted' || existingSub.status === 'force_submitted')
    ) {
      return {
        error: 'Anda sudah menyelesaikan sesi ujian ini. Hubungi Proktor jika perlu melihat hasil.',
      };
    }

    return { user: userInExam, exam: matchedExam };
  }

  public getExams(): Exam[] {
    return this.getStore().exams;
  }

  public saveExam(exam: Exam): void {
    const store = this.getStore();
    const hasCollision = store.exams.some(
      (e) =>
        e.id !== exam.id && e.token.toUpperCase() === exam.token.toUpperCase()
    );
    const sanitizedExam: Exam = hasCollision
      ? { ...exam, token: this.generateUniqueToken(store, exam.id) }
      : exam;

    const idx = store.exams.findIndex((e) => e.id === sanitizedExam.id);
    if (idx >= 0) {
      store.exams[idx] = sanitizedExam;
    } else {
      store.exams.unshift(sanitizedExam);
    }
    saveStore(store);

    if (isFirebaseConfigured() && firestoreDb) {
      void setDoc(doc(firestoreDb, 'exams', sanitizedExam.id), sanitizedExam, {
        merge: true,
      }).catch(() => {});
    }

    const sb = getSupabaseClient();
    if (sb) {
      void sb
        .from('cbt_exams')
        .upsert(mapExamToRow(sanitizedExam))
        .then(() => {}, () => {});
    }
  }

  public deleteExam(examId: string): { ok: boolean; remainingExams: Exam[] } {
    const store = this.getStore();
    const target = store.exams.find((e) => e.id === examId);
    if (!target) {
      return { ok: false, remainingExams: store.exams };
    }

    store.exams = store.exams.filter((e) => e.id !== examId);
    store.questions = store.questions.filter((q) => q.examId !== examId);
    store.submissions = store.submissions.filter((s) => s.examId !== examId);
    store.cheatLogs = store.cheatLogs.filter((l) => l.examId !== examId);
    store.users = store.users.filter(
      (u) => !(u.role === 'student' && u.examId === examId)
    );
    saveStore(store);

    try {
      localStorage.removeItem(`${EXAM_BUNDLE_PREFIX}${examId}`);
    } catch {
      // Abaikan jika localStorage dibatasi
    }

    const sb = getSupabaseClient();
    if (sb) {
      void (async () => {
        try {
          await sb.from('cbt_exams').delete().eq('id', examId);
          await sb
            .from('cbt_users')
            .delete()
            .eq('role', 'student')
            .eq('exam_id', examId);
        } catch {
          // Abaikan error jaringan latar belakang
        }
      })();
    }

    return { ok: true, remainingExams: [...store.exams] };
  }

  public regenerateExamToken(examId: string): string {
    const store = this.getStore();
    const exam = store.exams.find((e) => e.id === examId);
    const newToken = this.generateUniqueToken(store, examId);
    if (exam) {
      exam.token = newToken;
      exam.tokenUpdatedAt = Date.now();
      saveStore(store);
      if (isFirebaseConfigured() && firestoreDb) {
        void setDoc(
          doc(firestoreDb, 'exams', examId),
          { token: newToken, tokenUpdatedAt: exam.tokenUpdatedAt },
          { merge: true }
        ).catch(() => {});
      }
      const sb = getSupabaseClient();
      if (sb) {
        void sb
          .from('cbt_exams')
          .update({ token: newToken, token_updated_at: exam.tokenUpdatedAt })
          .eq('id', examId)
          .then(() => {}, () => {});
      }
    }
    return newToken;
  }

  public getQuestionsByExam(examId: string): Question[] {
    return this.getStore()
      .questions.filter((q) => q.examId === examId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }

  /**
   * Mengambil bundel soal ujian dengan strategi caching lokal agar 100-500+ peserta
   * tidak melakukan request berulang saat berpindah nomor soal.
   */
  public async getCachedExamQuestions(examId: string): Promise<Question[]> {
    const cacheKey = `${EXAM_BUNDLE_PREFIX}${examId}`;
    const localQuestions = this.getQuestionsByExam(examId);

    if (isFirebaseConfigured() && firestoreDb) {
      try {
        const cachedRaw = localStorage.getItem(cacheKey);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as { ts: number; data: Question[] };
          if (Date.now() - cached.ts < 60000 && cached.data.length > 0) {
            return cached.data;
          }
        }
        const snap = await getDocs(
          query(collection(firestoreDb, 'exams', examId, 'questions'))
        );
        if (!snap.empty) {
          const remoteQuestions = snap.docs.map((d) => d.data() as Question);
          localStorage.setItem(
            cacheKey,
            JSON.stringify({ ts: Date.now(), data: remoteQuestions })
          );
          return remoteQuestions.sort((a, b) => a.orderIndex - b.orderIndex);
        }
      } catch {
        // Fallback ke store lokal
      }
    }

    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({ ts: Date.now(), data: localQuestions })
      );
    } catch {
      // Abaikan jika cache localStorage penuh
    }
    return localQuestions;
  }

  public saveQuestion(question: Question): void {
    const store = this.getStore();
    const idx = store.questions.findIndex((q) => q.id === question.id);
    if (idx >= 0) {
      store.questions[idx] = question;
    } else {
      store.questions.push(question);
    }
    saveStore(store);
    try {
      localStorage.removeItem(`${EXAM_BUNDLE_PREFIX}${question.examId}`);
    } catch {
      // Abaikan jika localStorage dibatasi
    }

    if (isFirebaseConfigured() && firestoreDb) {
      void setDoc(
        doc(firestoreDb, 'exams', question.examId, 'questions', question.id),
        question
      ).catch(() => {});
    }

    const sb = getSupabaseClient();
    if (sb) {
      const parentExam = store.exams.find((e) => e.id === question.examId);
      void (async () => {
        try {
          if (parentExam) {
            await sb.from('cbt_exams').upsert(mapExamToRow(parentExam));
          }
          await sb.from('cbt_questions').upsert(mapQuestionToRow(question));
        } catch {
          // Abaikan error jaringan latar belakang
        }
      })();
    }
  }

  public bulkAddQuestions(questions: Question[]): void {
    if (questions.length === 0) return;
    const store = this.getStore();
    store.questions.push(...questions);
    saveStore(store);
    try {
      localStorage.removeItem(`${EXAM_BUNDLE_PREFIX}${questions[0].examId}`);
    } catch {
      // Abaikan jika localStorage dibatasi
    }

    if (isFirebaseConfigured() && firestoreDb) {
      const batch = writeBatch(firestoreDb);
      questions.forEach((q) => {
        if (!firestoreDb) return;
        batch.set(doc(firestoreDb, 'exams', q.examId, 'questions', q.id), q);
      });
      void batch.commit().catch(() => {});
    }

    const sb = getSupabaseClient();
    if (sb) {
      const parentExam = store.exams.find((e) => e.id === questions[0].examId);
      void (async () => {
        try {
          if (parentExam) {
            await sb.from('cbt_exams').upsert(mapExamToRow(parentExam));
          }
          await sb
            .from('cbt_questions')
            .upsert(questions.map(mapQuestionToRow));
        } catch {
          // Abaikan error jaringan latar belakang
        }
      })();
    }
  }

  public deleteQuestion(questionId: string): void {
    const store = this.getStore();
    const target = store.questions.find((q) => q.id === questionId);
    store.questions = store.questions.filter((q) => q.id !== questionId);
    saveStore(store);
    if (target) {
      localStorage.removeItem(`${EXAM_BUNDLE_PREFIX}${target.examId}`);
    }

    const sb = getSupabaseClient();
    if (sb) {
      void sb.from('cbt_questions').delete().eq('id', questionId).then(() => {}, () => {});
    }
  }

  /**
   * Memulai atau melanjutkan sesi ujian siswa. Mengacak soal & opsi secara deterministik
   * bila fitur shuffle aktif dan mengunci sesi perangkat.
   */
  public startOrResumeSubmission(user: User, exam: Exam): {
    submission: Submission;
    orderedQuestions: Question[];
  } {
    const store = this.getStore();
    const rawQuestions = this.getQuestionsByExam(exam.id);
    const subId = `${exam.id}_${user.id}`;
    let existing = store.submissions.find((s) => s.id === subId);

    const deviceKey = 'ujianku_device_id';
    let currentDeviceId = localStorage.getItem(deviceKey);
    if (!currentDeviceId) {
      currentDeviceId = `dev_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(deviceKey, currentDeviceId);
    }

    if (!existing) {
      const shuffledQs = exam.shuffleQuestions
        ? seededShuffle(rawQuestions, `${exam.id}_${user.id}_q`)
        : rawQuestions;

      const optionOrders: Record<string, string[]> = {};
      for (const q of rawQuestions) {
        if (q.type === 'menjodohkan') {
          const rightIds = q.options
            .filter((o) => o.id.startsWith('R'))
            .map((o) => o.id);
          if (rightIds.length > 1) {
            optionOrders[q.id] = seededShuffle(
              rightIds,
              `${exam.id}_${user.id}_${q.id}`
            );
          }
        } else if (
          exam.shuffleOptions &&
          (q.type === 'pg' || q.type === 'pg_kompleks')
        ) {
          optionOrders[q.id] = seededShuffle(
            q.options.map((o) => o.id),
            `${exam.id}_${user.id}_${q.id}`
          );
        }
      }

      existing = {
        id: subId,
        examId: exam.id,
        studentId: user.id,
        studentName: user.nama,
        nisn: user.nisnOrNip,
        kelas: user.kelas,
        status: 'in_progress',
        startedAt: Date.now(),
        lastSyncAt: Date.now(),
        submittedAt: null,
        answers: {},
        doubtfulIds: [],
        violationCount: 0,
        score: null,
        maxPossibleScore: 100,
        essayManualScores: {},
        deviceSessionId: currentDeviceId,
        questionOrder: shuffledQs.map((q) => q.id),
        optionOrders,
      };
      store.submissions.push(existing);
      saveStore(store);
    } else if (existing.status === 'not_started') {
      existing.status = 'in_progress';
      existing.startedAt = existing.startedAt || Date.now();
      existing.deviceSessionId = currentDeviceId;
      existing.lastSyncAt = Date.now();
      saveStore(store);
    } else {
      // Perbarui deviceSessionId jika sebelumnya di-reset oleh Proktor
      if (!existing.deviceSessionId) {
        existing.deviceSessionId = currentDeviceId;
        saveStore(store);
      }
    }

    const sb = getSupabaseClient();
    if (sb) {
      void sb
        .from('cbt_submissions')
        .upsert(mapSubmissionToRow(existing))
        .then(() => {}, () => {});
    }

    const qMap = new Map(rawQuestions.map((q) => [q.id, q]));
    const orderedQuestions: Question[] = [];
    for (const qId of existing.questionOrder) {
      const q = qMap.get(qId);
      if (q) {
        if (existing.optionOrders[q.id] && q.type === 'menjodohkan') {
          const leftOpts = q.options.filter((o) => o.id.startsWith('L'));
          const rightMap = new Map(
            q.options.filter((o) => o.id.startsWith('R')).map((o) => [o.id, o])
          );
          const reorderedRight = existing.optionOrders[q.id]
            .map((oid) => rightMap.get(oid))
            .filter((o): o is NonNullable<typeof o> => Boolean(o));
          orderedQuestions.push({
            ...q,
            options:
              reorderedRight.length === rightMap.size
                ? [...leftOpts, ...reorderedRight]
                : q.options,
          });
        } else if (existing.optionOrders[q.id] && (q.type === 'pg' || q.type === 'pg_kompleks')) {
          const optMap = new Map(q.options.map((o) => [o.id, o]));
          const reorderedOpts = existing.optionOrders[q.id]
            .map((oid) => optMap.get(oid))
            .filter((o): o is NonNullable<typeof o> => Boolean(o));
          orderedQuestions.push({
            ...q,
            options: reorderedOpts.length === q.options.length ? reorderedOpts : q.options,
          });
        } else {
          orderedQuestions.push(q);
        }
      }
    }

    // Jika ada soal baru ditambahkan setelah siswa mulai, tambahkan di akhir
    for (const q of rawQuestions) {
      if (!existing.questionOrder.includes(q.id)) {
        orderedQuestions.push(q);
      }
    }

    return { submission: { ...existing }, orderedQuestions };
  }

  public syncSubmissionProgress(
    submissionId: string,
    answers: Record<string, StudentAnswerValue>,
    doubtfulIds: string[]
  ): number {
    const store = this.getStore();
    const sub = store.submissions.find((s) => s.id === submissionId);
    const now = Date.now();
    if (sub && sub.status === 'in_progress') {
      sub.answers = { ...answers };
      sub.doubtfulIds = [...doubtfulIds];
      sub.lastSyncAt = now;
      saveStore(store);

      if (isFirebaseConfigured() && firestoreDb) {
        void setDoc(
          doc(firestoreDb, 'submissions', submissionId),
          {
            answers: sub.answers,
            doubtfulIds: sub.doubtfulIds,
            lastSyncAt: now,
          },
          { merge: true }
        ).catch(() => {});
      }

      const sb = getSupabaseClient();
      if (sb) {
        void sb
          .from('cbt_submissions')
          .update({
            answers: sub.answers,
            doubtful_ids: sub.doubtfulIds,
            last_sync_at: now,
          })
          .eq('id', submissionId)
          .then(() => {}, () => {});
      }
    }
    return now;
  }

  public submitExamFinal(
    submissionId: string,
    answers: Record<string, StudentAnswerValue>,
    doubtfulIds: string[],
    mode: 'submitted' | 'force_submitted' = 'submitted'
  ): Submission | null {
    const store = this.getStore();
    const sub = store.submissions.find((s) => s.id === submissionId);
    if (!sub) return null;

    const questions = this.getQuestionsByExam(sub.examId);
    const { score, maxPossibleScore } = evaluateSubmissionScore(
      questions,
      answers,
      sub.essayManualScores
    );

    const now = Date.now();
    sub.answers = { ...answers };
    sub.doubtfulIds = [...doubtfulIds];
    sub.status = mode;
    sub.submittedAt = now;
    sub.lastSyncAt = now;
    sub.score = score;
    sub.maxPossibleScore = maxPossibleScore;
    saveStore(store);

    if (isFirebaseConfigured() && firestoreDb) {
      void setDoc(doc(firestoreDb, 'submissions', submissionId), sub, {
        merge: true,
      }).catch(() => {});
    }

    const sb = getSupabaseClient();
    if (sb) {
      void sb
        .from('cbt_submissions')
        .upsert(mapSubmissionToRow(sub))
        .then(() => {}, () => {});
    }

    return { ...sub };
  }

  public recordCheatViolation(
    submission: Submission,
    type: CheatEventType,
    detail: string
  ): { updatedCount: number; log: CheatLog } {
    const store = this.getStore();
    const targetSub = store.submissions.find((s) => s.id === submission.id);
    let updatedCount = submission.violationCount + 1;

    if (targetSub) {
      targetSub.violationCount += 1;
      updatedCount = targetSub.violationCount;
    }

    const log: CheatLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      examId: submission.examId,
      studentId: submission.studentId,
      studentName: submission.studentName,
      nisn: submission.nisn,
      kelas: submission.kelas,
      type,
      detail,
      timestamp: Date.now(),
    };

    store.cheatLogs.unshift(log);
    saveStore(store);

    if (isFirebaseConfigured() && firestoreDb) {
      const batch = writeBatch(firestoreDb);
      batch.set(doc(firestoreDb, 'cheat_logs', log.id), log);
      if (targetSub) {
        batch.set(
          doc(firestoreDb, 'submissions', targetSub.id),
          { violationCount: updatedCount },
          { merge: true }
        );
      }
      void batch.commit().catch(() => {});
    }

    const sb = getSupabaseClient();
    if (sb) {
      void sb.from('cbt_cheat_logs').insert(mapCheatLogToRow(log)).then(() => {}, () => {});
      if (targetSub) {
        void sb
          .from('cbt_submissions')
          .update({ violation_count: updatedCount })
          .eq('id', targetSub.id)
          .then(() => {}, () => {});
      }
    }

    return { updatedCount, log };
  }

  /**
   * Menggabungkan daftar seluruh siswa dengan status submission mereka
   * agar tabel Live Monitoring menampilkan peserta "Belum Login" juga.
   */
  public getLiveMonitorRoster(examId: string): Submission[] {
    const store = this.getStore();
    const students = this.getStudentsByExam(examId);
    const subMap = new Map(
      store.submissions
        .filter((s) => s.examId === examId)
        .map((s) => [s.studentId, s])
    );

    return students.map((stu) => {
      const existing = subMap.get(stu.id);
      if (existing) return existing;
      return {
        id: `${examId}_${stu.id}`,
        examId,
        studentId: stu.id,
        studentName: stu.nama,
        nisn: stu.nisnOrNip,
        kelas: stu.kelas,
        status: 'not_started',
        startedAt: null,
        lastSyncAt: null,
        submittedAt: null,
        answers: {},
        doubtfulIds: [],
        violationCount: 0,
        score: null,
        maxPossibleScore: 100,
        essayManualScores: {},
        deviceSessionId: '',
        questionOrder: [],
        optionOrders: {},
      };
    });
  }

  public getCheatLogsByExam(examId: string): CheatLog[] {
    return this.getStore()
      .cheatLogs.filter((l) => l.examId === examId)
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  public resetStudentLogin(examId: string, studentId: string): void {
    const store = this.getStore();
    const subId = `${examId}_${studentId}`;
    const sub = store.submissions.find((s) => s.id === subId);
    if (sub) {
      sub.deviceSessionId = '';
      if (sub.status === 'submitted' || sub.status === 'force_submitted') {
        sub.status = 'in_progress';
        sub.submittedAt = null;
        sub.score = null;
      }
      saveStore(store);

      if (isFirebaseConfigured() && firestoreDb) {
        void setDoc(doc(firestoreDb, 'submissions', sub.id), sub, {
          merge: true,
        }).catch(() => {});
      }

      const sb = getSupabaseClient();
      if (sb) {
        void sb
          .from('cbt_submissions')
          .upsert(mapSubmissionToRow(sub))
          .then(() => {}, () => {});
      }
    }
  }

  public resetStudentViolations(examId: string, studentId: string): boolean {
    const store = this.getStore();
    const subId = `${examId}_${studentId}`;
    const sub = store.submissions.find((s) => s.id === subId);
    if (!sub) return false;

    const exam = store.exams.find((e) => e.id === examId);
    const durationMs = (exam?.durationMinutes || 90) * 60 * 1000;
    const now = Date.now();

    sub.violationCount = 0;
    sub.deviceSessionId = '';
    if (sub.status === 'submitted' || sub.status === 'force_submitted') {
      sub.status = 'in_progress';
      sub.submittedAt = null;
      sub.score = null;
    }
    if (!sub.startedAt || now >= sub.startedAt + durationMs - 60000) {
      sub.startedAt = now;
    }
    sub.lastSyncAt = now;
    saveStore(store);

    if (isFirebaseConfigured() && firestoreDb) {
      void setDoc(doc(firestoreDb, 'submissions', sub.id), sub, {
        merge: true,
      }).catch(() => {});
    }

    const sb = getSupabaseClient();
    if (sb) {
      void sb
        .from('cbt_submissions')
        .upsert(mapSubmissionToRow(sub))
        .then(() => {}, () => {});
    }

    return true;
  }

  public resetAllViolationsForExam(
    examId: string,
    allowedStudentIds?: Set<string>
  ): number {
    const store = this.getStore();
    const exam = store.exams.find((e) => e.id === examId);
    const durationMs = (exam?.durationMinutes || 90) * 60 * 1000;
    const now = Date.now();
    const updatedSubs: Submission[] = [];

    for (const sub of store.submissions) {
      if (sub.examId !== examId) continue;
      if (allowedStudentIds && !allowedStudentIds.has(sub.studentId)) continue;
      if (sub.violationCount > 0 || sub.status === 'force_submitted') {
        sub.violationCount = 0;
        sub.deviceSessionId = '';
        if (sub.status === 'force_submitted') {
          sub.status = 'in_progress';
          sub.submittedAt = null;
          sub.score = null;
        }
        if (!sub.startedAt || now >= sub.startedAt + durationMs - 60000) {
          sub.startedAt = now;
        }
        sub.lastSyncAt = now;
        updatedSubs.push(sub);
      }
    }

    if (updatedSubs.length === 0) return 0;
    saveStore(store);

    const sb = getSupabaseClient();
    if (sb) {
      void sb
        .from('cbt_submissions')
        .upsert(updatedSubs.map(mapSubmissionToRow))
        .then(() => {}, () => {});
    }

    return updatedSubs.length;
  }

  public forceSubmitStudent(examId: string, studentId: string): void {
    const store = this.getStore();
    const subId = `${examId}_${studentId}`;
    const sub = store.submissions.find((s) => s.id === subId);
    if (sub) {
      this.submitExamFinal(subId, sub.answers, sub.doubtfulIds, 'force_submitted');
    } else {
      const user = store.users.find((u) => u.id === studentId);
      if (!user) return;
      const emptySub: Submission = {
        id: subId,
        examId,
        studentId,
        studentName: user.nama,
        nisn: user.nisnOrNip,
        kelas: user.kelas,
        status: 'force_submitted',
        startedAt: Date.now(),
        lastSyncAt: Date.now(),
        submittedAt: Date.now(),
        answers: {},
        doubtfulIds: [],
        violationCount: 0,
        score: 0,
        maxPossibleScore: 100,
        essayManualScores: {},
        deviceSessionId: '',
        questionOrder: [],
        optionOrders: {},
      };
      store.submissions.push(emptySub);
      saveStore(store);
    }

    const sb = getSupabaseClient();
    if (sb) {
      const updated = this.getStore().submissions.find((s) => s.id === subId);
      if (updated) {
        void sb
          .from('cbt_submissions')
          .upsert(mapSubmissionToRow(updated))
          .then(() => {}, () => {});
      }
    }
  }

  public updateEssayManualScore(
    submissionId: string,
    questionId: string,
    pointsAwarded: number
  ): void {
    const store = this.getStore();
    const sub = store.submissions.find((s) => s.id === submissionId);
    if (!sub) return;
    sub.essayManualScores = {
      ...sub.essayManualScores,
      [questionId]: pointsAwarded,
    };
    const questions = this.getQuestionsByExam(sub.examId);
    const { score } = evaluateSubmissionScore(
      questions,
      sub.answers,
      sub.essayManualScores
    );
    sub.score = score;
    saveStore(store);

    const sb = getSupabaseClient();
    if (sb) {
      void sb
        .from('cbt_submissions')
        .update({
          essay_manual_scores: sub.essayManualScores,
          score: sub.score,
        })
        .eq('id', submissionId)
        .then(() => {}, () => {});
    }
  }

  public addStudentUser(user: Omit<User, 'id' | 'role'>): User {
    const store = this.getStore();
    const newUser: User = {
      ...user,
      id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      role: 'student',
    };
    store.users.push(newUser);
    saveStore(store);

    const sb = getSupabaseClient();
    if (sb) {
      void sb.from('cbt_users').upsert(mapUserToRow(newUser)).then(() => {}, () => {});
    }

    return newUser;
  }

  public deleteStudentUser(userId: string): void {
    const store = this.getStore();
    store.users = store.users.filter((u) => u.id !== userId);
    saveStore(store);

    const sb = getSupabaseClient();
    if (sb) {
      void sb.from('cbt_users').delete().eq('id', userId).then(() => {}, () => {});
    }
  }

  /**
   * Membuat daftar akun peserta secara otomatis untuk sesi ujian tertentu.
   */
  public generateStudentsForExam(
    examId: string,
    options?: {
      count?: number;
      passwordMode?: 'random' | 'fixed';
      fixedPassword?: string;
      className?: string;
    }
  ): User[] {
    const store = this.getStore();
    const exam = store.exams.find((e) => e.id === examId);
    const count = Math.min(100, Math.max(1, options?.count ?? 5));
    const passwordMode = options?.passwordMode ?? 'random';
    const fixedPass = (options?.fixedPassword || '123456').trim() || '123456';
    const targetClass =
      (options?.className || exam?.classLevel || 'Umum').trim() || 'Umum';
    const targetSchool =
      exam?.schoolName || store.settings?.schoolName || DEFAULT_SCHOOL;

    const existingForExam = this.getStudentsByExam(examId);
    const usedNisns = new Set(
      store.users.map((u) => u.nisnOrNip.toLowerCase())
    );

    const sampleNames = [
      'Ahmad Fauzi Ramadhan',
      'Zahra Putri Maharani',
      'Rafi Pratama Putra',
      'Aisyah Nurul Hidayah',
      'Bagas Dwi Santoso',
      'Citra Lestari Kusuma',
      'Daffa Alfarizi Hakim',
      'Eka Safitri Wulandari',
      'Fajar Maulana Yusuf',
      'Gita Permata Sari',
      'Hafiz Akbar Nugroho',
      'Intan Rahma Sari',
      'Jihan Aulia Azzahra',
      'Kevin Aditya Saputra',
      'Laila Fitriani',
      'Maulana Malik Ibrahim',
      'Nabila Syifa Azhari',
      'Oky Kurniawan',
      'Putri Indah Cahyani',
      'Rizki Ananda Putra',
    ];

    const examOrder = Math.max(1, store.exams.findIndex((e) => e.id === examId) + 1);
    const sessionCode = String(examOrder).padStart(2, '0');
    const yearPrefix = new Date().getFullYear().toString().slice(-2);

    const created: User[] = [];
    let seq = existingForExam.length + 1;

    for (let i = 0; i < count; i++) {
      let nisnCandidate = `20${yearPrefix}${sessionCode}${String(seq).padStart(3, '0')}`;
      while (usedNisns.has(nisnCandidate.toLowerCase())) {
        seq++;
        nisnCandidate = `20${yearPrefix}${sessionCode}${String(seq).padStart(3, '0')}`;
      }
      usedNisns.add(nisnCandidate.toLowerCase());

      const baseName = sampleNames[(existingForExam.length + i) % sampleNames.length];
      const suffix =
        existingForExam.length + i >= sampleNames.length
          ? ` (${Math.floor((existingForExam.length + i) / sampleNames.length) + 1})`
          : '';

      const user: User = {
        id: `stu_${examId}_${Date.now()}_${i}_${Math.random()
          .toString(36)
          .slice(2, 5)}`,
        nisnOrNip: nisnCandidate,
        nama: `${baseName}${suffix}`,
        kelas: targetClass,
        password:
          passwordMode === 'fixed' ? fixedPass : generateRandomToken(6),
        role: 'student',
        schoolName: targetSchool,
        examId,
      };
      created.push(user);
      seq++;
    }

    store.users.push(...created);
    saveStore(store);

    const sb = getSupabaseClient();
    if (sb && created.length > 0) {
      void sb
        .from('cbt_users')
        .upsert(created.map(mapUserToRow))
        .then(() => {}, () => {});
    }

    return created;
  }

  /**
   * Mengimpor daftar anggota/peserta dari Excel ke sesi ujian tertentu.
   */
  public bulkImportStudentsForExam(
    examId: string,
    importedUsers: User[],
    mode: 'append' | 'replace' = 'append',
    teacherClass?: string
  ): { added: number; updated: number } {
    const store = this.getStore();
    const legacyId = this.getLegacyDefaultExamId(store);

    let removedIds: string[] = [];
    if (mode === 'replace') {
      removedIds = store.users
        .filter(
          (u) =>
            u.role === 'student' &&
            (u.examId === examId || (!u.examId && examId === legacyId)) &&
            (!teacherClass || matchesTeacherClass(teacherClass, u.kelas))
        )
        .map((u) => u.id);
      store.users = store.users.filter((u) => !removedIds.includes(u.id));
    }

    let added = 0;
    let updated = 0;
    const syncedUsers: User[] = [];

    for (const incoming of importedUsers) {
      const normalizedIncoming: User = {
        ...incoming,
        role: 'student',
        examId,
      };
      const existing = store.users.find(
        (u) =>
          u.role === 'student' &&
          (u.examId === examId || (!u.examId && examId === legacyId)) &&
          u.nisnOrNip.toLowerCase() === normalizedIncoming.nisnOrNip.toLowerCase()
      );
      if (existing) {
        existing.nama = normalizedIncoming.nama;
        existing.kelas = normalizedIncoming.kelas;
        existing.password = normalizedIncoming.password;
        existing.schoolName = normalizedIncoming.schoolName;
        existing.examId = examId;
        updated++;
        syncedUsers.push(existing);
      } else {
        store.users.push(normalizedIncoming);
        added++;
        syncedUsers.push(normalizedIncoming);
      }
    }

    saveStore(store);

    const sb = getSupabaseClient();
    if (sb) {
      if (removedIds.length > 0) {
        void sb.from('cbt_users').delete().in('id', removedIds).then(() => {}, () => {});
      }
      if (syncedUsers.length > 0) {
        void sb
          .from('cbt_users')
          .upsert(syncedUsers.map(mapUserToRow))
          .then(() => {}, () => {});
      }
    }

    return { added, updated };
  }

  /**
   * Menyalin seluruh butir soal dari satu sesi ujian ke sesi ujian lain.
   */
  public copyQuestionsToExam(
    sourceExamId: string,
    targetExamId: string
  ): number {
    if (!sourceExamId || !targetExamId || sourceExamId === targetExamId) return 0;
    const sourceQuestions = this.getQuestionsByExam(sourceExamId);
    if (sourceQuestions.length === 0) return 0;

    const existingTarget = this.getQuestionsByExam(targetExamId);
    const startOrder = existingTarget.length + 1;

    const cloned: Question[] = sourceQuestions.map((q, idx) => ({
      ...q,
      id: `q_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      examId: targetExamId,
      orderIndex: startOrder + idx,
      options: q.options.map((opt) => ({ ...opt })),
      correctAnswer: Array.isArray(q.correctAnswer)
        ? [...q.correctAnswer]
        : q.correctAnswer,
    }));

    this.bulkAddQuestions(cloned);
    return cloned.length;
  }

  public async pushStoreToSupabase(): Promise<{
    ok: boolean;
    message: string;
  }> {
    const sb = getSupabaseClient();
    if (!sb) {
      return {
        ok: false,
        message: 'Koneksi Supabase belum diaktifkan.',
      };
    }

    const store = this.getStore();
    const validExamIds = new Set(store.exams.map((e) => e.id));
    const validUserIds = new Set(store.users.map((u) => u.id));
    const validQuestions = store.questions.filter((q) =>
      validExamIds.has(q.examId)
    );
    const validSubmissions = store.submissions.filter(
      (s) => validExamIds.has(s.examId) && validUserIds.has(s.studentId)
    );
    const validCheatLogs = store.cheatLogs.filter(
      (l) => validExamIds.has(l.examId) && validUserIds.has(l.studentId)
    );

    let currentStep = 'cbt_settings';
    try {
      if (store.settings) {
        currentStep = 'cbt_settings';
        const { error: settingsErr } = await upsertSettingsToSupabase(
          sb,
          store.settings
        );
        if (settingsErr) throw settingsErr;
      }

      if (store.users.length > 0) {
        currentStep = 'cbt_users';
        const userRows = store.users.map(mapUserToRow);
        let { error } = await upsertInChunks(sb, 'cbt_users', userRows, 50);
        if (
          error &&
          error.message.toLowerCase().includes('exam_id')
        ) {
          const legacyRes = await upsertInChunks(
            sb,
            'cbt_users',
            store.users.map(mapUserToLegacyRow),
            50
          );
          error = legacyRes.error;
        }
        if (error) throw error;
      }

      if (store.exams.length > 0) {
        currentStep = 'cbt_exams';
        const { error } = await upsertInChunks(
          sb,
          'cbt_exams',
          store.exams.map(mapExamToRow),
          25
        );
        if (error) throw error;
      }

      if (validQuestions.length > 0) {
        currentStep = 'cbt_questions';
        const { error } = await upsertInChunks(
          sb,
          'cbt_questions',
          validQuestions.map(mapQuestionToRow),
          20
        );
        if (error) throw error;
      }

      if (validSubmissions.length > 0) {
        currentStep = 'cbt_submissions';
        const { error } = await upsertInChunks(
          sb,
          'cbt_submissions',
          validSubmissions.map(mapSubmissionToRow),
          25
        );
        if (error) throw error;
      }

      if (validCheatLogs.length > 0) {
        currentStep = 'cbt_cheat_logs';
        const { error } = await upsertInChunks(
          sb,
          'cbt_cheat_logs',
          validCheatLogs.map(mapCheatLogToRow),
          50
        );
        if (error) throw error;
      }

      return {
        ok: true,
        message: `Berhasil menyinkronkan profil sekolah, ${store.users.length} pengguna, ${store.exams.length} sesi ujian, ${validQuestions.length} soal, dan ${validSubmissions.length} lembar jawaban ke Supabase.`,
      };
    } catch (err) {
      const detail = formatSupabaseError(err);
      const lower = detail.toLowerCase();
      let hint = '';
      if (
        lower.includes('pgrst205') ||
        lower.includes('could not find the table') ||
        lower.includes('schema cache')
      ) {
        hint =
          ' — Tabel CBT belum dibuat di proyek Supabase ini. Buka tab "Cetak Biru & Skema SQL", salin seluruh skrip SQL, jalankan di menu SQL Editor Supabase (Run), lalu coba Push lagi.';
      } else if (
        lower.includes('cbt_users_nisn_or_nip_key') ||
        lower.includes('cbt_users_role_check') ||
        lower.includes('cbt_questions_type_check') ||
        lower.includes('exam_id') ||
        lower.includes('column')
      ) {
        hint =
          ' — Jalankan ulang skrip SQL terbaru pada tab "Cetak Biru & Skema SQL" di SQL Editor Supabase.';
      }
      return {
        ok: false,
        message: `Gagal push ke Supabase (${currentStep}): ${detail}${hint}`,
      };
    }
  }

  public async pullStoreFromSupabase(): Promise<{
    ok: boolean;
    message: string;
  }> {
    const sb = getSupabaseClient();
    if (!sb) {
      return {
        ok: false,
        message: 'Koneksi Supabase belum diaktifkan.',
      };
    }

    try {
      const [setRes, uRes, eRes, qRes, sRes, lRes] = await Promise.all([
        sb.from('cbt_settings').select('*').limit(1),
        sb.from('cbt_users').select('*'),
        sb.from('cbt_exams').select('*'),
        sb.from('cbt_questions').select('*'),
        sb.from('cbt_submissions').select('*'),
        sb.from('cbt_cheat_logs').select('*').order('timestamp', { ascending: false }),
      ]);

      if (uRes.error) throw uRes.error;
      if (eRes.error) throw eRes.error;
      if (qRes.error) throw qRes.error;
      if (sRes.error) throw sRes.error;
      if (lRes.error) throw lRes.error;

      let settingsRow: Record<string, unknown> | null =
        !setRes.error && setRes.data && setRes.data.length > 0
          ? (setRes.data[0] as Record<string, unknown>)
          : null;

      if (setRes.error) {
        const legacySetRes = await sb
          .from('cbt_settings')
          .select('id, school_name, event_name, academic_year, logo_url, updated_at_ms')
          .limit(1);
        if (!legacySetRes.error && legacySetRes.data && legacySetRes.data.length > 0) {
          settingsRow = legacySetRes.data[0] as Record<string, unknown>;
        }
      }

      const currentStore = this.getStore();
      const currentSettings = this.getSchoolSettings();
      const pulledSettings = settingsRow
        ? mapRowToSchoolSettings(settingsRow, currentSettings.loginTheme)
        : currentSettings;

      const pulledUsers = (uRes.data || []).map((r) =>
        mapRowToUser(r as Record<string, unknown>)
      );
      const localAdmins = currentStore.users.filter((u) => u.role === 'admin');
      const finalUsers = pulledUsers.some((u) => u.role === 'admin')
        ? pulledUsers
        : ensureAdminInUsers([...localAdmins, ...pulledUsers]).users;

      const nextStore: CbtStoreState = {
        settings: pulledSettings,
        users: finalUsers,
        exams: (eRes.data || []).map((r) => mapRowToExam(r as Record<string, unknown>)),
        questions: (qRes.data || []).map((r) =>
          mapRowToQuestion(r as Record<string, unknown>)
        ),
        submissions: (sRes.data || []).map((r) =>
          mapRowToSubmission(r as Record<string, unknown>)
        ),
        cheatLogs: (lRes.data || []).map((r) =>
          mapRowToCheatLog(r as Record<string, unknown>)
        ),
      };

      if (nextStore.users.length === 0 && nextStore.exams.length === 0) {
        return {
          ok: false,
          message:
            'Tabel Supabase masih kosong. Gunakan tombol "Push Data Lokal ke Supabase" terlebih dahulu.',
        };
      }

      saveStore(nextStore);
      try {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith(EXAM_BUNDLE_PREFIX)) localStorage.removeItem(k);
        });
      } catch {
        // Abaikan jika localStorage dibatasi
      }

      return {
        ok: true,
        message: `Berhasil memuat ${nextStore.exams.length} sesi ujian dan ${nextStore.questions.length} soal dari Supabase.`,
      };
    } catch (err) {
      const detail = formatSupabaseError(err);
      const lower = detail.toLowerCase();
      const hint =
        lower.includes('pgrst205') ||
        lower.includes('could not find the table') ||
        lower.includes('schema cache')
          ? ' — Tabel CBT belum dibuat di Supabase. Jalankan skrip pada tab "Cetak Biru & Skema SQL" di SQL Editor Supabase terlebih dahulu.'
          : '';
      return {
        ok: false,
        message: `Gagal menarik data dari Supabase: ${detail}${hint}`,
      };
    }
  }

  public subscribeSupabaseRealtime(
    examId: string,
    onUpdate: () => void
  ): () => void {
    const sb = getSupabaseClient();
    if (!sb || !examId) return () => {};

    const channel = sb
      .channel(`cbt_live_${examId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'cbt_submissions',
          filter: `exam_id=eq.${examId}`,
        },
        () => {
          void this.pullStoreFromSupabase().then(() => onUpdate());
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'cbt_cheat_logs',
          filter: `exam_id=eq.${examId}`,
        },
        () => {
          void this.pullStoreFromSupabase().then(() => onUpdate());
        }
      )
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }

  public resetAllDemoData(): void {
    memoryStore = null;
    lastStorageError = null;
    try {
      localStorage.removeItem(STORAGE_KEY);
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith(EXAM_BUNDLE_PREFIX)) {
          localStorage.removeItem(k);
        }
      });
    } catch {
      // Abaikan jika localStorage dibatasi
    }
    getInitialStore();
    broadcastUpdate();
  }
}

export const examService = new ExamService();
