import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Menu,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { StaffButton, StaffStatusTag } from '../components/StaffDashboardUI';
import {
  cmsPublishingApi,
  type CmsNavItem,
  type CmsPageItem,
  type CmsPageSectionItem,
  type CmsSectionType,
} from './cmsPublishingApi';

const SECTION_TYPES: CmsSectionType[] = [
  'HERO',
  'RICH_TEXT',
  'MEDIA_GRID',
  'DOCUMENT_LIST',
  'FAQ',
  'CALL_TO_ACTION',
];

interface CmsPagesMenusPanelProps {
  canApprove: boolean;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export default function CmsPagesMenusPanel({
  canApprove,
  onNotice,
  onError,
}: CmsPagesMenusPanelProps) {
  const [subTab, setSubTab] = useState<'pages' | 'menus'>('pages');
  const [pages, setPages] = useState<CmsPageItem[]>([]);
  const [navItems, setNavItems] = useState<CmsNavItem[]>([]);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [pageForm, setPageForm] = useState({
    id: '',
    slug: '',
    title: '',
    summary: '',
    seoTitle: '',
    seoDescription: '',
    visibility: 'PUBLIC' as 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF',
    scheduledPublishAt: '',
    revisionSummary: '',
    sections: [] as CmsPageSectionItem[],
  });

  const loadData = useCallback(async () => {
    try {
      const [p, n] = await Promise.all([
        cmsPublishingApi.listPages(),
        cmsPublishingApi.listNav(),
      ]);
      setPages(p);
      setNavItems(n);
      if (p.length > 0 && !selectedPageId) {
        selectPage(p[0]);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load pages and navigation.');
    }
  }, [onError, selectedPageId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectPage = (page: CmsPageItem) => {
    setSelectedPageId(page.id);
    setPageForm({
      id: page.id,
      slug: page.slug,
      title: page.title,
      summary: page.summary,
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
      visibility: page.visibility,
      scheduledPublishAt: page.scheduledPublishAt ? page.scheduledPublishAt.slice(0, 16) : '',
      revisionSummary: '',
      sections: [...page.sections].sort((a, b) => a.displayOrder - b.displayOrder),
    });
  };

  const startNewPage = () => {
    setSelectedPageId('NEW');
    setPageForm({
      id: '',
      slug: '',
      title: '',
      summary: '',
      seoTitle: '',
      seoDescription: '',
      visibility: 'PUBLIC',
      scheduledPublishAt: '',
      revisionSummary: 'New page draft',
      sections: [
        {
          id: `sec-${Date.now()}`,
          type: 'HERO',
          heading: '',
          body: '',
          ctaLabel: 'Learn More',
          ctaHref: '/',
          mediaAssetIds: [],
          displayOrder: 1,
          visible: true,
        },
      ],
    });
  };

  const addSection = () => {
    setPageForm((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          id: `sec-${Date.now()}`,
          type: 'RICH_TEXT',
          heading: '',
          body: '',
          ctaLabel: '',
          ctaHref: '',
          mediaAssetIds: [],
          displayOrder: prev.sections.length + 1,
          visible: true,
        },
      ],
    }));
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= pageForm.sections.length) return;
    const copy = [...pageForm.sections];
    [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
    setPageForm({
      ...pageForm,
      sections: copy.map((sec, idx) => ({ ...sec, displayOrder: idx + 1 })),
    });
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const saved = await cmsPublishingApi.savePage({
        id: pageForm.id || undefined,
        slug: pageForm.slug,
        title: pageForm.title,
        summary: pageForm.summary,
        seoTitle: pageForm.seoTitle,
        seoDescription: pageForm.seoDescription,
        visibility: pageForm.visibility,
        scheduledPublishAt: pageForm.scheduledPublishAt || null,
        revisionSummary: pageForm.revisionSummary || 'Updated page sections',
        sections: pageForm.sections,
      });
      onNotice(`Saved page "/${saved.slug}" (v${saved.currentVersion}).`);
      setSelectedPageId(saved.id);
      await loadData();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save page.');
    } finally {
      setSaving(false);
    }
  };

