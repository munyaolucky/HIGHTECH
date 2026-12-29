import type { WebsiteDepartmentRecord } from './website.types.ts';

type DepartmentSeedContent = Pick<
  WebsiteDepartmentRecord,
  | 'id'
  | 'slug'
  | 'code'
  | 'name'
  | 'shortDescription'
  | 'overview'
  | 'bannerImageUrl'
  | 'hodStaffProfileId'
  | 'contactEmail'
  | 'officeLocation'
  | 'campusName'
  | 'programmes'
  | 'facilities'
  | 'learningOutcomes'
  | 'careerOpportunities'
  | 'announcements'
  | 'faqs'
  | 'featured'
  | 'displayOrder'
  | 'showOnPublicWebsite'
>;

const departmentContent: DepartmentSeedContent[] = [
  {
    id: 'wdept-ict',
    slug: 'ict-computer-science',
    code: 'ICT-CS',
    name: 'ICT & Computer Science',
    shortDescription:
      'Software engineering, networking, cybersecurity and database administration.',
    overview:
      'The Department of ICT & Computer Science provides practical and theoretical training in information technology, software engineering, networking, cybersecurity and database administration. Its learning approach combines classroom instruction, laboratory practice, projects and industry-oriented problem solving.',
    bannerImageUrl: '/src/assets/images/hitech_computing_lab_1794981896260.jpg',
    hodStaffProfileId: null,
    contactEmail: null,
    officeLocation: null,
    campusName: 'Nairobi Main Campus & Westlands Technology Park',
    programmes: [],
    facilities: [
      'Computer programming laboratory',
      'Computer hardware and maintenance laboratory',
      'Networking and infrastructure laboratory',
      'Cybersecurity practical learning space',
      'Database and software development learning space',
    ],
    learningOutcomes: [
      'Develop and maintain software applications.',
      'Configure, manage and troubleshoot computer networks.',
      'Apply cybersecurity principles and safe computing practices.',
      'Design, query and administer relational databases.',
      'Diagnose computer hardware and software faults.',
    ],
    careerOpportunities: [
      'Software Developer',
      'ICT Support Technician',
      'Network Administrator',
      'Cybersecurity Technician',
      'Database Administrator',
      'Systems Support Officer',
    ],
    announcements: [],
    faqs: [],
    featured: true,
    displayOrder: 1,
    showOnPublicWebsite: false,
  },
  {
    id: 'wdept-business',
    slug: 'business-management',
    code: 'BUS-MGT',
    name: 'Business & Management',
    shortDescription:
      'Strategic management, human resource leadership, supply chain operations and entrepreneurship.',
    overview:
      'The Department of Business & Management develops practical business, leadership, organisational, procurement and entrepreneurship skills. Learners explore business operations, management practice, communication and digital tools used in modern organisations.',
    bannerImageUrl: '/src/assets/images/dept_business_finance_1795068915149.jpg',
    hodStaffProfileId: null,
    contactEmail: null,
    officeLocation: null,
    campusName: 'Nairobi Main Campus & Mombasa Coastal Campus',
    programmes: [],
    facilities: [
      'Business learning and presentation room',
      'Computer-based business practice room',
      'Entrepreneurship and innovation learning space',
      'Case-study and group discussion rooms',
    ],
    learningOutcomes: [
      'Prepare and interpret business plans.',
      'Apply management and leadership principles.',
      'Understand procurement and supply chain operations.',
      'Use digital tools for business administration.',
      'Evaluate business opportunities and risks.',
    ],
    careerOpportunities: [
      'Business Administrator',
      'Human Resource Assistant',
      'Procurement Assistant',
      'Operations Assistant',
      'Entrepreneur',
      'Business Development Assistant',
    ],
    announcements: [],
    faqs: [],
    featured: true,
    displayOrder: 2,
    showOnPublicWebsite: false,
  },
  {
    id: 'wdept-accounting',
    slug: 'accounting-finance',
    code: 'ACC-FIN',
    name: 'Accounting & Finance',
    shortDescription:
      'Accounting, financial management, taxation and computerised accounting practice.',
    overview:
      'The Department of Accounting & Finance supports learners pursuing accounting and finance careers. Learning areas include financial accounting, management accounting, taxation, financial management, business mathematics and computerised accounting.',
    bannerImageUrl: '/src/assets/images/hitech_innovation_campus_1794981896251.jpg',
    hodStaffProfileId: null,
    contactEmail: null,
    officeLocation: null,
    campusName: 'Nairobi Main Campus',
    programmes: [],
    facilities: [
      'Computerised accounting laboratory',
      'Accounting and finance learning room',
      'Financial reporting practice facilities',
    ],
    learningOutcomes: [
      'Prepare basic financial statements.',
      'Apply accounting principles and procedures.',
      'Use computerised accounting systems.',
      'Understand taxation and financial controls.',
      'Interpret financial information for decision-making.',
    ],
    careerOpportunities: [
      'Accounts Assistant',
      'Accounts Clerk',
      'Payroll Assistant',
      'Finance Assistant',
      'Tax Assistant',
    ],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 3,
    showOnPublicWebsite: false,
  },
  {
    id: 'wdept-hospitality',
    slug: 'hospitality-tourism',
    code: 'HOS-TRM',
    name: 'Hospitality & Tourism',
    shortDescription:
      'Hotel operations, culinary arts, front-office management and tourism.',
    overview:
      'The Department of Hospitality & Tourism focuses on service excellence, hospitality operations, food production, customer care, tourism operations and professional workplace practice.',
    bannerImageUrl: '/src/assets/images/campus_hero_banner_1794587290452.jpg',
    hodStaffProfileId: null,
    contactEmail: null,
    officeLocation: null,
    campusName: 'Mombasa Coastal Campus & Nairobi Main Campus',
    programmes: [],
    facilities: [
      'Hospitality practical training space',
      'Food production and culinary practice area',
      'Front-office simulation area',
      'Tourism and travel learning room',
    ],
    learningOutcomes: [
      'Apply hospitality customer-care standards.',
      'Understand hotel and accommodation operations.',
      'Demonstrate food production and hygiene principles.',
      'Apply front-office and guest service procedures.',
      'Understand tourism operations and sustainability.',
    ],
    careerOpportunities: [
      'Hotel Operations Assistant',
      'Front Office Assistant',
      'Food Production Assistant',
      'Guest Relations Assistant',
      'Tourism Operations Assistant',
    ],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 4,
    showOnPublicWebsite: false,
  },
  {
    id: 'wdept-engineering',
    slug: 'engineering-technical-studies',
    code: 'ENG-TECH',
    name: 'Engineering & Technical Studies',
    shortDescription:
      'Electrical installation, telecommunications, solar PV systems and mechatronics.',
    overview:
      'The Department of Engineering & Technical Studies provides practical technical learning in engineering-related fields. Training combines theory, workshop practice, safety procedures, equipment handling and competency assessment.',
    bannerImageUrl: '/src/assets/images/dept_engineering_lab_1795068915130.jpg',
    hodStaffProfileId: null,
    contactEmail: null,
    officeLocation: null,
    campusName: 'Westlands Technology Park Campus',
    programmes: [],
    facilities: [
      'Electrical installation workshop',
      'Electronics and telecommunications practice area',
      'Renewable energy and solar PV practice area',
      'Technical drawing and design room',
      'Engineering safety equipment',
    ],
    learningOutcomes: [
      'Apply electrical and workshop safety procedures.',
      'Interpret technical drawings and specifications.',
      'Perform supervised practical installation tasks.',
      'Understand basic telecommunications systems.',
      'Apply maintenance and troubleshooting procedures.',
    ],
    careerOpportunities: [
      'Electrical Installation Assistant',
      'Telecommunications Technician',
      'Solar PV Technician',
      'Engineering Workshop Assistant',
      'Maintenance Technician',
    ],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 5,
    showOnPublicWebsite: false,
  },
  {
    id: 'wdept-ai-data',
    slug: 'artificial-intelligence-data-science',
    code: 'AI-DS',
    name: 'Artificial Intelligence & Data Science',
    shortDescription:
      'Machine learning, statistical data analytics, Python engineering and responsible AI.',
    overview:
      'The Department of Artificial Intelligence & Data Science focuses on data literacy, programming, statistical analysis, machine learning concepts, responsible AI and practical data-driven problem solving.',
    bannerImageUrl: '/src/assets/images/hitech_computing_lab_1794981896260.jpg',
    hodStaffProfileId: null,
    contactEmail: null,
    officeLocation: null,
    campusName: 'Westlands Technology Park Campus',
    programmes: [],
    facilities: [
      'Data science computer laboratory',
      'Programming and machine learning practice space',
      'Data visualisation learning area',
      'Collaborative project workspace',
    ],
    learningOutcomes: [
      'Use Python for data processing and analysis.',
      'Apply descriptive and inferential statistics.',
      'Understand supervised and unsupervised learning.',
      'Communicate data insights using visualisations.',
      'Recognise responsible AI, privacy and data governance principles.',
    ],
    careerOpportunities: [
      'Junior Data Analyst',
      'Python Developer',
      'Business Intelligence Assistant',
      'Data Science Assistant',
      'Machine Learning Support Technician',
    ],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 6,
    showOnPublicWebsite: false,
  },
  {
    id: 'wdept-languages',
    slug: 'languages-communication',
    code: 'LNG-COM',
    name: 'Languages & Communication',
    shortDescription:
      'Academic writing, corporate communication, languages and public relations.',
    overview:
      'The Department of Languages & Communication develops written, spoken, interpersonal and professional communication skills. Learning areas include academic writing, corporate communication, language studies and public relations.',
    bannerImageUrl: '/src/assets/images/student_library_promo_1794587291004.jpg',
    hodStaffProfileId: null,
    contactEmail: null,
    officeLocation: null,
    campusName: 'Nairobi Main Campus',
    programmes: [],
    facilities: [
      'Language and communication classroom',
      'Presentation and public speaking room',
      'Digital learning and research facilities',
    ],
    learningOutcomes: [
      'Prepare clear academic and professional documents.',
      'Deliver effective oral presentations.',
      'Apply professional communication principles.',
      'Understand public relations and audience engagement.',
      'Develop language-learning skills.',
    ],
    careerOpportunities: [
      'Administrative Assistant',
      'Communications Assistant',
      'Public Relations Assistant',
      'Customer Relations Officer',
      'Content Assistant',
    ],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 7,
    showOnPublicWebsite: false,
  },
  {
    id: 'wdept-professional',
    slug: 'professional-certification',
    code: 'PRO-CERT',
    name: 'Professional Certification',
    shortDescription:
      'Professional technology and digital-skills certification preparation.',
    overview:
      'The Department of Professional Certification coordinates professional certification preparation and short-course learning. Certification availability, examination arrangements and authorised provider status must be confirmed before publication.',
    bannerImageUrl: '/src/assets/images/hitech_innovation_campus_1794981896251.jpg',
    hodStaffProfileId: null,
    contactEmail: null,
    officeLocation: null,
    campusName: 'All Campuses',
    programmes: [],
    facilities: [
      'Professional certification training laboratory',
      'Computer-based learning facilities',
      'Networking practice equipment',
      'Digital skills assessment facilities',
    ],
    learningOutcomes: [
      'Develop practical digital and technical skills.',
      'Prepare for relevant professional examinations.',
      'Apply industry-oriented technical knowledge.',
      'Understand professional ethics and continuous learning.',
    ],
    careerOpportunities: [
      'ICT Support Technician',
      'Network Support Technician',
      'Cloud Support Associate',
      'Digital Skills Trainer',
      'Cybersecurity Support Technician',
    ],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 8,
    showOnPublicWebsite: false,
  },
];

