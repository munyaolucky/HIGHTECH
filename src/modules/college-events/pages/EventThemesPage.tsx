import React, { useEffect, useState } from 'react';
import { Check, Palette, RefreshCw, Save, Sparkles } from 'lucide-react';
import {
  collegeEventsApi,
  type CollegeEventDTO,
  type EventAnimation,
  type EventThemeDTO,
  type LogoOverlayType,
} from '../services/events.api';
import { FestiveLogo } from '../components/FestiveLogo';
import { useCollegeEventContext } from '../components/CollegeEventProvider';

const LOGO_OVERLAYS: LogoOverlayType[] = [
  'NONE',
  'SANTA_HAT',
  'GRADUATION_CAP',
  'KENYA_RIBBON',
  'ANNIVERSARY_LAUREL',
  'CRESCENT_STARS',
  'HEART_BADGE',
  'ECO_LEAF',
  'FLAME_TORCH',
];

const ANIMATIONS: EventAnimation[] = [
  'NONE',
  'SNOW',
  'CONFETTI',
  'FIREWORKS',
  'HEARTS',
  'FLOWERS',
  'LIGHTS',
  'STARS',
  'BALLOONS',
  'LEAVES',
  'GRADUATION',
  'CULTURAL',
];

const THEME_TYPES = [
  'FESTIVE',
  'NATIONAL',
  'ACADEMIC',
  'CULTURAL',
  'SEASONAL',
  'AWARENESS',
  'QUIET',
];

const PRESET_SWATCHES = [
  {
    label: 'HIGHTECH Navy & Gold',
    primaryColor: '#102d50',
    secondaryColor: '#1769aa',
    accentColor: '#e8b44a',
    backgroundColor: '#f4f7fb',
    textColor: '#ffffff',
    dotClass: 'bg-[#102d50]',
  },
  {
    label: 'Christmas Crimson & Pine',
    primaryColor: '#8b1e24',
    secondaryColor: '#165b33',
    accentColor: '#f8c546',
    backgroundColor: '#fef2f2',
    textColor: '#ffffff',
    dotClass: 'bg-[#8b1e24]',
  },
  {
    label: 'Kenyan Heritage Shield',
    primaryColor: '#006600',
    secondaryColor: '#bb0000',
    accentColor: '#f59e0b',
    backgroundColor: '#f0fdf4',
    textColor: '#ffffff',
    dotClass: 'bg-[#006600]',
  },
  {
    label: 'Convocation Royal Gold',
    primaryColor: '#1e1b4b',
    secondaryColor: '#312e81',
    accentColor: '#eab308',
    backgroundColor: '#eef2ff',
    textColor: '#ffffff',
    dotClass: 'bg-[#1e1b4b]',
  },
  {
    label: 'Eid Crescent Emerald',
    primaryColor: '#064e3b',
    secondaryColor: '#047857',
    accentColor: '#fcd34d',
    backgroundColor: '#ecfdf5',
    textColor: '#ffffff',
    dotClass: 'bg-[#064e3b]',
  },
];

