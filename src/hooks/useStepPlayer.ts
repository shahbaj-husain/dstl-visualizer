import { useCallback, useEffect, useRef, useState } from 'react';
import type { BaseStep } from '../types/dstl';

export function useStepPlayer<T extends BaseStep>(initialSteps: T[] = []) {
  const [steps, setSteps] = useState<T[]>(initialSteps);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const timerRef = useRef<number | null>(null);

  const halt = useCallback(() => {
    setIsPlaying(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const loadSteps = useCallback(
    (nextSteps: T[], startAt = 0) => {
      halt();
      setSteps(nextSteps);
      setStepIndex(Math.max(0, Math.min(startAt, Math.max(0, nextSteps.length - 1))));
    },
    [halt]
  );

  const goToStep = useCallback(
    (idx: number) => {
      halt();
      setStepIndex(Math.max(0, Math.min(idx, Math.max(0, steps.length - 1))));
    },
    [halt, steps.length]
  );

  const togglePlay = useCallback(() => {
    if (steps.length < 2) return;
    setIsPlaying((prev) => {
      if (prev) return false;
      if (stepIndex >= steps.length - 1) {
        setStepIndex(0);
      }
      return true;
    });
  }, [steps.length, stepIndex]);

  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const delay = Math.round(1150 / speed);
    timerRef.current = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
    }, delay);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, stepIndex, steps.length, speed]);

  const currentStep: T | undefined = steps[stepIndex];

  return {
    steps,
    stepIndex,
    currentStep,
    isPlaying,
    speed,
    setSpeed,
    loadSteps,
    goToStep,
    togglePlay,
    halt,
  };
}
