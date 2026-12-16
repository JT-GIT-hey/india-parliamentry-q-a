import React, { useState } from 'react';
import type { LiveQuestionRow, QuestionDetailData, RawMpEntry } from '../types/archive';
import { archiveClient, formatArchiveDate } from '../utils/archiveClient';
import { buildHighlightSegments } from '../utils/searchEngine';

interface QuestionCardProps {
  row: LiveQuestionRow;
  ministryName: string;
  schemeNameMap: Record<number, string>;
  mpDir: RawMpEntry[];
  highlightTokens: string[];
  expanded: boolean;
  onToggleExpand: (uid: string) => void;
  onSelectMp: (mpId: string) => void;
  onSelectScheme: (schemeId: string) => void;
}

const HighlightedText: React.FC<{ text: string; tokens: string[] }> = ({ text, tokens }) => {
  const segments = buildHighlightSegments(text, tokens);
  return (
    <>
      {segments.map((seg, i) =>
        seg.hit ? (
          <mark key={i} className="search-hit">
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
};

export const QuestionCard: React.FC<QuestionCardProps> = ({
  row,
  ministryName,
  schemeNameMap,
  mpDir,
  highlightTokens,
  expanded,
  onToggleExpand,
  onSelectMp,
  onSelectScheme,
}) => {
  const [detail, setDetail] = useState<QuestionDetailData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(false);

  const handleToggle = async () => {
    const nextOpen = !expanded;
    onToggleExpand(row.uid);
    if (nextOpen && !detail && !loading) {
      setLoading(true);
      setLoadError(false);
      try {
        const loaded = await archiveClient.loadQuestionDetail(row);
        setDetail(loaded);
      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    }
  };

  const askerNames = (row.asker || '').split(', ').filter(Boolean);
  const hasMappedIds = row.mp && row.mp.length === askerNames.length;
  const houseLabel =
    row.h === 'RS' ? `Rajya Sabha, session ${row.sess}` : `Lok Sabha ${row.lok}, session ${row.sess}`;

  const handleCopyLink = () => {
    const refVal = `${row.lok}-${row.sess}-${row.type}-${row.qno}`;
    const p = new URLSearchParams(
      row.house === 'ls'
        ? { ministry: row.m, ref: refVal }
        : { house: row.house, ministry: row.m, ref: refVal }
    );
    navigator.clipboard
      ?.writeText(`${window.location.origin}${window.location.pathname}#${p.toString()}`)
      .catch(() => {});
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 1800);
  };

  const previewText = row.prev ? `${row.prev}${row.prev.length >= 120 ? '…' : ''}` : '';

  return (
    <article className="py-5 border-b border-[#D8D3C6]">
      <div className="text-[12.5px] text-[#5C5B55] tabular-nums">
        <span className={row.type === 0 ? 'font-semibold text-[#85351A]' : ''}>
          {row.type === 0 ? 'Starred' : 'Unstarred'}
        </span>{' '}
        question {row.qno} &middot; {houseLabel} &middot; {formatArchiveDate(row.date)}
      </div>

      <h3 className="mt-1">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={handleToggle}
          className="font-serif-editorial text-[20px] font-bold text-[#1D1D1B] underline decoration-[#9D9788] underline-offset-4 hover:decoration-[#1D1D1B] text-left cursor-pointer leading-snug"
        >
          <HighlightedText text={row.subject} tokens={highlightTokens} />
        </button>
      </h3>

      <div className="mt-1.5 text-[13.5px] text-[#5C5B55] leading-relaxed">
        <span>{ministryName}</span> &middot; <span>asked by </span>
        {askerNames.length > 0 ? (
          askerNames.map((name, idx) => {
            const mpEntry = hasMappedIds ? mpDir[row.mp[idx]] : null;
            return (
              <React.Fragment key={`${name}-${idx}`}>
                {mpEntry ? (
                  <button
                    type="button"
                    onClick={() => onSelectMp(mpEntry.id)}
                    title={`See all questions by ${mpEntry.n}`}
                    className="text-[#1D4B34] underline decoration-dotted underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
                  >
                    <HighlightedText text={name} tokens={highlightTokens} />
                  </button>
                ) : (
                  <HighlightedText text={name} tokens={highlightTokens} />
                )}
                {idx < askerNames.length - 1 && ', '}
              </React.Fragment>
            );
          })
        ) : (
          <span>asker not listed</span>
        )}
        {row.party && (
          <span>
            {' '}
            ({askerNames.length > 1 ? `lead asker: ${row.party}` : row.party})
          </span>
        )}
      </div>

      {!expanded && previewText && (
        <p className="mt-2 font-serif-editorial text-[15px] text-[#1D1D1B] leading-relaxed max-w-[74ch]">
          <HighlightedText text={previewText} tokens={highlightTokens} />
        </p>
      )}

      {row.tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {row.tags.map((tagId) => {
            const label = schemeNameMap[tagId];
            if (!label) return null;
            return (
              <button
                key={tagId}
                type="button"
                onClick={() => onSelectScheme(String(tagId))}
                title="Show all questions on this scheme"
                className="bg-[#EFECE3] border border-[#D8D3C6] rounded px-2.5 py-0.5 text-[12px] text-[#1D1D1B] hover:bg-[#E4DFD3] cursor-pointer"
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {expanded && (
        <div className="mt-4 pl-4 border-l border-[#C8C2B4] space-y-4">
          {loading ? (
            <p className="text-[13.5px] italic text-[#5C5B55]">Loading question and answer…</p>
          ) : loadError ? (
            <p className="text-[13.5px] italic text-[#85351A]">
              Could not load this question. Check your connection and try again.
            </p>
          ) : detail ? (
            <>
              <div>
                <h4 className="font-serif-editorial italic font-bold text-[14.5px] text-[#1D4B34]">
                  Question
                </h4>
                {detail.q ? (
                  <div className="mt-1.5 font-serif-editorial text-[15.5px] leading-[1.65] text-[#1D1D1B] space-y-1.5 max-w-[74ch]">
                    {detail.q.split('\n').map((line, i) => (
                      <p key={i}>
                        <HighlightedText text={line} tokens={highlightTokens} />
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1.5 text-[13.5px] italic text-[#5C5B55]">
                    {row.h === 'RS'
                      ? 'The text of this question is not in the dataset (the source has no English text for about 3 in 10 Rajya Sabha questions).'
                      : 'Question text is not available in the dataset (garbled font or annexure only). Open the official PDF.'}
                  </p>
                )}
              </div>

              <div>
                <h4 className="font-serif-editorial italic font-bold text-[14.5px] text-[#1D4B34]">
                  Answer{detail.by ? ` · ${detail.by}` : ''}
                </h4>
                {detail.a ? (
                  <div className="mt-1.5 font-serif-editorial text-[15.5px] leading-[1.65] text-[#1D1D1B] space-y-1.5 max-w-[74ch]">
                    {detail.a
                      .split('\n')
                      .map((l) => l.replace(/(?:\s*\*+)+\s*$/, ''))
                      .filter(Boolean)
                      .map((line, i) => (
                        <p key={i} className={line.startsWith('[') ? 'text-[13.5px] italic text-[#5C5B55]' : ''}>
                          {line.startsWith('[') ? line : <HighlightedText text={line} tokens={highlightTokens} />}
                        </p>
                      ))}
                  </div>
                ) : (
                  <p className="mt-1.5 text-[13.5px] italic text-[#5C5B55]">
                    {row.h === 'RS'
                      ? 'The answer text is not available in the dataset.'
                      : 'Answer text is not available in the dataset. Open the official PDF.'}
                  </p>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-4 text-[12.5px] text-[#5C5B55]">
                {detail.pdf ? (
                  <a
                    href={detail.pdf}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B]"
                  >
                    Official PDF on sansad.in
                  </a>
                ) : row.h === 'RS' ? (
                  <span>Source: Rajya Sabha question records (Hugging Face anudit/rajyasabha-qa)</span>
                ) : null}

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
                >
                  {copyFeedback ? 'Link copied' : 'Copy link to this question'}
                </button>

                {detail.orig && detail.orig.toUpperCase() !== ministryName.toUpperCase() && (
                  <span>Ministry label in the record: {detail.orig}.</span>
                )}

                <button
                  type="button"
                  onClick={() => onToggleExpand(row.uid)}
                  className="text-[#5C5B55] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
                >
                  Collapse
                </button>
              </div>
            </>
          ) : null}
        </div>
      )}
    </article>
  );
};