export function EventThemesPage({ embedded = false }: { embedded?: boolean }) {
  const ctx = useCollegeEventContext();

  const [events, setEvents] = useState<CollegeEventDTO[]>([]);
  const [themes, setThemes] = useState<EventThemeDTO[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null
  );

  const [form, setForm] = useState({
    name: 'Seasonal Campus Branding',
    themeType: 'FESTIVE',
    primaryColor: '#102d50',
    secondaryColor: '#1769aa',
    accentColor: '#e8b44a',
    backgroundColor: '#f4f7fb',
    textColor: '#ffffff',
    logoOverlay: 'NONE' as LogoOverlayType,
    animation: 'NONE' as EventAnimation,
    animationEnabled: false,
    snowEnabled: false,
    musicEnabled: false,
    reducedMotionFallback: true,
    bannerAsset: '',
    faviconAsset: '',
  });

  const hydrateFromEvent = (ev: CollegeEventDTO | undefined, themeList: EventThemeDTO[]) => {
    if (!ev) return;
    const matched = themeList.find((t) => t.eventId === ev.id) ?? ev.theme;
    if (matched) {
      setForm({
        name: matched.name || `${ev.title} Theme`,
        themeType: matched.themeType || 'FESTIVE',
        primaryColor: matched.primaryColor || '#102d50',
        secondaryColor: matched.secondaryColor || '#1769aa',
        accentColor: matched.accentColor || '#e8b44a',
        backgroundColor: matched.backgroundColor || '#f4f7fb',
        textColor: matched.textColor || '#ffffff',
        logoOverlay: (matched.logoOverlay as LogoOverlayType) || 'NONE',
        animation: matched.animation || 'NONE',
        animationEnabled: Boolean(matched.animationEnabled),
        snowEnabled: Boolean(matched.snowEnabled),
        musicEnabled: Boolean(matched.musicEnabled),
        reducedMotionFallback: matched.reducedMotionFallback ?? true,
        bannerAsset: matched.banner || '',
        faviconAsset: matched.favicon || '',
      });
    } else {
      setForm((prev) => ({
        ...prev,
        name: `${ev.title} Theme`,
      }));
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [evList, themeList] = await Promise.all([
        collegeEventsApi.listAdminEvents(),
        collegeEventsApi.listThemes(),
      ]);
      setEvents(evList);
      setThemes(themeList);
      const initial = evList.find((e) => e.id === selectedEventId) ?? evList[0];
      if (initial) {
        setSelectedEventId(initial.id);
        hydrateFromEvent(initial, themeList);
      }
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Unable to load themes catalogue.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSelectEvent = (eventId: string) => {
    setSelectedEventId(eventId);
    const ev = events.find((item) => item.id === eventId);
    hydrateFromEvent(ev, themes);
    setFeedback(null);
  };

  const applyPreset = (preset: (typeof PRESET_SWATCHES)[number]) => {
    setForm((prev) => ({
      ...prev,
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      accentColor: preset.accentColor,
      backgroundColor: preset.backgroundColor,
      textColor: preset.textColor,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId) return;
    setSaving(true);
    setFeedback(null);
    try {
      await collegeEventsApi.upsertTheme({
        eventId: selectedEventId,
        name: form.name,
        themeType: form.themeType,
        primaryColor: form.primaryColor,
        secondaryColor: form.secondaryColor,
        accentColor: form.accentColor,
        backgroundColor: form.backgroundColor,
        textColor: form.textColor,
        logoOverlay: form.logoOverlay,
        animation: form.animation,
        animationEnabled: form.animationEnabled,
        snowEnabled: form.snowEnabled,
        musicEnabled: form.musicEnabled,
        reducedMotionFallback: form.reducedMotionFallback,
        bannerAsset: form.bannerAsset.trim() || undefined,
        faviconAsset: form.faviconAsset.trim() || undefined,
      });
      await loadData();
      await ctx?.refreshEvents();
      setFeedback({ tone: 'success', text: 'Theme & dynamic logo overlay saved to PostgreSQL.' });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Failed to save celebration theme.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="ht-page-header">
          <div>
            <div className="ht-breadcrumbs">Branding &amp; Dynamic Logos</div>
            <h1 className="ht-page-header__title">Celebration Themes &amp; Festive Logo Studio</h1>
            <p className="ht-page-header__desc">
              Configure per-event hex palettes, Santa hat and Kenya ribbon logo overlays, snow/confetti
              layers, and reduced-motion fallbacks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="ht-button ht-button--sm ht-button--secondary"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Reload</span>
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`ht-alert ${feedback.tone === 'success' ? 'ht-alert--success' : 'ht-alert--danger'}`}
          role="status"
        >
          <span className="text-xs font-semibold">{feedback.text}</span>
        </div>
      )}

      {loading ? (
        <div className="ht-card p-6 text-xs font-semibold text-[var(--ht-text-muted)]">
          Loading event theme studio...
        </div>
      ) : (
        <div className="ht-grid--asymmetric">
          {/* Theme Configurator Form */}
          <form onSubmit={(e) => void handleSave(e)} className="ht-card p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="ht-field">
                <label className="ht-field__label" htmlFor="theme-event-select">
                  Target College Event
                </label>
                <select
                  id="theme-event-select"
                  value={selectedEventId}
                  onChange={(e) => handleSelectEvent(e.target.value)}
                  className="ht-input"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({ev.startDate})
                    </option>
                  ))}
                </select>
              </div>

              <div className="ht-field">
                <label className="ht-field__label" htmlFor="theme-name-input">
                  Theme Name
                </label>
                <input
                  id="theme-name-input"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="ht-input"
                />
              </div>

              <div className="ht-field">
                <label className="ht-field__label" htmlFor="theme-type-select">
                  Theme Category
                </label>
                <select
                  id="theme-type-select"
                  value={form.themeType}
                  onChange={(e) => setForm((p) => ({ ...p, themeType: e.target.value }))}
                  className="ht-input"
                >
                  {THEME_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ht-field">
                <label className="ht-field__label" htmlFor="theme-overlay-select">
                  Logo Emblem / Overlay
                </label>
                <select
                  id="theme-overlay-select"
                  value={form.logoOverlay}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, logoOverlay: e.target.value as LogoOverlayType }))
                  }
                  className="ht-input"
                >
                  {LOGO_OVERLAYS.map((ov) => (
                    <option key={ov} value={ov}>
                      {ov}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Institutional Color Presets */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--ht-text)] flex items-center gap-1.5">
                <Palette size={14} aria-hidden="true" />
                <span>Quick Palette Presets</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {PRESET_SWATCHES.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] hover:bg-[var(--ht-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ht-text)]"
                  >
                    <span className={`w-3.5 h-3.5 rounded-sm ${preset.dotClass}`} aria-hidden="true" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Hex Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="ht-field">
                <label className="ht-field__label" htmlFor="theme-primary-hex">
                  Primary Hex
                </label>
                <input
                  id="theme-primary-hex"
                  type="text"
                  pattern="^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$"
                  required
                  value={form.primaryColor}
                  onChange={(e) => setForm((p) => ({ ...p, primaryColor: e.target.value }))}
                  className="ht-input font-mono"
                />
              </div>
              <div className="ht-field">
                <label className="ht-field__label" htmlFor="theme-secondary-hex">
                  Secondary Hex
                </label>
                <input
                  id="theme-secondary-hex"
                  type="text"
                  pattern="^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$"
                  required
                  value={form.secondaryColor}
                  onChange={(e) => setForm((p) => ({ ...p, secondaryColor: e.target.value }))}
                  className="ht-input font-mono"
                />
              </div>
              <div className="ht-field">
                <label className="ht-field__label" htmlFor="theme-accent-hex">
                  Accent Hex
                </label>
                <input
                  id="theme-accent-hex"
                  type="text"
                  pattern="^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$"
                  required
                  value={form.accentColor}
                  onChange={(e) => setForm((p) => ({ ...p, accentColor: e.target.value }))}
                  className="ht-input font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="ht-field">
                <label className="ht-field__label" htmlFor="theme-animation-select">
                  Ambient Effect Layer
                </label>
                <select
                  id="theme-animation-select"
                  value={form.animation}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, animation: e.target.value as EventAnimation }))
                  }
                  className="ht-input"
                >
                  {ANIMATIONS.map((anim) => (
                    <option key={anim} value={anim}>
                      {anim}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ht-field">
                <label className="ht-field__label" htmlFor="theme-banner-url">
                  Safe Banner Asset Path (Optional)
                </label>
                <input
                  id="theme-banner-url"
                  type="text"
                  placeholder="/assets/christmas-banner.webp"
                  value={form.bannerAsset}
                  onChange={(e) => setForm((p) => ({ ...p, bannerAsset: e.target.value }))}
                  className="ht-input"
                />
              </div>
            </div>

            {/* Boolean Flags */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {(
                [
                  { key: 'animationEnabled', label: 'Enable Ambient Effects' },
                  { key: 'snowEnabled', label: 'Enable Winter Snowfall Overlay' },
                  { key: 'musicEnabled', label: 'Enable Optional Ambient Audio Cue' },
                  { key: 'reducedMotionFallback', label: 'Enforce Reduced-Motion Fallback' },
                ] as const
              ).map((toggle) => {
                const active = form[toggle.key];
                return (
                  <button
                    key={toggle.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setForm((p) => ({ ...p, [toggle.key]: !p[toggle.key] }))}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold ${
                      active
                        ? 'border-[var(--ht-accent)] bg-[var(--ht-info-soft)] text-[var(--ht-text)]'
                        : 'border-[var(--ht-border)] bg-[var(--ht-surface-muted)] text-[var(--ht-text-muted)]'
                    }`}
                  >
                    <span>{toggle.label}</span>
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[var(--ht-surface)] border border-[var(--ht-border)]">
                      {active && <Check size={11} className="text-[var(--ht-accent)]" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving || !selectedEventId}
                className="ht-button ht-button--md ht-button--primary"
              >
                <Save size={15} aria-hidden="true" />
                <span>{saving ? 'Saving Theme...' : 'Save Event Theme'}</span>
              </button>
            </div>
          </form>

          {/* Live Festive Logo & Token Preview Card */}
          <aside className="ht-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-[var(--ht-accent)]" aria-hidden="true" />
              <h3 className="ht-card__title">Live Dynamic Brand Preview</h3>
            </div>

            <div className="rounded-2xl border border-[var(--ht-border)] bg-[#0f2544] text-white p-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <FestiveLogo variant="website" size="lg" overlayOverride={form.logoOverlay} />
                <div>
                  <div className="text-sm font-black tracking-tight">HIGHTECH COLLEGE</div>
                  <div className="text-xs text-blue-200">{form.name}</div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/15 flex items-center gap-3">
                <FestiveLogo variant="sidebar" size="sm" overlayOverride={form.logoOverlay} />
                <div className="text-xs text-blue-100">
                  Sidebar &amp; Loading Shield Preview ({form.logoOverlay})
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-bold text-[var(--ht-text)]">Configured Palette Tokens</div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] p-2">
                  <div className="text-[var(--ht-text-subtle)]">Primary</div>
                  <div className="font-bold">{form.primaryColor}</div>
                </div>
                <div className="rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] p-2">
                  <div className="text-[var(--ht-text-subtle)]">Secondary</div>
                  <div className="font-bold">{form.secondaryColor}</div>
                </div>
                <div className="rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] p-2">
                  <div className="text-[var(--ht-text-subtle)]">Accent</div>
                  <div className="font-bold">{form.accentColor}</div>
                </div>
              </div>
              <p className="text-[11px] text-[var(--ht-text-muted)] leading-relaxed">
                Active Effect: <strong>{form.animation}</strong> · Snowfall:{' '}
                <strong>{form.snowEnabled ? 'On' : 'Off'}</strong> · Reduced Motion Safe:{' '}
                <strong>{form.reducedMotionFallback ? 'Yes' : 'No'}</strong>
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default EventThemesPage;
