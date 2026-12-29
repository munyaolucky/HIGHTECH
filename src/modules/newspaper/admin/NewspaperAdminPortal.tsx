import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  FolderOpen,
  Image,
  Inbox,
  LayoutDashboard,
  Newspaper,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { portalApiJson } from '../../../lib/portalApi';
import PublicationsLibraryPanel from './PublicationsLibraryPanel';
import DistributionCentrePanel from './DistributionCentrePanel';

type EditorialTab =
  | 'dashboard'
  | 'articles'
  | 'submissions'
  | 'categories'
  | 'editions'
  | 'media'
  | 'publications'
  | 'distribution'
  | 'review'
  | 'pdf'
  | 'authors'
  | 'analytics'
  | 'settings';

interface AdminArticle {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  bodyParagraphs: string[];
  pullQuote?: string;
  pullQuoteAttribution?: string;
  categorySlug: string;
  section: string;
  authorId: string;
  editionId?: string;
  featuredImageUrl: string;
  featuredImageAlt: string;
  featuredImageCaption: string;
  status: string;
  featuredLead: boolean;
  readTimeMinutes: number;
  viewsCount: number;
  publishedAt: string | null;
  updatedAt: string;
  reviewNote?: string;
  tags: string[];
}

interface AdminSubmission {
  id: string;
  title: string;
  categorySlug: string;
  contributorName: string;
  contributorEmail: string;
  contributorRole: string;
  departmentOrRegNo: string;
  summary: string;
  bodyText: string;
  status: string;
  reviewNote?: string;
  linkedArticleId?: string;
  submittedAt: string;
}

interface AdminOverviewData {
  stats: {
    totalArticles: number;
    publishedArticles: number;
    draftArticles: number;
    pendingReviewCount: number;
    openSubmissionsCount: number;
    totalViews: number;
    totalEditions: number;
    totalDownloads: number;
    subscribersCount: number;
  };
  settings: {
    publicationName: string;
    tagline: string;
    institutionName: string;
    currentVolume: string;
    nextIssuePrefix: string;
    editorialEmail: string;
    newsletterEnabled: boolean;
    submissionsEnabled: boolean;
    printerNotice: string;
  };
  categories: Array<{ id: string; slug: string; name: string; description: string; order: number }>;
  authors: Array<{ id: string; name: string; role: string; department: string; bio: string; email: string; initials: string }>;
  editions: Array<{ id: string; issueNumber: string; title: string; monthLabel: string; year: number; volume: string; summary: string; coverImageUrl: string; highlights: string[]; publishedAt: string; status: string; downloadCount: number }>;
  articles: AdminArticle[];
  submissions: AdminSubmission[];
  media: Array<{ id: string; title: string; url: string; altText: string; caption: string; credit: string; categorySlug: string; aspectRatio: string }>;
  auditLogs: Array<{ id: string; actorName: string; action: string; entityType: string; summary: string; note?: string; timestamp: string }>;
}

