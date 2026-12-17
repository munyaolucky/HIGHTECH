import type {
  ExamCourseRegistration,
  ExamCourseUnitCatalogItem,
  ExamTimeSlot,
  ExamTimetableModuleState,
  ExamVenue,
} from './examTimetable.types.ts';

export const DEFAULT_EXAM_TIME_SLOTS: ExamTimeSlot[] = [
  {
    id: 'slot-morning',
    label: 'Morning Session',
    startTime: '08:30',
    endTime: '11:30',
    durationMinutes: 180,
  },
  {
    id: 'slot-midday',
    label: 'Midday Session',
    startTime: '12:00',
    endTime: '14:30',
    durationMinutes: 150,
  },
  {
    id: 'slot-afternoon',
    label: 'Afternoon Session',
    startTime: '15:00',
    endTime: '17:30',
    durationMinutes: 150,
  },
];

export const SEED_EXAM_VENUES: ExamVenue[] = [
  {
    id: 'ven-nbo-a1',
    code: 'NBO-HALL-A1',
    name: 'Examination Centre Room A-1',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    venueType: 'WRITTEN_HALL',
    capacity: 65,
    active: true,
  },
  {
    id: 'ven-nbo-main',
    code: 'NBO-MAIN-HALL',
    name: 'Main Assembly Hall',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    venueType: 'WRITTEN_HALL',
    capacity: 180,
    active: true,
  },
  {
    id: 'ven-nbo-b204',
    code: 'NBO-BLK-B204',
    name: 'Complex Block B Room 204',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    venueType: 'WRITTEN_HALL',
    capacity: 48,
    active: true,
  },
  {
    id: 'ven-nbo-lab3b',
    code: 'NBO-CBT-3B',
    name: 'Computing Lab 3B · Tech Block C',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    venueType: 'CBT_LAB',
    capacity: 42,
    active: true,
  },
  {
    id: 'ven-nbo-ailab',
    code: 'NBO-CBT-AI2A',
    name: 'AI Innovation Lab 2A',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    venueType: 'CBT_LAB',
    capacity: 36,
    active: true,
  },
  {
    id: 'ven-wst-aud',
    code: 'WST-AUD-101',
    name: 'Westlands Examination Auditorium W-101',
    campusId: 'cmp-westlands',
    campusName: 'Westlands Technology Park Campus',
    venueType: 'WRITTEN_HALL',
    capacity: 90,
    active: true,
  },
  {
    id: 'ven-wst-cbt',
    code: 'WST-CBT-202',
    name: 'Westlands Cloud & Security Lab W-202',
    campusId: 'cmp-westlands',
    campusName: 'Westlands Technology Park Campus',
    venueType: 'CBT_LAB',
    capacity: 40,
    active: true,
  },
  {
    id: 'ven-mba-hall',
    code: 'MBA-HALL-101',
    name: 'Mombasa Coastal Examination Hall M-101',
    campusId: 'cmp-mombasa',
    campusName: 'Mombasa Coastal Campus',
    venueType: 'WRITTEN_HALL',
    capacity: 75,
    active: true,
  },
  {
    id: 'ven-mba-cbt',
    code: 'MBA-CBT-104',
    name: 'Mombasa Coastal CBT Lab M-104',
    campusId: 'cmp-mombasa',
    campusName: 'Mombasa Coastal Campus',
    venueType: 'CBT_LAB',
    capacity: 35,
    active: true,
  },
];

