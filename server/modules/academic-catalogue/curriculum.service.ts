import { CatalogueValidationError, validateDateRange } from './academic-catalogue.validation';

export interface CurriculumRepository {
  findProgramme(id: string): Promise<{ id: string } | null>;
  findVersionByProgrammeAndVersion(programmeId: string, version: string): Promise<{ id: string } | null>;
  findOverlappingVersions(input: { programmeId: string; effectiveFrom: Date; effectiveTo: Date | null; excludeVersionId?: string }): Promise<Array<{ id: string }>>;
  createDraft(input: { programmeId: string; version: string; effectiveFrom: Date; effectiveTo: Date | null; createdBy: string }): Promise<{ id: string }>;
  getVersion(id: string): Promise<{ id: string; status: string; programmeId: string } | null>;
  approveAndPublish(input: { versionId: string; approvedBy: string; publishedAt: Date }): Promise<void>;
}

export class CurriculumService {
  constructor(private readonly repository: CurriculumRepository) {}
  async createDraft(input: { programmeId: string; version: string; effectiveFrom: Date; effectiveTo: Date | null; actorId: string }) {
    const programme = await this.repository.findProgramme(input.programmeId);
    if (!programme) throw new CatalogueValidationError('Programme was not found.', 'PROGRAMME_NOT_FOUND');
    validateDateRange(input.effectiveFrom, input.effectiveTo);
    const duplicate = await this.repository.findVersionByProgrammeAndVersion(input.programmeId, input.version);
    if (duplicate) throw new CatalogueValidationError('This curriculum version already exists.', 'CURRICULUM_VERSION_EXISTS');
    const overlapping = await this.repository.findOverlappingVersions({ programmeId: input.programmeId, effectiveFrom: input.effectiveFrom, effectiveTo: input.effectiveTo });
    if (overlapping.length > 0) throw new CatalogueValidationError('The effective dates overlap another curriculum version.', 'CURRICULUM_DATE_OVERLAP');
    return this.repository.createDraft({ programmeId: input.programmeId, version: input.version, effectiveFrom: input.effectiveFrom, effectiveTo: input.effectiveTo, createdBy: input.actorId });
  }
  async publish(input: { versionId: string; actorId: string; hasApprovalPermission: boolean }) {
    if (!input.hasApprovalPermission) throw new CatalogueValidationError('You are not authorised to publish a curriculum.', 'CURRICULUM_APPROVAL_FORBIDDEN');
    const version = await this.repository.getVersion(input.versionId);
    if (!version) throw new CatalogueValidationError('Curriculum version was not found.', 'CURRICULUM_NOT_FOUND');
    if (version.status !== 'APPROVED') throw new CatalogueValidationError('Only an approved curriculum can be published.', 'CURRICULUM_NOT_APPROVED');
    await this.repository.approveAndPublish({ versionId: input.versionId, approvedBy: input.actorId, publishedAt: new Date() });
  }
}
