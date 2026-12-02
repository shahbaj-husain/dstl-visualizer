import React, { useRef, useState } from 'react';
import { Download, FileCode2, FileText } from 'lucide-react';
import type { BaseStep, ExamAnswerPayload, ModuleDefinition } from '../types/dstl';
import { exportStageAsPng, exportStageAsSvg } from '../utils/export';
import { ExamModal } from './ExamModal';
import { PlaybackBar } from './PlaybackBar';

export interface PresetOption {
  label: string;
  apply: () => void;
}

interface ModuleFrameProps {
  module: ModuleDefinition;
  presets: PresetOption[];
  controls: React.ReactNode;
  error?: string;
  stage: React.ReactNode;
  summary?: React.ReactNode;
  steps: BaseStep[];
  stepIndex: number;
  isPlaying: boolean;
  speed: 0.5 | 1 | 2;
  givenSummary: string;
  onStepChange: (idx: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (s: 0.5 | 1 | 2) => void;
}

export const ModuleFrame: React.FC<ModuleFrameProps> = ({
  module,
  presets,
  controls,
  error,
  stage,
  summary,
  steps,
  stepIndex,
  isPlaying,
  speed,
  givenSummary,
  onStepChange,
  onTogglePlay,
  onSpeedChange,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [selectedPreset, setSelectedPreset] = useState('');
  const [examPayload, setExamPayload] = useState<ExamAnswerPayload | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const currentStep = steps[stepIndex];

  const handleOpenExam = () => {
    if (!steps.length) {
      setExportNotice('Run the algorithm first to generate an exam-style answer.');
      setTimeout(() => setExportNotice(null), 3500);
      return;
    }
    setExamPayload({
      title: module.title,
      given: givenSummary,
      method: module.examMethod,
      steps: steps.map((s) => s.note),
      finalAnswer: steps[steps.length - 1].note,
    });
  };

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6">
      {/* Module Title & Export Toolbar */}
      <div className="mb-6 flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">{module.unitLabel}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {module.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportStageAsSvg(stageRef.current, module.title)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>Export SVG</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportStageAsPng(stageRef.current, module.title, (msg) => {
                setExportNotice(msg);
                setTimeout(() => setExportNotice(null), 4000);
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export PNG</span>
          </button>
          <button
            type="button"
            onClick={handleOpenExam}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:opacity-90 transition-opacity cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Exam Answer</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-[var(--warn)] bg-[var(--warn-soft)] px-3.5 py-2 text-xs font-medium text-[var(--warn-text)]"
        >
          {exportNotice}
        </div>
      )}

      {/* Two-Zone Responsive Grid: Control Deck (left on desktop) + Interactive Stage (right on desktop) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
        {/* Control & Preset Deck */}
        <aside className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          {presets.length > 0 && (
            <div className="border-b border-[var(--border-hairline)] pb-3.5">
              <label
                htmlFor="exam-preset-select"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Exam Presets
              </label>
              <select
                id="exam-preset-select"
                value={selectedPreset}
                onChange={(e) => {
                  const idx = e.target.value;
                  setSelectedPreset(idx);
                  if (idx !== '') {
                    presets[Number(idx)]?.apply();
                  }
                }}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Choose an example problem…</option>
                {presets.map((p, idx) => (
                  <option key={p.label} value={idx}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-3">{controls}</div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--bad)] bg-[var(--bad-soft)] px-3 py-2 text-xs font-medium text-[var(--bad)]"
            >
              {error}
            </div>
          )}
        </aside>

        {/* Primary Interactive Stage + Playback */}
        <section className="min-w-0 space-y-4">
          <div
            ref={stageRef}
            className="stage-grid flex min-h-[340px] flex-col items-center justify-center overflow-x-auto rounded-xl border border-[var(--border-hairline)] p-4 sm:min-h-[390px] sm:p-6"
          >
            <div className="w-full">{stage}</div>
          </div>

          {summary && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-primary)]">
              {summary}
            </div>
          )}

          <PlaybackBar
            note={currentStep?.note || ''}
            stepIndex={stepIndex}
            totalSteps={steps.length}
            isPlaying={isPlaying}
            speed={speed}
            onStepChange={onStepChange}
            onTogglePlay={onTogglePlay}
            onSpeedChange={onSpeedChange}
          />
        </section>
      </div>

      <ExamModal payload={examPayload} onClose={() => setExamPayload(null)} />
    </main>
  );
};