  const handlePageStatus = async (action: 'SUBMIT' | 'APPROVE') => {
    if (!pageForm.id) return;
    try {
      setSaving(true);
      await cmsPublishingApi.transitionEntity({
        entityKind: 'PAGE',
        id: pageForm.id,
        action,
      });
      onNotice(action === 'APPROVE' ? 'Page approved and published.' : 'Page submitted for approval.');
      await loadData();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update page status.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNav = async () => {
    try {
      setSaving(true);
      const saved = await cmsPublishingApi.saveNav(
        navItems.map((item, idx) => ({ ...item, displayOrder: idx + 1 })),
      );
      setNavItems(saved);
      onNotice(`Saved ${saved.length} navigation menu items.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save navigation menu.');
    } finally {
      setSaving(false);
    }
  };

  const activePage = pages.find((p) => p.id === pageForm.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('pages')}
            className={`rounded-lg px-3.5 py-1.5 font-semibold whitespace-nowrap ${
              subTab === 'pages'
                ? 'bg-[#102D50] text-white dark:bg-[#1769AA]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Website Page Builder ({pages.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('menus')}
            className={`rounded-lg px-3.5 py-1.5 font-semibold whitespace-nowrap ${
              subTab === 'menus'
                ? 'bg-[#102D50] text-white dark:bg-[#1769AA]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Menu size={13} className="inline mr-1" /> Navigation &amp; Menus ({navItems.length})
          </button>
        </div>
        {subTab === 'pages' && (
          <StaffButton onClick={startNewPage}>
            <Plus size={14} /> New Page
          </StaffButton>
        )}
      </div>

      {subTab === 'pages' ? (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1.5 h-fit">
            {pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPage(p)}
                className={`w-full rounded-xl p-2.5 text-left text-xs transition-colors border ${
                  selectedPageId === p.id
                    ? 'border-[#1769AA] bg-[#1769AA]/5 dark:bg-sky-950/30'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="font-bold text-[#102D50] dark:text-white truncate">{p.title}</div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="font-mono">/{p.slug}</span>
                  <span className="tabular-nums">v{p.currentVersion}</span>
                </div>
              </button>
            ))}
          </aside>

          <form
            onSubmit={handleSavePage}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#102D50] dark:text-white">
                  {pageForm.id ? `Edit Page: /${pageForm.slug}` : 'Create New CMS Page'}
                </h2>
                {activePage && <StaffStatusTag status={activePage.status} />}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {pageForm.id && activePage?.status === 'DRAFT' && (
                  <StaffButton type="button" variant="secondary" disabled={saving} onClick={() => handlePageStatus('SUBMIT')}>
                    <Send size={13} /> Submit
                  </StaffButton>
                )}
                {pageForm.id && canApprove && activePage?.status !== 'PUBLISHED' && (
                  <StaffButton type="button" variant="success" disabled={saving} onClick={() => handlePageStatus('APPROVE')}>
                    <CheckCircle2 size={13} /> Approve &amp; Publish
                  </StaffButton>
                )}
                <StaffButton type="submit" disabled={saving}>
                  <Save size={13} /> Save Revision
                </StaffButton>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Page Title</span>
                <input
                  required
                  type="text"
                  value={pageForm.title}
                  onChange={(e) => setPageForm({ ...pageForm, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">URL Slug</span>
                <input
                  required
                  type="text"
                  value={pageForm.slug}
                  onChange={(e) => setPageForm({ ...pageForm, slug: e.target.value })}
                  placeholder="about-us"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Page Summary</span>
                <input
                  type="text"
                  value={pageForm.summary}
                  onChange={(e) => setPageForm({ ...pageForm, summary: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">SEO Title</span>
                <input
                  type="text"
                  value={pageForm.seoTitle}
                  onChange={(e) => setPageForm({ ...pageForm, seoTitle: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Visibility</span>
                <select
                  value={pageForm.visibility}
                  onChange={(e) =>
                    setPageForm({ ...pageForm, visibility: e.target.value as 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF' })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                >
                  <option value="PUBLIC">Public Website</option>
                  <option value="STUDENTS_ONLY">Students Portal</option>
                  <option value="INTERNAL_STAFF">Internal Staff</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">SEO Description</span>
                <input
                  type="text"
                  value={pageForm.seoDescription}
                  onChange={(e) => setPageForm({ ...pageForm, seoDescription: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Schedule Publish</span>
                <input
                  type="datetime-local"
                  value={pageForm.scheduledPublishAt}
                  onChange={(e) => setPageForm({ ...pageForm, scheduledPublishAt: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                />
              </label>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-[#102D50] dark:text-white">
                  Page Sections ({pageForm.sections.length})
                </h3>
                <StaffButton type="button" variant="secondary" onClick={addSection}>
                  <Plus size={13} /> Add Section
                </StaffButton>
              </div>
              {pageForm.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      value={sec.type}
                      onChange={(e) => {
                        const copy = [...pageForm.sections];
                        copy[idx] = { ...sec, type: e.target.value as CmsSectionType };
                        setPageForm({ ...pageForm, sections: copy });
                      }}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-semibold text-[#102D50] dark:text-white"
                    >
                      {SECTION_TYPES.map((t) => (
                        <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1">
                      <button type="button" aria-label="Move up" onClick={() => moveSection(idx, -1)} className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"><ArrowUp size={14} /></button>
                      <button type="button" aria-label="Move down" onClick={() => moveSection(idx, 1)} className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"><ArrowDown size={14} /></button>
                      <button
                        type="button"
                        aria-label="Toggle visibility"
                        onClick={() => {
                          const copy = [...pageForm.sections];
                          copy[idx] = { ...sec, visible: !sec.visible };
                          setPageForm({ ...pageForm, sections: copy });
                        }}
                        className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        {sec.visible ? <Eye size={14} /> : <EyeOff size={14} className="text-slate-400" />}
                      </button>
                      <button
                        type="button"
                        aria-label="Remove section"
                        onClick={() =>
                          setPageForm({ ...pageForm, sections: pageForm.sections.filter((_, i) => i !== idx) })
                        }
                        className="rounded p-1 text-slate-400 hover:text-[#B83232]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    placeholder="Section heading"
                    value={sec.heading}
                    onChange={(e) => {
                      const copy = [...pageForm.sections];
                      copy[idx] = { ...sec, heading: e.target.value };
                      setPageForm({ ...pageForm, sections: copy });
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-slate-900 dark:text-white font-semibold"
                  />
                  <textarea
                    rows={3}
                    placeholder="Plain-text section content..."
                    value={sec.body}
                    onChange={(e) => {
                      const copy = [...pageForm.sections];
                      copy[idx] = { ...sec, body: e.target.value };
                      setPageForm({ ...pageForm, sections: copy });
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-slate-900 dark:text-white"
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="CTA button label (optional)"
                      value={sec.ctaLabel}
                      onChange={(e) => {
                        const copy = [...pageForm.sections];
                        copy[idx] = { ...sec, ctaLabel: e.target.value };
                        setPageForm({ ...pageForm, sections: copy });
                      }}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="CTA link (/admissions or https://...)"
                      value={sec.ctaHref}
                      onChange={(e) => {
                        const copy = [...pageForm.sections];
                        copy[idx] = { ...sec, ctaHref: e.target.value };
                        setPageForm({ ...pageForm, sections: copy });
                      }}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              ))}
            </div>

            {activePage && activePage.revisions.length > 0 && (
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300">
                  <History size={14} /> Revision History
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {activePage.revisions.slice(0, 4).map((rev) => (
                    <div key={rev.version} className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px]">
                      <span className="font-bold text-[#102D50] dark:text-white tabular-nums">v{rev.version}</span> · {rev.summary}
                      <div className="text-slate-500 tabular-nums">{rev.actorName} · {rev.createdAt.slice(0, 16).replace('T', ' ')}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        </div>
      ) : (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#102D50] dark:text-white">
                Website Navigation &amp; Menus
              </h2>
              <p className="text-slate-500 dark:text-slate-400">
                Organize header, footer, and portal links. Unsafe script URLs are blocked automatically.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StaffButton
                variant="secondary"
                onClick={() =>
                  setNavItems((prev) => [
                    ...prev,
                    {
                      id: `nav-${Date.now()}`,
                      label: 'New Link',
                      href: '/',
                      group: 'HEADER',
                      displayOrder: prev.length + 1,
                      visible: true,
                      openInNewTab: false,
                      updatedAt: new Date().toISOString(),
                    },
                  ])
                }
              >
                <Plus size={14} /> Add Link
              </StaffButton>
              {canApprove && (
                <StaffButton disabled={saving} onClick={handleSaveNav}>
                  <Save size={14} /> Save Menus
                </StaffButton>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {navItems.map((item, idx) => (
              <div
                key={item.id}
                className="grid gap-2 md:grid-cols-[1fr_1fr_130px_auto] items-center rounded-xl border border-slate-200 dark:border-slate-800 p-2.5"
              >
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => {
                    const copy = [...navItems];
                    copy[idx] = { ...item, label: e.target.value };
                    setNavItems(copy);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-semibold text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={item.href}
                  onChange={(e) => {
                    const copy = [...navItems];
                    copy[idx] = { ...item, href: e.target.value };
                    setNavItems(copy);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono text-slate-900 dark:text-white"
                />
                <select
                  value={item.group}
                  onChange={(e) => {
                    const copy = [...navItems];
                    copy[idx] = { ...item, group: e.target.value as 'HEADER' | 'FOOTER' | 'PORTAL' };
                    setNavItems(copy);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-slate-900 dark:text-white"
                >
                  <option value="HEADER">Header</option>
                  <option value="FOOTER">Footer</option>
                  <option value="PORTAL">Portal</option>
                </select>
                <div className="flex items-center gap-1 justify-end">
                  <button
                    type="button"
                    aria-label="Toggle link visibility"
                    onClick={() => {
                      const copy = [...navItems];
                      copy[idx] = { ...item, visible: !item.visible };
                      setNavItems(copy);
                    }}
                    className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {item.visible ? <Eye size={14} /> : <EyeOff size={14} className="text-slate-400" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete link"
                    onClick={() => setNavItems(navItems.filter((_, i) => i !== idx))}
                    className="rounded p-1.5 text-slate-400 hover:text-[#B83232]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
