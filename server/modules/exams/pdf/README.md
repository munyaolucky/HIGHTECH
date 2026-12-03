# Examination PDF & Print Centre

## Added files

- `examPdf.service.ts` — PDF composition, formatting, marking presentation, access checks, result-release checks and download audit logging.
- `examPdf.routes.ts` — authenticated student and staff download endpoints.
- `src/modules/examination/components/ExamPdfCentre.tsx` — examination workspace interface.
- `tests/examPdf.service.test.ts` — objective/manual answer classification tests.

## Existing project structures reused

The feature reads the existing secure exam definitions and sessions from `getDb()` and uses the existing `examMarkingRecords`, `examModerationRecords`, and `examResultDecisions` collections already synchronized by the application data store. It does not add a parallel exam schema or alter candidate submissions.

## API endpoints

### Student

- `GET /api/student/exam-pdfs/available` — returns the signed-in student's own submitted sessions and whether each marked paper has been released.
- `GET /api/student/exam-pdfs/sessions/:sessionId/marked-paper` — returns only the requesting student's own marked script; requires `examResultDecisions.status === 'RELEASED'`.

### Staff

- `GET /api/exams/pdf/:examId/question-paper` — `examinations.manage`.
- `GET /api/exams/pdf/:examId/answer-key` — `exam.mark`.
- `GET /api/exams/pdf/:examId/marking-report` — `analytics.exams.view`.
- `GET /api/exams/pdf/sessions/:sessionId/marked-paper` — `exam.mark`; query `includeExplanations=false` suppresses explanations.
- `GET /api/exams/pdf/:examId/examination-pack` — requires both `examinations.manage` and `exam.mark`; creates a combined question paper and confidential answer-key PDF.

## Mounting

`server.ts` mounts:

- `/api/student/exam-pdfs`
- `/api/exams/pdf`

The staff PDF routes use the existing `requireAuth`, `requirePermission` and `STAFF_PERMISSIONS` middleware. Student routes use `requirePortalAuth` and resolve the student identity from the authenticated portal session. A candidate cannot supply another student ID in the request.

## PDF layout

- A4 portrait page size.
- HI-TECH College header and campus line.
- Examination title, code, subject/unit, duration, examination window and maximum marks.
- Candidate instructions and question-level mark allocation.
- Question options and answer-writing spaces for printed papers.
- Marked papers show candidate responses, correctness labels, expected answers/marking guidance, awarded marks and feedback where available.
- Marking reports include cohort totals, released result summary, marker records and moderation decisions.
- Footer with document code and page numbering.
- Watermark on confidential answer-key and examination-pack documents.
- Colour indicators are accompanied by text labels for monochrome printing.

## Security behaviour

1. Students are scoped to their authenticated portal identity and may download only their own marked script.
2. Student marked scripts require a submitted session and a released final result decision.
3. Staff answer keys require `exam.mark`; students have no answer-key endpoint.
4. Staff question paper and pack generation require `examinations.manage`.
5. Marking reports require `analytics.exams.view`.
6. Every generated document appends `EXAMINATION_PDF_GENERATED` to the existing secure examination audit log.
7. PDF generation does not update session answers, marks, moderation decisions or result decisions.
8. Responses are sent with private/no-store cache headers.

## Important implementation notes

- Existing secure question types are rendered directly. The PDF renderer also displays the question type label and any option list supplied in the question record. Manual question types are not incorrectly auto-labelled as correct or incorrect; they display `MANUAL MARKING` unless an approved per-question mark is available in the existing criterion-score JSON.
- Per-question manual marks are resolved through the existing certification-state marking rubric: rubric `questionId` identifies the question, rubric criteria identify criterion IDs, and the approved marking record's `criterionScores` supplies awarded marks and comments. If no question-level rubric exists, the PDF shows the objective classification or an em dash for manual marks.
- The result release gate uses the existing `certificationState.examResultDecisions` record joined through `markingSubmissionId` and the matching student registration number. Confirm that the result approval workflow writes `status: 'RELEASED'` before making marked scripts visible to students.
- The examination pack is a single generated PDF with question paper first and confidential answer key second. Treat the entire file as restricted because it contains the key.
- The UI is mounted as a new `PDF & Print Centre` tab in `ExaminationPortal.tsx`. The API remains the security boundary; frontend visibility is not relied upon for authorisation.

## Verification commands

Run from the repository root using the project's configured Node version:

```bash
npm test
npm run lint
npm run build
```

The focused unit tests cover objective answer matching and the distinction between objective and manual-marking question types. Run the full project suite and validate the result-release workflow with a non-production test account before deployment.
