import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Quote, RefreshCw, Save, Trash2 } from 'lucide-react';
import {
  collegeEventsApi,
  type CollegeEventDTO,
  type MotivationMessageDTO,
} from '../services/events.api';

const MOTIVATION_CATEGORIES = [
  'ACADEMIC',
  'CAREER',
  'WELLBEING',
  'LEADERSHIP',
  'EXAM_FOCUS',
  'SEASONAL',
];

const AUDIENCE_OPTIONS = [
  'ALL',
  'STUDENT',
  'LECTURER',
  'PARENT',
  'ADMIN',
  'PRINCIPAL',
  'REGISTRAR',
];

export function MotivationManagementPage({ embedded = false }: { embedded?: boolean }) {
  const [items, setItems] = useState<MotivationMessageDTO[]>([]);
  const [events, setEvents] = useState<CollegeEventDTO[]>([]);
  const [languageFilter, setLanguageFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null
  );

  const [form, setForm] = useState({
    id: '',
    title: '',
    message: '',
    category: 'ACADEMIC',
    language: 'en',
    audienceRoles: ['ALL'] as string[],
    attribution: '',
    eventId: '',
    displayWeight: 10,
    isActive: true,
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [mList, evList] = await Promise.all([
        collegeEventsApi.listMotivations(),
        collegeEventsApi.listAdminEvents(),
      ]);
      setItems(mList);
      setEvents(evList);
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Unable to load daily motivation bank.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (languageFilter !== 'ALL' && item.language !== languageFilter) return false;
        if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
        return true;
      }),
    [items, languageFilter, categoryFilter]
  );

  const toggleAudience = (role: string) => {
    setForm((prev) => {
      if (role === 'ALL') return { ...prev, audienceRoles: ['ALL'] };
      const withoutAll = prev.audienceRoles.filter((r) => r !== 'ALL');
      const exists = withoutAll.includes(role);
      const next = exists ? withoutAll.filter((r) => r !== role) : [...withoutAll, role];
      return { ...prev, audienceRoles: next.length ? next : ['ALL'] };
    });
  };

  const handleEdit = (item: MotivationMessageDTO) => {
    setForm({
      id: item.id,
      title: item.title,
      message: item.message,
      category: item.category || 'ACADEMIC',
      language: item.language || 'en',
      audienceRoles: item.audience?.length ? item.audience : ['ALL'],
      attribution: item.attribution || '',
      eventId: item.eventId || '',
      displayWeight: item.displayWeight ?? 10,
      isActive: item.active,
    });
    setFeedback(null);
  };

  const resetForm = () => {
    setForm({
      id: '',
      title: '',
      message: '',
      category: 'ACADEMIC',
      language: 'en',
      audienceRoles: ['ALL'],
      attribution: '',
      eventId: '',
      displayWeight: 10,
      isActive: true,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await collegeEventsApi.saveMotivation({
        id: form.id || undefined,
        title: form.title,
        message: form.message,
        category: form.category,
        language: form.language,
        audienceRoles: form.audienceRoles,
        attribution: form.attribution.trim() || null,
        eventId: form.eventId || null,
        displayWeight: Number(form.displayWeight),
        isActive: form.isActive,
      });
      resetForm();
      await loadData();
      setFeedback({ tone: 'success', text: 'Daily motivation entry saved.' });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Unable to save daily motivation entry.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: MotivationMessageDTO) => {
    try {
      await collegeEventsApi.saveMotivation({
        id: item.id,
        title: item.title,
        message: item.message,
        category: item.category,
        audienceRoles: item.audience.length ? item.audience : ['ALL'],
        language: item.language,
        attribution: item.attribution ?? null,
        eventId: item.eventId ?? null,
        displayWeight: item.displayWeight ?? 10,
        isActive: !item.active,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Failed to update motivation status.',
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await collegeEventsApi.deleteMotivation(id);
      await loadData();
      setFeedback({ tone: 'success', text: 'Motivation entry deleted.' });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Unable to delete motivation entry.',
      });
    }
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="ht-page-header">
          <div>
            <div className="ht-breadcrumbs">Daily Inspiration Bank</div>
            <h1 className="ht-page-header__title">Daily Motivation Messages</h1>
            <p className="ht-page-header__desc">
              Curate daily English &amp; Kiswahili encouragement notes shown on student, lecturer,
              and parent portals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="ht-button ht-button--sm ht-button--secondary"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Refresh</span>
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

      <div className="ht-grid--asymmetric">
        <div className="space-y-3">
          <div className="ht-card p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter motivation by language"
                value={languageFilter}
                onChange={(e) => setLanguageFilter(e.target.value)}
                className="ht-input w-auto min-w-[125px]"
              >
                <option value="ALL">All Languages</option>
                <option value="en">English (en)</option>
                <option value="sw">Kiswahili (sw)</option>
              </select>

              <select
                aria-label="Filter motivation by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="ht-input w-auto min-w-[140px]"
              >
                <option value="ALL">All Categories</option>
                {MOTIVATION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-xs font-semibold text-[var(--ht-text-muted)]">
              {filtered.length} messages
            </span>
          </div>

          {loading ? (
            <div className="ht-card p-6 text-xs text-[var(--ht-text-muted)]">
              Loading daily motivation messages...
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((item) => (
                <article key={item.id} className="ht-card p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="ht-badge ht-badge--info">{item.language.toUpperCase()}</span>
                        <span className="ht-badge ht-badge--neutral">{item.category}</span>
                        <span className="ht-badge ht-badge--neutral">
                          Weight {item.displayWeight ?? 1}
                        </span>
                        <span className={item.active ? 'ht-badge ht-badge--success' : 'ht-badge ht-badge--danger'}>
                          {item.active ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-[var(--ht-text)] mt-1.5">
                        {item.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="ht-button ht-button--sm ht-button--secondary"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(item)}
                        className="ht-button ht-button--sm ht-button--secondary"
                      >
                        {item.active ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label={`Delete motivation ${item.title}`}
                        className="ht-button ht-button--sm ht-button--danger"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--ht-text-muted)] leading-relaxed">
                    {item.message}
                  </p>
                  {item.attribution && (
                    <div className="text-[11px] font-semibold text-[var(--ht-text-subtle)]">
                      — {item.attribution}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="ht-card p-5 space-y-3.5 h-fit">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Quote size={16} className="text-[var(--ht-accent)]" aria-hidden="true" />
              <h3 className="ht-card__title">
                {form.id ? 'Edit Motivation Note' : 'New Motivation Note'}
              </h3>
            </div>
            {form.id && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-[var(--ht-accent)] hover:underline"
              >
                New Blank
              </button>
            )}
          </div>

          <div className="ht-field">
            <label className="ht-field__label" htmlFor="mot-title">
              Title
            </label>
            <input
              id="mot-title"
              type="text"
              required
              minLength={2}
              maxLength={140}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="ht-input"
            />
          </div>

          <div className="ht-field">
            <label className="ht-field__label" htmlFor="mot-message">
              Affirmation / Quote
            </label>
            <textarea
              id="mot-message"
              required
              minLength={5}
              maxLength={1000}
              rows={3}
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
              className="ht-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="ht-field">
              <label className="ht-field__label" htmlFor="mot-cat">
                Category
              </label>
              <select
                id="mot-cat"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="ht-input"
              >
                {MOTIVATION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="ht-field">
              <label className="ht-field__label" htmlFor="mot-lang">
                Language
              </label>
              <select
                id="mot-lang"
                value={form.language}
                onChange={(e) => setForm((p) => ({ ...p, language: e.target.value }))}
                className="ht-input"
              >
                <option value="en">English (en)</option>
                <option value="sw">Kiswahili (sw)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="ht-field">
              <label className="ht-field__label" htmlFor="mot-attr">
                Attribution (Optional)
              </label>
              <input
                id="mot-attr"
                type="text"
                placeholder="Office of the Dean"
                value={form.attribution}
                onChange={(e) => setForm((p) => ({ ...p, attribution: e.target.value }))}
                className="ht-input"
              />
            </div>
            <div className="ht-field">
              <label className="ht-field__label" htmlFor="mot-weight">
                Weight (1-100)
              </label>
              <input
                id="mot-weight"
                type="number"
                min={1}
                max={100}
                value={form.displayWeight}
                onChange={(e) =>
                  setForm((p) => ({ ...p, displayWeight: Number(e.target.value) }))
                }
                className="ht-input"
              />
            </div>
          </div>

          <div className="ht-field">
            <label className="ht-field__label" htmlFor="mot-event">
              Tie to Event (Optional)
            </label>
            <select
              id="mot-event"
              value={form.eventId}
              onChange={(e) => setForm((p) => ({ ...p, eventId: e.target.value }))}
              className="ht-input"
            >
              <option value="">General Daily Pool</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[var(--ht-text)]">Audience Roles</div>
            <div className="flex flex-wrap gap-1.5">
              {AUDIENCE_OPTIONS.map((role) => {
                const selected = form.audienceRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleAudience(role)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold border ${
                      selected
                        ? 'border-[var(--ht-accent)] bg-[var(--ht-info-soft)] text-[var(--ht-text)]'
                        : 'border-[var(--ht-border)] bg-[var(--ht-surface-muted)] text-[var(--ht-text-muted)]'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full ht-button ht-button--md ht-button--primary"
          >
            {form.id ? <Save size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
            <span>{saving ? 'Saving...' : form.id ? 'Update Entry' : 'Save Motivation Entry'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export default MotivationManagementPage;
