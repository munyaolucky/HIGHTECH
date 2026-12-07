import { apiRequest } from '../lib/apiClient';
import type { RegistrationIssuance, RegistrationRecordType } from '../types';
import type { BulkCommittedStudent } from '../modules/registration/BulkStudentCsvImport';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export interface RegistrationSequenceSummary {
  type: RegistrationRecordType;
  label: string;
  year: number;
  currentSequence: number;
  nextSequence: number;
  nextRegistrationNumber: string;
  totalIssued: number;
}

export interface RegistrationNumberPreview {
  nextSequence: number;
  nextRegNo: string;
}

export const registrationIssuanceApi = {
  async list(recordType?: RegistrationRecordType): Promise<RegistrationIssuance[]> {
    const params = new URLSearchParams();
    if (recordType) params.set('recordType', recordType);
    const response = await apiRequest<ApiEnvelope<RegistrationIssuance[]>>(
      `/api/registration-issuances${params.size ? `?${params}` : ''}`
    );
    return response.data;
  },

  async getSequenceSummary(
    year: number,
    institutionCode: string
  ): Promise<RegistrationSequenceSummary[]> {
    const params = new URLSearchParams({
      year: String(year),
      institutionCode,
    });
    const response = await apiRequest<ApiEnvelope<RegistrationSequenceSummary[]>>(
      `/api/registration-issuances/sequence-summary?${params}`
    );
    return response.data;
  },

  async peekNextSequence(
    recordType: RegistrationRecordType,
    year: number,
    institutionCode: string
  ): Promise<RegistrationNumberPreview> {
    const summary = await this.getSequenceSummary(year, institutionCode);
    const item = summary.find((entry) => entry.type === recordType);
    if (!item) throw new Error(`No registration sequence configured for ${recordType}.`);
    return {
      nextSequence: item.nextSequence,
      nextRegNo: item.nextRegistrationNumber,
    };
  },

  async issue(input: {
    recordType: RegistrationRecordType;
    year: number;
    institutionCode: string;
    recipientName: string;
    identifierReference: string;
    department?: string;
    programmeOrRole?: string;
    campus?: string;
  }): Promise<RegistrationIssuance> {
    const response = await apiRequest<ApiEnvelope<RegistrationIssuance>>(
      '/api/registration-issuances',
      { method: 'POST', body: input }
    );
    return response.data;
  },

  async verify(registrationNumber: string) {
    const response = await apiRequest<
      ApiEnvelope<{
        isValid: boolean;
        foundInLedger: boolean;
        parsed: {
          institutionCode: string;
          recordType: RegistrationRecordType;
          year: number;
          sequenceNumber: number;
        } | null;
        record: RegistrationIssuance | null;
        error?: string;
      }>
    >('/api/registration-issuances/verify', {
      method: 'POST',
      body: { registrationNumber },
    });
    return response.data;
  },

  async recordCommittedStudents(students: BulkCommittedStudent[]): Promise<void> {
    await apiRequest<ApiEnvelope<RegistrationIssuance[]>>(
      '/api/registration-issuances/committed-students',
      { method: 'POST', body: { students } }
    );
  },
};
