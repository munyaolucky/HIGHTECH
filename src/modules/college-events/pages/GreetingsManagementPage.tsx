import React, { useEffect, useMemo, useState } from 'react';
import { MessageSquareHeart, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import {
  collegeEventsApi,
  type CollegeEventDTO,
  type WelcomeMessageRecordDTO,
} from '../services/events.api';

const AUDIENCE_OPTIONS = [
  'ALL',
  'STUDENT',
  'PARENT',
  'LECTURER',
  'ADMIN',
  'PRINCIPAL',
  'REGISTRAR',
  'FINANCE_OFFICER',
  'HR',
];

export function GreetingsManagementPage({ embedded = false }: { embedded?: boolean }) {
  const [greetings, setGreetings] = useState<WelcomeMessageRecordDTO[]>([]);
  const [events, setEvents] = useState<CollegeEventDTO[]>([]);
  const [languageFilter, setLanguageFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null
  );

  const [form, setForm] = useState({
    id: '',
    eventId: '',
    title: '',
    message: '',
    language: 'en',
    greetingType: 'GENERAL',
    audienceRoles: ['ALL'] as string[],
    priority: 60,
    startDate: '',
    endDate: '',
    isActive: true,
    dismissible: true,
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [gList, evList] = await Promise.all([
        collegeEventsApi.listGreetings(),
        collegeEventsApi.listAdminEvents(),
      ]);
      setGreetings(gList);
      setEvents(evList);
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Unable to load welcome messages.',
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
      greetings.filter((item) => {
        if (languageFilter !== 'ALL' && item.language !== languageFilter) return false;
        if (typeFilter !== 'ALL' && item.greetingType !== typeFilter) return false;
        return true;
      }),
    [greetings, languageFilter, typeFilter]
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

  const handleEdit = (item: WelcomeMessageRecordDTO) => {
    setForm({
      id: item.id,
      eventId: item.eventId ?? '',
      title: item.title,
      message: item.message,
      language: item.language || 'en',
      greetingType: item.greetingType || 'GENERAL',
      audienceRoles: item.audienceRoles.length ? item.audienceRoles : ['ALL'],
      priority: item.priority,
      startDate: item.startDate ?? '',
      endDate: item.endDate ?? '',
      isActive: item.isActive,
      dismissible: item.dismissible,
    });
    setFeedback(null);
  };

  const resetForm = () => {
    setForm({
      id: '',
      eventId: '',
      title: '',
      message: '',
      language: 'en',
      greetingType: 'GENERAL',
      audienceRoles: ['ALL'],
      priority: 60,
      startDate: '',
      endDate: '',
      isActive: true,
      dismissible: true,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await collegeEventsApi.saveGreeting({
        id: form.id || undefined,
        eventId: form.eventId || null,
        title: form.title,
        message: form.message,
        language: form.language,
        greetingType: form.greetingType,
        audienceRoles: form.audienceRoles,
        priority: Number(form.priority),
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        isActive: form.isActive,
        dismissible: form.dismissible,
        displayDurationMs: 0,
      });
      resetForm();
      await loadData();
      setFeedback({ tone: 'success', text: 'Welcome greeting saved successfully.' });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Unable to save welcome greeting.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: WelcomeMessageRecordDTO) => {
    try {
      await collegeEventsApi.saveGreeting({
        ...item,
        isActive: !item.isActive,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Failed to toggle greeting state.',
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await collegeEventsApi.deleteGreeting(id);
      await loadData();
      setFeedback({ tone: 'success', text: 'Greeting removed.' });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Unable to remove greeting.',
      });
    }
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="ht-page-header">
          <div>
            <div className="ht-breadcrumbs">Personalised Login Greetings</div>
            <h1 className="ht-page-header__title">Welcome Window &amp; Greetings Manager</h1>
            <p className="ht-page-header__desc">
              Author bilingual English &amp; Kiswahili welcome messages tailored by role and event.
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
        {/* Existing Greetings List */}
        <div className="space-y-3">
          <div className="ht-card p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter greetings by language"
                value={languageFilter}
                onChange={(e) => setLanguageFilter(e.target.value)}
                className="ht-input w-auto min-w-[125px]"
              >
                <option value="ALL">All Languages</option>
                <option value="en">English (en)</option>
                <option value="sw">Kiswahili (sw)</option>
              </select>

              <select
                aria-label="Filter greetings by type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="ht-input w-auto min-w-[130px]"
              >
                <option value="ALL">All Types</option>
                <option value="EVENT">EVENT</option>
                <option value="GENERAL">GENERAL</option>
                <option value="BIRTHDAY">BIRTHDAY</option>
              </select>
            </div>
            <span className="text-xs font-semibold text-[var(--ht-text-muted)]">
              {filtered.length} templates
            </span>
          </div>

          {loading ? (
            <div className="ht-card p-6 text-xs text-[var(--ht-text-muted)]">
              Loading greetings...
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((item) => (
                <article key={item.id} className="ht-card p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="ht-badge ht-badge--info">{item.language.toUpperCase()}</span>
                        <span className="ht-badge ht-badge--neutral">{item.greetingType}</span>
                        <span className="ht-badge ht-badge--neutral">P{item.priority}</span>
                        <span className={item.isActive ? 'ht-badge ht-badge--success' : 'ht-badge ht-badge--danger'}>
                          {item.isActive ? 'Active' : 'Paused'}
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
                        {item.isActive ? 'Pause' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label={`Delete greeting ${item.title}`}
                        className="ht-button ht-button--sm ht-button--danger"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--ht-text-muted)] leading-relaxed">
                    {item.message}
                  </p>
                  <div className="text-[11px] text-[var(--ht-text-subtle)]">
                    Audiences: {item.audienceRoles.join(', ')}
                    {item.startDate ? ` · Window: ${item.startDate} → ${item.endDate ?? ''}` : ''}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Create / Edit Greeting Form */}
        <form onSubmit={(e) => void handleSave(e)} className="ht-card p-5 space-y-3.5 h-fit">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareHeart size={16} className="text-[var(--ht-accent)]" aria-hidden="true" />
              <h3 className="ht-card__title">
                {form.id ? 'Edit Greeting Template' : 'New Greeting Template'}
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
            <label className="ht-field__label" htmlFor="greet-title">
              Headline
            </label>
            <input
              id="greet-title"
              type="text"
              required
              minLength={2}
              maxLength={140}
              placeholder="Karibu tena, {firstName}"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="ht-input"
            />
          </div>

          <div className="ht-field">
            <label className="ht-field__label" htmlFor="greet-message">
              Message Body
            </label>
            <textarea
              id="greet-message"
              required
              minLength={5}
              maxLength={1000}
              rows={3}
              placeholder="Supports {firstName}, {displayName}, and {role} tokens."
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
              className="ht-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="ht-field">
              <label className="ht-field__label" htmlFor="greet-lang">
                Language
              </label>
              <select
                id="greet-lang"
                value={form.language}
                onChange={(e) => setForm((p) => ({ ...p, language: e.target.value }))}
                className="ht-input"
              >
                <option value="en">English (en)</option>
                <option value="sw">Kiswahili (sw)</option>
              </select>
            </div>
            <div className="ht-field">
              <label className="ht-field__label" htmlFor="greet-type">
                Greeting Type
              </label>
              <select
                id="greet-type"
                value={form.greetingType}
                onChange={(e) => setForm((p) => ({ ...p, greetingType: e.target.value }))}
                className="ht-input"
              >
                <option value="GENERAL">GENERAL</option>
                <option value="EVENT">EVENT</option>
                <option value="BIRTHDAY">BIRTHDAY</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="ht-field">
              <label className="ht-field__label" htmlFor="greet-event">
                Linked Event (Optional)
              </label>
              <select
                id="greet-event"
                value={form.eventId}
                onChange={(e) => setForm((p) => ({ ...p, eventId: e.target.value }))}
                className="ht-input"
              >
                <option value="">General / All Days</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="ht-field">
              <label className="ht-field__label" htmlFor="greet-priority">
                Priority (0-100)
              </label>
              <input
                id="greet-priority"
                type="number"
                min={0}
                max={100}
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: Number(e.target.value) }))}
                className="ht-input"
              />
            </div>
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
            <span>{saving ? 'Saving...' : form.id ? 'Update Greeting' : 'Publish Greeting'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export default GreetingsManagementPage;
