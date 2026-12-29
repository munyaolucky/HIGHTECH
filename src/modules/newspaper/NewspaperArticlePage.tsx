import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Printer,
  Share2,
} from 'lucide-react';
import {
  fetchArticleDetail,
  formatNewspaperDate,
  getArticlePath,
  getArticlePdfUrl,
  type ArticleDetailData,
} from './newspaper-api';
import { NewspaperImage } from './components/NewspaperImage';

interface NewspaperArticlePageProps {
  categorySlug: string;
  articleSlug: string;
  onNavigate?: (path: string) => void;
}

export const NewspaperArticlePage: React.FC<NewspaperArticlePageProps> = ({
  categorySlug,
  articleSlug,
  onNavigate,
}) => {
  const [detail, setDetail] = useState<ArticleDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const go = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.location.assign(path);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchArticleDetail(categorySlug, articleSlug)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Article not found.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categorySlug, articleSlug]);

  // Dynamic SEO metadata & NewsArticle JSON-LD
  useEffect(() => {
    if (!detail || typeof document === 'undefined') return;
    const { article, settings } = detail;
    const prevTitle = document.title;
    document.title = `${article.title} | ${settings.publicationName}`;

    const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const desc = article.subtitle || article.excerpt;
    setMeta('meta[name="description"]', 'name', 'description', desc);
    setMeta('meta[property="og:type"]', 'property', 'og:type', 'article');
    setMeta('meta[property="og:title"]', 'property', 'og:title', `${article.title} | ${settings.publicationName}`);
    setMeta('meta[property="og:description"]', 'property', 'og:description', desc);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', article.title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', desc);

    const ldId = 'hightech-times-news-article-ld';
    document.getElementById(ldId)?.remove();
    const script = document.createElement('script');
    script.id = ldId;
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: article.title,
      description: desc,
      datePublished: article.publishedAt ?? article.createdAt,
      dateModified: article.updatedAt,
      author: { '@type': 'Person', name: article.author.name },
      publisher: {
        '@type': 'Organization',
        name: settings.publicationName,
      },
      articleSection: article.category.name,
    });
    document.head.appendChild(script);

    return () => {
      document.title = prevTitle;
      document.getElementById(ldId)?.remove();
    };
  }, [detail]);

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="editorial-paper min-h-[70vh] py-16 px-4">
        <div className="max-w-4xl mx-auto space-y-6 animate-pulse">
          <div className="h-6 w-40 bg-[#102d50]/10 dark:bg-slate-800" />
          <div className="h-16 bg-[#102d50]/10 dark:bg-slate-800" />
          <div className="h-96 bg-[#102d50]/10 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="editorial-paper min-h-[60vh] flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <h1 className="font-editorial text-2xl font-bold text-[#102d50] dark:text-white">
            Article unavailable
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
          <button
            type="button"
            onClick={() => go('/news')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#102d50] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to HIGHTECH TIMES
          </button>
        </div>
      </div>
    );
  }

  const { article, relatedStories, settings } = detail;
  const shareText = encodeURIComponent(`${article.title} — ${settings.publicationName}`);
  const encodedUrl = encodeURIComponent(currentUrl);

  return (
    <div className="editorial-paper text-[#102d50] dark:text-slate-100 min-h-screen border-t-4 border-[#b83232]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Back Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-[#102d50]/15 dark:border-slate-700 no-print">
          <button
            type="button"
            onClick={() => go('/news')}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#102d50] dark:text-slate-200 hover:text-[#b83232] dark:hover:text-red-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            HIGHTECH TIMES Front Page
          </button>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <a
              href={getArticlePdfUrl(article.categorySlug, article.slug)}
              className="inline-flex items-center gap-1.5 text-[#b83232] dark:text-red-400 hover:underline"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download PDF
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 text-[#102d50]/80 dark:text-slate-300 hover:underline cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* MAIN ARTICLE COLUMN */}
          <article className="lg:col-span-8 space-y-6">
            <header className="space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#b83232] dark:text-red-400 flex flex-wrap items-center gap-x-2">
                <span>{article.category.name}</span>
                {article.edition && (
                  <>
                    <span aria-hidden="true" className="text-[#102d50]/35 dark:text-slate-600">·</span>
                    <span className="font-mono text-[#102d50]/75 dark:text-slate-300">{article.edition.issueNumber}</span>
                  </>
                )}
              </div>

              <h1 className="font-editorial text-3xl sm:text-5xl font-bold leading-[1.12] tracking-tight text-[#102d50] dark:text-white">
                {article.title}
              </h1>

              {article.subtitle && (
                <p className="font-editorial-body text-lg sm:text-xl leading-relaxed text-[#102d50]/80 dark:text-slate-300">
                  {article.subtitle}
                </p>
              )}

              {/* Author byline & meta */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-b border-[#102d50]/15 dark:border-slate-700 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#102d50] dark:bg-[#1769aa] text-[#f5ebdd] font-editorial font-bold text-sm flex items-center justify-center shrink-0">
                    {article.author.initials}
                  </div>
                  <div className="leading-snug">
                    <div className="text-sm font-bold text-[#102d50] dark:text-white">{article.author.name}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {article.author.role} · {article.author.department}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                  <span>{formatNewspaperDate(article.publishedAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{article.readTimeMinutes} min read</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{article.viewsCount} views</span>
                </div>
              </div>
            </header>

            {/* Featured Figure */}
            <figure className="space-y-2">
              <div className="aspect-[16/9] overflow-hidden bg-[#f5ebdd] dark:bg-slate-900">
                <NewspaperImage
                  src={article.featuredImageUrl}
                  alt={article.featuredImageAlt}
                  className="w-full h-full object-cover"
                />
              </div>
              {article.featuredImageCaption && (
                <figcaption className="font-editorial-body italic text-xs text-slate-600 dark:text-slate-400">
                  {article.featuredImageCaption}
                </figcaption>
              )}
            </figure>

            {/* Editorial Body Prose */}
            <div className="font-editorial-body text-base sm:text-[1.08rem] leading-[1.82] text-[#1a2433] dark:text-slate-200 max-w-prose space-y-5 pt-2">
              {article.bodyParagraphs.map((paragraph, idx) => (
                <React.Fragment key={idx}>
                  <p
                    className={
                      idx === 0
                        ? 'first-letter:font-editorial first-letter:text-5xl first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none first-letter:text-[#102d50] dark:first-letter:text-[#e8b44a]'
                        : undefined
                    }
                  >
                    {paragraph}
                  </p>
                  {idx === 1 && article.pullQuote && (
                    <blockquote className="my-8 py-6 border-t border-b border-[#b83232]/45 text-center space-y-2">
                      <p className="font-editorial italic text-2xl sm:text-[1.6rem] leading-snug text-[#102d50] dark:text-white">
                        “{article.pullQuote}”
                      </p>
                      {article.pullQuoteAttribution && (
                        <footer className="text-xs font-sans font-semibold uppercase tracking-wider text-[#b83232] dark:text-red-400">
                          — {article.pullQuoteAttribution}
                        </footer>
                      )}
                    </blockquote>
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Share Toolbar */}
            <div className="pt-6 border-t border-[#102d50]/15 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4 no-print">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Share
                </span>
                <a
                  href={`https://wa.me/?text=${shareText}%20${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 border border-[#102d50]/20 dark:border-slate-700 hover:bg-[#102d50] hover:text-white transition-colors"
                >
                  WhatsApp
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${shareText}&url=${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 border border-[#102d50]/20 dark:border-slate-700 hover:bg-[#102d50] hover:text-white transition-colors"
                >
                  X
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 border border-[#102d50]/20 dark:border-slate-700 hover:bg-[#102d50] hover:text-white transition-colors"
                >
                  Facebook
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#102d50]/20 dark:border-slate-700 hover:bg-[#102d50] hover:text-white transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Link Copied' : 'Copy Link'}
                </button>
              </div>
              {article.tags.length > 0 && (
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Filed under: {article.tags.join(' · ')}
                </div>
              )}
            </div>
          </article>

          {/* RELATED STORIES RAIL */}
          <aside className="lg:col-span-4 space-y-6 lg:border-l lg:border-[#102d50]/15 lg:dark:border-slate-800 lg:pl-8 no-print">
            <h2 className="font-editorial text-xl font-bold text-[#102d50] dark:text-white border-b border-[#102d50]/20 dark:border-slate-700 pb-2">
              Related Stories
            </h2>
            <div className="divide-y divide-[#102d50]/10 dark:divide-slate-800">
              {relatedStories.map((rel) => (
                <article key={rel.id} className="py-4 first:pt-0 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#b83232] dark:text-red-400">
                    {rel.category.name}
                  </div>
                  <h3 className="font-editorial text-lg font-bold leading-snug text-[#102d50] dark:text-white">
                    <button
                      type="button"
                      onClick={() => go(getArticlePath(rel))}
                      className="text-left hover:text-[#1769aa] dark:hover:text-sky-300 transition-colors cursor-pointer"
                    >
                      {rel.title}
                    </button>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {formatNewspaperDate(rel.publishedAt)} · {rel.readTimeMinutes} min read
                  </p>
                </article>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
