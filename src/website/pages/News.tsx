import React, { useState } from "react";
import { usePublicNews } from "../lib/publicData";
import { NewsArticle } from "../../types";
import {
  Calendar,
  Clock,
  User,
  ArrowRight,
  Sparkles,
  Share2,
  X,
  AlertCircle,
} from "lucide-react";

export default function News() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null);

  const categories = ["ALL", "Academics", "Admissions", "Events", "Research"];

  const { news: NEWS_AND_EVENTS, loading: newsLoading } = usePublicNews();
  const filteredNews = NEWS_AND_EVENTS.filter((article) => {
    return selectedCategory === "ALL" || article.category === selectedCategory;
  });

  return (
    <div className="space-y-12 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-red-600/30 text-red-200 border border-red-500/40 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            <span>Official Communications</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            News, Announcements & Events
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Stay up to date with the latest academic circulars, admission deadlines, graduation updates, and tech community highlights.
          </p>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                selectedCategory === cat
                  ? "bg-[#153b70] text-white shadow-sm"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700"
              }`}
            >
              {cat === "ALL" ? "All Updates" : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Articles Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {!newsLoading && filteredNews.length === 0 && (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-10 text-center">
            No announcements or events have been published yet. Please check back soon.
          </p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredNews.map((article) => (
            <div
              key={article.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-lg transition p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 rounded-md border border-blue-200 dark:border-blue-800">
                    {article.category}
                  </span>
                  <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                    <Clock className="w-3 h-3" />
                    {article.readTime}
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base hover:text-[#153b70] dark:hover:text-blue-300 transition leading-snug">
                  <button
                    type="button"
                    onClick={() => setActiveArticle(article)}
                    className="text-left hover:underline cursor-pointer"
                  >
                    {article.title}
                  </button>
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                  {article.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400 font-mono text-[11px] flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {article.publishedDate}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveArticle(article)}
                  className="text-xs font-bold text-[#153b70] dark:text-blue-400 hover:text-[#0f274a] dark:hover:text-blue-300 flex items-center gap-1 cursor-pointer"
                >
                  <span>Read More</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Article Modal Dialog */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 max-w-2xl w-full overflow-hidden flex flex-col max-h-[85vh]">
            <div className="bg-[#0f274a] text-white p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200 bg-blue-900/60 px-2.5 py-0.5 rounded">
                  {activeArticle.category}
                </span>
                <div className="text-xs text-slate-300 mt-1">
                  Published: {activeArticle.publishedDate} by {activeArticle.author}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close article dialog"
                onClick={() => setActiveArticle(null)}
                className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 overflow-y-auto space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {activeArticle.title}
              </h2>

              <div className="p-3 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg text-xs font-medium text-blue-900 dark:text-blue-200">
                {activeArticle.summary}
              </div>

              <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-3">
                <p>{activeArticle.content}</p>
                <p>
                  For further clarification regarding this circular or upcoming deadlines, please contact the Academic Registrar&apos;s office at <code>info@hitech.ac.ke</code> or visit your respective department on campus.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950 p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="bg-[#153b70] text-white px-5 py-2 rounded-lg text-xs font-bold cursor-pointer"
              >
                Close Notice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