const TABS: Array<{ id: EditorialTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'articles', label: 'Articles', icon: FileText },
  { id: 'submissions', label: 'Submissions', icon: Inbox },
  { id: 'categories', label: 'Categories', icon: FolderOpen },
  { id: 'editions', label: 'Editions', icon: BookOpen },
  { id: 'media', label: 'Media Library', icon: Image },
  { id: 'publications', label: 'Publications & Uploads', icon: Upload },
  { id: 'distribution', label: 'Distribution Centre', icon: Send },
  { id: 'review', label: 'Editorial Review', icon: FileCheck2 },
  { id: 'pdf', label: 'PDF Publisher', icon: Download },
  { id: 'authors', label: 'Authors', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function NewspaperAdminPortal() {
  const [activeTab, setActiveTab] = useState<EditorialTab>('dashboard');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [distributeTarget, setDistributeTarget] = useState<{ id: string; title: string } | null>(null);

  // New Article Draft Form
  const [showArticleForm, setShowArticleForm] = useState(false);
  const [articleForm, setArticleForm] = useState({
    title: '',
    subtitle: '',
    categorySlug: 'campus-news',
    section: 'NEWS',
    authorId: 'auth-amina',
    editionId: 'ed-2027-01',
    featuredImageUrl: '/src/assets/images/hightech_times_lead_1798533993150.jpg',
    featuredImageCaption: '',
    pullQuote: '',
    bodyText: '',
    featuredLead: false,
  });

  // Quick creation forms
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '' });
  const [editionForm, setEditionForm] = useState({ title: '', issueNumber: '', monthLabel: '', volume: 'Vol. 14', summary: '', highlightsText: '' });
  const [mediaForm, setMediaForm] = useState({ title: '', url: '', caption: '', credit: 'HIGHTECH TIMES Desk', categorySlug: 'campus-news' });
  const [authorForm, setAuthorForm] = useState({ name: '', role: '', department: '', email: '', bio: '' });
  const [settingsDraft, setSettingsDraft] = useState<AdminOverviewData['settings'] | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const flash = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    const res = await portalApiJson<AdminOverviewData>('/api/newspaper/admin/overview');
    if (res.ok && res.data) {
      setData(res.data);
      setSettingsDraft(res.data.settings);
    } else {
      flash('err', res.error || 'Unable to load editorial workspace (check permissions).');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleCreateArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await portalApiJson('/api/newspaper/admin/articles', {
      method: 'POST',
      body: articleForm,
    });
    if (res.ok) {
      flash('ok', 'Draft article created and sent to editorial workspace.');
      setShowArticleForm(false);
      setArticleForm({ ...articleForm, title: '', subtitle: '', bodyText: '', pullQuote: '', featuredImageCaption: '', featuredLead: false });
      await loadOverview();
    } else {
      flash('err', res.error || 'Could not create article.');
    }
  };

  const handleReviewDecision = async (articleId: string, decision: 'APPROVE' | 'PUBLISH' | 'REQUEST_CHANGES' | 'REJECT' | 'ARCHIVE') => {
    const res = await portalApiJson(`/api/newspaper/admin/articles/${encodeURIComponent(articleId)}/review`, {
      method: 'POST',
      body: { decision, note: reviewNotes[articleId] || '' },
    });
    if (res.ok) {
      flash('ok', `Article action "${decision}" recorded.`);
      await loadOverview();
    } else {
      flash('err', res.error || 'Review action failed.');
    }
  };

  const handleDeleteArticle = async (articleId: string) => {
    const res = await portalApiJson(`/api/newspaper/admin/articles/${encodeURIComponent(articleId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      flash('ok', 'Article removed.');
      await loadOverview();
    } else {
      flash('err', res.error || 'Could not delete article.');
    }
  };

  const handleSubmissionAction = async (submissionId: string, action: 'UNDER_REVIEW' | 'CHANGES_REQUESTED' | 'REJECTED' | 'CONVERT_TO_DRAFT') => {
    const res = await portalApiJson(`/api/newspaper/admin/submissions/${encodeURIComponent(submissionId)}`, {
      method: 'PATCH',
      body: { action, note: reviewNotes[submissionId] || '' },
    });
    if (res.ok) {
      flash('ok', action === 'CONVERT_TO_DRAFT' ? 'Submission converted to draft article.' : `Submission marked ${action}.`);
      await loadOverview();
    } else {
      flash('err', res.error || 'Submission update failed.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await portalApiJson('/api/newspaper/admin/categories', { method: 'POST', body: categoryForm });
    if (res.ok) {
      setCategoryForm({ name: '', description: '' });
      flash('ok', 'Category added.');
      await loadOverview();
    } else flash('err', res.error || 'Could not add category.');
  };

  const handleCreateEdition = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await portalApiJson('/api/newspaper/admin/editions', { method: 'POST', body: { ...editionForm, status: 'PUBLISHED' } });
    if (res.ok) {
      setEditionForm({ title: '', issueNumber: '', monthLabel: '', volume: 'Vol. 14', summary: '', highlightsText: '' });
      flash('ok', 'Edition created and ready for PDF publishing.');
      await loadOverview();
    } else flash('err', res.error || 'Could not create edition.');
  };

  const handleAddMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await portalApiJson('/api/newspaper/admin/media', { method: 'POST', body: mediaForm });
    if (res.ok) {
      setMediaForm({ title: '', url: '', caption: '', credit: 'HIGHTECH TIMES Desk', categorySlug: 'campus-news' });
      flash('ok', 'Photo added to media library.');
      await loadOverview();
    } else flash('err', res.error || 'Could not add media item.');
  };

  const handleAddAuthor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await portalApiJson('/api/newspaper/admin/authors', { method: 'POST', body: authorForm });
    if (res.ok) {
      setAuthorForm({ name: '', role: '', department: '', email: '', bio: '' });
      flash('ok', 'Author profile added.');
      await loadOverview();
    } else flash('err', res.error || 'Could not add author.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    const res = await portalApiJson('/api/newspaper/admin/settings', { method: 'PUT', body: settingsDraft });
    if (res.ok) {
      flash('ok', 'Publication settings saved.');
      await loadOverview();
    } else flash('err', res.error || 'Could not save settings.');
  };

  if (loading && !data) {
    return (
      <div className="p-6 text-sm text-slate-600 dark:text-slate-300">
        Loading HIGHTECH TIMES Editorial Desk...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 bg-white dark:bg-[#111c31] border border-slate-200 dark:border-slate-700 rounded-xl space-y-3">
        <h2 className="text-lg font-bold text-[#102d50] dark:text-white">Editorial Desk Access Required</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {notice?.text || 'Sign in with Communications, Principal, or Administrator permissions to manage HIGHTECH TIMES.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ht-page-header">
        <div>
          <div className="ht-breadcrumbs">Digital Communications / HIGHTECH TIMES</div>
          <h1 className="ht-page-header__title flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-[#b83232]" aria-hidden="true" />
            Editorial Management Dashboard
          </h1>
          <p className="ht-page-header__desc">
            Manage articles, review student &amp; faculty submissions, publish monthly editions, and generate downloadable PDF newspapers.
          </p>
        </div>
        <div className="ht-page-header__actions">
          <a href="/news" target="_blank" rel="noopener noreferrer" className="ht-button ht-button--secondary ht-button--sm">
            Open Public Newspaper
          </a>
          <button type="button" onClick={() => void loadOverview()} className="ht-button ht-button--secondary ht-button--sm">
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('articles');
              setShowArticleForm(true);
            }}
            className="ht-button ht-button--primary ht-button--sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Article
          </button>
        </div>
      </div>

      {notice && (
        <div className={`ht-alert ${notice.type === 'ok' ? 'ht-alert--success' : 'ht-alert--danger'}`}>
          <span className="text-sm font-medium">{notice.text}</span>
        </div>
      )}

      {/* Horizontal Tab Bar */}
      <div className="flex items-center gap-1 overflow-x-auto scrollview-clean border-b border-[var(--ht-border)] pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                active
                  ? 'border-[#b83232] text-[#102d50] dark:text-white bg-white dark:bg-[#111c31]'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-[#102d50] dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatTile label="Published Articles" value={data.stats.publishedArticles} hint={`${data.stats.draftArticles} drafts`} />
            <StatTile label="Total Article Views" value={data.stats.totalViews.toLocaleString()} hint="Cumulative readership" />
            <StatTile label="Open Submissions" value={data.stats.openSubmissionsCount} hint={`${data.stats.pendingReviewCount} awaiting review`} />
            <StatTile label="PDF Downloads" value={data.stats.totalDownloads.toLocaleString()} hint={`${data.stats.subscribersCount} subscribers`} />
          </div>

          <div className="ht-card">
            <div className="ht-card__header">
              <div>
                <h2 className="ht-card__title">Recent Editorial Audit Activity</h2>
                <p className="ht-card__subtitle">Every article approval, submission conversion, edition release, and settings edit</p>
              </div>
            </div>
            <div className="ht-table-wrap border-0 rounded-none">
              <table className="ht-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {data.auditLogs.slice(0, 12).map((log) => (
                    <tr key={log.id}>
                      <td className="font-mono text-xs whitespace-nowrap">{log.timestamp.slice(0, 16).replace('T', ' ')}</td>
                      <td className="font-medium">{log.actorName}</td>
                      <td className="font-mono text-xs text-[#b83232] dark:text-red-400">{log.action}</td>
                      <td>{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ARTICLES */}
      {activeTab === 'articles' && (
        <div className="space-y-6">
          {showArticleForm && (
            <form onSubmit={handleCreateArticle} className="ht-card">
              <div className="ht-card__header">
                <h2 className="ht-card__title">Create New Article Draft</h2>
                <button type="button" onClick={() => setShowArticleForm(false)} className="ht-button ht-button--ghost ht-button--sm">Close</button>
              </div>
              <div className="ht-card__body grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="ht-field md:col-span-2">
                  <label className="ht-field__label">Headline *</label>
                  <input required className="ht-input" value={articleForm.title} onChange={(e) => setArticleForm({ ...articleForm, title: e.target.value })} />
                </div>
                <div className="ht-field md:col-span-2">
                  <label className="ht-field__label">Subtitle / Deck</label>
                  <input className="ht-input" value={articleForm.subtitle} onChange={(e) => setArticleForm({ ...articleForm, subtitle: e.target.value })} />
                </div>
                <div className="ht-field">
                  <label className="ht-field__label">Category</label>
                  <select className="ht-input" value={articleForm.categorySlug} onChange={(e) => setArticleForm({ ...articleForm, categorySlug: e.target.value })}>
                    {data.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                  </select>
                </div>
                <div className="ht-field">
                  <label className="ht-field__label">Section</label>
                  <select className="ht-input" value={articleForm.section} onChange={(e) => setArticleForm({ ...articleForm, section: e.target.value })}>
                    <option value="NEWS">Latest News</option>
                    <option value="LEAD_STORY">Lead Story</option>
                    <option value="STUDENT_VOICES">Student Voices</option>
                    <option value="PHOTO_STORY">Photo Story</option>
                    <option value="INTERVIEW">Interview / Editorial</option>
                    <option value="ALUMNI">Alumni Spotlight</option>
                  </select>
                </div>
                <div className="ht-field">
                  <label className="ht-field__label">Author</label>
                  <select className="ht-input" value={articleForm.authorId} onChange={(e) => setArticleForm({ ...articleForm, authorId: e.target.value })}>
                    {data.authors.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.role})</option>)}
                  </select>
                </div>
                <div className="ht-field">
                  <label className="ht-field__label">Edition</label>
                  <select className="ht-input" value={articleForm.editionId} onChange={(e) => setArticleForm({ ...articleForm, editionId: e.target.value })}>
                    {data.editions.map((ed) => <option key={ed.id} value={ed.id}>{ed.title} ({ed.issueNumber})</option>)}
                  </select>
                </div>
                <div className="ht-field">
                  <label className="ht-field__label">Featured Image URL</label>
                  <input className="ht-input" value={articleForm.featuredImageUrl} onChange={(e) => setArticleForm({ ...articleForm, featuredImageUrl: e.target.value })} />
                </div>
                <div className="ht-field">
                  <label className="ht-field__label">Image Caption</label>
                  <input className="ht-input" value={articleForm.featuredImageCaption} onChange={(e) => setArticleForm({ ...articleForm, featuredImageCaption: e.target.value })} />
                </div>
                <div className="ht-field md:col-span-2">
                  <label className="ht-field__label">Pull Quote (Optional)</label>
                  <input className="ht-input" value={articleForm.pullQuote} onChange={(e) => setArticleForm({ ...articleForm, pullQuote: e.target.value })} />
                </div>
                <div className="ht-field md:col-span-2">
                  <label className="ht-field__label">Article Body (Separate paragraphs with a blank line) *</label>
                  <textarea required rows={7} className="ht-input py-2" value={articleForm.bodyText} onChange={(e) => setArticleForm({ ...articleForm, bodyText: e.target.value })} />
                </div>
                <div className="md:col-span-2 flex items-center justify-between gap-4">
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={articleForm.featuredLead} onChange={(e) => setArticleForm({ ...articleForm, featuredLead: e.target.checked })} />
                    Feature as main Front Page Lead Story
                  </label>
                  <button type="submit" className="ht-button ht-button--primary ht-button--md">Save Draft Article</button>
                </div>
              </div>
            </form>
          )}

          <div className="ht-card">
            <div className="ht-card__header">
              <h2 className="ht-card__title">All Articles ({data.articles.length})</h2>
            </div>
            <div className="ht-table-wrap border-0 rounded-none">
              <table className="ht-table">
                <thead>
                  <tr>
                    <th>Headline</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Views</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.articles.map((art) => (
                    <tr key={art.id}>
                      <td>
                        <div className="font-semibold text-[#102d50] dark:text-white">{art.title}</div>
                        <div className="text-xs text-slate-500">{art.featuredLead ? 'Lead Story · ' : ''}{art.section}</div>
                      </td>
                      <td className="text-xs font-medium">{art.categorySlug}</td>
                      <td className="font-mono text-xs">{art.status}</td>
                      <td className="font-mono text-xs">{art.viewsCount.toLocaleString()}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          {art.status !== 'PUBLISHED' && (
                            <button type="button" onClick={() => void handleReviewDecision(art.id, 'PUBLISH')} className="ht-button ht-button--success ht-button--sm">Publish</button>
                          )}
                          <button type="button" onClick={() => void handleReviewDecision(art.id, 'ARCHIVE')} className="ht-button ht-button--secondary ht-button--sm">Archive</button>
                          <button type="button" onClick={() => void handleDeleteArticle(art.id)} aria-label="Delete article" className="ht-button ht-button--ghost ht-button--sm text-red-600">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBMISSIONS */}
      {activeTab === 'submissions' && (
        <div className="space-y-4">
          {data.submissions.map((sub) => (
            <div key={sub.id} className="ht-card">
              <div className="ht-card__body space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#b83232] dark:text-red-400">
                      {sub.status} · {sub.contributorRole} · {sub.categorySlug}
                    </div>
                    <h3 className="text-lg font-bold text-[#102d50] dark:text-white mt-0.5">{sub.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {sub.contributorName} ({sub.contributorEmail}) {sub.departmentOrRegNo ? `· ${sub.departmentOrRegNo}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-500">{sub.submittedAt.slice(0, 10)}</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{sub.bodyText}</p>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--ht-border)]">
                  <input
                    placeholder="Editorial review note (optional)"
                    value={reviewNotes[sub.id] ?? ''}
                    onChange={(e) => setReviewNotes({ ...reviewNotes, [sub.id]: e.target.value })}
                    className="ht-input max-w-xs h-9 text-xs"
                  />
                  {!sub.linkedArticleId && (
                    <button type="button" onClick={() => void handleSubmissionAction(sub.id, 'CONVERT_TO_DRAFT')} className="ht-button ht-button--primary ht-button--sm">
                      <CheckCircle2 className="w-4 h-4" />
                      Approve &amp; Create Draft
                    </button>
                  )}
                  <button type="button" onClick={() => void handleSubmissionAction(sub.id, 'CHANGES_REQUESTED')} className="ht-button ht-button--secondary ht-button--sm">Request Changes</button>
                  <button type="button" onClick={() => void handleSubmissionAction(sub.id, 'REJECTED')} className="ht-button ht-button--danger ht-button--sm">Reject</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CATEGORIES */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateCategory} className="lg:col-span-4 ht-card h-fit">
            <div className="ht-card__header"><h2 className="ht-card__title">Add Category</h2></div>
            <div className="ht-card__body space-y-3">
              <div className="ht-field">
                <label className="ht-field__label">Category Name *</label>
                <input required className="ht-input" value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} />
              </div>
              <div className="ht-field">
                <label className="ht-field__label">Description</label>
                <textarea rows={3} className="ht-input py-2" value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} />
              </div>
              <button type="submit" className="ht-button ht-button--primary ht-button--md w-full">Save Category</button>
            </div>
          </form>
          <div className="lg:col-span-8 ht-card">
            <div className="ht-table-wrap border-0 rounded-none">
              <table className="ht-table">
                <thead><tr><th>Order</th><th>Name</th><th>Slug</th><th>Description</th></tr></thead>
                <tbody>
                  {data.categories.map((cat) => (
                    <tr key={cat.id}>
                      <td className="font-mono">{cat.order}</td>
                      <td className="font-semibold">{cat.name}</td>
                      <td className="font-mono text-xs">{cat.slug}</td>
                      <td className="text-xs text-slate-600 dark:text-slate-400">{cat.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* EDITIONS */}
      {activeTab === 'editions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateEdition} className="lg:col-span-5 ht-card h-fit">
            <div className="ht-card__header"><h2 className="ht-card__title">Create Monthly Edition</h2></div>
            <div className="ht-card__body space-y-3">
              <div className="ht-field"><label className="ht-field__label">Title *</label><input required placeholder="February 2027 Edition" className="ht-input" value={editionForm.title} onChange={(e) => setEditionForm({ ...editionForm, title: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="ht-field"><label className="ht-field__label">Issue No. *</label><input required placeholder="Issue No. 002" className="ht-input" value={editionForm.issueNumber} onChange={(e) => setEditionForm({ ...editionForm, issueNumber: e.target.value })} /></div>
                <div className="ht-field"><label className="ht-field__label">Month Label</label><input placeholder="February 2027" className="ht-input" value={editionForm.monthLabel} onChange={(e) => setEditionForm({ ...editionForm, monthLabel: e.target.value })} /></div>
              </div>
              <div className="ht-field"><label className="ht-field__label">Summary</label><textarea rows={3} className="ht-input py-2" value={editionForm.summary} onChange={(e) => setEditionForm({ ...editionForm, summary: e.target.value })} /></div>
              <div className="ht-field"><label className="ht-field__label">Highlights (one per line)</label><textarea rows={3} className="ht-input py-2" value={editionForm.highlightsText} onChange={(e) => setEditionForm({ ...editionForm, highlightsText: e.target.value })} /></div>
              <button type="submit" className="ht-button ht-button--primary ht-button--md w-full">Publish Edition</button>
            </div>
          </form>
          <div className="lg:col-span-7 space-y-4">
            {data.editions.map((ed) => (
              <div key={ed.id} className="ht-card">
                <div className="ht-card__body flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-mono text-[#b83232] dark:text-red-400">{ed.volume} · {ed.issueNumber} · {ed.status}</div>
                    <h3 className="text-lg font-bold text-[#102d50] dark:text-white">{ed.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{ed.downloadCount} PDF downloads</p>
                  </div>
                  <a href={`/api/newspaper/public/editions/${encodeURIComponent(ed.id)}/pdf`} className="ht-button ht-button--secondary ht-button--sm">
                    <Download className="w-4 h-4" /> Download PDF
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MEDIA LIBRARY */}
      {activeTab === 'media' && (
        <div className="space-y-6">
          <form onSubmit={handleAddMedia} className="ht-card">
            <div className="ht-card__header"><h2 className="ht-card__title">Register Photograph / Asset</h2></div>
            <div className="ht-card__body grid grid-cols-1 md:grid-cols-3 gap-3">
              <input required placeholder="Title" className="ht-input" value={mediaForm.title} onChange={(e) => setMediaForm({ ...mediaForm, title: e.target.value })} />
              <input required placeholder="Safe Image URL (/src/assets/... or https://)" className="ht-input" value={mediaForm.url} onChange={(e) => setMediaForm({ ...mediaForm, url: e.target.value })} />
              <input placeholder="Caption" className="ht-input" value={mediaForm.caption} onChange={(e) => setMediaForm({ ...mediaForm, caption: e.target.value })} />
              <div className="md:col-span-3 flex justify-end"><button type="submit" className="ht-button ht-button--primary ht-button--sm">Add to Library</button></div>
            </div>
          </form>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.media.map((item) => (
              <div key={item.id} className="ht-card">
                <img src={item.url} alt={item.altText} referrerPolicy="no-referrer" className="w-full h-44 object-cover" />
                <div className="p-4 space-y-1">
                  <h3 className="font-semibold text-sm text-[#102d50] dark:text-white">{item.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{item.caption}</p>
                  <p className="text-[11px] font-mono text-slate-500">{item.url}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PUBLICATIONS & UPLOADS */}
      {activeTab === 'publications' && (
        <PublicationsLibraryPanel
          onDistribute={(id, title) => {
            setDistributeTarget({ id, title });
            setActiveTab('distribution');
          }}
        />
      )}

      {/* DISTRIBUTION CENTRE */}
      {activeTab === 'distribution' && (
        <DistributionCentrePanel
          preselectedPublicationId={distributeTarget?.id}
          preselectedTitle={distributeTarget?.title}
        />
      )}

      {/* EDITORIAL REVIEW */}
      {activeTab === 'review' && (
        <div className="space-y-4">
          {data.articles.map((art) => (
            <div key={art.id} className="ht-card">
              <div className="ht-card__body space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-[#b83232] dark:text-red-400">{art.status} · {art.categorySlug}</div>
                    <h3 className="text-base font-bold text-[#102d50] dark:text-white">{art.title}</h3>
                    {art.reviewNote && <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">Last note: {art.reviewNote}</p>}
                  </div>
                  <span className="text-xs font-mono text-slate-500">{art.updatedAt.slice(0, 10)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    placeholder="Add editorial review note"
                    value={reviewNotes[art.id] ?? ''}
                    onChange={(e) => setReviewNotes({ ...reviewNotes, [art.id]: e.target.value })}
                    className="ht-input max-w-sm h-9 text-xs"
                  />
                  <button type="button" onClick={() => void handleReviewDecision(art.id, 'APPROVE')} className="ht-button ht-button--secondary ht-button--sm">Approve</button>
                  <button type="button" onClick={() => void handleReviewDecision(art.id, 'PUBLISH')} className="ht-button ht-button--success ht-button--sm">Publish</button>
                  <button type="button" onClick={() => void handleReviewDecision(art.id, 'REQUEST_CHANGES')} className="ht-button ht-button--secondary ht-button--sm">Request Changes</button>
                  <button type="button" onClick={() => void handleReviewDecision(art.id, 'REJECT')} className="ht-button ht-button--danger ht-button--sm">Reject</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PDF PUBLISHER */}
      {activeTab === 'pdf' && (
        <div className="space-y-4">
          {data.editions.map((ed) => (
            <div key={ed.id} className="ht-card">
              <div className="ht-card__body flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#b83232] dark:text-red-400">{ed.volume} · {ed.issueNumber}</div>
                  <h3 className="text-lg font-bold text-[#102d50] dark:text-white">{ed.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Compiled dynamically as printable A4 broadsheet PDF with masthead, headlines, and articles.</p>
                </div>
                <a href={`/api/newspaper/public/editions/${encodeURIComponent(ed.id)}/pdf`} className="ht-button ht-button--primary ht-button--md">
                  <Download className="w-4 h-4" /> Generate &amp; Download PDF
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* AUTHORS */}
      {activeTab === 'authors' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddAuthor} className="lg:col-span-4 ht-card h-fit">
            <div className="ht-card__header"><h2 className="ht-card__title">Add Author / Reporter</h2></div>
            <div className="ht-card__body space-y-3">
              <input required placeholder="Full Name" className="ht-input" value={authorForm.name} onChange={(e) => setAuthorForm({ ...authorForm, name: e.target.value })} />
              <input required placeholder="Role (e.g. Staff Reporter)" className="ht-input" value={authorForm.role} onChange={(e) => setAuthorForm({ ...authorForm, role: e.target.value })} />
              <input placeholder="Department" className="ht-input" value={authorForm.department} onChange={(e) => setAuthorForm({ ...authorForm, department: e.target.value })} />
              <input required type="email" placeholder="Email" className="ht-input" value={authorForm.email} onChange={(e) => setAuthorForm({ ...authorForm, email: e.target.value })} />
              <textarea rows={2} placeholder="Short bio" className="ht-input py-2" value={authorForm.bio} onChange={(e) => setAuthorForm({ ...authorForm, bio: e.target.value })} />
              <button type="submit" className="ht-button ht-button--primary ht-button--md w-full">Save Author</button>
            </div>
          </form>
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 h-fit">
            {data.authors.map((a) => (
              <div key={a.id} className="ht-card">
                <div className="ht-card__body space-y-1">
                  <div className="font-bold text-[#102d50] dark:text-white">{a.name}</div>
                  <div className="text-xs font-medium text-[#b83232] dark:text-red-400">{a.role}</div>
                  <div className="text-xs text-slate-500">{a.department}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 pt-1">{a.bio}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="ht-card">
          <div className="ht-card__header"><h2 className="ht-card__title">Most-Read Stories</h2></div>
          <div className="ht-table-wrap border-0 rounded-none">
            <table className="ht-table">
              <thead><tr><th>Rank</th><th>Headline</th><th>Category</th><th>Status</th><th>Views</th></tr></thead>
              <tbody>
                {[...data.articles].sort((a, b) => b.viewsCount - a.viewsCount).map((art, i) => (
                  <tr key={art.id}>
                    <td className="font-mono">{i + 1}</td>
                    <td className="font-semibold">{art.title}</td>
                    <td className="text-xs">{art.categorySlug}</td>
                    <td className="font-mono text-xs">{art.status}</td>
                    <td className="font-mono font-bold">{art.viewsCount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SETTINGS */}
      {activeTab === 'settings' && settingsDraft && (
        <form onSubmit={handleSaveSettings} className="ht-card max-w-2xl">
          <div className="ht-card__header"><h2 className="ht-card__title">Publication Branding &amp; Defaults</h2></div>
          <div className="ht-card__body space-y-4">
            <div className="ht-field"><label className="ht-field__label">Publication Name</label><input className="ht-input" value={settingsDraft.publicationName} onChange={(e) => setSettingsDraft({ ...settingsDraft, publicationName: e.target.value })} /></div>
            <div className="ht-field"><label className="ht-field__label">Masthead Tagline</label><input className="ht-input" value={settingsDraft.tagline} onChange={(e) => setSettingsDraft({ ...settingsDraft, tagline: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="ht-field"><label className="ht-field__label">Current Volume</label><input className="ht-input" value={settingsDraft.currentVolume} onChange={(e) => setSettingsDraft({ ...settingsDraft, currentVolume: e.target.value })} /></div>
              <div className="ht-field"><label className="ht-field__label">Editorial Email</label><input type="email" className="ht-input" value={settingsDraft.editorialEmail} onChange={(e) => setSettingsDraft({ ...settingsDraft, editorialEmail: e.target.value })} /></div>
            </div>
            <div className="ht-field"><label className="ht-field__label">Footer / Printer Notice</label><input className="ht-input" value={settingsDraft.printerNotice} onChange={(e) => setSettingsDraft({ ...settingsDraft, printerNotice: e.target.value })} /></div>
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={settingsDraft.newsletterEnabled} onChange={(e) => setSettingsDraft({ ...settingsDraft, newsletterEnabled: e.target.checked })} /> Enable Newsletter Subscriptions</label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={settingsDraft.submissionsEnabled} onChange={(e) => setSettingsDraft({ ...settingsDraft, submissionsEnabled: e.target.checked })} /> Enable Public Story Submissions</label>
            </div>
            <button type="submit" className="ht-button ht-button--primary ht-button--md">Save Settings</button>
          </div>
        </form>
      )}
    </div>
  );
}

function StatTile({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return (
    <div className="ht-stat-card">
      <div>
        <div className="ht-stat-card__label">{label}</div>
        <div className="ht-stat-card__value">{value}</div>
        <div className="ht-stat-card__hint">{hint}</div>
      </div>
    </div>
  );
}
