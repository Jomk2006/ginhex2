import { ExamResultsView } from "@/components/exams/exam-results-view";

export default async function InstructorExamResultsPage({ params }: { params: Promise<{ id: string; examId: string; locale: string }> }) {
  const { id, examId, locale } = await params;
  return <ExamResultsView courseId={id} examId={examId} locale={locale} role="instructor" />;
}
