import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Image as ImageIcon,
  Megaphone,
  MessageSquareQuote,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { websiteApi } from '../../website/website-api';
import {
  publicEventsApi,
  type PublicEventSummary,
} from '../../../website/events/eventsApi';
import {
  ALLOWED_HOMEPAGE_ROUTES,
  createDefaultHomepageCmsConfig,
  getScheduleStatus,
  type HomepageCmsConfig,
  type HomepageContentStatus,
  type HomepageCtaTarget,
  type HomepageHeroSlide,
  type HomepageImageKey,
  type HomepageSeasonalBanner,
  type HomepageTestimonial,
  type HomepageThemeKey,
} from '../../../../shared/homepageCms';
import { StaffButton } from '../components/StaffDashboardUI';
import HomepagePublicationPreview from './HomepagePublicationPreview';

interface HomepageCmsEditorProps {
  canEdit: boolean;
  canSubmit?: boolean;
  onOpenPublicPreview?: (publicPath: string) => void;
  onNotice?: (message: string) => void;
  onError?: (message: string) => void;
}

const IMAGE_KEY_OPTIONS: { value: HomepageImageKey; label: string }[] = [
  { value: 'computing-lab', label: 'AI & Computing Lab' },
  { value: 'innovation-campus', label: 'Innovation Campus Courtyard' },
  { value: 'campus-banner', label: 'Main Campus Complex' },
  { value: 'digital-library', label: 'Digital Library & Commons' },
  { value: 'business-finance', label: 'Business & Advisory Suite' },
  { value: 'engineering-lab', label: 'Engineering Laboratory' },
];

const THEME_OPTIONS: { value: HomepageThemeKey; label: string }[] = [
  { value: 'default', label: 'HI-TECH Navy' },
  { value: 'intake', label: 'Intake Alert (Red & Navy)' },
  { value: 'graduation', label: 'Graduation Gold & Navy' },
  { value: 'christmas', label: 'Christmas & Holidays' },
  { value: 'easter', label: 'Easter Greetings' },
  { value: 'national', label: 'Kenya National Day' },
];

const STATUS_BADGE_CLASSES = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  SCHEDULED: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
  EXPIRED: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  DISABLED: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  PENDING_APPROVAL: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  PUBLISHED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  ARCHIVED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
};

const INPUT_CLS =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#153b70] dark:focus:ring-blue-500';
const LABEL_CLS = 'block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1';

