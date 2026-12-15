export interface PracticeQuestionRecord { id: string; type: string; expectedAnswer?: string | null; explanation?: string | null; marks: number; }
export interface PracticeEvaluation { questionId: string; awardedMarks: number | null; maximumMarks: number; feedback: string; provisional: boolean; }
export class PracticeFeedbackService {
  evaluateObjective(question: PracticeQuestionRecord, submittedAnswer: string): PracticeEvaluation {
    if (!['multiple_choice', 'true_false'].includes(question.type)) throw new Error('This question requires a separate evaluation method');
    const correct = (question.expectedAnswer ?? '').trim().toLowerCase();
    const submitted = submittedAnswer.trim().toLowerCase();
    const isCorrect = correct === submitted;
    return { questionId: question.id, awardedMarks: isCorrect ? question.marks : 0, maximumMarks: question.marks, feedback: isCorrect ? (question.explanation ?? 'Correct answer.') : (question.explanation ?? 'Review the learning material.'), provisional: false };
  }
  createHumanReviewFeedback(input: { question: PracticeQuestionRecord; studentAnswer: string; suggestedMarks: number; feedback: string }): PracticeEvaluation {
    return { questionId: input.question.id, awardedMarks: null, maximumMarks: input.question.marks, feedback: input.feedback, provisional: true };
  }
}
