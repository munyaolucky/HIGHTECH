import { deepInspect, isClamAvConfigured, scanWithClamAv } from '../../../lib/malwareScan.ts';
import type { MalwareScannerAdapter, ScanRequest, ScanResponse } from '../integration.types.ts';

export class ClamAvScannerAdapter implements MalwareScannerAdapter {
  readonly name = 'CLAMAV' as const;

  isConfigured(): boolean {
    return isClamAvConfigured();
  }

  async scan(request: ScanRequest): Promise<ScanResponse> {
    const staticReason = deepInspect(request.fileName, request.buffer);
    if (staticReason) {
      return {
        provider: this.name,
        status: 'INFECTED',
        threats: [staticReason],
      };
    }

    if (!isClamAvConfigured()) {
      return {
        provider: this.name,
        status: 'ERROR',
        threats: ['ClamAV daemon is not configured (CLAMAV_HOST missing).'],
      };
    }

    const verdict = await scanWithClamAv(request.buffer);
    if (verdict.status === 'CLEAN') {
      return { provider: this.name, status: 'CLEAN', threats: [] };
    }
    if (verdict.status === 'INFECTED') {
      return { provider: this.name, status: 'INFECTED', threats: [verdict.reason] };
    }
    return { provider: this.name, status: 'ERROR', threats: [verdict.reason] };
  }
}
