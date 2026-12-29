import type { WebsiteProgrammeRecord } from './programmeCatalogue.types.ts';

/**
 * Initial 6 programmes for HIGHTECH INTERNATIONAL COLLEGE.
 *
 * Honesty policy:
 * - CICT-L5 and DICT-L6 use the confirmed TVET CDACC durations, trimesters, and entry grades.
 * - DAF-L6, DBIT-L6, DCS-L6, and DSE-L6 keep unverified duration, trimester structure,
 *   awarding body, and entry requirements explicitly marked "To be confirmed" until
 *   verified and updated by the Registrar in the CMS.
 */
export function buildProgrammeCatalogueSeed(
  now = new Date().toISOString()
): WebsiteProgrammeRecord[] {
  const defaultIntakes = [
    { month: 'January', label: 'January 2027 Intake', isOpen: true, deadline: null },
    { month: 'May', label: 'May 2027 Intake', isOpen: true, deadline: null },
    { month: 'September', label: 'September 2027 Intake', isOpen: true, deadline: null },
  ];

  const items: Omit<
    WebsiteProgrammeRecord,
    | 'submittedAt'
    | 'approvedAt'
    | 'approvedById'
    | 'approvedByName'
    | 'publishedAt'
    | 'archivedAt'
    | 'updatedById'
    | 'updatedByName'
    | 'createdAt'
    | 'updatedAt'
  >[] = [
    {
      id: 'wprog-cict-l5',
      code: 'CICT-L5',
      slug: 'certificate-in-information-communication-technology',
      title: 'Certificate in Information Communication Technology',
      level: 'Certificate',
      nqfLevel: 'Level 5',
      awardingBody: 'TVET CDACC',
      departmentId: 'wdept-ict',
      departmentCode: 'ICT-CS',
      departmentName: 'ICT & Computer Science',
      campusNames: ['Nairobi Main Campus', 'Westlands Technology Park'],
      shortDescription:
        'Practical training in computer maintenance, networking, web design and IT administration.',
      overview:
        'The Certificate in Information Communication Technology (Level 5) provides hands-on foundational competence in computer hardware installation, operating systems, office productivity, networking fundamentals, web design, and database essentials. Graduates qualify for entry-level IT support roles or progression into the Diploma in ICT (Level 6).',
      duration: '1 Year',
      trimesterStructure: '3 Trimesters',
      studyModes: ['Full-time', 'Evening'],
      entryRequirements: 'KCSE D (Plain) or equivalent recognised qualification',
      tuitionAmountKes: null,
      tuitionDisplay: 'Contact Admissions',
      otherFeesNote:
        'Contact the Admissions Office for current trimester tuition, TVET CDACC assessment, and practical lab fees.',
      intakes: defaultIntakes.map((i) => ({ ...i })),
      admissionsOpen: true,
      modulesByTerm: [
        {
          trimester: 'Trimester 1',
          units: [
            { title: 'Computer Hardware & Preventive Maintenance' },
            { title: 'Operating Systems & Office Productivity Tools' },
            { title: 'Communication & Digital Literacy Skills' },
          ],
        },
        {
          trimester: 'Trimester 2',
          units: [
            { title: 'Computer Networking Fundamentals' },
            { title: 'Web Design & Front-End Essentials' },
            { title: 'Relational Database Basics' },
          ],
        },
        {
          trimester: 'Trimester 3',
          units: [
            { title: 'IT Helpdesk & Systems Administration' },
            { title: 'Cyber Safety & Information Ethics' },
            { title: 'Supervised Practical Project / Industrial Attachment' },
          ],
        },
      ],
      learningOutcomes: [
        'Assemble, diagnose, maintain, and repair desktop and laptop computing systems.',
        'Install and configure operating systems and essential business software.',
        'Set up and troubleshoot small-office local area networks (LANs).',
        'Build responsive informational websites and maintain basic databases.',
      ],
      careerOpportunities: [
        'IT Support Technician',
        'Computer Lab Assistant',
        'Network Support Assistant',
        'Junior Web Designer',
        'Helpdesk Officer',
      ],
      documents: [],
      faqs: [
        {
          question: 'Can I progress from CICT-L5 to DICT-L6?',
          answer:
            'Yes. Graduates who complete the Certificate in ICT (Level 5) meet the progression requirement for the Diploma in Information Communication Technology (Level 6).',
        },
        {
          question: 'How do I confirm tuition fees and payment instalments?',
          answer:
            'Please contact Admissions or visit the campus Finance Desk for the official 2027 fee structure and instalment options.',
        },
      ],
      verificationStatus: 'VERIFIED',
      verificationNote: null,
      featured: true,
      displayOrder: 1,
      showOnPublicWebsite: true,
      status: 'PUBLISHED',
      version: 1,
      viewCount: 0,
      applyClickCount: 0,
      seoTitle: 'Certificate in ICT (CICT-L5) | HIGHTECH INTERNATIONAL COLLEGE',
      seoDescription:
        'TVET CDACC Level 5 Certificate in Information Communication Technology at HIGHTECH INTERNATIONAL COLLEGE — 1 Year, 3 Trimesters.',
    },
    {
      id: 'wprog-dict-l6',
      code: 'DICT-L6',
      slug: 'diploma-in-information-communication-technology',
      title: 'Diploma in Information Communication Technology',
      level: 'Diploma',
      nqfLevel: 'Level 6',
      awardingBody: 'TVET CDACC',
      departmentId: 'wdept-ict',
      departmentCode: 'ICT-CS',
      departmentName: 'ICT & Computer Science',
      campusNames: ['Nairobi Main Campus', 'Westlands Technology Park'],
      shortDescription:
        'Comprehensive training in full-stack development, databases, networking, cybersecurity and enterprise IT.',
      overview:
        'The Diploma in Information Communication Technology (Level 6) equips trainees with practical engineering and systems administration competence across software development, relational databases, enterprise networking, cybersecurity controls, and cloud-ready IT operations.',
      duration: '2 Years',
      trimesterStructure: '6 Trimesters',
      studyModes: ['Full-time', 'Evening', 'Weekend'],
      entryRequirements: 'KCSE C- or Certificate in ICT Level 5',
      tuitionAmountKes: null,
      tuitionDisplay: 'Contact Admissions',
      otherFeesNote:
        'Contact the Admissions Office for current trimester tuition, TVET CDACC assessment, and practical lab fees.',
      intakes: defaultIntakes.map((i) => ({ ...i })),
      admissionsOpen: true,
      modulesByTerm: [
        {
          trimester: 'Year 1 · Trimester 1–3',
          units: [
            { title: 'Computer Systems Architecture & Operating Systems' },
            { title: 'Programming & Problem Solving' },
            { title: 'Structured Networking & Routing Fundamentals' },
            { title: 'Web Application Development' },
          ],
        },
        {
          trimester: 'Year 2 · Trimester 4–6',
          units: [
            { title: 'Relational Databases & Enterprise Data Management' },
            { title: 'Information Security & Network Defence' },
            { title: 'Full-Stack Software Systems Project' },
            { title: 'Supervised Industrial Attachment' },
          ],
        },
      ],
      learningOutcomes: [
        'Design, build, test, and deploy full-stack web and enterprise software applications.',
        'Model, secure, and administer relational SQL databases.',
        'Configure switched and routed networks and apply cybersecurity controls.',
        'Deliver IT service support and manage production systems documentation.',
      ],
      careerOpportunities: [
        'Full-Stack Software Developer',
        'Systems & Network Administrator',
        'Database Administrator',
        'Cybersecurity Analyst (Junior)',
        'Enterprise IT Support Specialist',
      ],
      documents: [],
      faqs: [
        {
          question: 'Are evening and weekend modes available?',
          answer:
            'Yes. DICT-L6 offers Full-time, Evening, and Weekend study modes subject to minimum cohort size at each campus.',
        },
        {
          question: 'Is industrial attachment part of the diploma?',
          answer:
            'Yes. Level 6 trainees complete a supervised industrial attachment before final graduation clearance.',
        },
      ],
      verificationStatus: 'VERIFIED',
      verificationNote: null,
      featured: true,
      displayOrder: 2,
      showOnPublicWebsite: true,
      status: 'PUBLISHED',
      version: 1,
      viewCount: 0,
      applyClickCount: 0,
      seoTitle: 'Diploma in ICT (DICT-L6) | HIGHTECH INTERNATIONAL COLLEGE',
      seoDescription:
        'TVET CDACC Level 6 Diploma in Information Communication Technology at HIGHTECH INTERNATIONAL COLLEGE — 2 Years, 6 Trimesters.',
    },
    {
      id: 'wprog-daf-l6',
      code: 'DAF-L6',
      slug: 'diploma-in-accountancy-and-financial-management',
      title: 'Diploma in Accountancy & Financial Management (KASNEB)',
      level: 'Diploma',
      nqfLevel: 'Level 6',
      awardingBody: 'To be confirmed',
      departmentId: 'wdept-accounting',
      departmentCode: 'ACC-FIN',
      departmentName: 'Accounting & Finance',
      campusNames: ['Nairobi Main Campus'],
      shortDescription:
        'Accounting, financial reporting, taxation and financial management pathway. Detailed curriculum pending Registrar confirmation.',
      overview:
        'The Diploma in Accountancy & Financial Management (KASNEB) supports learners preparing for accounting, financial management, and taxation careers. Official duration, trimester structure, entry requirements, approved units, and awarding body confirmation are pending Registrar verification before final publication.',
      duration: 'To be confirmed',
      trimesterStructure: 'To be confirmed',
      studyModes: ['To be confirmed'],
      entryRequirements: 'To be confirmed',
      tuitionAmountKes: null,
      tuitionDisplay: 'Contact Admissions',
      otherFeesNote:
        'Official tuition, examination, and registration fees will be confirmed by Admissions and the Registrar.',
      intakes: defaultIntakes.map((i) => ({ ...i })),
      admissionsOpen: true,
      modulesByTerm: [],
      learningOutcomes: [],
      careerOpportunities: [
        'Accounts Assistant',
        'Finance Assistant',
        'Payroll Assistant',
        'Tax Support Associate',
      ],
      documents: [],
      faqs: [
        {
          question: 'When will the full unit structure and entry grade be published?',
          answer:
            'The programme title references KASNEB. Official awarding body, duration, trimester plan, and minimum entry grade are pending Registrar verification — please contact Admissions for up-to-date guidance.',
        },
      ],
      verificationStatus: 'PENDING_REGISTRAR',
      verificationNote:
        'Title notes KASNEB; official awarding body, duration, trimester structure, entry grade, and approved modules must be confirmed by the Registrar.',
      featured: true,
      displayOrder: 3,
      showOnPublicWebsite: true,
      status: 'PUBLISHED',
      version: 1,
      viewCount: 0,
      applyClickCount: 0,
      seoTitle: 'Diploma in Accountancy & Financial Management (DAF-L6) | HIGHTECH',
      seoDescription:
        'Diploma in Accountancy & Financial Management (KASNEB) at HIGHTECH INTERNATIONAL COLLEGE — details pending Registrar confirmation.',
    },
    {
      id: 'wprog-dbit-l6',
      code: 'DBIT-L6',
      slug: 'diploma-in-business-information-technology',
      title: 'Diploma in Business Information Technology',
      level: 'Diploma',
      nqfLevel: 'Level 6',
      awardingBody: 'To be confirmed',
      departmentId: 'wdept-business',
      departmentCode: 'BUS-MGT',
      departmentName: 'Business & Management',
      campusNames: ['Nairobi Main Campus'],
      shortDescription:
        'Cross-disciplinary business operations and information technology programme. Detailed curriculum pending Registrar confirmation.',
      overview:
        'The Diploma in Business Information Technology bridges core business operations and enterprise digital systems. Official duration, trimester structure, entry requirements, approved units, and awarding body are pending Registrar confirmation.',
      duration: 'To be confirmed',
      trimesterStructure: 'To be confirmed',
      studyModes: ['To be confirmed'],
      entryRequirements: 'To be confirmed',
      tuitionAmountKes: null,
      tuitionDisplay: 'Contact Admissions',
      otherFeesNote: 'Contact Admissions for confirmed fee details and intake schedules.',
      intakes: defaultIntakes.map((i) => ({ ...i })),
      admissionsOpen: true,
      modulesByTerm: [],
      learningOutcomes: [],
      careerOpportunities: [
        'Business Systems Assistant',
        'ERP Operations Support',
        'Digital Business Administrator',
      ],
      documents: [],
      faqs: [
        {
          question: 'How can I confirm entry requirements for DBIT-L6?',
          answer:
            'Official entry requirements, duration, and awarding body are pending Registrar verification. Contact Admissions to enquire.',
        },
      ],
      verificationStatus: 'PENDING_REGISTRAR',
      verificationNote:
        'Duration, trimester structure, entry requirements, awarding body, and approved units pending Registrar confirmation.',
      featured: false,
      displayOrder: 4,
      showOnPublicWebsite: true,
      status: 'PUBLISHED',
      version: 1,
      viewCount: 0,
      applyClickCount: 0,
      seoTitle: 'Diploma in Business Information Technology (DBIT-L6) | HIGHTECH',
      seoDescription:
        'Diploma in Business Information Technology at HIGHTECH INTERNATIONAL COLLEGE — details pending Registrar confirmation.',
    },
    {
      id: 'wprog-dcs-l6',
      code: 'DCS-L6',
      slug: 'diploma-in-cybersecurity-and-digital-forensics',
      title: 'Diploma in Cybersecurity & Digital Forensics',
      level: 'Diploma',
      nqfLevel: 'Level 6',
      awardingBody: 'To be confirmed',
      departmentId: 'wdept-ict',
      departmentCode: 'ICT-CS',
      departmentName: 'ICT & Computer Science',
      campusNames: ['Nairobi Main Campus', 'Westlands Technology Park'],
      shortDescription:
        'Defensive security, incident response and digital forensics pathway. Detailed curriculum pending Registrar confirmation.',
      overview:
        'The Diploma in Cybersecurity & Digital Forensics prepares learners for defensive security operations, risk controls, and digital evidence handling. Official duration, trimester structure, entry requirements, approved units, and awarding body are pending Registrar confirmation.',
      duration: 'To be confirmed',
      trimesterStructure: 'To be confirmed',
      studyModes: ['To be confirmed'],
      entryRequirements: 'To be confirmed',
      tuitionAmountKes: null,
      tuitionDisplay: 'Contact Admissions',
      otherFeesNote: 'Contact Admissions for confirmed fee details and intake schedules.',
      intakes: defaultIntakes.map((i) => ({ ...i })),
      admissionsOpen: true,
      modulesByTerm: [],
      learningOutcomes: [],
      careerOpportunities: [
        'Junior Security Operations Analyst',
        'IT Security Support Technician',
        'Digital Forensics Assistant',
      ],
      documents: [],
      faqs: [
        {
          question: 'When will official cybersecurity units and duration be published?',
          answer:
            'Official curriculum details are pending Registrar verification. Please contact Admissions for current guidance.',
        },
      ],
      verificationStatus: 'PENDING_REGISTRAR',
      verificationNote:
        'Duration, trimester structure, entry requirements, awarding body, and approved units pending Registrar confirmation.',
      featured: false,
      displayOrder: 5,
      showOnPublicWebsite: true,
      status: 'PUBLISHED',
      version: 1,
      viewCount: 0,
      applyClickCount: 0,
      seoTitle: 'Diploma in Cybersecurity & Digital Forensics (DCS-L6) | HIGHTECH',
      seoDescription:
        'Diploma in Cybersecurity & Digital Forensics at HIGHTECH INTERNATIONAL COLLEGE — details pending Registrar confirmation.',
    },
    {
      id: 'wprog-dse-l6',
      code: 'DSE-L6',
      slug: 'diploma-in-software-engineering-and-cloud-systems',
      title: 'Diploma in Software Engineering & Cloud Systems',
      level: 'Diploma',
      nqfLevel: 'Level 6',
      awardingBody: 'To be confirmed',
      departmentId: 'wdept-ict',
      departmentCode: 'ICT-CS',
      departmentName: 'ICT & Computer Science',
      campusNames: ['Nairobi Main Campus', 'Westlands Technology Park'],
      shortDescription:
        'Software engineering, APIs and cloud infrastructure pathway. Detailed curriculum pending Registrar confirmation.',
      overview:
        'The Diploma in Software Engineering & Cloud Systems focuses on modern application engineering, automated testing, and cloud deployment practices. Official duration, trimester structure, entry requirements, approved units, and awarding body are pending Registrar confirmation.',
      duration: 'To be confirmed',
      trimesterStructure: 'To be confirmed',
      studyModes: ['To be confirmed'],
      entryRequirements: 'To be confirmed',
      tuitionAmountKes: null,
      tuitionDisplay: 'Contact Admissions',
      otherFeesNote: 'Contact Admissions for confirmed fee details and intake schedules.',
      intakes: defaultIntakes.map((i) => ({ ...i })),
      admissionsOpen: true,
      modulesByTerm: [],
      learningOutcomes: [],
      careerOpportunities: [
        'Junior Software Engineer',
        'Cloud Operations Support Associate',
        'QA & Testing Associate',
      ],
      documents: [],
      faqs: [
        {
          question: 'When will official software engineering modules be confirmed?',
          answer:
            'Official curriculum details are pending Registrar verification. Please contact Admissions for current guidance.',
        },
      ],
      verificationStatus: 'PENDING_REGISTRAR',
      verificationNote:
        'Duration, trimester structure, entry requirements, awarding body, and approved units pending Registrar confirmation.',
      featured: false,
      displayOrder: 6,
      showOnPublicWebsite: true,
      status: 'PUBLISHED',
      version: 1,
      viewCount: 0,
      applyClickCount: 0,
      seoTitle: 'Diploma in Software Engineering & Cloud Systems (DSE-L6) | HIGHTECH',
      seoDescription:
        'Diploma in Software Engineering & Cloud Systems at HIGHTECH INTERNATIONAL COLLEGE — details pending Registrar confirmation.',
    },
  ];

  return items.map((item) => ({
    ...item,
    submittedAt: now,
    approvedAt: now,
    approvedById: 'system',
    approvedByName: 'Initial Catalogue Setup',
    publishedAt: now,
    archivedAt: null,
    updatedById: 'system',
    updatedByName: 'System Setup',
    createdAt: now,
    updatedAt: now,
  }));
}

export function mergeProgrammeCatalogueSeed(
  existing: WebsiteProgrammeRecord[],
  now = new Date().toISOString()
): WebsiteProgrammeRecord[] {
  const result = existing.slice();
  const seenIds = new Set(result.map((p) => p.id));
  const seenCodes = new Set(result.map((p) => p.code.trim().toUpperCase()));

  for (const prog of buildProgrammeCatalogueSeed(now)) {
    const codeKey = prog.code.trim().toUpperCase();
    if (!seenIds.has(prog.id) && !seenCodes.has(codeKey)) {
      result.push(prog);
      seenIds.add(prog.id);
      seenCodes.add(codeKey);
    }
  }
  return result;
}
