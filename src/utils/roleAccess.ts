import type { Exam, User } from '../types/cbt';

/**
 * Memecah string daftar kelas (misal "XII IPA 1, XII IPA 2") menjadi array bersih.
 */
export function normalizeClassList(kelasStr?: string): string[] {
  if (!kelasStr) return [];
  return kelasStr
    .split(/[,;]+/)
    .map((item) => item.trim().replace(/^kelas\s+/i, '').trim())
    .filter(Boolean);
}

function isClassTokenMatch(assignedToken: string, targetToken: string): boolean {
  const a = assignedToken.toLowerCase();
  const b = targetToken.toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;

  // Mendukung tingkat/jurusan induk seperti "XII IPA" mencocokkan "XII IPA 1"
  if (b.startsWith(a) && b.length > a.length) {
    const nextChar = b.charAt(a.length);
    return !/[a-z0-9]/i.test(nextChar);
  }
  return false;
}

/**
 * Mengecek apakah kelas target (siswa/log/submission) masuk dalam kelas binaan Guru.
 */
export function matchesTeacherClass(
  teacherKelas: string | undefined,
  targetKelas: string | undefined
): boolean {
  const assignedList = normalizeClassList(teacherKelas);
  const targetList = normalizeClassList(targetKelas);
  if (assignedList.length === 0 || targetList.length === 0) return false;

  return assignedList.some((assigned) =>
    targetList.some((target) => isClassTokenMatch(assigned, target))
  );
}

/**
 * Mengecek apakah sesi ujian berkaitan dengan kelas binaan Guru:
 * - Tingkat/kelas ujian cocok dengan kelas Guru, ATAU
 * - Kelas Guru berada di bawah tingkat kelas ujian (misal ujian "XII IPA" & guru "XII IPA 1"), ATAU
 * - Ada peserta ujian di sesi tersebut yang berasal dari kelas Guru.
 */
export function isExamAccessibleByTeacher(
  teacherKelas: string | undefined,
  exam: Exam,
  examStudents: User[]
): boolean {
  if (!teacherKelas || !teacherKelas.trim()) return false;

  if (
    matchesTeacherClass(teacherKelas, exam.classLevel) ||
    matchesTeacherClass(exam.classLevel, teacherKelas)
  ) {
    return true;
  }

  return examStudents.some((stu) => matchesTeacherClass(teacherKelas, stu.kelas));
}

/**
 * Mengecek apakah sesi ujian bisa dihapus oleh Guru (hanya jika tidak berisi siswa kelas lain).
 */
export function canTeacherDeleteExam(
  teacherKelas: string | undefined,
  exam: Exam,
  examStudents: User[]
): boolean {
  if (!teacherKelas || !teacherKelas.trim()) return false;
  const hasOtherClassStudent = examStudents.some(
    (stu) => !matchesTeacherClass(teacherKelas, stu.kelas)
  );
  if (hasOtherClassStudent) return false;

  return isExamAccessibleByTeacher(teacherKelas, exam, examStudents);
}
