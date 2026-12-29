import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  buildDepartmentSeed,
  mergeDepartmentCatalogueSeed,
} from '../server/modules/website/department-catalogue.seed.ts';
import { buildProgrammeCatalogueSeed } from '../server/modules/website/programmeCatalogue.seed.ts';
import { programmeCatalogueService } from '../server/modules/website/programmeCatalogue.service.ts';
import { validateApplicationProgramme } from '../server/modules/admissions/admissionsValidation.ts';
import { resolveProgrammeSelection } from '../src/website/pages/apply-programme-selection.ts';
import type { PortalDatabase } from '../server/data/store.ts';
import { ProgrammeCataloguePage } from '../src/modules/website/programmes/ProgrammeCataloguePage.tsx';
import { ProgrammeDetailsPage } from '../src/modules/website/programmes/ProgrammeDetailsPage.tsx';
import ProgrammeCatalogueCmsPanel from '../src/modules/staff/website-cms/ProgrammeCatalogueCmsPanel.tsx';
import AdmissionsApplicationQueue from '../src/modules/admissions/AdmissionsApplicationQueue.tsx';

function makeTestDb(): PortalDatabase {
  const departments = buildDepartmentSeed('2026-01-01T00:00:00.000Z');
  const programmes = buildProgrammeCatalogueSeed('2026-01-01T00:00:00.000Z');
  return {
    websiteDepartments: departments,
    websiteStaffProfiles: [],
    departmentStaffAssignments: [],
    websiteAuditLogs: [],
    websiteProgrammes: programmes,
    admissionApplications: [],
  } as unknown as PortalDatabase;
}

const ADMIN_ACTOR = {
  id: 'usr-registrar-1',
  fullName: 'Registrar Test',
  role: 'REGISTRAR' as const,
};

test('Programme catalogue seed preserves verified vs To be confirmed fields honestly', () => {
  const items = buildProgrammeCatalogueSeed('2026-01-01T00:00:00.000Z');
  assert.equal(items.length, 6);

  const cict = items.find((p) => p.code === 'CICT-L5')!;
  assert.equal(cict.duration, '1 Year');
  assert.equal(cict.trimesterStructure, '3 Trimesters');
  assert.equal(cict.awardingBody, 'TVET CDACC');
  assert.equal(cict.entryRequirements, 'KCSE D (Plain) or equivalent recognised qualification');
  assert.equal(cict.verificationStatus, 'VERIFIED');
  assert.equal(cict.tuitionDisplay, 'Contact Admissions');

  const dict = items.find((p) => p.code === 'DICT-L6')!;
  assert.equal(dict.duration, '2 Years');
  assert.equal(dict.trimesterStructure, '6 Trimesters');
  assert.equal(dict.awardingBody, 'TVET CDACC');
  assert.equal(dict.entryRequirements, 'KCSE C- or Certificate in ICT Level 5');
  assert.equal(dict.verificationStatus, 'VERIFIED');

  for (const code of ['DAF-L6', 'DBIT-L6', 'DCS-L6', 'DSE-L6']) {
    const p = items.find((item) => item.code === code)!;
    assert.equal(p.duration, 'To be confirmed', `${code} duration must stay To be confirmed`);
    assert.equal(p.trimesterStructure, 'To be confirmed', `${code} trimesters must stay To be confirmed`);
    assert.equal(p.entryRequirements, 'To be confirmed', `${code} entry must stay To be confirmed`);
    assert.equal(p.awardingBody, 'To be confirmed', `${code} awarding body must stay To be confirmed`);
    assert.equal(p.verificationStatus, 'PENDING_REGISTRAR');
    assert.equal(p.tuitionDisplay, 'Contact Admissions');
  }
});

