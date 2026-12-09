import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPublicCampuses, buildPublicProgrammes, intakeMonths, publicLevel } from '../server/modules/website/publicCatalogue.ts';

const base = {
  departments: [{ id: 'd1', name: 'School of Computing' }],
  intakes: [{ name: 'Sep', startDate: '2026-09-07', active: true }, { name: 'Jan', startDate: '2027-01-11', active: true }, { name: 'Old', startDate: '2025-05-01', active: false }],
  programmes: [
    { id: 'p2', code: 'B', name: 'Zeta Certificate', departmentId: 'd1', level: 'Level 5 Certificate', active: true },
    { id: 'p1', code: 'A', name: 'Alpha Diploma', departmentId: 'd1', level: 'Level 6 Diploma', active: true },
    { id: 'p3', code: 'C', name: 'Retired', departmentId: 'd1', level: 'Level 6 Diploma', active: false },
  ],
};

test('only active programmes are public, sorted, with department and level mapped', () => {
  const rows = buildPublicProgrammes(base);
  assert.deepEqual(rows.map((r) => r.code), ['A', 'B']);
  assert.equal(rows[0].department, 'School of Computing');
  assert.equal(rows[0].level, 'Diploma'); assert.equal(rows[1].level, 'Certificate');
});

test('fees come only from active fee structures; otherwise null (never invented)', () => {
  const rows = buildPublicProgrammes({ ...base, financeFeeStructures: [
    { programmeCode: 'A', totalAmount: 31000, active: true },
    { programmeCode: 'B', totalAmount: 99999, active: false },
  ] });
  assert.equal(rows[0].tuitionPerTerm, 31000); assert.equal(rows[1].tuitionPerTerm, null);
  assert.equal(buildPublicProgrammes(base)[0].tuitionPerTerm, null);
});

test('intake months come from active intakes in calendar order', () => {
  assert.deepEqual(intakeMonths(base.intakes), ['January', 'September']);
  assert.deepEqual(intakeMonths([]), []);
});

test('level and campus mapping', () => {
  assert.equal(publicLevel('Short course'), 'Short Course'); assert.equal(publicLevel('Bachelor Degree'), 'Degree'); assert.equal(publicLevel('NITA trade test'), 'Professional');
  assert.deepEqual(buildPublicCampuses([{ id: 'c1', name: 'Nairobi' }, { id: 'c2', name: 'Closed', active: false }]), [{ id: 'c1', name: 'Nairobi' }]);
});
