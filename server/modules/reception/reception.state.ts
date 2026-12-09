import type { ReceptionOfficeState } from './reception.types.ts';

export function createDefaultReceptionState(): ReceptionOfficeState {
  return {
    visitors: [],
    enquiries: [],
    appointments: [],
    blacklist: [],
    auditLogs: [],
  };
}
