import React from 'react';
import type { SearchAggregations } from '../types/parliament';

interface SummaryChartsProps {
  aggregations: SearchAggregations;
  onSelectMp: (name: string) => void;
  onSelectParty: (party: string) => void;
  onSelectYear: (year: number) => void;
}

export const SummaryCharts: React.FC<SummaryChartsProps> = ({
  aggregations,
  onSelectMp,
  onSelectParty,
  onSelectYear,
}) => {
  if (aggregations.total === 0) return null;

  const maxYearCount = Math.max(...aggregations.byYear.map((y) => y.count), 1);
  const maxPartyCount = Math.max(...aggregations.byParty.map((p) => p.count), 1);

  return (
    <section
      aria-label="Result breakdown"
      className="max-w-[920px] mx-auto px-5 py-5 border-b border-[#D8D3C6]"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Column 1: Questions by year */}
        <figure className="md:col-span-4">
          <figcaption className="font-serif-editorial italic font-semibold text-[14px] text-[#1D1D1B] mb-3">
            Questions by year
          </figcaption>
          <div
            role="img"
            aria-label="Questions by year"
            className="flex items-end gap-2 h-[112px] pt-5 border-b border-[#D8D3C6]"
          >
            {aggregations.byYear.map((item) => {
              const heightPct = Math.max(8, Math.round((item.count / maxYearCount) * 100));
              const shortYr = String(item.year).slice(2);
              return (
                <button
                  key={item.year}
                  type="button"
                  onClick={() => onSelectYear(item.year)}
                  title={`${item.year}: ${item.count} questions`}
                  className="flex-1 max-w-[36px] min-w-[20px] flex flex-col items-center justify-end h-full group cursor-pointer"
                >
                  <span className="text-[10.5px] font-mono-tabular text-[#5C5B55] group-hover:text-[#1D1D1B] mb-0.5">
                    {item.count}
                  </span>
                  <div
                    className="w-full bg-[#1D4B34] group-hover:bg-[#143726] transition-colors"
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-[10.5px] font-mono-tabular text-[#5C5B55] mt-1">
                    {shortYr}
                  </span>
                </button>
              );
            })}
          </div>
        </figure>

        {/* Column 2: By party of the asker */}
        <figure className="md:col-span-4">
          <figcaption className="font-serif-editorial italic font-semibold text-[14px] text-[#1D1D1B] mb-3">
            By party of the asker
          </figcaption>
          <div role="img" aria-label="Questions by party" className="space-y-1.5">
            {aggregations.byParty.map((item) => {
              const widthPct = Math.max(6, Math.round((item.count / maxPartyCount) * 100));
              return (
                <button
                  key={item.party}
                  type="button"
                  onClick={() => onSelectParty(item.party)}
                  className="w-full grid grid-cols-12 items-center gap-2 text-left group cursor-pointer"
                >
                  <span className="col-span-4 text-[12px] text-[#5C5B55] group-hover:text-[#1D1D1B] truncate">
                    {item.party}
                  </span>
                  <span className="col-span-8 flex items-center gap-2">
                    <span
                      className="h-2.5 bg-[#85351A] group-hover:bg-[#6A2812] transition-colors inline-block"
                      style={{ width: `${widthPct}%` }}
                    />
                    <span className="text-[11.5px] font-mono-tabular text-[#1D1D1B]">
                      {item.count}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </figure>

        {/* Column 3: Most frequent askers */}
        <figure className="md:col-span-4">
          <figcaption className="font-serif-editorial italic font-semibold text-[14px] text-[#1D1D1B] mb-3">
            Most frequent askers
          </figcaption>
          <ol className="space-y-1 text-[13px] list-decimal list-inside text-[#1D1D1B]">
            {aggregations.topAskers.map((asker) => (
              <li key={asker.name} className="leading-snug">
                <button
                  type="button"
                  onClick={() => onSelectMp(asker.name)}
                  className="text-[#1D4B34] underline decoration-dotted underline-offset-2 hover:text-[#1D1D1B] cursor-pointer text-left"
                >
                  {asker.name}
                </button>{' '}
                <span className="font-mono-tabular text-[12px] text-[#5C5B55]">
                  ({asker.count})
                </span>
              </li>
            ))}
          </ol>
        </figure>
      </div>
    </section>
  );
};
