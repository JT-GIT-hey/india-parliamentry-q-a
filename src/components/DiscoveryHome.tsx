import React, { useState } from 'react';
import type { HouseType, MPDirectoryEntry } from '../types/parliament';
import { ARCHIVE_HEADLINE_STATS, MINISTRY_GROUPS, SCHEME_GROUPS } from '../data/questions';
import { formatIndianNumber } from '../utils/searchEngine';

interface DiscoveryHomeProps {
  house: HouseType;
  mps: MPDirectoryEntry[];
  ministryCounts: Record<string, number>;
  schemeCounts: Record<string, number>;
  statesList: string[];
  onSelectMp: (mpName: string) => void;
  onSelectMinistry: (ministry: string) => void;
  onSelectScheme: (scheme: string) => void;
  onSelectState: (state: string) => void;
}

export const DiscoveryHome: React.FC<DiscoveryHomeProps> = ({
  house,
  mps,
  ministryCounts,
  schemeCounts,
  statesList,
  onSelectMp,
  onSelectMinistry,
  onSelectScheme,
  onSelectState,
}) => {
  const [selectedState, setSelectedState] = useState('');
  const stats = ARCHIVE_HEADLINE_STATS[house];

  const houseMps = mps
    .filter((m) => m.house === house)
    .sort((a, b) => b.totalQuestions - a.totalQuestions);

  const filteredMpsByState = selectedState
    ? houseMps.filter((m) => m.state === selectedState)
    : [];

  const topMps = houseMps.slice(0, 12);

  return (
    <div className="max-w-[920px] mx-auto px-5 py-7 space-y-9">
      {/* Intro Summary */}
      <p className="font-serif-editorial text-[17.5px] leading-relaxed text-[#1D1D1B] max-w-[68ch]">
        {house === 'lok_sabha' ? 'Lok Sabha' : 'Rajya Sabha'}:{' '}
        <span className="tabular-nums">{formatIndianNumber(stats.totalLabel)}</span> questions to{' '}
        {stats.ministriesCount} ministries, from {stats.coverageLabel}, each with the
        minister&apos;s answer. {stats.schemesCount} schemes and issues are tagged so you can follow
        them across ministries.
      </p>

      {/* Find your MP section */}
      <section className="pt-6 border-t border-[#1D1D1B]">
        <h2 className="font-serif-editorial text-[24px] font-bold text-[#1D1D1B]">
          Find your MP
        </h2>
        <p className="font-serif-editorial text-[15px] text-[#5C5B55] mt-1.5 max-w-[64ch] leading-relaxed">
          Type a name in the box at the top, or browse. Only members who asked at least one
          question appear here. Different spellings of one name (Supriya Sule, Supriya Sadanand
          Sule) are counted as one person.
        </p>

        {house === 'lok_sabha' && (
          <div className="mt-4 max-w-[540px]">
            <label htmlFor="browse-state-select" className="block text-[12px] text-[#5C5B55] mb-1">
              Lok Sabha members by state
            </label>
            <select
              id="browse-state-select"
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-full bg-white border border-[#C8C2B4] rounded px-3 py-2 text-[14px] text-[#1D1D1B] focus:outline-none focus:border-[#1D1D1B]"
            >
              <option value="">Choose a state</option>
              {statesList.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {selectedState && (
              <div className="mt-3 p-3.5 bg-white border border-[#D8D3C6]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[13px] font-semibold text-[#1D1D1B]">
                    MPs from {selectedState}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectState(selectedState)}
                    className="text-[12.5px] text-[#1D4B34] underline underline-offset-2 cursor-pointer"
                  >
                    Filter all questions from {selectedState}
                  </button>
                </div>
                {filteredMpsByState.length > 0 ? (
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[13.5px]">
                    {filteredMpsByState.map((m) => (
                      <li key={m.id} className="flex items-baseline justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectMp(m.name)}
                          className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] text-left cursor-pointer"
                        >
                          {m.name}
                        </button>
                        <span className="text-[12px] text-[#5C5B55] tabular-nums shrink-0">
                          {m.constituency} &middot; {formatIndianNumber(m.totalQuestions)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-[#5C5B55]">
                    No featured MPs listed yet for {selectedState} — click &ldquo;Filter all
                    questions from {selectedState}&rdquo; above to search by state.
                  </p>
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
                onClick={() => onSelectMp(mp.name)}
                className="text-[#1D1D1B] hover:text-[#1D4B34] hover:underline underline-offset-2 text-left cursor-pointer truncate"
              >
                {mp.name}
              </button>
              <span className="font-mono-tabular text-[12.5px] text-[#5C5B55] shrink-0">
                {formatIndianNumber(mp.totalQuestions)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Questions on a scheme or issue */}
      <section className="pt-6 border-t border-[#1D1D1B]">
        <h2 className="font-serif-editorial text-[24px] font-bold text-[#1D1D1B]">
          Questions on a scheme or issue
        </h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
          {SCHEME_GROUPS.map((group) => (
            <div key={group.label}>
              <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-2">
                {group.label}
              </h3>
              <ul className="space-y-1.5">
                {group.schemes.map((scheme) => (
                  <li
                    key={scheme}
                    className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#D8D3C6] pb-1 text-[13.5px]"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectScheme(scheme)}
                      className="text-[#1D1D1B] hover:text-[#1D4B34] hover:underline underline-offset-2 text-left cursor-pointer"
                    >
                      {scheme}
                    </button>
                    <span className="font-mono-tabular text-[12px] text-[#5C5B55] shrink-0">
                      {schemeCounts[scheme] ? schemeCounts[scheme] : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Questions to a ministry */}
      <section className="pt-6 border-t border-[#1D1D1B]">
        <h2 className="font-serif-editorial text-[24px] font-bold text-[#1D1D1B]">
          Questions to a ministry
        </h2>
        <div className="mt-4 space-y-6">
          {MINISTRY_GROUPS.map((group) => (
            <div key={group.label}>
              <h3 className="font-serif-editorial italic font-semibold text-[14.5px] text-[#1D4B34] mb-2.5">
                {group.label}
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-1.5">
                {group.ministries.map((ministry) => (
                  <li
                    key={ministry}
                    className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#D8D3C6] pb-1 text-[13.5px]"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectMinistry(ministry)}
                      className="text-[#1D1D1B] hover:text-[#1D4B34] hover:underline underline-offset-2 text-left cursor-pointer truncate"
                    >
                      {ministry}
                    </button>
                    <span className="font-mono-tabular text-[12px] text-[#5C5B55] shrink-0">
                      {ministryCounts[ministry] ? ministryCounts[ministry] : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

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
            whole words only and finds every word you type, in any order.
          </p>
        </div>
      </section>
    </div>
  );
};