export function buildDepartmentSeed(
  now = new Date().toISOString()
): WebsiteDepartmentRecord[] {
  return departmentContent.map((department) => ({
    ...department,
    status: 'DRAFT',
    submittedAt: null,
    approvedAt: null,
    approvedById: null,
    approvedByName: null,
    publishedAt: null,
    archivedAt: null,
    updatedById: 'system',
    updatedByName: 'System Setup',
    createdAt: now,
    updatedAt: now,
  }));
}

/**
 * Inserts only missing department records by ID and code so existing edited CMS
 * records, images, HOD links, and publication states are never overwritten.
 */
export function mergeDepartmentCatalogueSeed(
  existing: WebsiteDepartmentRecord[],
  now = new Date().toISOString()
): WebsiteDepartmentRecord[] {
  const result = existing.slice();
  const seenIds = new Set(result.map((d) => d.id));
  const seenCodes = new Set(result.map((d) => d.code.trim().toUpperCase()));

  for (const dept of buildDepartmentSeed(now)) {
    const codeKey = dept.code.trim().toUpperCase();
    if (!seenIds.has(dept.id) && !seenCodes.has(codeKey)) {
      result.push(dept);
      seenIds.add(dept.id);
      seenCodes.add(codeKey);
    }
  }
  return result;
}
