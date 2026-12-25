import React, { useEffect, useState } from 'react';
import { Award, Copy, ExternalLink, MessageCircle, QrCode, Share2 } from 'lucide-react';
import { parseJsonSafely } from '../../lib/safeJson';

type ReferralData = {
  code: string;
  url: string;
  message: string;
  active: boolean;
  stats: { visits: number; applications: number; admitted: number; enrolled: number };
  tier?: { code: string; label: string; remainingForNext: number; nextTierLabel: string | null; progressPercent: number };
};

interface StudentReferralWidgetProps {
  onOpenRefer?: () => void;
}

export default function StudentReferralWidget({ onOpenRefer }: StudentReferralWidgetProps) {
  const [data, setData] = useState<ReferralData | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/referrals/me', { credentials: 'include' })
      .then(async (res) => {
        const json = await parseJsonSafely<{ success?: boolean; error?: string; data?: ReferralData }>(res);
        if (!res.ok || !json?.success || !json.data) {
          throw new Error(json?.error || 'Referral programme unavailable.');
        }
        if (alive) setData(json.data);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : 'Unable to load referral widget.');
      });
    return () => {
      alive = false;
    };
  }, []);

  if (error || !data) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(data.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1769AA] dark:text-sky-400">
            <Share2 size={13} /> Refer &amp; Grow · Ambassador
          </span>
          <h3 className="mt-1 text-base font-black text-[#102D50] dark:text-white">
            Invite a Friend to HIGHTECH INTERNATIONAL COLLEGE
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Code: <strong className="font-mono">{data.code}</strong>
            {data.tier ? ` · ${data.tier.label}` : ''}
          </p>
        </div>
        {data.tier && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
            <Award size={13} /> {data.tier.code}
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
        <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800"><div className="text-[10px] text-slate-500">Visits</div><div className="font-black tabular-nums">{data.stats.visits}</div></div>
        <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800"><div className="text-[10px] text-slate-500">Applied</div><div className="font-black tabular-nums">{data.stats.applications}</div></div>
        <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800"><div className="text-[10px] text-slate-500">Admitted</div><div className="font-black tabular-nums">{data.stats.admitted}</div></div>
        <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800"><div className="text-[10px] text-slate-500">Enrolled</div><div className="font-black tabular-nums text-emerald-700">{data.stats.enrolled}</div></div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => void copyLink()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#123b68] px-3 py-2 text-xs font-bold text-white hover:bg-[#0f2f54] cursor-pointer">
          <Copy size={13} /> {copied ? 'Copied!' : 'Copy link'}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(data.message)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700">
          <MessageCircle size={13} /> WhatsApp
        </a>
        {onOpenRefer ? (
          <button
            type="button"
            onClick={onOpenRefer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            <QrCode size={13} /> QR &amp; Hub
          </button>
        ) : (
          <a href="/refer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
            <QrCode size={13} /> QR &amp; Hub <ExternalLink size={12} />
          </a>
        )}
      </div>
    </div>
  );
}
