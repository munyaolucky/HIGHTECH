export interface ResultInput {
  totalMarks: number;
  obtainedMarks: number;
  passMark: number;
}

export interface ResultOutput {
  percentage: number;
  grade: string;
  passed: boolean;
}

export function calculateResult(input: ResultInput): ResultOutput {
  const percentage = input.totalMarks > 0 ? (input.obtainedMarks / input.totalMarks) * 100 : 0;
  const passed = input.obtainedMarks >= input.passMark;
  let grade = 'F';
  if (percentage >= 80) grade = 'A';
  else if (percentage >= 70) grade = 'B';
  else if (percentage >= 60) grade = 'C';
  else if (percentage >= 50) grade = 'D';
  return { percentage: Math.round(percentage * 100) / 100, grade, passed };
}
