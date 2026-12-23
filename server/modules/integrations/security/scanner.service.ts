import { deepInspect } from '../../../lib/malwareScan.ts';
import type {
  MalwareScannerAdapter,
  ScanRequest,
  ScanResponse,
  SecurityIntegrationConfig,
} from '../integration.types.ts';
import { ClamAvScannerAdapter } from './clamav.adapter.ts';
import { OpswatScannerAdapter } from './opswat.adapter.ts';

export class MultiProviderScannerService {
  constructor(
    private readonly adapters: MalwareScannerAdapter[] = [
      new ClamAvScannerAdapter(),
      new OpswatScannerAdapter(),
    ]
  ) {}

  /**
   * Fail-closed scanner: always runs static inspection first, then executes either the
   * primary configured engine or all enabled configured engines when requireMultipleScans is true.
   */
  async scan(
    request: ScanRequest,
    config: SecurityIntegrationConfig
  ): Promise<{
    allowed: boolean;
    results: ScanResponse[];
    summary: string;
  }> {
    const staticReason = deepInspect(request.fileName, request.buffer);
    if (staticReason) {
      return {
        allowed: false,
        results: [
          {
            provider: config.primary,
            status: 'INFECTED',
            threats: [staticReason],
          },
        ],
        summary: staticReason,
      };
    }

    const enabledSet = new Set(config.enabled);
    const active = [
      ...this.adapters.filter((a) => a.name === config.primary && enabledSet.has(a.name)),
      ...this.adapters.filter((a) => a.name !== config.primary && enabledSet.has(a.name)),
    ].filter((a) => a.isConfigured());

    if (active.length === 0) {
      return {
        allowed: true,
        results: [],
        summary: 'Static inspection passed (no external antivirus engine configured).',
      };
    }

    const targets = config.requireMultipleScans ? active : [active[0]];
    const results: ScanResponse[] = [];

    for (const engine of targets) {
      const result = await engine.scan(request);
      results.push(result);
      if (result.status !== 'CLEAN') {
        return {
          allowed: false,
          results,
          summary: `${engine.name} blocked upload: ${result.threats.join('; ') || result.status}`,
        };
      }
    }

    return {
      allowed: true,
      results,
      summary: `Verified clean by ${targets.map((t) => t.name).join(' + ')}.`,
    };
  }
}

export const multiProviderScannerService = new MultiProviderScannerService();
