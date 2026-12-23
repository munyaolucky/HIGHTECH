import {
  isSafeExternalHttpsUrl,
  type MalwareScannerAdapter,
  type ScanRequest,
  type ScanResponse,
} from '../integration.types.ts';

const DEFAULT_OPSWAT_BASE = 'https://api.metadefender.com/v4';

export class OpswatScannerAdapter implements MalwareScannerAdapter {
  readonly name = 'OPSWAT' as const;

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    const key = (env.OPSWAT_API_KEY ?? '').trim();
    const base = (env.OPSWAT_BASE_URL ?? DEFAULT_OPSWAT_BASE).trim();
    return Boolean(key && isSafeExternalHttpsUrl(base));
  }

  async scan(request: ScanRequest): Promise<ScanResponse> {
    const apiKey = (process.env.OPSWAT_API_KEY ?? '').trim();
    const baseUrl = (process.env.OPSWAT_BASE_URL ?? DEFAULT_OPSWAT_BASE).trim().replace(/\/+$/, '');

    if (!apiKey) {
      return {
        provider: this.name,
        status: 'ERROR',
        threats: ['OPSWAT_API_KEY is not configured.'],
      };
    }
    if (!isSafeExternalHttpsUrl(baseUrl)) {
      return {
        provider: this.name,
        status: 'ERROR',
        threats: ['OPSWAT_BASE_URL must be a public https:// URL.'],
      };
    }

    try {
      const uploadRes = await fetch(`${baseUrl}/file`, {
        method: 'POST',
        headers: {
          apikey: apiKey,
          'Content-Type': 'application/octet-stream',
          filename: request.fileName.replace(/[^\w.\-]/g, '_'),
        },
        body: new Uint8Array(request.buffer),
        signal: AbortSignal.timeout(20_000),
      });

      const uploadData = (await uploadRes.json().catch(() => ({}))) as { data_id?: string };
      if (!uploadRes.ok || !uploadData.data_id) {
        return {
          provider: this.name,
          status: 'ERROR',
          threats: [`OPSWAT upload failed (${uploadRes.status}).`],
        };
      }

      const resultRes = await fetch(
        `${baseUrl}/file/${encodeURIComponent(uploadData.data_id)}`,
        {
          headers: { apikey: apiKey, Accept: 'application/json' },
          signal: AbortSignal.timeout(20_000),
        }
      );

      const result = (await resultRes.json().catch(() => ({}))) as {
        scan_results?: {
          scan_all_result_i?: number;
          scan_all_result_a?: string;
        };
      };

      if (!resultRes.ok || !result.scan_results) {
        return {
          provider: this.name,
          status: 'ERROR',
          scanReference: uploadData.data_id,
          threats: ['OPSWAT scan result unavailable.'],
        };
      }

      const code = result.scan_results.scan_all_result_i;
      if (code === 0) {
        return {
          provider: this.name,
          status: 'CLEAN',
          threats: [],
          scanReference: uploadData.data_id,
        };
      }
      if (code === 1 || code === 2) {
        return {
          provider: this.name,
          status: code === 1 ? 'INFECTED' : 'SUSPICIOUS',
          threats: [result.scan_results.scan_all_result_a || 'Threat detected by OPSWAT.'],
          scanReference: uploadData.data_id,
        };
      }

      return {
        provider: this.name,
        status: 'ERROR',
        scanReference: uploadData.data_id,
        threats: [`OPSWAT scan still pending or inconclusive (${String(result.scan_results.scan_all_result_a ?? 'pending')}).`],
      };
    } catch (err) {
      return {
        provider: this.name,
        status: 'ERROR',
        threats: [err instanceof Error ? err.message : 'OPSWAT network error.'],
      };
    }
  }
}
