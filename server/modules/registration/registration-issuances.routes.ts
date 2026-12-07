import { Router, type Request, type Response } from 'express';
import { requireAuth } from '../../middleware/auth.ts';
import { RegistrationHttpError } from './registration.types.ts';
import { REGISTRATION_RECORD_TYPES } from '../../../src/config/registration-record-types.ts';
import {
  registrationIssuancesService,
  type RegistrationIssuanceInput,
} from './registration-issuances.service.ts';
import type { RegistrationRecordType } from '../../../src/types/index.ts';

const router = Router();

router.use(requireAuth);

function handleError(res: Response, error: unknown): void {
  if (error instanceof RegistrationHttpError) {
    res.status(error.statusCode).json({ success: false, error: error.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: error instanceof Error ? error.message : 'Registration issuance operation failed.',
  });
}

router.get('/', async (req: Request, res: Response) => {
  try {
    const rawType = typeof req.query.recordType === 'string' ? req.query.recordType.toUpperCase() : '';
    if (rawType && !REGISTRATION_RECORD_TYPES.some((item) => item.type === rawType)) {
      throw new RegistrationHttpError(400, 'Unsupported registration record type.');
    }
    const recordType = rawType ? (rawType as RegistrationRecordType) : undefined;
    res.json({
      success: true,
      data: await registrationIssuancesService.list(req.staffUser!, recordType),
    });
  } catch (error) {
    handleError(res, error);
  }
});

router.get('/sequence-summary', async (req: Request, res: Response) => {
  try {
    const year = Number(req.query.year);
    const institutionCode = String(req.query.institutionCode ?? 'HCA').trim().toUpperCase();
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new RegistrationHttpError(400, 'Registration year must be between 2000 and 2100.');
    }
    if (!/^[A-Z]{3,5}$/.test(institutionCode)) {
      throw new RegistrationHttpError(400, 'Institution code must contain 3 to 5 letters.');
    }
    res.json({
      success: true,
      data: await registrationIssuancesService.getSequenceSummary(
        req.staffUser!,
        year,
        institutionCode
      ),
    });
  } catch (error) {
    handleError(res, error);
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const input: RegistrationIssuanceInput = {
      recordType: String(body.recordType ?? '').toUpperCase() as RegistrationRecordType,
      year: Number(body.year),
      institutionCode: String(body.institutionCode ?? ''),
      recipientName: String(body.recipientName ?? ''),
      identifierReference: String(body.identifierReference ?? ''),
      department: typeof body.department === 'string' ? body.department : undefined,
      programmeOrRole:
        typeof body.programmeOrRole === 'string' ? body.programmeOrRole : undefined,
      campus: typeof body.campus === 'string' ? body.campus : undefined,
    };
    const data = await registrationIssuancesService.issue(req.staffUser!, input);
    res.status(201).json({ success: true, data });
  } catch (error) {
    handleError(res, error);
  }
});

router.post('/verify', async (req: Request, res: Response) => {
  try {
    const registrationNumber =
      typeof req.body?.registrationNumber === 'string' ? req.body.registrationNumber : '';
    res.json({
      success: true,
      data: await registrationIssuancesService.verify(req.staffUser!, registrationNumber),
    });
  } catch (error) {
    handleError(res, error);
  }
});

router.post('/committed-students', (req: Request, res: Response) => {
  try {
    const students = Array.isArray(req.body?.students) ? req.body.students : [];
    const data = registrationIssuancesService.recordCommittedStudents(
      req.staffUser!,
      students.map((value: unknown) => {
        const student =
          value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
        return {
          id: String(student.id ?? ''),
          registrationNumber: String(student.registrationNumber ?? ''),
          fullName: String(student.fullName ?? ''),
          email: String(student.email ?? ''),
          programmeName: String(student.programmeName ?? ''),
          campusName: String(student.campusName ?? ''),
          intakeName: String(student.intakeName ?? ''),
          issuedAt: String(student.issuedAt ?? ''),
        };
      })
    );
    res.json({ success: true, data });
  } catch (error) {
    handleError(res, error);
  }
});

export default router;