export default function HomepageCmsEditor({
  canEdit,
  canSubmit = false,
  onOpenPublicPreview,
  onNotice,
  onError,
}: HomepageCmsEditorProps) {
  const [config, setConfig] = useState<HomepageCmsConfig>(() => createDefaultHomepageCmsConfig());
  const [availableEvents, setAvailableEvents] = useState<PublicEventSummary[]>([]);
  const [showPreview, setShowPreview] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [newTestimonial, setNewTestimonial] = useState({
    name: '',
    roleOrProgramme: '',
    cohort: '',
    quote: '',
    approved: false,
  });

  const loadConfig = useCallback(async () => {
    try {
      setLoading(true);
      const defaults = createDefaultHomepageCmsConfig();
      const [data, eventsRes] = await Promise.allSettled([
        websiteApi.getCmsHomepage(),
        publicEventsApi.list({ dateFilter: 'ALL' }),
      ]);
      if (data.status === 'fulfilled') {
        setConfig({
          ...defaults,
          ...data.value,
          greeting: data.value.greeting ?? defaults.greeting,
          eventHighlights: data.value.eventHighlights ?? defaults.eventHighlights,
        });
      } else {
        throw data.reason;
      }
      if (eventsRes.status === 'fulfilled') {
        setAvailableEvents(
          eventsRes.value.filter((ev) => ev.status !== 'CANCELLED')
        );
      }
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to load homepage CMS configuration.');
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleSave = async () => {
    try {
      setSaving(true);
      const updated = await websiteApi.updateHomepageCmsSettings({
        hero: config.hero,
        intakeBanner: config.intakeBanner,
        seasonalBanners: config.seasonalBanners,
        greeting: config.greeting,
        eventHighlights: config.eventHighlights,
        graduation: config.graduation,
        stats: config.stats,
      });
      setConfig(updated);
      onNotice?.('Homepage configuration saved and published live.');
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Failed to save homepage configuration.');
    } finally {
      setSaving(false);
    }
  };

  const updateSlide = (idx: number, patch: Partial<HomepageHeroSlide>) => {
    setConfig((prev) => ({
      ...prev,
      hero: {
        ...prev.hero,
        slides: prev.hero.slides.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
      },
    }));
  };

  const addSlide = () => {
    setConfig((prev) => ({
      ...prev,
      hero: {
        ...prev.hero,
        slides: [
          ...prev.hero.slides,
          {
            id: `slide-${Date.now()}`,
            imageKey: 'innovation-campus',
            alt: 'HI-TECH College campus view',
            tag: 'CAMPUS',
            title: 'New Campus Highlight',
            caption: 'Describe this photograph briefly',
            active: true,
          },
        ],
      },
    }));
  };

  const removeSlide = (idx: number) => {
    setConfig((prev) => ({
      ...prev,
      hero: {
        ...prev.hero,
        slides: prev.hero.slides.filter((_, i) => i !== idx),
      },
    }));
  };

  const addSeasonalBanner = async () => {
    const newBanner: HomepageSeasonalBanner = {
      id: `banner-${Date.now()}`,
      enabled: false,
      title: 'Season Greetings',
      message: 'Wishing our students, faculty, and families a wonderful season.',
      theme: 'christmas',
      startDate: '',
      endDate: '',
      ctaLabel: 'Explore Updates',
      ctaTarget: 'news',
      status: 'DRAFT',
    };
    if (canEdit) {
      try {
        setSaving(true);
        const saved = await websiteApi.saveHomepageBanner({
          title: newBanner.title,
          message: newBanner.message,
          theme: newBanner.theme,
          startDate: '',
          endDate: '',
          ctaLabel: newBanner.ctaLabel,
          ctaTarget: newBanner.ctaTarget,
          enabled: false,
        });
        setConfig((prev) => ({
          ...prev,
          seasonalBanners: [saved, ...prev.seasonalBanners],
        }));
        onNotice?.('Created draft seasonal banner. Submit or publish when ready.');
        return;
      } catch (err) {
        onError?.(err instanceof Error ? err.message : 'Unable to create banner draft.');
        return;
      } finally {
        setSaving(false);
      }
    }
    setConfig((prev) => ({
      ...prev,
      seasonalBanners: [newBanner, ...prev.seasonalBanners],
    }));
  };

  const handleBannerTransition = async (
    banner: HomepageSeasonalBanner,
    action: 'submit' | 'approve' | 'publish' | 'archive'
  ) => {
    try {
      setSaving(true);
      const updated = await websiteApi.transitionHomepageBanner(banner.id, action);
      setConfig((prev) => ({
        ...prev,
        seasonalBanners: prev.seasonalBanners.map((b) =>
          b.id === banner.id ? updated : b
        ),
      }));
      onNotice?.(`Banner "${updated.title}" transitioned to ${updated.status}.`);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to transition banner status.');
    } finally {
      setSaving(false);
    }
  };

  const toggleFeaturedEvent = (eventId: string) => {
    setConfig((prev) => {
      const current = prev.eventHighlights.featuredEventIds;
      const next = current.includes(eventId)
        ? current.filter((id) => id !== eventId)
        : [...current, eventId];
      return {
        ...prev,
        eventHighlights: { ...prev.eventHighlights, featuredEventIds: next },
      };
    });
  };

  const moveFeaturedEvent = (index: number, delta: -1 | 1) => {
    setConfig((prev) => {
      const list = [...prev.eventHighlights.featuredEventIds];
      const nextIndex = index + delta;
      if (nextIndex < 0 || nextIndex >= list.length) return prev;
      [list[index], list[nextIndex]] = [list[nextIndex], list[index]];
      return {
        ...prev,
        eventHighlights: { ...prev.eventHighlights, featuredEventIds: list },
      };
    });
  };

  const updateSeasonalBanner = (idx: number, patch: Partial<HomepageSeasonalBanner>) => {
    setConfig((prev) => ({
      ...prev,
      seasonalBanners: prev.seasonalBanners.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  };

  const removeSeasonalBanner = (idx: number) => {
    setConfig((prev) => ({
      ...prev,
      seasonalBanners: prev.seasonalBanners.filter((_, i) => i !== idx),
    }));
  };

  const handleAddTestimonial = async () => {
    try {
      setSaving(true);
      const created = await websiteApi.createTestimonial(newTestimonial);
      setConfig((prev) => ({
        ...prev,
        testimonials: [...prev.testimonials, created],
      }));
      setNewTestimonial({ name: '', roleOrProgramme: '', cohort: '', quote: '', approved: false });
      onNotice?.('Student testimonial added.');
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to add testimonial.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleApproval = async (item: HomepageTestimonial) => {
    try {
      setSaving(true);
      const updated = await websiteApi.updateTestimonial(item.id, { approved: !item.approved });
      setConfig((prev) => ({
        ...prev,
        testimonials: prev.testimonials.map((t) => (t.id === item.id ? updated : t)),
      }));
      onNotice?.(updated.approved ? 'Testimonial approved for public display.' : 'Testimonial hidden from homepage.');
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to update testimonial.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTestimonial = async (id: string) => {
    try {
      setSaving(true);
      await websiteApi.deleteTestimonial(id);
      setConfig((prev) => ({
        ...prev,
        testimonials: prev.testimonials.filter((t) => t.id !== id),
      }));
      onNotice?.('Testimonial removed.');
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to delete testimonial.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
        Loading homepage CMS settings...
      </div>
    );
  }

  const intakeStatus = getScheduleStatus(
    config.intakeBanner.enabled,
    config.intakeBanner.startDate,
    config.intakeBanner.endDate
  );

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div>
          <h2 className="text-base font-bold text-[#102D50] dark:text-white">
            Public Homepage Builder
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Last updated by {config.updatedByName || 'System'} &middot; Saved directly to the database.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StaffButton
            variant="secondary"
            onClick={() => setShowPreview((prev) => !prev)}
          >
            <span>{showPreview ? 'Hide Preview' : 'Show Preview'}</span>
          </StaffButton>
          {onOpenPublicPreview && (
            <StaffButton variant="secondary" onClick={() => onOpenPublicPreview('/')}>
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Live Site</span>
            </StaffButton>
          )}
          {canEdit && (
            <StaffButton onClick={handleSave} disabled={saving}>
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save & Publish'}</span>
            </StaffButton>
          )}
        </div>
      </div>

      {showPreview && (
        <HomepagePublicationPreview
          config={config}
          availableEvents={availableEvents}
          onOpenPublicPreview={onOpenPublicPreview}
        />
      )}

      {!canEdit && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
          You have read-only access for direct publishing. Submitting draft banners for review is available to authorized CMS viewers; publishing requires content approval permissions.
        </div>
      )}

      {/* 1. Hero Content & Slides */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#153b70] dark:text-blue-400" />
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
              Hero Headline, Calls to Action &amp; Slides
            </h3>
          </div>
          {canEdit && config.hero.slides.length < 8 && (
            <StaffButton variant="secondary" onClick={addSlide}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Slide</span>
            </StaffButton>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className={LABEL_CLS}>Accreditation Kicker</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.hero.kicker}
              onChange={(e) => setConfig((p) => ({ ...p, hero: { ...p.hero, kicker: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Hero Headline Line 1</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.hero.headlineLine1}
              onChange={(e) => setConfig((p) => ({ ...p, hero: { ...p.hero, headlineLine1: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Hero Headline Highlight</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.hero.headlineHighlight}
              onChange={(e) => setConfig((p) => ({ ...p, hero: { ...p.hero, headlineHighlight: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Trust Points (one per line)</label>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={config.hero.trustPoints.join('\n')}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  hero: {
                    ...p.hero,
                    trustPoints: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                  },
                }))
              }
              className={INPUT_CLS}
            />
          </div>
          <div className="md:col-span-2">
            <label className={LABEL_CLS}>Subheading</label>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={config.hero.subheading}
              onChange={(e) => setConfig((p) => ({ ...p, hero: { ...p.hero, subheading: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Primary CTA Label</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.hero.primaryCtaLabel}
              onChange={(e) => setConfig((p) => ({ ...p, hero: { ...p.hero, primaryCtaLabel: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Primary CTA Destination</label>
            <select
              disabled={!canEdit}
              value={config.hero.primaryCtaTarget}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  hero: { ...p.hero, primaryCtaTarget: e.target.value as HomepageCtaTarget },
                }))
              }
              className={INPUT_CLS}
            >
              {ALLOWED_HOMEPAGE_ROUTES.map((route) => (
                <option key={route} value={route}>{route}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Secondary CTA Label</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.hero.secondaryCtaLabel}
              onChange={(e) => setConfig((p) => ({ ...p, hero: { ...p.hero, secondaryCtaLabel: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Secondary CTA Destination</label>
            <select
              disabled={!canEdit}
              value={config.hero.secondaryCtaTarget}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  hero: { ...p.hero, secondaryCtaTarget: e.target.value as HomepageCtaTarget },
                }))
              }
              className={INPUT_CLS}
            >
              {ALLOWED_HOMEPAGE_ROUTES.map((route) => (
                <option key={route} value={route}>{route}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Rotating Campus Slides ({config.hero.slides.length})
          </div>
          {config.hero.slides.map((slide, idx) => (
            <div
              key={slide.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 grid gap-3 md:grid-cols-12 items-start"
            >
              <div className="md:col-span-3">
                <label className={LABEL_CLS}>Campus Photo Preset</label>
                <select
                  disabled={!canEdit}
                  value={slide.imageKey}
                  onChange={(e) => updateSlide(idx, { imageKey: e.target.value as HomepageImageKey })}
                  className={INPUT_CLS}
                >
                  {IMAGE_KEY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={LABEL_CLS}>Tag</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={slide.tag}
                  onChange={(e) => updateSlide(idx, { tag: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div className="md:col-span-3">
                <label className={LABEL_CLS}>Slide Title</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={slide.title}
                  onChange={(e) => updateSlide(idx, { title: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div className="md:col-span-3">
                <label className={LABEL_CLS}>Caption</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={slide.caption}
                  onChange={(e) => updateSlide(idx, { caption: e.target.value })}
                  className={INPUT_CLS}
                />
              </div>
              <div className="md:col-span-1 flex items-center justify-end gap-2 pt-5">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={slide.active}
                  onChange={(e) => updateSlide(idx, { active: e.target.checked })}
                  aria-label={`Activate slide ${slide.title}`}
                  className="h-4 w-4 accent-[#153b70]"
                />
                {canEdit && config.hero.slides.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeSlide(idx)}
                    aria-label={`Remove slide ${slide.title}`}
                    className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Intake Announcement Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#d92332]" />
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
              Intake Announcement Banner
            </h3>
            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${STATUS_BADGE_CLASSES[intakeStatus]}`}>
              {intakeStatus}
            </span>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={config.intakeBanner.enabled}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  intakeBanner: { ...p.intakeBanner, enabled: e.target.checked },
                }))
              }
              className="h-4 w-4 accent-[#d92332]"
            />
            <span>Enabled</span>
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className={LABEL_CLS}>Banner Label</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.intakeBanner.label}
              onChange={(e) => setConfig((p) => ({ ...p, intakeBanner: { ...p.intakeBanner, label: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Application Deadline (optional)</label>
            <input
              type="date"
              disabled={!canEdit}
              value={config.intakeBanner.deadlineDate}
              onChange={(e) => setConfig((p) => ({ ...p, intakeBanner: { ...p.intakeBanner, deadlineDate: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>CTA Label</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.intakeBanner.ctaLabel}
              onChange={(e) => setConfig((p) => ({ ...p, intakeBanner: { ...p.intakeBanner, ctaLabel: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div className="md:col-span-3">
            <label className={LABEL_CLS}>Message</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.intakeBanner.message}
              onChange={(e) => setConfig((p) => ({ ...p, intakeBanner: { ...p.intakeBanner, message: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Schedule Start Date</label>
            <input
              type="date"
              disabled={!canEdit}
              value={config.intakeBanner.startDate}
              onChange={(e) => setConfig((p) => ({ ...p, intakeBanner: { ...p.intakeBanner, startDate: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Schedule End Date</label>
            <input
              type="date"
              disabled={!canEdit}
              value={config.intakeBanner.endDate}
              onChange={(e) => setConfig((p) => ({ ...p, intakeBanner: { ...p.intakeBanner, endDate: e.target.value } }))}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>CTA Destination</label>
            <select
              disabled={!canEdit}
              value={config.intakeBanner.ctaTarget}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  intakeBanner: { ...p.intakeBanner, ctaTarget: e.target.value as HomepageCtaTarget },
                }))
              }
              className={INPUT_CLS}
            >
              {ALLOWED_HOMEPAGE_ROUTES.map((route) => (
                <option key={route} value={route}>{route}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 3. Seasonal Celebration Banners */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
              Seasonal Celebration Banners &amp; Themes
            </h3>
          </div>
          {canEdit && (
            <StaffButton variant="secondary" onClick={addSeasonalBanner}>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Seasonal Banner</span>
            </StaffButton>
          )}
        </div>

        {config.seasonalBanners.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No seasonal celebration banners configured yet. Add one for Christmas, Easter, graduation, or national holidays with scheduled start and end dates.
          </p>
        ) : (
          <div className="space-y-3">
            {config.seasonalBanners.map((banner, idx) => {
              const status = getScheduleStatus(banner.enabled, banner.startDate, banner.endDate);
              return (
                <div
                  key={banner.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${STATUS_BADGE_CLASSES[status]}`}>
                        {status}
                      </span>
                      {(() => {
                        const wfStatus: HomepageContentStatus = banner.status ?? 'PUBLISHED';
                        return (
                          <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${STATUS_BADGE_CLASSES[wfStatus]}`}>
                            {wfStatus.replace('_', ' ')}
                          </span>
                        );
                      })()}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(canEdit || canSubmit) && (banner.status ?? 'PUBLISHED') === 'DRAFT' && (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleBannerTransition(banner, 'submit')}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Submit
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleBannerTransition(banner, 'publish')}
                              className="rounded-lg bg-[#153b70] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0f274a]"
                            >
                              Publish
                            </button>
                          )}
                        </>
                      )}
                      {canEdit && banner.status === 'PENDING_APPROVAL' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleBannerTransition(banner, 'approve')}
                          className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                        >
                          Approve &amp; Publish
                        </button>
                      )}
                      {canEdit && (banner.status ?? 'PUBLISHED') !== 'ARCHIVED' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleBannerTransition(banner, 'archive')}
                          className="rounded-lg border border-rose-200 dark:border-rose-800 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          Archive
                        </button>
                      )}
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={banner.enabled}
                          onChange={(e) => updateSeasonalBanner(idx, { enabled: e.target.checked })}
                          className="h-4 w-4 accent-[#153b70]"
                        />
                        <span>Enabled</span>
                      </label>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => removeSeasonalBanner(idx)}
                          aria-label={`Remove ${banner.title}`}
                          className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <div>
                      <label className={LABEL_CLS}>Title</label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={banner.title}
                        onChange={(e) => updateSeasonalBanner(idx, { title: e.target.value })}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Theme</label>
                      <select
                        disabled={!canEdit}
                        value={banner.theme}
                        onChange={(e) => updateSeasonalBanner(idx, { theme: e.target.value as HomepageThemeKey })}
                        className={INPUT_CLS}
                      >
                        {THEME_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={LABEL_CLS}>CTA Label (optional)</label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={banner.ctaLabel}
                        onChange={(e) => updateSeasonalBanner(idx, { ctaLabel: e.target.value })}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className={LABEL_CLS}>Message</label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={banner.message}
                        onChange={(e) => updateSeasonalBanner(idx, { message: e.target.value })}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>Start Date</label>
                      <input
                        type="date"
                        disabled={!canEdit}
                        value={banner.startDate}
                        onChange={(e) => updateSeasonalBanner(idx, { startDate: e.target.value })}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>End Date</label>
                      <input
                        type="date"
                        disabled={!canEdit}
                        value={banner.endDate}
                        onChange={(e) => updateSeasonalBanner(idx, { endDate: e.target.value })}
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLS}>CTA Destination</label>
                      <select
                        disabled={!canEdit}
                        value={banner.ctaTarget}
                        onChange={(e) => updateSeasonalBanner(idx, { ctaTarget: e.target.value as HomepageCtaTarget })}
                        className={INPUT_CLS}
                      >
                        {ALLOWED_HOMEPAGE_ROUTES.map((route) => (
                          <option key={route} value={route}>{route}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3b. Automatic Kenyan Holiday Greeting & Override Switch */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#d92332]" />
              <span>Seasonal &amp; Holiday Greeting Card</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Controls the greeting card shown beneath the hero alongside your scheduled seasonal banners. Override it anytime for special announcements or Kenyan public holidays.
            </p>
          </div>
          <span
            className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
              config.greeting.overrideEnabled && config.greeting.overrideTitle.trim()
                ? STATUS_BADGE_CLASSES.ACTIVE
                : config.greeting.autoHolidayEnabled
                ? STATUS_BADGE_CLASSES.SCHEDULED
                : STATUS_BADGE_CLASSES.DISABLED
            }`}
          >
            {config.greeting.overrideEnabled && config.greeting.overrideTitle.trim()
              ? 'CUSTOM OVERRIDE'
              : config.greeting.autoHolidayEnabled
              ? 'AUTO CALENDAR'
              : 'HIDDEN'}
          </span>
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={config.greeting.autoHolidayEnabled}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  greeting: { ...p.greeting, autoHolidayEnabled: e.target.checked },
                }))
              }
              className="h-4 w-4 accent-[#153b70]"
            />
            <span>Show automatic Kenyan holiday &amp; festive greetings</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={config.greeting.overrideEnabled}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  greeting: { ...p.greeting, overrideEnabled: e.target.checked },
                }))
              }
              className="h-4 w-4 accent-[#d92332]"
            />
            <span>Override automatic greeting with custom message</span>
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className={LABEL_CLS}>Custom Greeting Title</label>
            <input
              type="text"
              disabled={!canEdit || !config.greeting.overrideEnabled}
              value={config.greeting.overrideTitle}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  greeting: { ...p.greeting, overrideTitle: e.target.value },
                }))
              }
              placeholder="e.g. Happy Mashujaa Day from HI-TECH College!"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Custom Greeting Message</label>
            <input
              type="text"
              disabled={!canEdit || !config.greeting.overrideEnabled}
              value={config.greeting.overrideMessage}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  greeting: { ...p.greeting, overrideMessage: e.target.value },
                }))
              }
              placeholder="Short message displayed to visitors on the homepage"
              className={INPUT_CLS}
            />
          </div>
        </div>
      </section>

      {/* 3c. Upcoming Event Highlights Configurator */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#153b70] dark:text-blue-400" />
              <span>Upcoming Event Highlights</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose which published events are pinned first on the public homepage and control how many cards appear.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={config.eventHighlights.enabled}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  eventHighlights: { ...p.eventHighlights, enabled: e.target.checked },
                }))
              }
              className="h-4 w-4 accent-[#153b70]"
            />
            <span>Show Section</span>
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className={LABEL_CLS}>Section Title</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.eventHighlights.sectionTitle}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  eventHighlights: { ...p.eventHighlights, sectionTitle: e.target.value },
                }))
              }
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Max Events Displayed (1&ndash;6)</label>
            <input
              type="number"
              min={1}
              max={6}
              disabled={!canEdit}
              value={config.eventHighlights.maxEvents}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  eventHighlights: {
                    ...p.eventHighlights,
                    maxEvents: Math.max(1, Math.min(6, Number(e.target.value) || 3)),
                  },
                }))
              }
              className={INPUT_CLS}
            />
          </div>
          <div className="md:col-span-3">
            <label className={LABEL_CLS}>Section Subtitle</label>
            <input
              type="text"
              disabled={!canEdit}
              value={config.eventHighlights.sectionSubtitle}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  eventHighlights: { ...p.eventHighlights, sectionSubtitle: e.target.value },
                }))
              }
              className={INPUT_CLS}
            />
          </div>
        </div>

        {config.eventHighlights.featuredEventIds.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pinned Order ({config.eventHighlights.featuredEventIds.length})
            </div>
            <div className="space-y-1.5">
              {config.eventHighlights.featuredEventIds.map((eventId, idx) => {
                const ev = availableEvents.find((e) => e.id === eventId || e.slug === eventId);
                return (
                  <div
                    key={eventId}
                    className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-[#153b70] dark:text-blue-300 mr-2">
                        #{idx + 1}
                      </span>
                      <span className="font-bold text-[#102D50] dark:text-white">
                        {ev ? ev.title : eventId}
                      </span>
                      {ev && (
                        <span className="ml-2 text-slate-500 dark:text-slate-400">
                          {ev.eventDate}
                        </span>
                      )}
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveFeaturedEvent(idx, -1)}
                          aria-label="Move event up"
                          className="rounded-lg p-1 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === config.eventHighlights.featuredEventIds.length - 1}
                          onClick={() => moveFeaturedEvent(idx, 1)}
                          aria-label="Move event down"
                          className="rounded-lg p-1 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFeaturedEvent(eventId)}
                          className="ml-1 rounded-lg px-2 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          Unpin
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Published Events Available to Pin ({availableEvents.length})
          </div>
          {availableEvents.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No published events found yet. Once events are published in Events Management, you can pin them here to feature on the homepage.
            </p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {availableEvents.map((ev) => {
                const pinned = config.eventHighlights.featuredEventIds.includes(ev.id);
                return (
                  <label
                    key={ev.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs cursor-pointer transition ${
                      pinned
                        ? 'border-[#153b70] bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={pinned}
                      onChange={() => toggleFeaturedEvent(ev.id)}
                      className="mt-0.5 h-4 w-4 accent-[#153b70]"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-[#102D50] dark:text-white line-clamp-1">
                        {ev.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {ev.eventDate} &middot; {ev.category}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. Graduation Countdown & Stats Settings */}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#153b70] dark:text-blue-400" />
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                Graduation Countdown
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={config.graduation.enabled}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    graduation: { ...p.graduation, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#153b70]"
              />
              <span>Show Countdown</span>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLS}>Ceremony Title</label>
              <input
                type="text"
                disabled={!canEdit}
                value={config.graduation.title}
                onChange={(e) => setConfig((p) => ({ ...p, graduation: { ...p.graduation, title: e.target.value } }))}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Ceremony Date (YYYY-MM-DD)</label>
              <input
                type="date"
                disabled={!canEdit}
                value={config.graduation.ceremonyDate ? config.graduation.ceremonyDate.slice(0, 10) : ''}
                onChange={(e) => setConfig((p) => ({ ...p, graduation: { ...p.graduation, ceremonyDate: e.target.value } }))}
                className={INPUT_CLS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Venue</label>
              <input
                type="text"
                disabled={!canEdit}
                value={config.graduation.venue}
                onChange={(e) => setConfig((p) => ({ ...p, graduation: { ...p.graduation, venue: e.target.value } }))}
                className={INPUT_CLS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Subtitle</label>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={config.graduation.subtitle}
                onChange={(e) => setConfig((p) => ({ ...p, graduation: { ...p.graduation, subtitle: e.target.value } }))}
                className={INPUT_CLS}
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
              Hero Institutional Stats
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={config.stats.showLiveCounts}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    stats: { ...p.stats, showLiveCounts: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#153b70]"
              />
              <span>Use Live DB Counts</span>
            </label>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            When enabled, the hero displays live counts from PostgreSQL. Whenever a table has zero records yet, the fallback label below is displayed instead of a misleading zero.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLS}>Students Fallback Label</label>
              <input
                type="text"
                disabled={!canEdit}
                value={config.stats.fallbackStudentsLabel}
                onChange={(e) => setConfig((p) => ({ ...p, stats: { ...p.stats, fallbackStudentsLabel: e.target.value } }))}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Programmes Fallback Label</label>
              <input
                type="text"
                disabled={!canEdit}
                value={config.stats.fallbackProgrammesLabel}
                onChange={(e) => setConfig((p) => ({ ...p, stats: { ...p.stats, fallbackProgrammesLabel: e.target.value } }))}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Campuses Fallback Label</label>
              <input
                type="text"
                disabled={!canEdit}
                value={config.stats.fallbackCampusesLabel}
                onChange={(e) => setConfig((p) => ({ ...p, stats: { ...p.stats, fallbackCampusesLabel: e.target.value } }))}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Departments Fallback Label</label>
              <input
                type="text"
                disabled={!canEdit}
                value={config.stats.fallbackDepartmentsLabel}
                onChange={(e) => setConfig((p) => ({ ...p, stats: { ...p.stats, fallbackDepartmentsLabel: e.target.value } }))}
                className={INPUT_CLS}
              />
            </div>
          </div>
        </section>
      </div>

      {/* 5. Approved Student Testimonials */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquareQuote className="w-4 h-4 text-[#153b70] dark:text-blue-400" />
          <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
            Student Testimonials ({config.testimonials.filter((t) => t.approved).length} approved / {config.testimonials.length} total)
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Only approved testimonials appear on the public homepage. The section stays hidden until at least one testimonial is approved.
        </p>

        {canEdit && (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 grid gap-3 md:grid-cols-3">
            <div>
              <label className={LABEL_CLS}>Student / Alumni Name</label>
              <input
                type="text"
                value={newTestimonial.name}
                onChange={(e) => setNewTestimonial((p) => ({ ...p, name: e.target.value }))}
                placeholder="Full name"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Programme / Role</label>
              <input
                type="text"
                value={newTestimonial.roleOrProgramme}
                onChange={(e) => setNewTestimonial((p) => ({ ...p, roleOrProgramme: e.target.value }))}
                placeholder="e.g. Diploma in ICT"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Cohort / Year</label>
              <input
                type="text"
                value={newTestimonial.cohort}
                onChange={(e) => setNewTestimonial((p) => ({ ...p, cohort: e.target.value }))}
                placeholder="e.g. Class of 2026"
                className={INPUT_CLS}
              />
            </div>
            <div className="md:col-span-3">
              <label className={LABEL_CLS}>Quote</label>
              <textarea
                rows={2}
                value={newTestimonial.quote}
                onChange={(e) => setNewTestimonial((p) => ({ ...p, quote: e.target.value }))}
                placeholder="Verified student quote..."
                className={INPUT_CLS}
              />
            </div>
            <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={newTestimonial.approved}
                  onChange={(e) => setNewTestimonial((p) => ({ ...p, approved: e.target.checked }))}
                  className="h-4 w-4 accent-[#153b70]"
                />
                <span>Approve immediately for public homepage</span>
              </label>
              <StaffButton
                onClick={handleAddTestimonial}
                disabled={saving || !newTestimonial.name.trim() || !newTestimonial.quote.trim()}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Testimonial</span>
              </StaffButton>
            </div>
          </div>
        )}

        {config.testimonials.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {config.testimonials.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#102D50] dark:text-white">{t.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t.roleOrProgramme}{t.cohort ? ` · ${t.cohort}` : ''}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                      t.approved ? STATUS_BADGE_CLASSES.ACTIVE : STATUS_BADGE_CLASSES.DISABLED
                    }`}
                  >
                    {t.approved ? 'APPROVED' : 'PENDING'}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  &ldquo;{t.quote}&rdquo;
                </p>
                {canEdit && (
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleToggleApproval(t)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#153b70] dark:text-blue-300 hover:underline"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.approved ? 'Unpublish' : 'Approve & Publish'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTestimonial(t.id)}
                      className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
