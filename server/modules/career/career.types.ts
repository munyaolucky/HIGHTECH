export type CareerPathwayStatus = 'draft' | 'active' | 'archived';

export interface CareerPathway {
  id: string;
  name: string;
  description: string;
  targetRoles: string[];
  requiredCompetencies: string[];
  recommendedCourses: string[];
  status: CareerPathwayStatus;
  createdAt: Date;
}

export type MentorshipStatus = 'requested' | 'approved' | 'active' | 'completed' | 'cancelled';

export interface MentorshipRequest {
  id: string;
  menteeId: string;
  mentorId?: string;
  goals: string[];
  status: MentorshipStatus;
  requestedAt: Date;
  approvedAt?: Date;
  completedAt?: Date;
}

export interface Portfolio {
  id: string;
  userId: string;
  title: string;
  bio: string;
  skills: string[];
  projects: PortfolioProject[];
  isPublic: boolean;
  updatedAt: Date;
}

export interface PortfolioProject {
  id: string;
  title: string;
  description: string;
  url?: string;
  evidenceIds: string[];
}

export type JobStatus = 'open' | 'closed' | 'filled';

export interface JobPosting {
  id: string;
  title: string;
  employer: string;
  description: string;
  requirements: string[];
  location: string;
  type: 'full-time' | 'part-time' | 'internship' | 'contract';
  status: JobStatus;
  postedAt: Date;
  closesAt?: Date;
}

export interface JobApplication {
  id: string;
  jobId: string;
  applicantId: string;
  status: 'submitted' | 'reviewed' | 'shortlisted' | 'interviewed' | 'offered' | 'rejected';
  appliedAt: Date;
  notes?: string;
}

export interface AlumniRecord {
  id: string;
  userId: string;
  graduationYear: number;
  programme: string;
  currentPosition?: string;
  company?: string;
  contactEmail?: string;
  isMentor: boolean;
}