test('8 department seed uses DRAFT status, empty programmes, no assignments field, and non-destructive merge', () => {
  const seed = buildDepartmentSeed('2026-01-01T00:00:00.000Z');
  assert.equal(seed.length, 8);
  for (const dept of seed) {
    assert.equal(dept.status, 'DRAFT');
    assert.equal(dept.showOnPublicWebsite, false);
    assert.deepEqual(dept.programmes, []);
    assert.equal('assignments' in dept, false);
  }

  // Existing edited department with matching ID or code must NOT be overwritten or duplicated
  const existing = [
    {
      ...seed[0],
      name: 'Custom Edited ICT School',
      status: 'PUBLISHED' as const,
      showOnPublicWebsite: true,
    },
    {
      ...seed[5],
      id: 'wdept-ai', // legacy ID with same code AI-DS
      name: 'Legacy AI Department',
    },
  ];
  const merged = mergeDepartmentCatalogueSeed(existing, '2026-02-01T00:00:00.000Z');
  assert.equal(merged.length, 8);
  assert.equal(merged.find((d) => d.code === 'ICT-CS')?.name, 'Custom Edited ICT School');
  assert.equal(merged.filter((d) => d.code === 'AI-DS').length, 1);
  assert.equal(merged.find((d) => d.code === 'AI-DS')?.id, 'wdept-ai');
});

test('Draft programme is hidden publicly and workflow transitions write audit logs', () => {
  const db = makeTestDb();
  const draft = programmeCatalogueService.createProgramme(
    ADMIN_ACTOR,
    {
      code: 'DNET-L6',
      title: 'Diploma in Network Engineering',
      departmentId: 'wdept-ict',
      shortDescription: 'Draft programme.',
    },
    db
  );
  assert.equal(draft.status, 'DRAFT');
  assert.equal(draft.showOnPublicWebsite, false);
  assert.equal(programmeCatalogueService.getPublicBySlugOrCode(draft.slug, false, db), null);

  programmeCatalogueService.transitionStatus(ADMIN_ACTOR, draft.id, 'SUBMIT', db);
  assert.equal(draft.status, 'PENDING_APPROVAL');
  programmeCatalogueService.transitionStatus(ADMIN_ACTOR, draft.id, 'APPROVE', db);
  assert.equal(draft.status, 'PUBLISHED');
  assert.equal(draft.showOnPublicWebsite, true);
  assert.ok(programmeCatalogueService.getPublicBySlugOrCode(draft.slug, false, db));

  programmeCatalogueService.transitionStatus(ADMIN_ACTOR, draft.id, 'ARCHIVE', db);
  assert.equal(draft.status, 'ARCHIVED');
  assert.equal(draft.admissionsOpen, false);
  assert.equal(programmeCatalogueService.getPublicBySlugOrCode(draft.slug, false, db), null);

  const logs = programmeCatalogueService.listAuditLogs(20, db);
  assert.ok(logs.length >= 4);
  assert.equal(logs[0].entityType, 'PROGRAMME_CATALOGUE');
});

test('Dynamic department programme lookup counts only published programmes', () => {
  const db = makeTestDb();
  const ictBefore = programmeCatalogueService.getPublishedForDepartment(db, {
    id: 'wdept-ict',
    code: 'ICT-CS',
  });
  assert.equal(ictBefore.length, 4); // CICT-L5, DICT-L6, DCS-L6, DSE-L6

  const draft = programmeCatalogueService.createProgramme(
    ADMIN_ACTOR,
    { code: 'IOT-L5', title: 'Certificate in IoT', departmentId: 'wdept-ict' },
    db
  );
  assert.equal(
    programmeCatalogueService.getPublishedForDepartment(db, { id: 'wdept-ict', code: 'ICT-CS' }).length,
    4
  );

  programmeCatalogueService.transitionStatus(ADMIN_ACTOR, draft.id, 'PUBLISH', db);
  assert.equal(
    programmeCatalogueService.getPublishedForDepartment(db, { id: 'wdept-ict', code: 'ICT-CS' }).length,
    5
  );
});