export const UNIT_CATALOG_METADATA: Record<string, ExamCourseUnitCatalogItem> = {
  'ICT-201': {
    unitCode: 'ICT-201',
    unitTitle: 'Database Systems & PostgreSQL Administration',
    departmentName: 'School of Computing & Informatics',
    examBody: 'TVET CDACC',
    deliveryMode: 'CBT_LAB',
    durationMinutes: 120,
  },
  'ICT-204': {
    unitCode: 'ICT-204',
    unitTitle: 'Web Systems Engineering & REST APIs',
    departmentName: 'School of Computing & Informatics',
    examBody: 'HIGHTECH INTERNAL',
    deliveryMode: 'CBT_LAB',
    durationMinutes: 120,
  },
  'ICT-207': {
    unitCode: 'ICT-207',
    unitTitle: 'Systems Analysis & Software Architecture',
    departmentName: 'School of Computing & Informatics',
    examBody: 'KNEC',
    deliveryMode: 'WRITTEN_HALL',
    durationMinutes: 180,
  },
  'ICT-209': {
    unitCode: 'ICT-209',
    unitTitle: 'Applied Cybersecurity & Network Defense',
    departmentName: 'School of Computing & Informatics',
    examBody: 'NITA',
    deliveryMode: 'CBT_LAB',
    durationMinutes: 120,
  },
  'CSC 301': {
    unitCode: 'CSC 301',
    unitTitle: 'Advanced Data Structures & Algorithms',
    departmentName: 'School of Computing & Informatics',
    examBody: 'KNEC',
    deliveryMode: 'WRITTEN_HALL',
    durationMinutes: 180,
  },
  'ICT 2101': {
    unitCode: 'ICT 2101',
    unitTitle: 'Software Architecture & Design Patterns',
    departmentName: 'School of Computing & Informatics',
    examBody: 'TVET CDACC',
    deliveryMode: 'WRITTEN_HALL',
    durationMinutes: 150,
  },
  'AI 3102': {
    unitCode: 'AI 3102',
    unitTitle: 'Applied Machine Learning & Neural Networks',
    departmentName: 'School of Computing & Informatics',
    examBody: 'HIGHTECH INTERNAL',
    deliveryMode: 'CBT_LAB',
    durationMinutes: 120,
  },
  'NET 303': {
    unitCode: 'NET 303',
    unitTitle: 'Cybersecurity Architectures & Forensics',
    departmentName: 'School of Computing & Informatics',
    examBody: 'NITA',
    deliveryMode: 'CBT_LAB',
    durationMinutes: 120,
  },
  'FIN 201': {
    unitCode: 'FIN 201',
    unitTitle: 'Corporate Financial Reporting & IFRS',
    departmentName: 'Finance & Accounts',
    examBody: 'KASNEB',
    deliveryMode: 'WRITTEN_HALL',
    durationMinutes: 180,
  },
  'ACC 1102': {
    unitCode: 'ACC 1102',
    unitTitle: 'Quantitative Techniques & Taxation',
    departmentName: 'Finance & Accounts',
    examBody: 'KASNEB',
    deliveryMode: 'WRITTEN_HALL',
    durationMinutes: 180,
  },
  'SCM 2101': {
    unitCode: 'SCM 2101',
    unitTitle: 'Procurement Strategy & Public Tendering',
    departmentName: 'Procurement & Supply Chain',
    examBody: 'KNEC',
    deliveryMode: 'WRITTEN_HALL',
    durationMinutes: 150,
  },
};

