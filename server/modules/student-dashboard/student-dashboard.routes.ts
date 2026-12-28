import { Router } from 'express';
import { getDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { findRegistrationRecordForStudent } from '../admissions/registration-lifecycle.service.ts';
import {
  validateAttendanceSummary,
  validateDashboardFeeSummary,
} from './student-dashboard.validators.ts';

const router = Router();

router.get('/me', requirePortalAuth, (req, res) => {
  const user = req.portalUser!;
  const regRecord = findRegistrationRecordForStudent({
    userId: user.uid,
    email: user.email,
    registrationNumber: user.registrationNumber,
  });

  // Server-authoritative enrolment gating: never rely solely on client flags
  const isOfficiallyEnrolled = regRecord
    ? regRecord.status === 'ENROLLED'
    : Boolean(user.registrationNumber);

  const store = getDb();
  const regNo = regRecord?.registrationNumber ?? user.registrationNumber;

  const feeAccount = regNo
    ? store.financeStudentAccounts.find(
        (acc) => acc.studentRegNo?.toUpperCase() === regNo.toUpperCase()
      )
    : undefined;

  const totalBilled = Number(feeAccount?.totalFees ?? 0);
  const totalPaid = regNo
    ? store.financePayments
        .filter(
          (p) =>
            p.studentRegNo?.toUpperCase() === regNo.toUpperCase() &&
            p.status === 'CONFIRMED'
        )
        .reduce((sum, p) => sum + Number(p.amount ?? 0), 0)
    : 0;
  const balance = Math.round((totalBilled - totalPaid) * 100) / 100;
  const fees = { totalBilled, totalPaid, balance, currency: 'KES' };

  const attendanceSessions = regNo
    ? store.attendanceSessions.filter((s) =>
        s.records?.some((r) => r.studentRegNo?.toUpperCase() === regNo.toUpperCase())
      )
    : [];
  const totalSessions = attendanceSessions.length;
  const attendedSessions = attendanceSessions.filter((s) =>
    s.records?.some(
      (r) =>
        r.studentRegNo?.toUpperCase() === regNo?.toUpperCase() &&
        (r.status === 'PRESENT' || r.status === 'LATE')
    )
  ).length;
  const attendance = {
    totalSessions,
    attendedSessions,
    percentage: totalSessions === 0 ? 0 : Math.round((attendedSessions / totalSessions) * 1000) / 10,
  };

  const feeCheck = validateDashboardFeeSummary(fees);
  const attendanceCheck = validateAttendanceSummary(attendance);

  res.json({
    success: true,
    data: {
      student: {
        fullName: user.fullName,
        email: user.email,
        registrationNumber: regNo,
        programmeName: regRecord?.programmeName ?? null,
        campusName: regRecord?.campusName ?? null,
        intakeName: regRecord?.intakeName ?? null,
      },
      enrolment: {
        status: regRecord?.status ?? (isOfficiallyEnrolled ? 'ENROLLED' : 'PENDING'),
        isOfficiallyEnrolled,
      },
      fees: isOfficiallyEnrolled && feeCheck.valid ? fees : null,
      attendance: isOfficiallyEnrolled && attendanceCheck.valid ? attendance : null,
      integrity: {
        feesValid: feeCheck.valid,
        attendanceValid: attendanceCheck.valid,
      },
    },
  });
});

export default router;
