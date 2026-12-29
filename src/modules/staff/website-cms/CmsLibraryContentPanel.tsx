import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  Save,
  Send,
  Settings,
} from 'lucide-react';
import { StaffButton, StaffStatusTag } from '../components/StaffDashboardUI';
import {
  cmsPublishingApi,
  type CmsContentItem,
  type CmsContentType,
  type CmsLibraryCategory,
  type CmsLibraryItem,
  type CmsUploadLimits,
} from './cmsPublishingApi';

const LIBRARY_CATEGORIES: CmsLibraryCategory[] = [
  'EBOOK',
  'NEWSPAPER',
  'MAGAZINE',
  'REPORT',
  'HANDBOOK',
  'PROSPECTUS',
];

const CONTENT_TYPES: CmsContentType[] = [
  'NEWS',
  'BLOG',
  'VIDEO',
  'GALLERY_ALBUM',
  'EVENT',
];

interface CmsLibraryContentPanelProps {
  canApprove: boolean;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export default function CmsLibraryContentPanel({
  canApprove,
  onNotice,
  onError,
}: CmsLibraryContentPanelProps) {
  const [subTab, setSubTab] = useState<'library' | 'content' | 'limits'>('library');
  const [libraryItems, setLibraryItems] = useState<CmsLibraryItem[]>([]);
  const [contentItems, setContentItems] = useState<CmsContentItem[]>([]);
  const [limits, setLimits] = useState<CmsUploadLimits>({
    imagesMb: 15,
    pdfsMb: 50,
    officeMb: 50,
    ebooksMb: 100,
    audioMb: 100,
    videosMb: 500,
  });
  const [saving, setSaving] = useState(false);

  const [libForm, setLibForm] = useState({
    title: '',
    category: 'EBOOK' as CmsLibraryCategory,
    description: '',
    authorOrDepartment: '',
    issueRef: '',
    year: new Date().getFullYear(),
    coverImageUrl: '',
    externalUrl: '',
    tags: '',
    visibility: 'PUBLIC' as 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF',
    allowDownload: true,
    scheduledPublishAt: '',
  });

  const [contentForm, setContentForm] = useState({
    type: 'NEWS' as CmsContentType,
    title: '',
    excerpt: '',
    body: '',
    authorName: '',
    department: '',
    coverImageUrl: '',
    externalMediaUrl: '',
    tags: '',
    eventDate: '',
    eventVenue: '',
    visibility: 'PUBLIC' as 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF',
    scheduledPublishAt: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const [lib, cont, lim] = await Promise.all([
        cmsPublishingApi.listLibrary(),
        cmsPublishingApi.listContent(),
        cmsPublishingApi.getUploadLimits(),
      ]);
      setLibraryItems(lib);
      setContentItems(cont);
      setLimits(lim);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load library and content.');
    }
  }, [onError]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveLibrary = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await cmsPublishingApi.saveLibraryItem({
        ...libForm,
        tags: libForm.tags as unknown as string[],
        scheduledPublishAt: libForm.scheduledPublishAt || null,
      });
      setLibForm((prev) => ({ ...prev, title: '', description: '', issueRef: '', externalUrl: '', coverImageUrl: '', tags: '', scheduledPublishAt: '' }));
      onNotice('Added Digital Library item as draft.');
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save library item.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await cmsPublishingApi.saveContent({
        ...contentForm,
        tags: contentForm.tags as unknown as string[],
        eventDate: contentForm.eventDate || null,
        eventVenue: contentForm.eventVenue || null,
        scheduledPublishAt: contentForm.scheduledPublishAt || null,
      });
      setContentForm((prev) => ({ ...prev, title: '', excerpt: '', body: '', coverImageUrl: '', externalMediaUrl: '', tags: '', eventDate: '', eventVenue: '', scheduledPublishAt: '' }));
      onNotice('Saved content entry as draft.');
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save content entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const updated = await cmsPublishingApi.saveUploadLimits(limits);
      setLimits(updated);
      onNotice('Saved configurable upload size policy.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save upload limits.');
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (
    entityKind: 'LIBRARY_ITEM' | 'CONTENT',
    id: string,
    action: 'SUBMIT' | 'APPROVE',
  ) => {
    try {
      await cmsPublishingApi.transitionEntity({ entityKind, id, action });
      onNotice(action === 'APPROVE' ? 'Approved and published.' : 'Submitted for approval.');
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-xs">
        <button
          type="button"
          onClick={() => setSubTab('library')}
          className={`rounded-lg px-3.5 py-1.5 font-semibold whitespace-nowrap ${
            subTab === 'library'
              ? 'bg-[#102D50] text-white dark:bg-[#1769AA]'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <BookOpen size={13} className="inline mr-1" /> Digital Library ({libraryItems.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('content')}
          className={`rounded-lg px-3.5 py-1.5 font-semibold whitespace-nowrap ${
            subTab === 'content'
              ? 'bg-[#102D50] text-white dark:bg-[#1769AA]'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <FileText size={13} className="inline mr-1" /> News, Videos, Gallery &amp; Events ({contentItems.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('limits')}
          className={`rounded-lg px-3.5 py-1.5 font-semibold whitespace-nowrap ${
            subTab === 'limits'
              ? 'bg-[#102D50] text-white dark:bg-[#1769AA]'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Settings size={13} className="inline mr-1" /> Upload Limits Policy
        </button>
      </div>

      {subTab === 'library' && (
        <div className="space-y-5">
          <form onSubmit={handleSaveLibrary} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <h2 className="text-base font-bold text-[#102D50] dark:text-white">Add eBook, Newspaper, Magazine or Report</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input required type="text" placeholder="Publication title" value={libForm.title} onChange={(e) => setLibForm({ ...libForm, title: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white lg:col-span-2" />
              <select value={libForm.category} onChange={(e) => setLibForm({ ...libForm, category: e.target.value as CmsLibraryCategory })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white">
                {LIBRARY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={libForm.visibility} onChange={(e) => setLibForm({ ...libForm, visibility: e.target.value as 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF' })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white">
                <option value="PUBLIC">Public Website</option>
                <option value="STUDENTS_ONLY">Students Portal</option>
                <option value="INTERNAL_STAFF">Internal Staff</option>
              </select>
              <input type="text" placeholder="Author or department" value={libForm.authorOrDepartment} onChange={(e) => setLibForm({ ...libForm, authorOrDepartment: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white" />
              <input type="text" placeholder="Issue / ISBN reference" value={libForm.issueRef} onChange={(e) => setLibForm({ ...libForm, issueRef: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white" />
              <input type="number" min={2000} max={2100} value={libForm.year} onChange={(e) => setLibForm({ ...libForm, year: Number(e.target.value) })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white tabular-nums" />
              <input type="datetime-local" value={libForm.scheduledPublishAt} onChange={(e) => setLibForm({ ...libForm, scheduledPublishAt: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white" />
              <input type="text" placeholder="Short description" value={libForm.description} onChange={(e) => setLibForm({ ...libForm, description: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white lg:col-span-2" />
              <input type="text" placeholder="Document URL (optional)" value={libForm.externalUrl} onChange={(e) => setLibForm({ ...libForm, externalUrl: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white" />
              <input type="text" placeholder="Tags (comma separated)" value={libForm.tags} onChange={(e) => setLibForm({ ...libForm, tags: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={libForm.allowDownload} onChange={(e) => setLibForm({ ...libForm, allowDownload: e.target.checked })} />
                Allow public download
              </label>
              <StaffButton type="submit" disabled={saving}><Save size={14} /> Add to Library</StaffButton>
            </div>
          </form>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-bold">Title</th>
                  <th className="py-2 pr-3 font-bold">Category</th>
                  <th className="py-2 pr-3 font-bold">Year</th>
                  <th className="py-2 pr-3 font-bold">Visibility</th>
                  <th className="py-2 pr-3 font-bold">Status</th>
                  <th className="py-2 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {libraryItems.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#102D50] dark:text-white">{item.title}</div>
                      <div className="text-[11px] text-slate-500">{item.authorOrDepartment}{item.issueRef ? ` · ${item.issueRef}` : ''}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-slate-600 dark:text-slate-300">{item.category}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-600 dark:text-slate-300">{item.year}</td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{item.visibility}</td>
                    <td className="py-2.5 pr-3"><StaffStatusTag status={item.status} /></td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                      {item.status === 'DRAFT' && (
                        <button type="button" onClick={() => handleTransition('LIBRARY_ITEM', item.id, 'SUBMIT')} className="text-[#1769AA] font-semibold hover:underline"><Send size={12} className="inline mr-0.5" />Submit</button>
                      )}
                      {canApprove && item.status !== 'PUBLISHED' && (
                        <button type="button" onClick={() => handleTransition('LIBRARY_ITEM', item.id, 'APPROVE')} className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"><CheckCircle2 size={12} className="inline mr-0.5" />Publish</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {subTab === 'content' && (
        <div className="space-y-5">
          <form onSubmit={handleSaveContent} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <h2 className="text-base font-bold text-[#102D50] dark:text-white">Create News, Blog, Video, Gallery Album or Event</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input required type="text" placeholder="Headline or album title" value={contentForm.title} onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white lg:col-span-2" />
              <select value={contentForm.type} onChange={(e) => setContentForm({ ...contentForm, type: e.target.value as CmsContentType })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white">
                {CONTENT_TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
              </select>
              <select value={contentForm.visibility} onChange={(e) => setContentForm({ ...contentForm, visibility: e.target.value as 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF' })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white">
                <option value="PUBLIC">Public Website</option>
                <option value="STUDENTS_ONLY">Students Portal</option>
                <option value="INTERNAL_STAFF">Internal Staff</option>
              </select>
              <input type="text" placeholder="Excerpt" value={contentForm.excerpt} onChange={(e) => setContentForm({ ...contentForm, excerpt: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white lg:col-span-2" />
              <input type="text" placeholder="Video / Media URL (optional)" value={contentForm.externalMediaUrl} onChange={(e) => setContentForm({ ...contentForm, externalMediaUrl: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white" />
              <input type="text" placeholder="Tags (comma separated)" value={contentForm.tags} onChange={(e) => setContentForm({ ...contentForm, tags: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white" />
              <textarea rows={3} placeholder="Full story or event details..." value={contentForm.body} onChange={(e) => setContentForm({ ...contentForm, body: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white lg:col-span-4" />
              {contentForm.type === 'EVENT' && (
                <>
                  <input type="datetime-local" value={contentForm.eventDate} onChange={(e) => setContentForm({ ...contentForm, eventDate: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white" />
                  <input type="text" placeholder="Event venue" value={contentForm.eventVenue} onChange={(e) => setContentForm({ ...contentForm, eventVenue: e.target.value })} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white lg:col-span-2" />
                </>
              )}
            </div>
            <div className="flex justify-end">
              <StaffButton type="submit" disabled={saving}><Save size={14} /> Save Draft</StaffButton>
            </div>
          </form>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-bold">Title</th>
                  <th className="py-2 pr-3 font-bold">Type</th>
                  <th className="py-2 pr-3 font-bold">Author</th>
                  <th className="py-2 pr-3 font-bold">Status</th>
                  <th className="py-2 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {contentItems.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#102D50] dark:text-white">{item.title}</div>
                      <div className="text-[11px] text-slate-500">{item.department} · v{item.currentVersion}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-slate-600 dark:text-slate-300">{item.type.replace(/_/g, ' ')}</td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{item.authorName}</td>
                    <td className="py-2.5 pr-3"><StaffStatusTag status={item.status} /></td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                      {item.status === 'DRAFT' && (
                        <button type="button" onClick={() => handleTransition('CONTENT', item.id, 'SUBMIT')} className="text-[#1769AA] font-semibold hover:underline"><Send size={12} className="inline mr-0.5" />Submit</button>
                      )}
                      {canApprove && item.status !== 'PUBLISHED' && (
                        <button type="button" onClick={() => handleTransition('CONTENT', item.id, 'APPROVE')} className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"><CheckCircle2 size={12} className="inline mr-0.5" />Publish</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {subTab === 'limits' && (
        <form onSubmit={handleSaveLimits} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
          <div>
            <h2 className="text-base font-bold text-[#102D50] dark:text-white">Configurable Category Upload Limits (MB)</h2>
            <p className="text-slate-500 dark:text-slate-400">
              Policy targets across asset classes. Note: direct single-request uploads currently enforce the 25 MB server body limit; larger videos require resumable direct-to-object-storage uploads.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([
              ['imagesMb', 'Images (MB)'],
              ['pdfsMb', 'PDFs (MB)'],
              ['officeMb', 'Word / Excel / PowerPoint (MB)'],
              ['ebooksMb', 'eBooks (MB)'],
              ['audioMb', 'Audio (MB)'],
              ['videosMb', 'Videos (MB)'],
            ] as const).map(([key, label]) => (
              <label key={key} className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">{label}</span>
                <input
                  type="number"
                  min={1}
                  max={2048}
                  value={limits[key]}
                  disabled={!canApprove}
                  onChange={(e) => setLimits({ ...limits, [key]: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white tabular-nums disabled:opacity-60"
                />
              </label>
            ))}
          </div>
          {canApprove && (
            <div className="flex justify-end">
              <StaffButton type="submit" disabled={saving}><Save size={14} /> Save Limits Policy</StaffButton>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
