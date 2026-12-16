import React from 'react';
import type { ArchiveHouse, LiveQuestionRow, RawMpEntry } from '../types/archive';
import { formatArchiveDate } from '../utils/archiveClient';
import { formatIndianNumber } from '../utils/searchEngine';

interface MpProfileCardProps {
  mp: RawMpEntry;
  house: ArchiveHouse;
  rows: LiveQuestionRow[];
  ministryNameMap: Record<string, string>;
  onSelectCrossHouseMp: (targetHouse: ArchiveHouse, targetMpId: string) => void;
  onSelectMinistry: (slug: string) => void;
}

const ord = (n: number) =>
  n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

function formatTermsText(d: RawMpEntry): string {
  if (!d.t || !d.t.length) {
    return `${(d.lk || []).map(ord).join(', ')} Lok Sabha · constituency not found in the member lists`;
  }
  const groups: Array<{ con: string; state: string; loks: number[] }> = [];
  for (const [L, con, , state] of d.t) {
    const last = groups[groups.length - 1];
    if (last && last.con === con && last.state === state) {
      last.loks.push(L);
    } else {
      groups.push({ con, state, loks: [L] });
    }
  }
  const joinOrd = (a: number[]) =>
    a.length > 1 ? `${a.slice(0, -1).map(ord).join(', ')} and ${ord(a[a.length - 1])}` : ord(a[0]);
  return groups
    .map((g) => `${g.con}${g.state ? `, ${g.state}` : ''} · ${joinOrd(g.loks)} Lok Sabha`)
    .join('; ');
}

export const MpProfileCard: React.FC<MpProfileCardProps> = ({
  mp,
  house,
  rows,
  ministryNameMap,
  onSelectCrossHouseMp,
  onSelectMinistry,
}) => {
  const counts: Record<string, number> = {};
  for (const r of rows) {
    counts[r.m] = (counts[r.m] || 0) + 1;
  }
  const topMinistries = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxMinCount = Math.max(...topMinistries.map(([, c]) => c), 1);

  return (
    <section
      aria-live="polite"
      aria-label="Member profile"
      className="max-w-[920px] mx-auto px-5 py-5 border-b border-[#D8D3C6] bg-[#F4F1E8]"
    >
      <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#1D4B34]">
        {house === 'ls' ? 'Lok Sabha member' : 'Rajya Sabha member'}
        {mp.p ? ` · ${mp.p}` : ''}
      </div>
      <h2 className="font-serif-editorial text-[26px] font-bold text-[#1D1D1B] mt-0.5 leading-tight">
        {mp.n}
      </h2>
      <p className="text-[14px] text-[#5C5B55] mt-1">
        {house === 'ls'
          ? formatTermsText(mp)
          : 'Rajya Sabha · the source data does not give the state'}
      </p>
      <p className="text-[14px] text-[#1D1D1B] mt-1 tabular-nums">
        <strong className="font-semibold">{formatIndianNumber(mp.q)}</strong> questions asked,
        alone or with others &middot; {formatArchiveDate(mp.f)} to {formatArchiveDate(mp.l)}
      </p>

      {mp.a && mp.a.length > 0 && (
        <p className="text-[12.5px] text-[#5C5B55] mt-2">
          Also written in the records as: {mp.a.join('; ')}. These spellings are counted together
          here.
        </p>
      )}
      {mp.dn && (
        <p className="text-[12.5px] text-[#85351A] mt-1">
          Two members of the same Lok Sabha share this name, so their questions may be combined on
          this page.
        </p>
      )}
      {mp.x && (
        <p className="text-[13px] text-[#5C5B55] mt-1.5">
          {house === 'ls'
            ? 'The Rajya Sabha records have a member with the same name: '
            : 'The Lok Sabha records have a member with the same name: '}
          <button
            type="button"
            onClick={() => onSelectCrossHouseMp(house === 'ls' ? 'rs' : 'ls', mp.x![0])}
            className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
          >
            {mp.x[1]}
          </button>
          .
        </p>
      )}

      {topMinistries.length > 0 && (
        <div className="mt-4 max-w-[560px]">
          <div className="font-serif-editorial italic font-semibold text-[13.5px] text-[#1D1D1B] mb-2">
            Ministries asked most
          </div>
          <div className="space-y-1.5">
            {topMinistries.map(([slug, count]) => (
              <button
                key={slug}
                type="button"
                onClick={() => onSelectMinistry(slug)}
                className="w-full grid grid-cols-12 items-center gap-2 text-left group cursor-pointer"
              >
                <span className="col-span-5 text-[12.5px] text-[#1D1D1B] group-hover:text-[#1D4B34] group-hover:underline truncate">
                  {ministryNameMap[slug] || slug}
                </span>
                <span className="col-span-7 flex items-center gap-2">
                  <span
                    className="h-2.5 bg-[#1D4B34] inline-block"
                    style={{ width: `${Math.max(5, Math.round((count / maxMinCount) * 100))}%` }}
                  />
                  <span className="font-mono-tabular text-[12px] text-[#5C5B55]">
                    {formatIndianNumber(count)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
