export type UserRole = 'admin' | 'guru' | 'student';

export type QuestionType =
  | 'pg'
  | 'pg_kompleks'
  | 'benar_salah'
  | 'menjodohkan'
  | 'esai';

export type AntiCheatPolicy = 'strict_auto_submit' | 'log_only';

export type SubmissionStatus =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'force_submitted';

export type CheatEventType =
  | 'fullscreen_exit'
  | 'tab_switch'
  | 'window_blur'
  | 'shortcut_blocked'
  | 'context_menu';

export interface User {
  id: string;
  nisnOrNip: string;
  nama: string;
  kelas: string;
  password: string;
  role: UserRole;
  schoolName: string;
  examId?: string;
}

export interface QuestionOption {
  id: string; // 'A' | 'B' | 'C' | 'D' | 'E' or 'BENAR' | 'SALAH'
  text: string;
  imageUrl?: string;
}

export interface Question {
  id: string;
  examId: string;
  orderIndex: number;
  type: QuestionType;
  prompt: string;
  imageUrl?: string;
  options: QuestionOption[];
  // For 'pg' & 'benar_salah': string ('A', 'BENAR')
  // For 'pg_kompleks': string[] (['A', 'C'])
  // For 'esai': string (comma-separated accepted keywords, e.g. "fotosintesis, klorofil")
  correctAnswer: string | string[];
  points: number;
  explanation?: string;
}

export interface Exam {
  id: string;
  title: string;
  subject: string;
  classLevel: string;
  schoolName: string;
  durationMinutes: number;
  kkm: number;
  token: string;
  tokenUpdatedAt: number;
  isActive: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showScoreAfterSubmit: boolean;
  antiCheatPolicy: AntiCheatPolicy;
  maxViolations: number;
  createdAt: number;
}

export type StudentAnswerValue = string | string[];

export interface Submission {
  id: string; // `${examId}_${studentId}`
  examId: string;
  studentId: string;
  studentName: string;
  nisn: string;
  kelas: string;
  status: SubmissionStatus;
  startedAt: number | null;
  lastSyncAt: number | null;
  submittedAt: number | null;
  answers: Record<string, StudentAnswerValue>;
  doubtfulIds: string[];
  violationCount: number;
  score: number | null;
  maxPossibleScore: number;
  essayManualScores: Record<string, number>;
  deviceSessionId: string;
  questionOrder: string[];
  optionOrders: Record<string, string[]>;
}

export interface CheatLog {
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  nisn: string;
  kelas: string;
  type: CheatEventType;
  detail: string;
  timestamp: number;
}

export interface ItemAnalysisRow {
  questionId: string;
  number: number;
  type: QuestionType;
  promptPreview: string;
  totalAttempts: number;
  correctCount: number;
  correctRate: number;
  difficultyLabel: 'Mudah' | 'Sedang' | 'Sukar';
}

export type LoginThemeId =
  | 'academic_blue'
  | 'emerald_madrasah'
  | 'midnight_slate'
  | 'teal_nusantara'
  | 'crimson_academic';

export interface SchoolSettings {
  id: string;
  schoolName: string;
  eventName: string;
  academicYear: string;
  logoUrl: string;
  loginTheme?: LoginThemeId;
  updatedAt: number;
}
