#!/usr/bin/env tsx
// Database seed script for HI-TECH College Portal
// Run with: npm run db:seed

import { initializeDatabase, isPostgresConfigured, isCloudSqlConfigured, db } from '../src/db/index.ts';
import { campuses, departments, programmes, academicPeriods, users } from '../src/db/schema.ts';
import { eq } from 'drizzle-orm';
import { createConfiguredSeedPasswordHash } from '../server/lib/seed-password.ts';

async function seed() {
  if (!isPostgresConfigured()) {
    console.log('PostgreSQL not configured. Skipping seed.');
    return;
  }

  console.log('Initializing database...');
  await initializeDatabase();
  console.log('Database initialized.');

  if (isCloudSqlConfigured()) {
    console.log('Using Cloud SQL for PostgreSQL');
  } else {
    console.log('Using standard PostgreSQL');
  }

  // Check if already seeded
  const [{ count: userCount }] = await db.select({ count: sql`count(*)` }).from(users);
  if (Number(userCount) > 0) {
    console.log('Database already seeded. Skipping.');
    return;
  }

  console.log('Seeding database...');

  // Seed campuses
  const campusData = [
    { id: 'cmp-nairobi', code: 'NRB', name: 'Nairobi Main Campus', address: 'Mombasa Road, Nairobi', phone: '+254 20 123 4567', email: 'nairobi@hitech.ac.ke', isMain: true, active: true },
    { id: 'cmp-mombasa', code: 'MBA', name: 'Mombasa Campus', address: 'Moi Avenue, Mombasa', phone: '+254 41 234 5678', email: 'mombasa@hitech.ac.ke', isMain: false, active: true },
    { id: 'cmp-kisumu', code: 'KSM', name: 'Kisumu Campus', address: 'Oginga Odinga Road, Kisumu', phone: '+254 57 345 6789', email: 'kisumu@hitech.ac.ke', isMain: false, active: true },
  ];

  for (const campus of campusData) {
    await db.insert(campuses).values(campus).onConflictDoNothing();
  }
  console.log('Campuses seeded.');

  // Seed departments
  const deptData = [
    { id: 'dept-computing', code: 'SCI', name: 'School of Computing & Informatics', facultyName: 'School of Computing & Technology', campusId: 'cmp-nairobi', hodName: 'Dr. Jane Wanjiku', active: true },
    { id: 'dept-business', code: 'SBS', name: 'School of Business Studies', facultyName: 'School of Business & Economics', campusId: 'cmp-nairobi', hodName: 'Prof. Peter Ochieng', active: true },
    { id: 'dept-engineering', code: 'SENG', name: 'School of Engineering', facultyName: 'School of Engineering & Technology', campusId: 'cmp-nairobi', hodName: 'Eng. Mary Wambui', active: true },
    { id: 'dept-hospitality', code: 'SHOS', name: 'School of Hospitality & Tourism', facultyName: 'School of Hospitality & Tourism', campusId: 'cmp-mombasa', hodName: 'Chef John Kamau', active: true },
    { id: 'dept-health', code: 'SHSC', name: 'School of Health Sciences', facultyName: 'School of Health Sciences', campusId: 'cmp-kisumu', hodName: 'Dr. Grace Akinyi', active: true },
  ];

  for (const dept of deptData) {
    await db.insert(departments).values(dept).onConflictDoNothing();
  }
  console.log('Departments seeded.');

  // Seed programmes
  const programmeData = [
    { id: 'prog-dict-l6', code: 'DICT-L6', title: 'Diploma in Information Communication Technology (Level 6)', level: 'DIPLOMA', examBody: 'CDACC', departmentId: 'dept-computing', durationSemesters: 6, tuitionPerSemesterKes: 28500, minimumPassMark: 50, requiredCredits: 120, tvetaApproved: true, active: true },
    { id: 'prog-dict-l5', code: 'DICT-L5', title: 'Diploma in Information Communication Technology (Level 5)', level: 'DIPLOMA', examBody: 'CDACC', departmentId: 'dept-computing', durationSemesters: 4, tuitionPerSemesterKes: 25000, minimumPassMark: 50, requiredCredits: 80, tvetaApproved: true, active: true },
    { id: 'prog-ccna', code: 'CCNA', title: 'Cisco Certified Network Associate', level: 'CERTIFICATE', examBody: 'CISCO', departmentId: 'dept-computing', durationSemesters: 2, tuitionPerSemesterKes: 35000, minimumPassMark: 70, requiredCredits: 30, tvetaApproved: false, active: true },
    { id: 'prog-dbt', code: 'DBT', title: 'Diploma in Business Technology', level: 'DIPLOMA', examBody: 'KNEC', departmentId: 'dept-business', durationSemesters: 6, tuitionPerSemesterKes: 27000, minimumPassMark: 50, requiredCredits: 120, tvetaApproved: true, active: true },
    { id: 'prog-cpa', code: 'CPA', title: 'Certified Public Accountant (CPA)', level: 'CERTIFICATE', examBody: 'KASNEB', departmentId: 'dept-business', durationSemesters: 6, tuitionPerSemesterKes: 30000, minimumPassMark: 50, requiredCredits: 60, tvetaApproved: true, active: true },
  ];

  for (const prog of programmeData) {
    await db.insert(programmes).values(prog).onConflictDoNothing();
  }
  console.log('Programmes seeded.');

  // Seed academic periods
  const periodData = [
    { id: 'period-2026-t1', academicYear: '2026', semesterName: 'Trimester 1', intakeCode: '2026-JAN', startDate: new Date('2026-01-15'), endDate: new Date('2026-04-30'), registrationOpen: true, isCurrent: true, status: 'ACTIVE' },
    { id: 'period-2026-t2', academicYear: '2026', semesterName: 'Trimester 2', intakeCode: '2026-MAY', startDate: new Date('2026-05-15'), endDate: new Date('2026-08-31'), registrationOpen: true, isCurrent: false, status: 'UPCOMING' },
    { id: 'period-2026-t3', academicYear: '2026', semesterName: 'Trimester 3', intakeCode: '2026-SEP', startDate: new Date('2026-09-15'), endDate: new Date('2026-12-20'), registrationOpen: false, isCurrent: false, status: 'UPCOMING' },
  ];

  for (const period of periodData) {
    await db.insert(academicPeriods).values(period).onConflictDoNothing();
  }
  console.log('Academic periods seeded.');

  // Seed default admin user
  const defaultHash = await createConfiguredSeedPasswordHash();
  const adminUser = {
    uid: 'admin-super-001',
    email: 'admin@hitech.ac.ke',
    registrationNumber: 'HCA/ADMIN/001',
    fullName: 'System Administrator',
    primaryRole: 'SUPER_ADMIN',
    accountStatus: 'ACTIVE',
    passwordHash: defaultHash,
    mustChangePassword: false,
    passwordChangedAt: new Date(),
    emailVerifiedAt: new Date(),
    emailVerificationRequired: false,
    requiresProfileCompletion: false,
    mfaEnabled: false,
    campusId: 'cmp-nairobi',
    departmentId: 'dept-computing',
  };

  await db.insert(users).values(adminUser).onConflictDoNothing();
  console.log('Default admin user seeded.');

  console.log('Database seeding completed successfully!');
}

import { sql } from 'drizzle-orm';

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});