export function createBaselineCohortRegistrations(): ExamCourseRegistration[] {
  const specs: {
    regNo: string;
    name: string;
    programme: string;
    campusId: string;
    campusName: string;
    units: string[];
  }[] = [
    {
      regNo: 'HCA/STU/2026/001',
      name: 'Amina Wanjiku Kamau',
      programme: 'Diploma in Information Communication Technology',
      campusId: 'cmp-nairobi',
      campusName: 'Nairobi Main Campus',
      units: ['CSC 301', 'ICT 2101', 'AI 3102', 'ICT-201', 'ICT-204', 'ICT-209'],
    },
    {
      regNo: 'HCA/STU/2026/0001',
      name: 'Brian Kiprop Mutai',
      programme: 'Diploma in Information Communication Technology',
      campusId: 'cmp-nairobi',
      campusName: 'Nairobi Main Campus',
      units: ['CSC 301', 'ICT 2101', 'ICT-201', 'ICT-204', 'ICT-207'],
    },
    {
      regNo: 'HCA/STU/2026/004',
      name: 'Mercy Nyambura Karanja',
      programme: 'Diploma in Information Communication Technology',
      campusId: 'cmp-nairobi',
      campusName: 'Nairobi Main Campus',
      units: ['CSC 301', 'AI 3102', 'FIN 201'],
    },
    {
      regNo: 'HCA/STU/2026/005',
      name: 'Daniel Omondi Otieno',
      programme: 'Diploma in Accountancy & Financial Management (KASNEB)',
      campusId: 'cmp-nairobi',
      campusName: 'Nairobi Main Campus',
      units: ['FIN 201', 'ACC 1102', 'SCM 2101'],
    },
    {
      regNo: 'HCA/STU/2026/006',
      name: 'Grace Muthoni Mwangi',
      programme: 'Diploma in Supply Chain & Procurement Management',
      campusId: 'cmp-nairobi',
      campusName: 'Nairobi Main Campus',
      units: ['SCM 2101', 'ACC 1102', 'ICT 2101'],
    },
    {
      regNo: 'HCA/STU/2026/0002',
      name: 'Faith Akinyi Omondi',
      programme: 'Diploma in Software Engineering & Cloud Systems',
      campusId: 'cmp-westlands',
      campusName: 'Westlands Technology Park Campus',
      units: ['CSC 301', 'ICT-204', 'NET 303', 'AI 3102'],
    },
    {
      regNo: 'HCA/STU/2026/007',
      name: 'Victor Kiplagat Tanui',
      programme: 'Diploma in Cybersecurity & Digital Forensics',
      campusId: 'cmp-westlands',
      campusName: 'Westlands Technology Park Campus',
      units: ['NET 303', 'ICT-209', 'CSC 301'],
    },
    {
      regNo: 'HCA/STU/2026/0003',
      name: 'Kelvin Kipchoge Ruto',
      programme: 'Certificate in Information Communication Technology',
      campusId: 'cmp-mombasa',
      campusName: 'Mombasa Coastal Campus',
      units: ['ICT 2101', 'ICT-201', 'FIN 201'],
    },
  ];

  const rows: ExamCourseRegistration[] = [];
  for (const stu of specs) {
    for (const unitCode of stu.units) {
      const meta = UNIT_CATALOG_METADATA[unitCode] ?? {
        unitCode,
        unitTitle: `${unitCode} Institutional Assessment`,
        departmentName: 'School of Computing & Informatics',
        examBody: 'HIGHTECH INTERNAL',
        deliveryMode: 'WRITTEN_HALL',
        durationMinutes: 150,
      };
      rows.push({
        id: `ereg-${stu.regNo.replace(/[^A-Z0-9]/gi, '').toLowerCase()}-${unitCode
          .replace(/[^A-Z0-9]/gi, '')
          .toLowerCase()}`,
        studentRegNo: stu.regNo,
        studentName: stu.name,
        programmeName: stu.programme,
        campusId: stu.campusId,
        campusName: stu.campusName,
        academicPeriodId: 'term-2026-may',
        unitCode: meta.unitCode,
        unitTitle: meta.unitTitle,
        departmentName: meta.departmentName,
        examBody: meta.examBody,
        deliveryMode: meta.deliveryMode,
        durationMinutes: meta.durationMinutes,
        source: 'STORE_SEED',
      });
    }
  }
  return rows;
}

export function createExamTimetableSeed(): ExamTimetableModuleState {
  return {
    venues: SEED_EXAM_VENUES.map((v) => ({ ...v })),
    manualRegistrations: [],
    runs: [],
    auditLogs: [
      {
        id: 'ett-aud-seed-1',
        timestampIso: '2026-05-04T08:30:00.000Z',
        actorId: 'usr-exam-001',
        actorName: 'Dr. Kiprop Chemweno',
        action: 'VENUE_MATRIX_INITIALIZED',
        detail: `Initialized ${SEED_EXAM_VENUES.length} examination halls and CBT labs across 3 campuses.`,
      },
    ],
  };
}
