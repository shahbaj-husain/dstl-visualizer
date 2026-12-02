import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { ExamAnswerPayload } from '../types/dstl';

interface ExamModalProps {
  payload: ExamAnswerPayload | null;
  onClose: () => void;
}

export const ExamModal: React.FC<ExamModalProps> = ({ payload, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!payload) return null;

  const formattedText = [
    `Q. ${payload.title}`,
    '',
    'Given:',
    payload.given || 'As configured in the visualizer',
    '',
    'Method / Theorem:',
    payload.method,
    '',
    'Step-by-Step Solution:',
    ...payload.steps.map((step, idx) => `${idx + 1}. ${step}`),
    '',
    'Final Answer:',
    payload.finalAnswer,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.getElementById('exam-answer-textarea') as HTMLTextAreaElement | null;
      if (textarea) {
        textarea.select();
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exam-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
          <h2 id="exam-modal-title" className="text-lg font-semibold text-[var(--text-primary)]">
            Exam-Style Written Answer
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <textarea
          id="exam-answer-textarea"
          readOnly
          rows={15}
          value={formattedText}
          className="font-mono-tabular mt-4 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-primary)] sm:text-sm"
        />

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copied' : 'Copy Answer'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
