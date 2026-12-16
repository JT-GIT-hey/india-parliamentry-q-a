import React, { useMemo, useState } from 'react';
import type { ArchiveHouse, ArchiveMeta, RawMpEntry } from '../types/archive';
import { SECTORS } from '../utils/archiveClient';
import { formatIndianNumber } from '../utils/searchEngine';

interface DiscoveryHomeProps {
  house: ArchiveHouse;
  meta: ArchiveMeta | null;
  dir: RawMpEntry[];
  customCount: number;
  onSelectMp: (mpId: string) => void;
  onSelectMinistry: (slug: string) => void;
  onSelectScheme: (schemeId: string) => void;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthYear(yyyymmdd: number): string {
  const s = String(yyyymmdd);
  if (s.length < 6) return s;
  const mon = MON[parseInt(s.slice(4, 6), 10) - 1] || '';
  return `${mon} ${s.slice(0, 4)}`;
}

export const DiscoveryHome: React.FC<DiscoveryHomeProps> = ({
  house,
  meta,
  dir,
  customCount,
  onSelectMp,
  onSelectMinistry,
  onSelectScheme,
}) => {
  const [selectedState, setSelectedState] = useState('');

  const coverageText = useMemo(() => {
    if (!meta || !meta.ministries.length) {
      return house === 'ls'
        ? 'from Jul 2014 to Aug 2026'
        : 'from Aug 1995 to Aug 2026';
    }
    const first = Math.min(...meta.ministries.map((m) => m.first));
    const last = Math.max(...meta.ministries.map((m) => m.last));
    return `from ${formatMonthYear(first)} to the latest record (${formatMonthYear(last)})`;
  }, [meta, house]);

  const totalCount = (meta?.total ?? (house === 'ls' ? 174283 : 320921)) + customCount;
  const ministriesCount = meta?.ministries.length ?? (house === 'ls' ? 59 : 68);
  const schemesCount = meta?.schemes.filter((s) => s.count >= 5).length ?? 154;

  const missingTextNote = useMemo(() => {
    if (!meta?.withtext || !meta.total) return '';
    if (meta.withtext >= 0.95 * meta.total) return '';
    const pctMissing = Math.round(100 * (1 - meta.withtext / meta.total));
    return `About ${pctMissing}% of these ${formatIndianNumber(
      meta.total
    )} questions (mostly from 2012 to 2020) have no question or answer text in the source data. They are still listed with their subject, asker, ministry and date, so you can find and count them, but there is nothing to read inside. Party is shown only where the asker could be matched to a member list (Rajya Sabha members elected from 2014).`;
  }, [meta]);

  const topMps = useMemo(() => {
    return [...dir].sort((a, b) => b.q - a.q).slice(0, 12);
  }, [dir]);

  const statesList = useMemo(() => {
    const s = new Set<string>();
    for (const m of dir) {
      for (const term of m.t || []) {
        if (term[3]) s.add(term[3]);
      }
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [dir]);

  const stateMpsSplit = useMemo(() => {
    if (!selectedState || house !== 'ls') return { current: [], earlier: [] };
    const matched = dir
      .map((x) => {
        const terms = (x.t || []).filter((t) => t[3] === selectedState);
        const lastTerm = terms[terms.length - 1];
        return lastTerm ? { x, t: lastTerm } : null;
      })
      .filter((item): item is { x: RawMpEntry; t: [number, string, string, string] } => Boolean(item));

    const current = matched
      .filter((r) => (r.x.lk || []).includes(18))
      .sort((a, b) => a.t[1].localeCompare(b.t[1]));
    const earlier = matched
      .filter((r) => !(r.x.lk || []).includes(18))
      .sort((a, b) => a.t[1].localeCompare(b.t[1]));

    return { current, earlier };
  }, [dir, selectedState, house]);

  const popularSchemes = useMemo(() => {
    if (!meta) return [];
    return [...meta.schemes]
      .sort((a, b) => b.count - a.count)
      .filter((s) => s.count >= 100)
      .slice(0, 45);
  }, [meta]);

  const ministrySectors = useMemo(() => {
    if (!meta) return [];
    const bySlug = Object.fromEntries(meta.ministries.map((m) => [m.slug, m]));
    const used = new Set(SECTORS.flatMap((s) => s[2]));
    const rest = meta.ministries.filter((m) => !used.has(m.slug)).map((m) => m.slug);

    return [...SECTORS, ['Earlier and other ministries', '', rest] as [string, string, string[]]]
      .map(([name, , slugs]) => {
        const ms = slugs
          .map((slug) => bySlug[slug])
          .filter(Boolean)
          .sort((a, b) => b.count - a.count);
        return ms.length ? { name, ministries: ms } : null;
      })
      .filter((s): s is { name: string; ministries: typeof meta.ministries } => Boolean(s));
  }, [meta]);

  return (
    <div className="max-w-[920px] mx-auto px-5 py-7 space-y-9">
      {/* Intro Summary */}
      <div className="space-y-3">
        <p className="font-serif-editorial text-[17.5px] leading-relaxed text-[#1D1D1B] max-w-[68ch]">
          {house === 'ls' ? 'Lok Sabha' : 'Rajya Sabha'}:{' '}
          <span className="tabular-nums">{formatIndianNumber(totalCount)}</span> questions to{' '}
          {ministriesCount} ministries, {coverageText}, each with the minister&apos;s answer.{' '}
          {schemesCount} schemes and issues are tagged so you can follow them across ministries.
        </p>
        {missingTextNote && (
          <p className="text-[13.5px] leading-relaxed text-[#5C5B55] bg-[#EFECE3] border border-[#D8D3C6] p-3 max-w-[68ch]">
            {missingTextNote}
          </p>
        )}
      </div>

      {/* Find your MP section */}
      {dir.length > 0 && (
        <section className="pt-6 border-t border-[#1D1D1B]">
          <h2 className="font-serif-editorial text-[24px] font-bold text-[#1D1D1B]">
            Find your MP
          </h2>
          <p className="font-serif-editorial text-[15px] text-[#5C5B55] mt-1.5 max-w-[64ch] leading-relaxed">
            Type a name in the box at the top, or browse. Only members who asked at least one
            question appear here. Different spellings of one name (Supriya Sule, Supriya Sadanand
            Sule) are counted as one person.
          </p>

          {house === 'ls' && statesList.length > 0 && (
            <div className="mt-4 max-w-[640px]">
              <label htmlFor="browse-state-select" className="block text-[12px] text-[#5C5B55] mb-1">
                Lok Sabha members by state
              </label>
              <select
                id="browse-state-select"
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="w-full max-w-[540px] bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B] focus:outline-none focus:border-[#1D1D1B]"
              >
                <option value="">Choose a state</option>
                {statesList.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              {selectedState && (
                <div className="mt-3 p-4 bg-white border border-[#D8D3C6] space-y-4">
                  {stateMpsSplit.current.length > 0 && (
                    <div>
                      <h3 className="font-serif-editorial italic font-semibold text-[14px] text-[#1D4B34] mb-2">
                        Current members (18th Lok Sabha) from {selectedState}
                      </h3>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[13px]">
                        {stateMpsSplit.current.map(({ x, t }) => (
                          <li
                            key={x.id}
                            className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#EFECE3] pb-1"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectMp(x.id)}
                              className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] text-left cursor-pointer truncate"
                            >
                              {t[1]}: {x.n}
                            </button>
                            <span className="font-mono-tabular text-[11.5px] text-[#5C5B55] shrink-0">
                              {t[2] || ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {stateMpsSplit.earlier.length > 0 && (
                    <div>
                      <h3 className="font-serif-editorial italic font-semibold text-[14px] text-[#5C5B55] mb-2">
                        Earlier members (16th and 17th Lok Sabha)
                      </h3>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[13px]">
                        {stateMpsSplit.earlier.map(({ x, t }) => (
                          <li
                            key={x.id}
                            className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#EFECE3] pb-1"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectMp(x.id)}
                              className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] text-left cursor-pointer truncate"
                            >
                              {t[1]}: {x.n}
                            </button>
                            <span className="font-mono-tabular text-[11.5px] text-[#5C5B55] shrink-0">
                              {t[2] || ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <h3 className="font-serif-editorial italic font-semibold text-[15px] text-[#1D4B34] mt-6 mb-3">
            Most questions asked
          </h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2">
            {topMps.map((mp) => (
              <li
                key={mp.id}
                className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#D8D3C6] pb-1 text-[13.5px]"
              >
                <button
                  type="button"
                  onClick={() => onSelectMp(mp.id)}
                  className="text-[#1D1D1B] hover:text-[#1D4B34] hover:underline underline-offset-2 text-left cursor-pointer truncate"
                >
                  {mp.n}
                </button>
                <span className="font-mono-tabular text-[12.5px] text-[#5C5B55] shrink-0">
                  {formatIndianNumber(mp.q)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Questions on a scheme or issue */}
      {popularSchemes.length > 0 && (
        <section className="pt-6 border-t border-[#1D1D1B]">
          <h2 className="font-serif-editorial text-[24px] font-bold text-[#1D1D1B]">
            Questions on a scheme or issue
          </h2>
          <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-1.5">
            {popularSchemes.map((scheme) => (
              <li
                key={scheme.id}
                className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#D8D3C6] pb-1 text-[13.5px]"
              >
                <button
                  type="button"
                  onClick={() => onSelectScheme(String(scheme.id))}
                  className="text-[#1D1D1B] hover:text-[#1D4B34] hover:underline underline-offset-2 text-left cursor-pointer truncate"
                >
                  {scheme.name}
                </button>
                <span className="font-mono-tabular text-[12px] text-[#5C5B55] shrink-0">
                  {formatIndianNumber(scheme.count)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Questions to a ministry */}
      {ministrySectors.length > 0 && (
        <section className="pt-6 border-t border-[#1D1D1B]">
          <h2 className="font-serif-editorial text-[24px] font-bold text-[#1D1D1B]">
            Questions to a ministry
          </h2>
          <div className="mt-4 space-y-6">
            {ministrySectors.map((sector) => (
              <div key={sector.name}>
                <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-2.5">
                  {sector.name}
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-1.5">
                  {sector.ministries.map((m) => (
                    <li
                      key={m.slug}
                      className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#D8D3C6] pb-1 text-[13.5px]"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectMinistry(m.slug)}
                        className="text-[#1D1D1B] hover:text-[#1D4B34] hover:underline underline-offset-2 text-left cursor-pointer truncate"
                      >
                        {m.name}
                      </button>
                      <span className="font-mono-tabular text-[12px] text-[#5C5B55] shrink-0">
                        {formatIndianNumber(m.count)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* About this archive */}
      <section className="pt-6 border-t border-[#1D1D1B]">
        <h2 className="font-serif-editorial text-[24px] font-bold text-[#1D1D1B]">
          About this archive
        </h2>
        <div className="mt-3 space-y-3 font-serif-editorial text-[15.5px] leading-relaxed text-[#1D1D1B] max-w-[70ch]">
          <p>
            Parliamentary questions are one of the few places where a minister has to answer in
            writing, on the record. The questions and answers are public, but they sit in tens of
            thousands of separate PDFs on the Lok Sabha website. This puts them in one place you
            can search.
          </p>
          <p>
            Starred questions are answered orally in the House, with follow-ups. Unstarred
            questions get a written answer. Both are included. Pick a ministry, narrow by scheme,
            year or party, and open any question to read the reply. Click a scheme tag on a
            question to see every question on that scheme.
          </p>
          <p>
            Search looks at the subject, the asker, the party, the scheme tags and the opening and
            key names of each question. Tick{' '}
            <span className="italic">Also search inside the full question and answer text</span> to
            search every word of the question and of the minister&apos;s reply. That option matches
            whole words only, ignores words found in more than 1 question in 20 (such as{' '}
            <span className="italic">government</span> or <span className="italic">details</span>),
            and finds every word you type, in any order.
          </p>
        </div>
      </section>
    </div>
  );
};
