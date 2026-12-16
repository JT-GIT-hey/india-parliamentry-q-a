import React, { useState } from 'react';
import type { QuestionRecord } from '../types/parliament';
import { buildHighlightSegments, formatDisplayDate } from '../utils/searchEngine';

interface QuestionCardProps {
  question: QuestionRecord;
  highlightTokens: string[];
  expanded: boolean;
  onToggleExpand: (id: string) => void;
  onSelectMp: (mpName: string) => void;
  onSelectScheme: (scheme: string) => void;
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
  question,
  highlightTokens,
  expanded,
  onToggleExpand,
  onSelectMp,
  onSelectScheme,
}) => {
  const [citationCopied, setCitationCopied] = useState(false);

  const houseLabel =
    question.house === 'lok_sabha'
      ? `Lok Sabha ${question.lokSabhaTerm || 18}, session ${question.session}`
      : `Rajya Sabha, session ${question.session}`;

  const previewSnippet =
    question.questionText.length > 140
      ? `${question.questionText.slice(0, 140).trim()}…`
      : question.questionText;

  const handleCopyCitation = () => {
    const firstAsker = question.askers[0]?.name || 'MP';
    const cite = `${question.type} Question No. ${question.number} (${houseLabel}, ${formatDisplayDate(
      question.date
    )}): "${question.subject}", asked by ${firstAsker} to the Ministry of ${question.ministry}.`;
    navigator.clipboard?.writeText(cite).catch(() => {});
    setCitationCopied(true);
    setTimeout(() => setCitationCopied(false), 1800);
  };

  return (
    <article className="py-5 border-b border-[#D8D3C6]">
      <div className="text-[12.5px] text-[#5C5B55] tabular-nums">
        {question.type} question {question.number} &middot; {houseLabel} &middot;{' '}
        {formatDisplayDate(question.date)}
      </div>

      <h3 className="mt-1">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => onToggleExpand(question.id)}
          className="font-serif-editorial text-[20px] font-bold text-[#1D1D1B] underline decoration-[#9D9788] underline-offset-4 hover:decoration-[#1D1D1B] text-left cursor-pointer leading-snug"
        >
          <HighlightedText text={question.subject} tokens={highlightTokens} />
        </button>
      </h3>

      <div className="mt-1.5 text-[13.5px] text-[#5C5B55] leading-relaxed">
        <span>{question.ministry}</span>
        {question.originalMinistryLabel && question.originalMinistryLabel !== question.ministry && (
          <span className="text-[12px] text-[#78756C]">
            {' '}
            (originally {question.originalMinistryLabel})
          </span>
        )}
        {' · '}
        <span>asked by </span>
        {question.askers.map((asker, idx) => (
          <React.Fragment key={`${asker.name}-${idx}`}>
            <button
              type="button"
              onClick={() => onSelectMp(asker.name)}
              className="text-[#1D4B34] underline decoration-dotted underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
            >
              {asker.name}
            </button>
            {idx < question.askers.length - 1 && ', '}
          </React.Fragment>
        ))}
        {question.leadParty && (
          <span>
            {' '}
            ({question.askers.length > 1 ? `lead asker: ${question.leadParty}` : question.leadParty})
          </span>
        )}
      </div>

      {!expanded && (
        <p className="mt-2 font-serif-editorial text-[15px] text-[#1D1D1B] leading-relaxed max-w-[74ch]">
          <HighlightedText text={previewSnippet} tokens={highlightTokens} />
        </p>
      )}

      {question.schemes.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {question.schemes.map((scheme) => (
            <button
              key={scheme}
              type="button"
              onClick={() => onSelectScheme(scheme)}
              className="bg-[#EFECE3] border border-[#D8D3C6] rounded px-2.5 py-0.5 text-[12px] text-[#1D1D1B] hover:bg-[#E4DFD3] cursor-pointer"
            >
              {scheme}
            </button>
          ))}
        </div>
      )}

      {expanded && (
        <div className="mt-4 pl-4 border-l border-[#C8C2B4] space-y-4">
          <div>
            <h4 className="font-serif-editorial italic font-bold text-[14.5px] text-[#1D4B34]">
              Question
            </h4>
            <div className="mt-1.5 font-serif-editorial text-[15.5px] leading-[1.65] text-[#1D1D1B] whitespace-pre-line max-w-[74ch]">
              <HighlightedText text={question.questionText} tokens={highlightTokens} />
            </div>
          </div>

          <div>
            <h4 className="font-serif-editorial italic font-bold text-[14.5px] text-[#1D4B34]">
              Answer &middot; {question.ministerTitle}
            </h4>
            <div className="mt-1.5 font-serif-editorial text-[15.5px] leading-[1.65] text-[#1D1D1B] whitespace-pre-line max-w-[74ch]">
              <HighlightedText text={question.answerText} tokens={highlightTokens} />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-4 text-[12.5px] text-[#5C5B55]">
            <button
              type="button"
              onClick={handleCopyCitation}
              className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
            >
              {citationCopied ? 'Citation copied' : 'Copy citation'}
            </button>
            {question.pdfUrl && (
              <a
                href={question.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B]"
              >
                Official record on sansad.in
              </a>
            )}
            <button
              type="button"
              onClick={() => onToggleExpand(question.id)}
              className="text-[#5C5B55] underline underline-offset-2 hover:text-[#1D1D1B] cursor-pointer"
            >
              Collapse
            </button>
          </div>
        </div>
      )}
    </article>
  );
};