test('resolveProgrammeSelection and validateApplicationProgramme reject tampered, unknown, closed, and invalid-campus requests', () => {
  const db = makeTestDb();
  const publicItems = programmeCatalogueService.listPublic({}, db).items;

  // Safe URL resolution
  const okSel = resolveProgrammeSelection(publicItems, '?programmeCode=dict-l6&programmeName=FAKE');
  assert.equal(okSel.error, null);
  assert.equal(okSel.selected?.code, 'DICT-L6');
  assert.equal(okSel.selected?.title, 'Diploma in Information Communication Technology');

  const badSel = resolveProgrammeSelection(publicItems, '?programmeCode=UNKNOWN-99');
  assert.equal(badSel.selected, null);
  assert.match(badSel.error ?? '', /not currently available/i);

  // Server validation: valid request returns canonical programme name & department
  const valid = validateApplicationProgramme(
    {
      programmeCode: 'DICT-L6',
      programmeName: 'Tampered Fake Name',
      campusName: 'Nairobi Main Campus',
      studyMode: 'Full-time',
      intakeName: 'January 2027 Intake',
    },
    db
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.canonical?.programmeCode, 'DICT-L6');
  assert.equal(valid.canonical?.programmeName, 'Diploma in Information Communication Technology');
  assert.equal(valid.canonical?.departmentName, 'ICT & Computer Science');

  // Server validation: rejects invalid campus
  const wrongCampus = validateApplicationProgramme(
    {
      programmeCode: 'DAF-L6',
      campusName: 'Mombasa Coastal Campus',
    },
    db
  );
  assert.equal(wrongCampus.valid, false);
  assert.match(wrongCampus.error ?? '', /not offered at/i);

  // Server validation: rejects invalid study mode
  const wrongMode = validateApplicationProgramme(
    {
      programmeCode: 'CICT-L5',
      campusName: 'Nairobi Main Campus',
      studyMode: 'Online',
    },
    db
  );
  assert.equal(wrongMode.valid, false);
  assert.match(wrongMode.error ?? '', /Study mode/i);

  // Server validation: rejects closed programme
  const dict = db.websiteProgrammes!.find((p) => p.code === 'DICT-L6')!;
  programmeCatalogueService.updateIntakes(ADMIN_ACTOR, dict.id, false, undefined, db);
  const closed = validateApplicationProgramme({ programmeCode: 'DICT-L6' }, db);
  assert.equal(closed.valid, false);
  assert.match(closed.error ?? '', /closed/i);

  // Server validation: rejects unknown code
  const unknown = validateApplicationProgramme({ programmeCode: 'NO-SUCH-CODE' }, db);
  assert.equal(unknown.valid, false);
});

test('SSR smoke render for public catalogue, details, CMS panel, and admissions queue', () => {
  const catHtml = renderToStaticMarkup(
    React.createElement(ProgrammeCataloguePage, {
      onViewDetails: () => undefined,
      onApplyProgramme: () => undefined,
    })
  );
  assert.match(catHtml, /Explore Our Competency-Based Programmes/);

  const detailHtml = renderToStaticMarkup(
    React.createElement(ProgrammeDetailsPage, {
      slug: 'diploma-in-information-communication-technology',
      onBack: () => undefined,
      onApply: () => undefined,
    })
  );
  assert.ok(detailHtml.length > 50);

  const cmsHtml = renderToStaticMarkup(
    React.createElement(ProgrammeCatalogueCmsPanel, {
      user: {
        id: 'u1',
        employeeNumber: 'EMP-1',
        fullName: 'Registrar',
        email: 'reg@hitech.ac.ke',
        role: 'REGISTRAR',
        roleTitle: 'Registrar',
        department: 'Registry',
        campus: 'Nairobi',
        permissions: [
          'website.content.view',
          'website.department.create',
          'website.department.edit',
          'website.department.publish',
          'website.content.approve',
        ],
      } as never,
    })
  );
  assert.match(cmsHtml, /Central Programme Catalogue/);

  const queueHtml = renderToStaticMarkup(React.createElement(AdmissionsApplicationQueue));
  assert.match(queueHtml, /Admissions Application Queue/);
});
