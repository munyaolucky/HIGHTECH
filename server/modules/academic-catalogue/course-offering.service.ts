import { CatalogueValidationError, validateCapacity } from './academic-catalogue.validation';

export interface CourseOfferingRepository {
  findCurriculumUnit(id: string): Promise<{ id: string; curriculumStatus: string } | null>;
  findAcademicPeriod(id: string): Promise<{ id: string; status: string } | null>;
  createOffering(input: { curriculumUnitId: string; academicPeriodId: string; deliveryMode: 'PHYSICAL' | 'ONLINE' | 'HYBRID'; capacity: number; createdBy: string }): Promise<{ id: string }>;
  findOffering(id: string): Promise<{ id: string; status: string } | null>;
  createClassGroup(input: { courseOfferingId: string; name: string; capacity: number; deliveryMode: 'PHYSICAL' | 'ONLINE' | 'HYBRID' }): Promise<{ id: string }>;
}

export class CourseOfferingService {
  constructor(private readonly repository: CourseOfferingRepository) {}
  async createOffering(input: { curriculumUnitId: string; academicPeriodId: string; deliveryMode: 'PHYSICAL' | 'ONLINE' | 'HYBRID'; capacity: number; actorId: string }) {
    validateCapacity(input.capacity);
    const curriculumUnit = await this.repository.findCurriculumUnit(input.curriculumUnitId);
    if (!curriculumUnit) throw new CatalogueValidationError('Curriculum unit was not found.', 'CURRICULUM_UNIT_NOT_FOUND');
    if (curriculumUnit.curriculumStatus !== 'PUBLISHED') throw new CatalogueValidationError('Only units from a published curriculum can be offered.', 'CURRICULUM_NOT_PUBLISHED');
    const period = await this.repository.findAcademicPeriod(input.academicPeriodId);
    if (!period || period.status !== 'ACTIVE') throw new CatalogueValidationError('The academic period is not active.', 'ACADEMIC_PERIOD_NOT_ACTIVE');
    return this.repository.createOffering({ curriculumUnitId: input.curriculumUnitId, academicPeriodId: input.academicPeriodId, deliveryMode: input.deliveryMode, capacity: input.capacity, createdBy: input.actorId });
  }
  async createClassGroup(input: { offeringId: string; name: string; capacity: number; deliveryMode: 'PHYSICAL' | 'ONLINE' | 'HYBRID' }) {
    validateCapacity(input.capacity);
    const offering = await this.repository.findOffering(input.offeringId);
    if (!offering || offering.status === 'CANCELLED') throw new CatalogueValidationError('This course offering cannot receive class groups.', 'OFFERING_UNAVAILABLE');
    return this.repository.createClassGroup({ courseOfferingId: input.offeringId, name: input.name.trim(), capacity: input.capacity, deliveryMode: input.deliveryMode });
  }
}
