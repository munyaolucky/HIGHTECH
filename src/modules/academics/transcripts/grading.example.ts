import type { GradingMethod, GradingSchemeBand } from './transcript.types';

export interface DefaultGradingSchemeSeed {
  name: string;
  code: string;
  method: GradingMethod;
  maximumScore: number;
  passingScore: number;
  maximumGradePoints: number | null;
  bands: GradingSchemeBand[];
}

export const DEFAULT_HITECH_GRADING_SCHEMES: readonly DefaultGradingSchemeSeed[] = [
  {
    name: 'HIGHTECH Standard 4.0 GPA Scale',
    code: 'HTC-GPA-4',
    method: 'GPA',
    maximumScore: 100,
    passingScore: 40,
    maximumGradePoints: 4.0,
    bands: [
      { grade: 'A', minimumScore: 70, maximumScore: 100, gradePoints: 4.0, description: 'Distinction / Excellent', passing: true },
      { grade: 'B', minimumScore: 60, maximumScore: 69.99, gradePoints: 3.0, description: 'Credit / Very Good', passing: true },
      { grade: 'C', minimumScore: 50, maximumScore: 59.99, gradePoints: 2.0, description: 'Credit / Good', passing: true },
      { grade: 'D', minimumScore: 40, maximumScore: 49.99, gradePoints: 1.0, description: 'Pass', passing: true },
      { grade: 'F', minimumScore: 0, maximumScore: 39.99, gradePoints: 0.0, description: 'Fail / Supplementary Required', passing: false },
    ],
  },
  {
    name: 'CDACC / CBET Competency Scale',
    code: 'CDACC-CBET',
    method: 'COMPETENCY',
    maximumScore: 100,
    passingScore: 50,
    maximumGradePoints: null,
    bands: [
      { grade: 'M', minimumScore: 80, maximumScore: 100, gradePoints: null, description: 'Mastery (Competent)', passing: true },
      { grade: 'C', minimumScore: 50, maximumScore: 79.99, gradePoints: null, description: 'Competent', passing: true },
      { grade: 'NYC', minimumScore: 0, maximumScore: 49.99, gradePoints: null, description: 'Not Yet Competent', passing: false },
    ],
  },
];
