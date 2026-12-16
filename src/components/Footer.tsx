import React, { useState } from 'react';
import type { SiteConfig } from '../types/parliament';

interface FooterProps {
  config: SiteConfig;
}

export const Footer: React.FC<FooterProps> = ({ config }) => {
  const [showBibtex, setShowBibtex] = useState(false);

  return (
    <footer className="mt-12 border-t border-[#D8D3C6] bg-[#F4F1E8]">
      <div className="max-w-[920px] mx-auto px-5 py-8 space-y-3 text-[13px] leading-relaxed text-[#5C5B55]">
        <p className="text-[#1D1D1B]">
          Built and maintained by <strong>{config.maintainerName}</strong>.
        </p>

        <p>
          Found a mistake or want to contribute records?{' '}
          <a
            href={config.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1D4B34] underline underline-offset-2 hover:text-[#1D1D1B]"
          >
            Open an issue on GitHub
          </a>
          .
        </p>

        <p>
          <strong className="text-[#1D1D1B]">Where the data comes from.</strong> Lok Sabha
          questions and answers draw from the{' '}
          <a
            href="https://huggingface.co/datasets/opensansad/lok-sabha-qa"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1D4B34] underline underline-offset-2"
          >
            OpenSansad Lok Sabha Q&amp;A dataset
          </a>{' '}
          (CC BY 4.0) and official records on{' '}
          <a
            href="https://sansad.in"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1D4B34] underline underline-offset-2"
          >
            sansad.in
          </a>
          . Rajya Sabha records reference the{' '}
          <a
            href="https://huggingface.co/datasets/anudit/rajyasabha-qa"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1D4B34] underline underline-offset-2"
          >
            rajyasabha-qa
          </a>{' '}
          public archive (MIT licence) and Rajya Sabha Secretariat question records.
        </p>

        <div>
          <button
            type="button"
            aria-expanded={showBibtex}
            onClick={() => setShowBibtex((v) => !v)}
            className="text-[#1D4B34] underline underline-offset-2 cursor-pointer"
          >
            {showBibtex ? 'Hide BibTeX citation' : 'BibTeX'}
          </button>
          {showBibtex && (
            <pre className="mt-2 p-3 bg-white border border-[#D8D3C6] font-mono-tabular text-[11.5px] text-[#1D1D1B] overflow-x-auto">
{`@misc{parliament_questions_repo_2026,
  author       = {${config.maintainerName}},
  title        = {${config.siteTitle}},
  year         = {2026},
  howpublished = {\\url{${config.githubUrl}}}
}`}
            </pre>
          )}
        </div>

        <p>
          <strong className="text-[#1D1D1B]">Limits.</strong> This is an independent civic archive,
          not an official Government of India or Parliament website. Check any figure against the
          official record on sansad.in before quoting it in research or reporting.
        </p>
      </div>
    </footer>
  );
};
