import React, { useState } from 'react';
import type { HouseType, QuestionRecord, QuestionType, SiteConfig } from '../types/parliament';

interface CustomizeModalProps {
  open: boolean;
  config: SiteConfig;
  customQuestionsCount: number;
  allQuestions: QuestionRecord[];
  onClose: () => void;
  onSaveConfig: (next: SiteConfig) => void;
  onAddQuestion: (q: QuestionRecord) => void;
  onImportQuestions: (qs: QuestionRecord[]) => void;
  onResetCustomizations: () => void;
}

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  open,
  config,
  customQuestionsCount,
  allQuestions,
  onClose,
  onSaveConfig,
  onAddQuestion,
  onImportQuestions,
  onResetCustomizations,
}) => {
  const [tab, setTab] = useState<'brand' | 'add' | 'github'>('brand');
  const [draftConfig, setDraftConfig] = useState<SiteConfig>(config);

  // Add Question form state
  const [house, setHouse] = useState<HouseType>('lok_sabha');
  const [qNum, setQNum] = useState('4021');
  const [qType, setQType] = useState<QuestionType>('Unstarred');
  const [date, setDate] = useState('2026-03-18');
  const [subject, setSubject] = useState('');
  const [ministry, setMinistry] = useState('Health and Family Welfare');
  const [askerName, setAskerName] = useState('');
  const [party, setParty] = useState('INC');
  const [stateName, setStateName] = useState('Maharashtra');
  const [scheme, setScheme] = useState('Ayushman Bharat (PM-JAY)');
  const [questionText, setQuestionText] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [ministerTitle, setMinisterTitle] = useState('Minister of Health and Family Welfare');
  const [statusMessage, setStatusMessage] = useState('');

  if (!open) return null;

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig(draftConfig);
    setStatusMessage('Site branding saved locally.');
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !askerName.trim() || !questionText.trim()) {
      setStatusMessage('Please fill in Subject, MP Name, and Question Text.');
      return;
    }
    const yr = parseInt(date.slice(0, 4), 10) || 2026;
    const newQ: QuestionRecord = {
      id: `custom-${Date.now()}`,
      house,
      number: parseInt(qNum, 10) || 1,
      type: qType,
      lokSabhaTerm: house === 'lok_sabha' ? (yr >= 2024 ? 18 : yr >= 2019 ? 17 : 16) : undefined,
      session: house === 'lok_sabha' ? 7 : 270,
      date,
      year: yr,
      subject: subject.trim(),
      ministry: ministry.trim() || 'Other',
      askers: [{ name: askerName.trim(), party: party.trim(), state: stateName.trim() }],
      leadParty: party.trim() || undefined,
      states: stateName.trim() ? [stateName.trim()] : [],
      schemes: scheme.trim() ? [scheme.trim()] : [],
      questionText: questionText.trim(),
      answerText: answerText.trim() || 'Reply tabled in the House.',
      ministerTitle: ministerTitle.trim() || 'Minister',
    };
    onAddQuestion(newQ);
    setSubject('');
    setQuestionText('');
    setAnswerText('');
    setStatusMessage(`Added "${newQ.subject}" to your archive.`);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ config: draftConfig, questions: allQuestions }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'parliament-archive-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(list)) {
        setStatusMessage('Invalid JSON format: expected an array or { questions: [...] }.');
        return;
      }
      onImportQuestions(list);
      setStatusMessage(`Imported ${list.length} questions.`);
    } catch {
      setStatusMessage('Could not parse JSON file.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-dialog-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="bg-[#F8F6F0] border-2 border-[#1D1D1B] w-full max-w-[680px] max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#D8D3C6]">
          <div>
            <h2 id="customize-dialog-title" className="font-serif-editorial text-[24px] font-bold text-[#1D1D1B]">
              Make It Your Own &amp; Host on GitHub
            </h2>
            <p className="text-[13px] text-[#5C5B55] mt-0.5">
              Customize branding, add or import questions, and deploy statically to GitHub Pages.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customize dialog"
            className="bg-white border border-[#1D1D1B] px-3 py-1 text-sm font-medium text-[#1D1D1B] hover:bg-[#EFECE3] cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Modal Tabs */}
        <div role="tablist" className="mt-4 flex border border-[#1D1D1B]">
          {(
            [
              { id: 'brand', label: 'Branding & Settings' },
              { id: 'add', label: `Add / Import Questions (${customQuestionsCount})` },
              { id: 'github', label: 'GitHub Pages Guide' },
            ] as const
          ).map((t, idx) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                setStatusMessage('');
              }}
              className={`flex-1 py-2 px-3 text-[13px] font-semibold cursor-pointer ${
                idx > 0 ? 'border-l border-[#1D1D1B]' : ''
              } ${
                tab === t.id
                  ? 'bg-[#1D1D1B] text-[#F8F6F0]'
                  : 'bg-white text-[#1D1D1B] hover:bg-[#EFECE3]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {statusMessage && (
          <div className="mt-3 p-2.5 bg-white border border-[#1D4B34] text-[13px] text-[#1D4B34]">
            {statusMessage}
          </div>
        )}

        {tab === 'brand' && (
          <form onSubmit={handleSaveBrand} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="cfg-title" className="block text-[12px] text-[#5C5B55] mb-1">
                Repository Title
              </label>
              <input
                id="cfg-title"
                type="text"
                value={draftConfig.siteTitle}
                onChange={(e) => setDraftConfig({ ...draftConfig, siteTitle: e.target.value })}
                className="w-full bg-white border border-[#C8C2B4] px-3 py-2 text-[14px]"
              />
            </div>

            <div>
              <label htmlFor="cfg-subtitle" className="block text-[12px] text-[#5C5B55] mb-1">
                Editorial Subtitle
              </label>
              <input
                id="cfg-subtitle"
                type="text"
                value={draftConfig.siteSubtitle}
                onChange={(e) => setDraftConfig({ ...draftConfig, siteSubtitle: e.target.value })}
                className="w-full bg-white border border-[#C8C2B4] px-3 py-2 text-[14px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cfg-maintainer" className="block text-[12px] text-[#5C5B55] mb-1">
                  Your Name / Organization
                </label>
                <input
                  id="cfg-maintainer"
                  type="text"
                  value={draftConfig.maintainerName}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, maintainerName: e.target.value })
                  }
                  className="w-full bg-white border border-[#C8C2B4] px-3 py-2 text-[14px]"
                />
              </div>
              <div>
                <label htmlFor="cfg-github" className="block text-[12px] text-[#5C5B55] mb-1">
                  GitHub Repository URL
                </label>
                <input
                  id="cfg-github"
                  type="url"
                  value={draftConfig.githubUrl}
                  onChange={(e) => setDraftConfig({ ...draftConfig, githubUrl: e.target.value })}
                  className="w-full bg-white border border-[#C8C2B4] px-3 py-2 text-[14px]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-[13.5px] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={draftConfig.enableRajyaSabha}
                onChange={(e) =>
                  setDraftConfig({ ...draftConfig, enableRajyaSabha: e.target.checked })
                }
                className="h-4 w-4 accent-[#1D4B34]"
              />
              <span>Show Lok Sabha / Rajya Sabha house switcher tabs</span>
            </label>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="bg-[#1D1D1B] text-[#F8F6F0] px-4 py-2 text-sm font-semibold cursor-pointer"
                >
                  Save changes
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="bg-white border border-[#C8C2B4] px-3.5 py-2 text-sm text-[#1D1D1B] hover:bg-[#EFECE3] cursor-pointer"
                >
                  Export JSON backup
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onResetCustomizations();
                  setStatusMessage('Restored default settings.');
                }}
                className="text-xs text-[#85351A] underline cursor-pointer"
              >
                Reset to defaults
              </button>
            </div>
          </form>
        )}

        {tab === 'add' && (
          <div className="mt-4 space-y-5">
            <form onSubmit={handleAddSubmit} className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="add-house" className="block text-[11.5px] text-[#5C5B55] mb-1">
                    House
                  </label>
                  <select
                    id="add-house"
                    value={house}
                    onChange={(e) => setHouse(e.target.value as HouseType)}
                    className="w-full bg-white border border-[#C8C2B4] px-2 py-1.5 text-[13px]"
                  >
                    <option value="lok_sabha">Lok Sabha</option>
                    <option value="rajya_sabha">Rajya Sabha</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="add-type" className="block text-[11.5px] text-[#5C5B55] mb-1">
                    Type
                  </label>
                  <select
                    id="add-type"
                    value={qType}
                    onChange={(e) => setQType(e.target.value as QuestionType)}
                    className="w-full bg-white border border-[#C8C2B4] px-2 py-1.5 text-[13px]"
                  >
                    <option value="Unstarred">Unstarred</option>
                    <option value="Starred">Starred</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="add-num" className="block text-[11.5px] text-[#5C5B55] mb-1">
                    Question No.
                  </label>
                  <input
                    id="add-num"
                    type="number"
                    value={qNum}
                    onChange={(e) => setQNum(e.target.value)}
                    className="w-full bg-white border border-[#C8C2B4] px-2 py-1.5 text-[13px]"
                  />
                </div>
                <div>
                  <label htmlFor="add-date" className="block text-[11.5px] text-[#5C5B55] mb-1">
                    Date
                  </label>
                  <input
                    id="add-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-white border border-[#C8C2B4] px-2 py-1.5 text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="add-subject" className="block text-[11.5px] text-[#5C5B55] mb-1">
                  Subject
                </label>
                <input
                  id="add-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Drinking Water Quality in Rural Districts"
                  className="w-full bg-white border border-[#C8C2B4] px-3 py-1.5 text-[13.5px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="add-ministry" className="block text-[11.5px] text-[#5C5B55] mb-1">
                    Ministry
                  </label>
                  <input
                    id="add-ministry"
                    type="text"
                    value={ministry}
                    onChange={(e) => setMinistry(e.target.value)}
                    className="w-full bg-white border border-[#C8C2B4] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
                <div>
                  <label htmlFor="add-asker" className="block text-[11.5px] text-[#5C5B55] mb-1">
                    MP Name
                  </label>
                  <input
                    id="add-asker"
                    type="text"
                    required
                    value={askerName}
                    onChange={(e) => setAskerName(e.target.value)}
                    placeholder="e.g., Supriya Sule"
                    className="w-full bg-white border border-[#C8C2B4] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="add-party" className="block text-[11.5px] text-[#5C5B55] mb-1">
                      Party
                    </label>
                    <input
                      id="add-party"
                      type="text"
                      value={party}
                      onChange={(e) => setParty(e.target.value)}
                      className="w-full bg-white border border-[#C8C2B4] px-2 py-1.5 text-[13px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="add-state" className="block text-[11.5px] text-[#5C5B55] mb-1">
                      State
                    </label>
                    <input
                      id="add-state"
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full bg-white border border-[#C8C2B4] px-2 py-1.5 text-[13px]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="add-scheme" className="block text-[11.5px] text-[#5C5B55] mb-1">
                    Scheme tag
                  </label>
                  <input
                    id="add-scheme"
                    type="text"
                    value={scheme}
                    onChange={(e) => setScheme(e.target.value)}
                    className="w-full bg-white border border-[#C8C2B4] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
                <div>
                  <label htmlFor="add-minister" className="block text-[11.5px] text-[#5C5B55] mb-1">
                    Answering Minister
                  </label>
                  <input
                    id="add-minister"
                    type="text"
                    value={ministerTitle}
                    onChange={(e) => setMinisterTitle(e.target.value)}
                    className="w-full bg-white border border-[#C8C2B4] px-2.5 py-1.5 text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="add-qtext" className="block text-[11.5px] text-[#5C5B55] mb-1">
                  Question Text
                </label>
                <textarea
                  id="add-qtext"
                  required
                  rows={3}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="(a) whether the Government has reviewed..."
                  className="w-full bg-white border border-[#C8C2B4] px-3 py-1.5 text-[13px]"
                />
              </div>

              <div>
                <label htmlFor="add-atext" className="block text-[11.5px] text-[#5C5B55] mb-1">
                  Minister&apos;s Answer
                </label>
                <textarea
                  id="add-atext"
                  rows={3}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="(a) to (c): The Ministry has undertaken..."
                  className="w-full bg-white border border-[#C8C2B4] px-3 py-1.5 text-[13px]"
                />
              </div>

              <button
                type="submit"
                className="bg-[#1D1D1B] text-[#F8F6F0] px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Add question to archive
              </button>
            </form>

            <div className="pt-4 border-t border-[#D8D3C6]">
              <label htmlFor="import-json-input" className="block text-[12.5px] font-semibold mb-1.5">
                Or import a JSON dataset
              </label>
              <input
                id="import-json-input"
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="text-[13px]"
              />
            </div>
          </div>
        )}

        {tab === 'github' && (
          <div className="mt-4 space-y-3 font-serif-editorial text-[14.5px] leading-relaxed text-[#1D1D1B]">
            <p>
              This project is already configured as a zero-backend static application with{' '}
              <code className="font-mono-tabular text-xs bg-white px-1 py-0.5 border border-[#D8D3C6]">
                base: &apos;./&apos;
              </code>{' '}
              and a ready-to-run GitHub Actions workflow at{' '}
              <code className="font-mono-tabular text-xs bg-white px-1 py-0.5 border border-[#D8D3C6]">
                .github/workflows/deploy.yml
              </code>
              .
            </p>
            <ol className="list-decimal list-inside space-y-2">
              <li>
                Use the <strong>GitHub</strong> panel button in AI Studio (or push this repository to
                your GitHub account on the <code className="font-mono-tabular text-xs">main</code>{' '}
                branch).
              </li>
              <li>
                In your GitHub repository, open <strong>Settings &rarr; Pages</strong> and under{' '}
                <strong>Build and deployment &rarr; Source</strong>, select{' '}
                <strong>GitHub Actions</strong>.
              </li>
              <li>
                Every push to <code className="font-mono-tabular text-xs">main</code> automatically
                runs <code className="font-mono-tabular text-xs">npm run build</code> and publishes{' '}
                <code className="font-mono-tabular text-xs">dist/</code> live to{' '}
                <code className="font-mono-tabular text-xs">
                  https://&lt;your-username&gt;.github.io/&lt;repo-name&gt;/
                </code>
                .
              </li>
              <li>
                To commit a larger dataset directly in the repo, edit{' '}
                <code className="font-mono-tabular text-xs">src/data/questions.ts</code> or load your
                exported JSON archive.
              </li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
};
