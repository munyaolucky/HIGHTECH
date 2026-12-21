import { useEffect, useState } from 'react';
import { COURSES_CATALOGUE } from '../../data/college';
import type { CourseProgramme, NewsArticle } from '../../types';
import { publicEventsApi } from '../events/eventsApi';
import {
  createDefaultHomepageCmsConfig,
  type PublicHomepagePayload,
} from '../../../shared/homepageCms';

/**
 * Live data for the public website. Everything here comes from the portal's own
 * database through public, read-only endpoints, so staff changes in the portal
 * (programmes, intakes, fees, events, staff profiles) appear on the website.
 */

interface ApiProgramme {
  id: string;
  code: string;
  title: string;
  department: string;
  level: CourseProgramme['level'];
  intakeMonths: string[];
  tuitionPerTerm: number | null;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'include' });
  const json = (await res.json()) as { success: boolean; data?: T; error?: string };
  if (!res.ok || !json.success) throw new Error(json.error || `Request failed (${res.status})`);
  return json.data as T;
}

/** Programme descriptions (overview, modules, careers) are descriptive copy only: fees are never taken from it. */
export function toCourseProgramme(p: ApiProgramme): CourseProgramme {
  const copy = COURSES_CATALOGUE.find((c) => c.code === p.code);
  return {
    id: p.id,
    code: p.code,
    title: p.title,
    department: p.department,
    level: p.level,
    duration: copy?.duration ?? '',
    intake: p.intakeMonths,
    mode: copy?.mode ?? [],
    minimumRequirements: copy?.minimumRequirements ?? '',
    examiningBody: copy?.examiningBody ?? 'HI-TECH',
    tuitionPerTerm: p.tuitionPerTerm,
    overview: copy?.overview ?? '',
    careerOpportunities: copy?.careerOpportunities ?? [],
    keyModules: copy?.keyModules ?? [],
    featured: copy?.featured ?? false,
  };
}

export function usePublicProgrammes() {
  const [courses, setCourses] = useState<CourseProgramme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    getJson<ApiProgramme[]>('/api/public/programmes')
      .then((rows) => { if (!cancelled) setCourses(rows.map(toCourseProgramme)); })
      .catch((err: Error) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);
  return { courses, loading, error };
}

/** News feed built from the portal's published events. */
export function usePublicNews() {
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    publicEventsApi
      .list()
      .then((events) => {
        if (cancelled) return;
        setNews(
          [...events]
            .sort((a, b) => b.eventDate.localeCompare(a.eventDate))
            .map((e) => ({
              id: e.id,
              title: e.title,
              summary: e.shortDescription,
              content: e.fullDescription || e.shortDescription,
              category: 'Events' as const,
              publishedDate: e.eventDate,
              author: e.organizerName || e.organisingDepartmentName || 'HI-TECH College',
              readTime: e.isPast ? 'Past event' : e.isRegistrationOpen ? 'Registration open' : 'Upcoming',
              isImportant: !e.isPast && e.isRegistrationOpen,
            })),
        );
      })
      .catch(() => { if (!cancelled) setNews([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);
  return { news, loading };
}

export interface PublicLeader { name: string; role: string; qualifications: string; bio: string }

/** Leadership shown on the About page = staff whose profiles were published from the portal. */
export function usePublicLeadership(limit = 8) {
  const [leaders, setLeaders] = useState<PublicLeader[]>([]);
  useEffect(() => {
    let cancelled = false;
    getJson<{ items: Array<Record<string, unknown>> }>(`/api/public/staff?pageSize=${limit}`)
      .then((data) => {
        if (cancelled) return;
        setLeaders(
          (data.items ?? []).map((s) => ({
            name: [s.titlePrefix, s.fullName].filter(Boolean).join(' '),
            role: String(s.positionTitle || s.officialTitle || s.designation || ''),
            qualifications: Array.isArray(s.academicQualifications) ? (s.academicQualifications as string[]).join(', ') : '',
            bio: String(s.biography ?? ''),
          })),
        );
      })
      .catch(() => { if (!cancelled) setLeaders([]); });
    return () => { cancelled = true; };
  }, [limit]);
  return leaders;
}

export function usePublicHomepage() {
  const defaults = createDefaultHomepageCmsConfig();
  const [data, setData] = useState<PublicHomepagePayload>({
    hero: defaults.hero,
    activeIntakeBanner: null,
    activeSeasonalBanners: [],
    greeting: defaults.greeting,
    eventHighlights: defaults.eventHighlights,
    graduation: null,
    approvedTestimonials: [],
    stats: defaults.stats,
    liveStats: {
      studentsEnrolled: 0,
      academicProgrammes: 0,
      activeCampuses: 0,
      departmentsCount: 0,
    },
    updatedAt: defaults.updatedAt,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getJson<PublicHomepagePayload>('/api/public/homepage')
      .then((payload) => {
        if (!cancelled && payload) setData(payload);
      })
      .catch(() => {
        // Keep clean default hero configuration if endpoint is unavailable
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { homepage: data, loading };
}
