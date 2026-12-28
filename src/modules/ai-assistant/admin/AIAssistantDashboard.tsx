import React, { useCallback, useEffect, useState } from 'react';
import {
  HardDrive,
  Upload,
  FileText,
  Trash2,
  CheckCircle2,
  Archive,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import { portalApiJson } from '../../../lib/portalApi';

interface QuotaStatus {
  quotaBytes: number;
  usedBytes: number;
  remainingBytes: number;
  usagePercent: number;
  documentCount: number;
  publishedDocumentCount: number;
}

interface KnowledgeDoc {
  id: string;
  title: string;
  fileName: string;
  category: string;
  sizeBytes: number;
  version: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  indexed: boolean;
  chunkCount: number;
  uploadedAt: string;
}

interface UnansweredItem {
  id: string;
  query: string;
  language: string;
  occurrences: number;
  status: 'OPEN' | 'RESOLVED';
}

interface DashboardPayload {
  settings: {
    enabled: boolean;
    assistantName: string;
    quotaBytes: number;
  };
  quota: QuotaStatus;
  metrics: {
    totalDocuments: number;
    publishedDocuments: number;
    indexedDocuments: number;
    totalChunks: number;
    totalQuestionsAsked: number;
    openUnansweredCount: number;
    feedback: { helpful: number; notHelpful: number };
  };
  aiModelConfigured: boolean;
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AIAssistantDashboard() {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [unanswered, setUnanswered] = useState<UnansweredItem[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('ADMISSIONS');
  const [fileName, setFileName] = useState('prospectus-note.txt');
  const [textContent, setTextContent] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [quotaMbInput, setQuotaMbInput] = useState('100');
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [dRes, kRes, uRes] = await Promise.all([
      portalApiJson<DashboardPayload>('/api/ai-assistant/admin/dashboard'),
      portalApiJson<{ documents: KnowledgeDoc[] }>('/api/ai-assistant/admin/knowledge'),
      portalApiJson<UnansweredItem[]>('/api/ai-assistant/admin/unanswered'),
    ]);
    if (dRes.ok && dRes.data) {
      setDashboard(dRes.data);
      setQuotaMbInput(String(Math.round(dRes.data.quota.quotaBytes / (1024 * 1024))));
    } else if (dRes.error) {
      setNotice(dRes.error);
    }
    if (kRes.ok && kRes.data?.documents) setDocs(kRes.data.documents);
    if (uRes.ok && Array.isArray(uRes.data)) setUnanswered(uRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUploadText = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const res = await portalApiJson('/api/ai-assistant/admin/knowledge/upload', {
      method: 'POST',
      body: {
        title: title.trim() || fileName.trim(),
        fileName: fileName.trim(),
        category,
        textContent,
        publishImmediately: publishNow,
      },
    });
    if (!res.ok) {
      setNotice(res.error || 'Upload rejected.');
      return;
    }
    setTitle('');
    setTextContent('');
    setNotice('Knowledge document uploaded, indexed, and quota updated.');
    void loadAll();
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setNotice(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const contentBase64 = typeof reader.result === 'string' ? reader.result : '';
      const res = await portalApiJson('/api/ai-assistant/admin/knowledge/upload', {
        method: 'POST',
        body: {
          title: file.name.replace(/\.[^.]+$/, ''),
          fileName: file.name,
          mimeType: file.type,
          category,
          contentBase64,
          publishImmediately: publishNow,
        },
      });
      if (!res.ok) {
        setNotice(res.error || 'File upload failed.');
        return;
      }
      setNotice(`Uploaded and indexed ${file.name}.`);
      void loadAll();
    };
    reader.readAsDataURL(file);
  };

  const setDocStatus = async (id: string, status: 'PUBLISHED' | 'ARCHIVED') => {
    const res = await portalApiJson(`/api/ai-assistant/admin/knowledge/${id}`, {
      method: 'PATCH',
      body: { status },
    });
    if (res.ok) void loadAll();
    else setNotice(res.error || 'Status update failed.');
  };

  const removeDoc = async (id: string) => {
    const res = await portalApiJson(`/api/ai-assistant/admin/knowledge/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) void loadAll();
    else setNotice(res.error || 'Delete failed.');
  };

  const saveQuota = async () => {
    const mb = Number(quotaMbInput);
    const res = await portalApiJson('/api/ai-assistant/admin/settings', {
      method: 'PUT',
      body: { quotaMb: mb },
    });
    if (!res.ok) {
      setNotice(res.error || 'Quota update failed.');
      return;
    }
    setNotice(`Knowledge space quota updated to ${mb} MB.`);
    void loadAll();
  };

  const quota = dashboard?.quota;
  const pct = Math.min(100, quota?.usagePercent ?? 0);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <HardDrive size={18} className="text-[#153B70]" />
            AI Knowledge Space (100 MB Quota)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Upload official PDF, TXT, MD, CSV, JSON, or DOCX documents. Only published sources are
            searchable by the public assistant.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 self-start sm:self-auto"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-900 font-medium">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Loading AI Assistant storage metrics...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Storage Used</span>
                <span>
                  {formatMb(quota?.usedBytes ?? 0)} / {formatMb(quota?.quotaBytes ?? 100 * 1024 * 1024)} ({pct}%)
                </span>
              </div>
              <progress
                max={100}
                value={pct}
                aria-label="AI Knowledge Space storage usage"
                className={`w-full h-3 rounded-full overflow-hidden ${
                  pct >= 90
                    ? 'accent-red-600'
                    : pct >= 70
                      ? 'accent-amber-500'
                      : 'accent-[#153B70]'
                }`}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span>Remaining: {formatMb(quota?.remainingBytes ?? 0)}</span>
                <div className="flex items-center gap-2">
                  <label className="font-semibold">Quota (MB):</label>
                  <input
                    type="number"
                    min={1}
                    max={1024}
                    value={quotaMbInput}
                    onChange={(e) => setQuotaMbInput(e.target.value)}
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void saveQuota()}
                    className="px-2.5 py-1 rounded-lg bg-[#153B70] text-white font-bold"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate-500">Documents</div>
                <div className="text-xl font-bold text-slate-900">
                  {dashboard?.metrics.totalDocuments ?? 0}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Published</div>
                <div className="text-xl font-bold text-emerald-700">
                  {dashboard?.metrics.publishedDocuments ?? 0}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Questions</div>
                <div className="text-xl font-bold text-slate-900">
                  {dashboard?.metrics.totalQuestionsAsked ?? 0}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Unanswered</div>
                <div className="text-xl font-bold text-amber-700">
                  {dashboard?.metrics.openUnansweredCount ?? 0}
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleUploadText}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Upload size={16} className="text-[#153B70]" /> Upload Knowledge Document
              </h4>
              <label className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">
                Choose File (.pdf/.txt/.md/.csv/.docx)
                <input
                  type="file"
                  accept=".pdf,.txt,.md,.csv,.json,.docx"
                  className="hidden"
                  onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Document title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="File name (e.g. fees-policy.txt)"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="ADMISSIONS">Admissions</option>
                <option value="PROGRAMMES">Programmes</option>
                <option value="FEES">Fees</option>
                <option value="CAMPUSES">Campuses</option>
                <option value="POLICIES">Policies</option>
                <option value="GENERAL">General</option>
              </select>
            </div>
            <textarea
              rows={3}
              placeholder="Or paste approved official text directly here to index immediately..."
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3 text-xs"
            />
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={publishNow}
                  onChange={(e) => setPublishNow(e.target.checked)}
                />
                Publish immediately for public answers
              </label>
              <button
                type="submit"
                disabled={!textContent.trim()}
                className="px-4 py-2 rounded-xl bg-[#153B70] text-white text-xs font-bold hover:bg-[#0d274d] disabled:opacity-50"
              >
                Upload &amp; Index
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileText size={16} className="text-[#153B70]" /> Knowledge Documents ({docs.length})
            </div>
            {docs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No documents uploaded to the 100 MB Knowledge Space yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {docs.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {d.title}{' '}
                        <span className="text-[10px] font-normal text-slate-500">v{d.version}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {d.fileName} · {(d.sizeBytes / 1024).toFixed(1)} KB · {d.chunkCount} chunks ·{' '}
                        {d.status}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {d.status !== 'PUBLISHED' && (
                        <button
                          type="button"
                          onClick={() => void setDocStatus(d.id, 'PUBLISHED')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 size={12} /> Publish
                        </button>
                      )}
                      {d.status === 'PUBLISHED' && (
                        <button
                          type="button"
                          onClick={() => void setDocStatus(d.id, 'ARCHIVED')}
                          className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-800 font-bold inline-flex items-center gap-1"
                        >
                          <Archive size={12} /> Archive
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void removeDoc(d.id)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                        title="Delete document"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {unanswered.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <HelpCircle size={16} className="text-amber-600" /> Unanswered Visitor Questions
              </h4>
              <div className="divide-y divide-slate-100 text-xs">
                {unanswered.slice(0, 15).map((q) => (
                  <div key={q.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-slate-800">{q.query}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800">
                      {q.occurrences}x · {q.language.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
