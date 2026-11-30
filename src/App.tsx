import { useState } from 'react';
import { examService } from './services/examService';
import { LoginUjian } from './components/student/LoginUjian';
import { ConfirmExam } from './components/student/ConfirmExam';
import { ExamRoom } from './components/student/ExamRoom';
import { AdminDashboard } from './components/admin/AdminDashboard';
import type { Exam, Question, Submission, User } from './types/cbt';

type AppView =
  | { stage: 'login' }
  | { stage: 'admin'; user: User }
  | { stage: 'student_confirm'; user: User; exam: Exam; questionCount: number }
  | {
      stage: 'student_exam';
      user: User;
      exam: Exam;
      submission: Submission;
      questions: Question[];
    };

export default function App() {
  const [view, setView] = useState<AppView>({ stage: 'login' });

  const handleStudentAuthenticated = async (user: User, exam: Exam) => {
    const questions = await examService.getCachedExamQuestions(exam.id);
    setView({
      stage: 'student_confirm',
      user,
      exam,
      questionCount: questions.length,
    });
  };

  const handleStartExam = () => {
    if (view.stage !== 'student_confirm') return;
    const { submission, orderedQuestions } = examService.startOrResumeSubmission(
      view.user,
      view.exam
    );
    setView({
      stage: 'student_exam',
      user: view.user,
      exam: view.exam,
      submission,
      questions: orderedQuestions,
    });
  };

  if (view.stage === 'admin') {
    return (
      <AdminDashboard
        adminUser={view.user}
        onAdminUpdated={(updated) => setView({ stage: 'admin', user: updated })}
        onLogout={() => setView({ stage: 'login' })}
      />
    );
  }

  if (view.stage === 'student_confirm') {
    return (
      <ConfirmExam
        user={view.user}
        exam={view.exam}
        questionCount={view.questionCount}
        onStartExam={handleStartExam}
        onBackToLogin={() => setView({ stage: 'login' })}
      />
    );
  }

  if (view.stage === 'student_exam') {
    return (
      <ExamRoom
        user={view.user}
        exam={view.exam}
        initialSubmission={view.submission}
        questions={view.questions}
        onFinishExit={() => setView({ stage: 'login' })}
      />
    );
  }

  return (
    <LoginUjian
      onStudentAuthenticated={handleStudentAuthenticated}
      onAdminAuthenticated={(user) => setView({ stage: 'admin', user })}
    />
  );
}
