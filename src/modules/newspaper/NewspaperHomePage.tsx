import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Mail,
  PenSquare,
  Search,
  X,
} from 'lucide-react';
import {
  fetchFilteredArticles,
  fetchFrontpage,
  fetchPublicPublications,
  formatNewspaperDate,
  getArticlePath,
  getEditionPdfUrl,
  submitPublicStory,
  subscribeNewsletter,
  type FrontpageData,
  type PublicNewspaperArticle,
  type PublicNewspaperEdition,
  type PublicPublicationDTO,
} from './newspaper-api';
import { NewspaperImage } from './components/NewspaperImage';

interface NewspaperHomePageProps {
  initialSubView?: string;
  onNavigate?: (path: string) => void;
}

export const NewspaperHomePage: React.FC<NewspaperHomePageProps> = ({
  initialSubView,
  onNavigate,
}) => {
  const [data, setData] = useState<FrontpageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredArticles, setFilteredArticles] = useState<PublicNewspaperArticle[] | null>(null);
  const [searching, setSearching] = useState(false);

  // Newsletter state
  const [subEmail, setSubEmail] = useState('');
  const [subMessage, setSubMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingSub, setSubmittingSub] = useState(false);

  // Online edition reader modal
  const [readerEdition, setReaderEdition] = useState<PublicNewspaperEdition | null>(null);
  const [readerArticles, setReaderArticles] = useState<PublicNewspaperArticle[]>([]);

  // Digital publications library (PDFs, newsletters, reports)
  const [publications, setPublications] = useState<PublicPublicationDTO[]>([]);
  const [viewerPublication, setViewerPublication] = useState<PublicPublicationDTO | null>(null);

  // Public submit story modal
  const [submitOpen, setSubmitOpen] = useState(initialSubView === 'submit');
  const [storyStatus, setStoryStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [storyForm, setStoryForm] = useState({
    title: '',
    categorySlug: 'campus-news',
    contributorName: '',
    contributorEmail: '',
    contributorRole: 'STUDENT' as 'STUDENT' | 'LECTURER' | 'STAFF' | 'ALUMNI' | 'GUEST',
    departmentOrRegNo: '',
    summary: '',
    bodyText: '',
  });
  const [sendingStory, setSendingStory] = useState(false);

  useEffect(() => {
    let active = true;
    document.title = 'HIGHTECH TIMES – Official Digital Newspaper | HIGHTECH INTERNATIONAL COLLEGE';
    fetchFrontpage()
      .then((fp) => {
        if (!active) return;
        setData(fp);
        setLoading(false);
        if (initialSubView === 'editions' && fp.edition) {
          openEditionReader(fp.edition);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load HIGHTECH TIMES.');
        setLoading(false);
      });
    fetchPublicPublications()
      .then((pubs) => {
        if (!active) return;
        setPublications(pubs);
      })
      .catch(() => {
        // Non-blocking: frontpage still renders if publications endpoint is unavailable
      });
    return () => {
      active = false;
    };
  }, [initialSubView]);

  const go = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.location.assign(path);
    }
  };

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  const applyFilter = async (category: string, q: string) => {
    setActiveCategory(category);
    if (category === 'all' && !q.trim()) {
      setFilteredArticles(null);
      return;
    }
    setSearching(true);
    try {
      const results = await fetchFilteredArticles({ category, q });
      setFilteredArticles(results);
    } catch {
      setFilteredArticles([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void applyFilter(activeCategory, searchQuery);
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subEmail.trim()) return;
    setSubmittingSub(true);
    setSubMessage(null);
    try {
      const res = await subscribeNewsletter(subEmail);
      setSubMessage({ type: 'ok', text: res.message });
      setSubEmail('');
    } catch (err) {
      setSubMessage({ type: 'err', text: err instanceof Error ? err.message : 'Subscription failed.' });
    } finally {
      setSubmittingSub(false);
    }
  };

  const openEditionReader = async (edition: PublicNewspaperEdition) => {
    setReaderEdition(edition);
    try {
      const articles = await fetchFilteredArticles({ editionId: edition.id });
      setReaderArticles(articles);
    } catch {
      setReaderArticles([]);
    }
  };

  const handleStorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingStory(true);
    setStoryStatus(null);
    try {
      const res = await submitPublicStory(storyForm);
      setStoryStatus({ type: 'ok', text: res.message });
      setStoryForm({
        title: '',
        categorySlug: 'campus-news',
        contributorName: '',
        contributorEmail: '',
        contributorRole: 'STUDENT',
        departmentOrRegNo: '',
        summary: '',
        bodyText: '',
      });
    } catch (err) {
      setStoryStatus({ type: 'err', text: err instanceof Error ? err.message : 'Submission failed.' });
    } finally {
      setSendingStory(false);
    }
  };

  if (loading) {
    return (
      <div className="editorial-paper min-h-[70vh] py-16 px-4">
        <div className="max-w-7xl mx-auto space-y-8 animate-pulse">
          <div className="h-24 bg-[#102d50]/10 dark:bg-slate-800 rounded" />
          <div className="h-96 bg-[#102d50]/10 dark:bg-slate-800 rounded" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-64 bg-[#102d50]/10 dark:bg-slate-800 rounded" />
            <div className="h-64 bg-[#102d50]/10 dark:bg-slate-800 rounded" />
            <div className="h-64 bg-[#102d50]/10 dark:bg-slate-800 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="editorial-paper min-h-[60vh] flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <p className="font-editorial text-2xl font-bold text-[#102d50] dark:text-slate-100">
            HIGHTECH TIMES is momentarily unavailable
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  const { settings, edition, archives, categories, leadStory, latestNews, studentVoices, photoStories, interviews, alumniStories } = data;

  return (
    <div className="editorial-paper text-[#102d50] dark:text-slate-100 min-h-screen">
      {/* MASTHEAD */}
      <header className="border-t-4 border-[#b83232] bg-[#f5ebdd]/75 dark:bg-[#0f1b2f] border-b border-[#102d50]/20 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-5">
          {/* Top utility line: date · issue · actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#102d50]/15 dark:border-slate-700/80 text-xs text-[#102d50]/80 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium">{todayFormatted}</span>
              <span aria-hidden="true" className="text-[#b83232]">·</span>
              <span className="font-mono tabular-nums font-semibold">
                {edition ? `${edition.volume} · ${edition.issueNumber}` : settings.currentVolume}
              </span>
              <span aria-hidden="true" className="text-[#b83232]">·</span>
              <span className="hidden sm:inline">{settings.institutionName}</span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSubmitOpen(true)}
                className="inline-flex items-center gap-1.5 font-semibold text-[#102d50] dark:text-slate-100 hover:text-[#b83232] dark:hover:text-red-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PenSquare className="w-3.5 h-3.5" aria-hidden="true" />
                Submit a Story
              </button>
              {edition && (
                <a
                  href={getEditionPdfUrl(edition.id)}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#b83232] dark:text-red-400 hover:text-[#102d50] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download Latest PDF
                </a>
              )}
            </div>
          </div>

          {/* Broadsheet title & tagline */}
          <div className="py-6 text-center">
            <h1 className="font-editorial text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-[#102d50] dark:text-white leading-none">
              {settings.publicationName}
            </h1>
            <p className="mt-2.5 font-editorial-body italic text-sm sm:text-base text-[#102d50]/75 dark:text-slate-300">
              {settings.tagline}
            </p>
          </div>

          {/* Search & Newsletter bar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#102d50]/15 dark:border-slate-700/80 items-center">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#102d50]/50 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search articles, topics, or reporters..."
                  aria-label="Search HIGHTECH TIMES articles"
                  className="w-full h-10 pl-9 pr-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700 text-sm text-[#102d50] dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#1769aa]"
                />
              </div>
              <button
                type="submit"
                className="h-10 px-4 bg-[#102d50] dark:bg-[#1769aa] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#1769aa] dark:hover:bg-[#1e7bc4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search
              </button>
            </form>

            {settings.newsletterEnabled && (
              <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="relative flex-1">
                  <Mail className="w-4 h-4 text-[#102d50]/50 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="email"
                    required
                    value={subEmail}
                    onChange={(e) => setSubEmail(e.target.value)}
                    placeholder="Subscribe for the monthly edition"
                    aria-label="Newsletter email address"
                    className="w-full h-10 pl-9 pr-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700 text-sm text-[#102d50] dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#b83232]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingSub}
                  className="h-10 px-4 bg-[#b83232] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#992626] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {submittingSub ? 'Saving...' : 'Subscribe'}
                </button>
              </form>
            )}
          </div>
          {subMessage && (
            <p
              className={`mt-2 text-xs font-medium text-right ${
                subMessage.type === 'ok' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#b83232] dark:text-red-400'
              }`}
            >
              {subMessage.text}
            </p>
          )}
        </div>
      </header>

      {/* CATEGORY FILTER NAVIGATION */}
      <nav
        aria-label="Newspaper categories"
        className="border-b border-[#102d50]/15 dark:border-slate-800 bg-white/80 dark:bg-[#0b1424]/95 sticky top-0 z-20 backdrop-blur"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto scrollview-clean py-2">
          <button
            type="button"
            onClick={() => void applyFilter('all', searchQuery)}
            className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
              activeCategory === 'all'
                ? 'border-[#b83232] text-[#b83232] dark:text-red-400'
                : 'border-transparent text-[#102d50]/80 dark:text-slate-300 hover:text-[#102d50] dark:hover:text-white'
            }`}
          >
            Front Page
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => void applyFilter(cat.slug, searchQuery)}
              className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                activeCategory === cat.slug
                  ? 'border-[#b83232] text-[#b83232] dark:text-red-400'
                  : 'border-transparent text-[#102d50]/80 dark:text-slate-300 hover:text-[#102d50] dark:hover:text-white'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
        {/* FILTERED / SEARCH RESULTS VIEW */}
        {filteredArticles !== null ? (
          <section className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#102d50]/20 dark:border-slate-700 pb-3">
              <div>
                <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#102d50] dark:text-white">
                  {activeCategory === 'all'
                    ? `Search results for "${searchQuery}"`
                    : categories.find((c) => c.slug === activeCategory)?.name ?? activeCategory}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {searching
                    ? 'Searching archive...'
                    : `${filteredArticles.length} published ${filteredArticles.length === 1 ? 'story' : 'stories'}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('all');
                  setFilteredArticles(null);
                }}
                className="text-xs font-semibold text-[#1769aa] dark:text-sky-400 hover:underline cursor-pointer"
              >
                Clear filter and return to Front Page
              </button>
            </div>

            {filteredArticles.length === 0 ? (
              <div className="py-16 text-center border border-[#102d50]/15 dark:border-slate-800 bg-white dark:bg-[#111c31]">
                <p className="font-editorial text-xl font-semibold text-[#102d50] dark:text-slate-100">
                  No matching stories found
                </p>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  Try another keyword or browse our Front Page categories.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
                {filteredArticles.map((art) => (
                  <ArticleCard key={art.id} article={art} onOpen={() => go(getArticlePath(art))} />
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* MAIN HEADLINE / LEAD STORY */}
            {leadStory && (
              <section aria-labelledby="lead-story-heading" className="border-b border-[#102d50]/20 dark:border-slate-700 pb-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                  <div className="lg:col-span-7 overflow-hidden bg-[#f5ebdd] dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => go(getArticlePath(leadStory))}
                      className="block w-full h-full text-left group cursor-pointer"
                    >
                      <NewspaperImage
                        src={leadStory.featuredImageUrl}
                        alt={leadStory.featuredImageAlt}
                        className="w-full h-64 sm:h-80 lg:h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    </button>
                  </div>

                  <div className="lg:col-span-5 flex flex-col justify-between gap-6">
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs font-semibold uppercase tracking-wider text-[#b83232] dark:text-red-400">
                        <span>Lead Story</span>
                        <span aria-hidden="true" className="text-[#102d50]/35 dark:text-slate-600">·</span>
                        <span>{leadStory.category.name}</span>
                      </div>

                      <h2
                        id="lead-story-heading"
                        className="font-editorial text-3xl sm:text-4xl lg:text-[2.6rem] font-bold leading-[1.12] tracking-tight text-[#102d50] dark:text-white"
                      >
                        <button
                          type="button"
                          onClick={() => go(getArticlePath(leadStory))}
                          className="text-left hover:text-[#1769aa] dark:hover:text-sky-300 transition-colors cursor-pointer"
                        >
                          {leadStory.title}
                        </button>
                      </h2>

                      <p className="font-editorial-body text-base sm:text-lg leading-relaxed text-[#102d50]/85 dark:text-slate-300">
                        {leadStory.subtitle || leadStory.excerpt}
                      </p>
                    </div>

                    <div className="space-y-4 pt-4 border-t border-[#102d50]/15 dark:border-slate-700">
                      <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold text-[#102d50] dark:text-slate-200">{leadStory.author.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatNewspaperDate(leadStory.publishedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{leadStory.readTimeMinutes} min read</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => go(getArticlePath(leadStory))}
                        className="inline-flex items-center gap-2 text-sm font-bold text-[#b83232] dark:text-red-400 hover:text-[#102d50] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        Read full story
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* LATEST NEWS (3-COLUMN DESKTOP GRID) */}
            <section aria-labelledby="latest-news-heading" className="space-y-6">
              <div className="flex items-baseline justify-between border-b border-[#102d50]/20 dark:border-slate-700 pb-2.5">
                <h2 id="latest-news-heading" className="font-editorial text-2xl sm:text-3xl font-bold text-[#102d50] dark:text-white">
                  Latest News
                </h2>
                <span className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {data.totalPublished} stories published
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
                {latestNews.map((art) => (
                  <ArticleCard key={art.id} article={art} onOpen={() => go(getArticlePath(art))} />
                ))}
              </div>
            </section>

            {/* LATEST NEWSPAPER EDITION SHOWCASE */}
            {edition && (
              <section
                aria-labelledby="latest-edition-heading"
                className="bg-[#102d50] dark:bg-[#111c31] text-[#f5ebdd] p-6 sm:p-10 border border-[#102d50] dark:border-slate-700"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-4 max-w-xs mx-auto lg:mx-0 w-full">
                    <div className="relative aspect-[3/4] overflow-hidden border border-[#f5ebdd]/25 bg-[#0b1f38]">
                      <NewspaperImage
                        src={edition.coverImageUrl}
                        alt={edition.coverImageAlt}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#09182c]/95 via-[#09182c]/60 to-transparent p-4">
                        <p className="font-mono text-[11px] tracking-widest uppercase text-[#e8b44a]">
                          {edition.issueNumber}
                        </p>
                        <p className="font-editorial text-xl font-bold text-white leading-tight">
                          {settings.publicationName}
                        </p>
                        <p className="text-xs text-[#f5ebdd]/85 mt-0.5">{edition.monthLabel}</p>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-8 space-y-5">
                    <div className="text-xs font-mono uppercase tracking-widest text-[#e8b44a]">
                      Latest Print-Ready Edition · {edition.volume} · {edition.issueNumber}
                    </div>
                    <h2 id="latest-edition-heading" className="font-editorial text-3xl sm:text-4xl font-bold text-white leading-tight">
                      {edition.title}
                    </h2>
                    <p className="font-editorial-body text-base text-[#f5ebdd]/85 leading-relaxed max-w-prose">
                      {edition.summary}
                    </p>

                    <ul className="space-y-2 border-t border-[#f5ebdd]/20 pt-4 text-sm text-[#f5ebdd]/90">
                      {edition.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2.5">
                          <span className="text-[#e8b44a] mt-1 text-xs" aria-hidden="true">■</span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <a
                        href={getEditionPdfUrl(edition.id)}
                        className="inline-flex items-center gap-2 px-5 py-3 bg-[#b83232] hover:bg-[#992626] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        Download PDF
                      </a>
                      <button
                        type="button"
                        onClick={() => void openEditionReader(edition)}
                        className="inline-flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 border border-[#f5ebdd]/35 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4" aria-hidden="true" />
                        Read Online
                      </button>
                      <span className="text-xs font-mono tabular-nums text-[#f5ebdd]/70 ml-1">
                        {edition.downloadCount} downloads
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* DIGITAL PUBLICATIONS & DOWNLOADS SHOWCASE */}
            {publications.length > 0 && (
              <section aria-labelledby="digital-publications-heading" className="space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#102d50]/20 dark:border-slate-700 pb-2.5">
                  <div>
                    <h2 id="digital-publications-heading" className="font-editorial text-2xl sm:text-3xl font-bold text-[#102d50] dark:text-white flex items-center gap-2.5">
                      <FileText className="w-6 h-6 text-[#b83232]" aria-hidden="true" />
                      Digital Publications
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Official completed newspaper editions, college newsletters, and public reports verified by the editorial desk.
                    </p>
                  </div>
                  <span className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {publications.length} {publications.length === 1 ? 'document' : 'documents'} available
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {publications.map((pub) => (
                    <article
                      key={pub.id}
                      className="flex flex-col bg-white dark:bg-[#111c31] border border-[#102d50]/15 dark:border-slate-700 overflow-hidden"
                    >
                      <div className="aspect-[16/10] overflow-hidden bg-[#f5ebdd] dark:bg-slate-900">
                        <NewspaperImage
                          src={pub.coverImageUrl}
                          alt={pub.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col gap-3">
                        <div className="text-[11px] font-mono uppercase tracking-wider text-[#b83232] dark:text-red-400">
                          {pub.category.replace(/_/g, ' ')}
                          {pub.editionNumber ? ` · ${pub.editionNumber}` : ''}
                        </div>
                        <h3 className="font-editorial text-xl font-bold leading-snug text-[#102d50] dark:text-white">
                          {pub.title}
                        </h3>
                        <p className="font-editorial-body text-sm text-[#102d50]/80 dark:text-slate-300 leading-relaxed flex-1 line-clamp-3">
                          {pub.description}
                        </p>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-2 border-t border-[#102d50]/10 dark:border-slate-700 flex items-center justify-between gap-2">
                          <span>{pub.monthLabel || pub.year} · v{pub.currentVersion}</span>
                          <span>{formatFileSize(pub.sizeBytes)}</span>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setViewerPublication(pub)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#102d50] hover:bg-[#1769aa] dark:bg-[#1769aa] dark:hover:bg-[#1e7bc4] text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            Read Online
                          </button>
                          <a
                            href={pub.downloadUrl}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#b83232] text-[#b83232] dark:text-red-400 dark:border-red-400/70 hover:bg-[#b83232] hover:text-white dark:hover:bg-[#b83232] dark:hover:text-white text-xs font-semibold transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            Download PDF
                          </a>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* MORE SECTIONS: STUDENT VOICES, INTERVIEWS, PHOTO STORIES, ALUMNI */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-8 space-y-10">
                {/* Student Voices & Interviews */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h3 className="font-editorial text-xl font-bold border-b border-[#102d50]/20 dark:border-slate-700 pb-2 text-[#102d50] dark:text-white">
                      Student Voices
                    </h3>
                    {studentVoices.map((art) => (
                      <CompactStoryRow key={art.id} article={art} onOpen={() => go(getArticlePath(art))} />
                    ))}
                  </div>
                  <div className="space-y-4">
                    <h3 className="font-editorial text-xl font-bold border-b border-[#102d50]/20 dark:border-slate-700 pb-2 text-[#102d50] dark:text-white">
                      Interviews &amp; Editorials
                    </h3>
                    {interviews.map((art) => (
                      <CompactStoryRow key={art.id} article={art} onOpen={() => go(getArticlePath(art))} />
                    ))}
                  </div>
                </div>

                {/* Photo Stories & Alumni */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-[#102d50]/15 dark:border-slate-800">
                  <div className="space-y-4">
                    <h3 className="font-editorial text-xl font-bold border-b border-[#102d50]/20 dark:border-slate-700 pb-2 text-[#102d50] dark:text-white">
                      Photo Stories
                    </h3>
                    {photoStories.map((art) => (
                      <ArticleCard key={art.id} article={art} onOpen={() => go(getArticlePath(art))} />
                    ))}
                  </div>
                  <div className="space-y-4">
                    <h3 className="font-editorial text-xl font-bold border-b border-[#102d50]/20 dark:border-slate-700 pb-2 text-[#102d50] dark:text-white">
                      Alumni Success Stories
                    </h3>
                    {alumniStories.map((art) => (
                      <ArticleCard key={art.id} article={art} onOpen={() => go(getArticlePath(art))} />
                    ))}
                  </div>
                </div>
              </div>

              {/* SIDEBAR: UPCOMING EVENTS, ARCHIVES, CONTRIBUTE */}
              <aside className="lg:col-span-4 space-y-8">
                <div className="border border-[#102d50]/15 dark:border-slate-700 bg-white dark:bg-[#111c31] p-6 space-y-4">
                  <h3 className="font-editorial text-xl font-bold text-[#102d50] dark:text-white flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-[#b83232]" aria-hidden="true" />
                    Upcoming Events
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Browse official college symposia, career clinics, sports fixtures, and public lectures on the events calendar.
                  </p>
                  <button
                    type="button"
                    onClick={() => go('/events')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1769aa] dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    Open Campus Events Calendar
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {archives.length > 0 && (
                  <div className="border border-[#102d50]/15 dark:border-slate-700 bg-white dark:bg-[#111c31] p-6 space-y-4">
                    <h3 className="font-editorial text-xl font-bold text-[#102d50] dark:text-white">
                      Edition Archives
                    </h3>
                    <div className="divide-y divide-[#102d50]/10 dark:divide-slate-700">
                      {archives.map((ed) => (
                        <div key={ed.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                          <div className="text-xs font-mono text-[#b83232] dark:text-red-400">
                            {ed.volume} · {ed.issueNumber}
                          </div>
                          <div className="font-editorial text-base font-bold text-[#102d50] dark:text-slate-100">
                            {ed.title}
                          </div>
                          <div className="flex items-center gap-4 text-xs font-semibold">
                            <button
                              type="button"
                              onClick={() => void openEditionReader(ed)}
                              className="text-[#1769aa] dark:text-sky-400 hover:underline cursor-pointer"
                            >
                              Read Online
                            </button>
                            <a
                              href={getEditionPdfUrl(ed.id)}
                              className="text-[#102d50]/80 dark:text-slate-300 hover:underline"
                            >
                              Download PDF
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-[#f5ebdd] dark:bg-[#15243d] border border-[#102d50]/15 dark:border-slate-700 p-6 space-y-3">
                  <h3 className="font-editorial text-xl font-bold text-[#102d50] dark:text-white">
                    Write for HIGHTECH TIMES
                  </h3>
                  <p className="text-sm text-[#102d50]/80 dark:text-slate-300 leading-relaxed">
                    Students, lecturers, clubs, and alumni are welcome to pitch campus reports, opinions, and photo essays. Every submission is reviewed by our editorial desk prior to publication.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#102d50] dark:bg-[#1769aa] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#1769aa] dark:hover:bg-[#1e7bc4] transition-colors cursor-pointer"
                  >
                    <PenSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    Submit a Story
                  </button>
                </div>
              </aside>
            </section>
          </>
        )}
      </main>

      {/* FOOTER NOTICE */}
      <footer className="border-t border-[#102d50]/15 dark:border-slate-800 bg-[#f5ebdd]/50 dark:bg-[#0f1b2f] py-6 px-4 text-center text-xs text-[#102d50]/75 dark:text-slate-400">
        <p className="max-w-3xl mx-auto">
          {settings.printerNotice} Editorial inquiries: <span className="font-semibold">{settings.editorialEmail}</span>
        </p>
      </footer>

      {/* ONLINE EDITION READER MODAL */}
      {readerEdition && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#fbf8f3] dark:bg-[#111c31] border border-[#102d50]/20 dark:border-slate-700 w-full max-w-3xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#102d50]/15 dark:border-slate-700">
              <div>
                <p className="text-xs font-mono text-[#b83232] dark:text-red-400">
                  {readerEdition.volume} · {readerEdition.issueNumber}
                </p>
                <h2 className="font-editorial text-xl font-bold text-[#102d50] dark:text-white">
                  {readerEdition.title}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={getEditionPdfUrl(readerEdition.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#b83232] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  PDF
                </a>
                <button
                  type="button"
                  onClick={() => setReaderEdition(null)}
                  aria-label="Close online edition reader"
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto p-6 space-y-6">
              <p className="font-editorial-body text-base text-[#102d50]/85 dark:text-slate-300 leading-relaxed">
                {readerEdition.summary}
              </p>
              <div className="divide-y divide-[#102d50]/15 dark:divide-slate-700">
                {readerArticles.map((art, idx) => (
                  <div key={art.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#b83232] dark:text-red-400">
                        {String(idx + 1).padStart(2, '0')} · {art.category.name}
                      </p>
                      <h3 className="font-editorial text-lg font-bold text-[#102d50] dark:text-white">
                        {art.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        By {art.author.name} · {art.readTimeMinutes} min read
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReaderEdition(null);
                        go(getArticlePath(art));
                      }}
                      className="text-xs font-semibold text-[#1769aa] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Story →
                    </button>
                  </div>
                ))}
                {readerArticles.length === 0 && (
                  <p className="py-6 text-sm text-slate-500">
                    No published stories are linked to this archived preview yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INLINE DIGITAL PUBLICATION READER MODAL */}
      {viewerPublication && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={viewerPublication.title}>
          <div className="bg-[#fbf8f3] dark:bg-[#111c31] border border-[#102d50]/20 dark:border-slate-700 w-full max-w-5xl h-[88vh] flex flex-col">
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#102d50]/15 dark:border-slate-700">
              <div className="min-w-0">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#b83232] dark:text-red-400 truncate">
                  {viewerPublication.category.replace(/_/g, ' ')}
                  {viewerPublication.editionNumber ? ` · ${viewerPublication.editionNumber}` : ''}
                  {` · v${viewerPublication.currentVersion}`}
                </p>
                <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#102d50] dark:text-white truncate">
                  {viewerPublication.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={viewerPublication.downloadUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#b83232] hover:bg-[#992626] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setViewerPublication(null)}
                  aria-label="Close document viewer"
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 dark:bg-[#0b1424] overflow-hidden flex items-center justify-center">
              {viewerPublication.mimeType.startsWith('image/') ? (
                <img
                  src={viewerPublication.viewUrl}
                  alt={viewerPublication.title}
                  className="max-w-full max-h-full object-contain"
                />
              ) : viewerPublication.mimeType.startsWith('video/') ? (
                <video
                  src={viewerPublication.viewUrl}
                  controls
                  className="max-w-full max-h-full"
                />
              ) : (
                <iframe
                  title={viewerPublication.title}
                  src={viewerPublication.viewUrl}
                  className="w-full h-full border-0"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBMIT A STORY MODAL */}
      {submitOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#fbf8f3] dark:bg-[#111c31] border border-[#102d50]/20 dark:border-slate-700 w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#102d50]/15 dark:border-slate-700">
              <div>
                <h2 className="font-editorial text-2xl font-bold text-[#102d50] dark:text-white">
                  Submit a Story
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Reviewed by the HIGHTECH TIMES editorial desk before publication.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubmitOpen(false);
                  setStoryStatus(null);
                }}
                aria-label="Close submission form"
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleStorySubmit} className="overflow-y-auto p-6 space-y-4 text-sm">
              {storyStatus && (
                <div
                  className={`p-3 border flex items-start gap-2 text-xs ${
                    storyStatus.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                      : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-700 text-[#b83232] dark:text-red-300'
                  }`}
                >
                  {storyStatus.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
                  <span>{storyStatus.text}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1 text-[#102d50] dark:text-slate-200">
                  Proposed Headline *
                </label>
                <input
                  required
                  value={storyForm.title}
                  onChange={(e) => setStoryForm({ ...storyForm, title: e.target.value })}
                  className="w-full h-10 px-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-1 text-[#102d50] dark:text-slate-200">
                    Category
                  </label>
                  <select
                    value={storyForm.categorySlug}
                    onChange={(e) => setStoryForm({ ...storyForm, categorySlug: e.target.value })}
                    className="w-full h-10 px-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-1 text-[#102d50] dark:text-slate-200">
                    Contributor Role
                  </label>
                  <select
                    value={storyForm.contributorRole}
                    onChange={(e) =>
                      setStoryForm({
                        ...storyForm,
                        contributorRole: e.target.value as typeof storyForm.contributorRole,
                      })
                    }
                    className="w-full h-10 px-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700"
                  >
                    <option value="STUDENT">Student</option>
                    <option value="LECTURER">Lecturer</option>
                    <option value="STAFF">Staff</option>
                    <option value="ALUMNI">Alumni</option>
                    <option value="GUEST">Guest Contributor</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-1 text-[#102d50] dark:text-slate-200">
                    Full Name *
                  </label>
                  <input
                    required
                    value={storyForm.contributorName}
                    onChange={(e) => setStoryForm({ ...storyForm, contributorName: e.target.value })}
                    className="w-full h-10 px-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-1 text-[#102d50] dark:text-slate-200">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={storyForm.contributorEmail}
                    onChange={(e) => setStoryForm({ ...storyForm, contributorEmail: e.target.value })}
                    className="w-full h-10 px-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1 text-[#102d50] dark:text-slate-200">
                  Department or Reg. No. (Optional)
                </label>
                <input
                  value={storyForm.departmentOrRegNo}
                  onChange={(e) => setStoryForm({ ...storyForm, departmentOrRegNo: e.target.value })}
                  className="w-full h-10 px-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1 text-[#102d50] dark:text-slate-200">
                  Short Summary *
                </label>
                <input
                  required
                  value={storyForm.summary}
                  onChange={(e) => setStoryForm({ ...storyForm, summary: e.target.value })}
                  className="w-full h-10 px-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1 text-[#102d50] dark:text-slate-200">
                  Story Draft *
                </label>
                <textarea
                  required
                  rows={6}
                  value={storyForm.bodyText}
                  onChange={(e) => setStoryForm({ ...storyForm, bodyText: e.target.value })}
                  className="w-full p-3 bg-white dark:bg-[#0b1424] border border-[#102d50]/20 dark:border-slate-700"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSubmitOpen(false)}
                  className="px-4 py-2 border border-[#102d50]/25 dark:border-slate-600 text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingStory}
                  className="px-5 py-2 bg-[#b83232] hover:bg-[#992626] text-white text-xs font-semibold uppercase tracking-wider disabled:opacity-60 cursor-pointer"
                >
                  {sendingStory ? 'Submitting...' : 'Submit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const ArticleCard: React.FC<{ article: PublicNewspaperArticle; onOpen: () => void }> = ({
  article,
  onOpen,
}) => (
  <article className="flex flex-col border-b border-[#102d50]/15 dark:border-slate-800 pb-6 group">
    <button type="button" onClick={onOpen} className="block overflow-hidden aspect-[4/3] bg-[#f5ebdd] dark:bg-slate-900 mb-4 cursor-pointer">
      <NewspaperImage
        src={article.featuredImageUrl}
        alt={article.featuredImageAlt}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      />
    </button>
    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#b83232] dark:text-red-400 mb-2">
      {article.category.name}
    </div>
    <h3 className="font-editorial text-xl font-bold leading-snug text-[#102d50] dark:text-white mb-2">
      <button type="button" onClick={onOpen} className="text-left group-hover:text-[#1769aa] dark:group-hover:text-sky-300 transition-colors cursor-pointer">
        {article.title}
      </button>
    </h3>
    <p className="font-editorial-body text-sm leading-relaxed text-[#102d50]/80 dark:text-slate-300 mb-4 flex-1 line-clamp-3">
      {article.excerpt}
    </p>
    <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
      <span className="font-medium text-[#102d50] dark:text-slate-200">{article.author.name}</span>
      <span aria-hidden="true">·</span>
      <span>{formatNewspaperDate(article.publishedAt)}</span>
      <span aria-hidden="true">·</span>
      <span className="font-mono tabular-nums">{article.readTimeMinutes} min</span>
    </div>
  </article>
);

const CompactStoryRow: React.FC<{ article: PublicNewspaperArticle; onOpen: () => void }> = ({
  article,
  onOpen,
}) => (
  <article className="py-3 border-b border-[#102d50]/10 dark:border-slate-800 last:border-b-0">
    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#b83232] dark:text-red-400 mb-1">
      {article.category.name} · {formatNewspaperDate(article.publishedAt)}
    </div>
    <h4 className="font-editorial text-lg font-bold leading-snug text-[#102d50] dark:text-white mb-1">
      <button type="button" onClick={onOpen} className="text-left hover:text-[#1769aa] dark:hover:text-sky-300 transition-colors cursor-pointer">
        {article.title}
      </button>
    </h4>
    <p className="text-xs text-slate-600 dark:text-slate-400">By {article.author.name}</p>
  </article>
);

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'PDF';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
