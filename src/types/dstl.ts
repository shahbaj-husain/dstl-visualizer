/**
 * Core domain types for the DSTL Visualizer workbench.
 */

export type TrackId = 'dstl' | 'ds';

export type UnitId =
  | 'unit-1'
  | 'unit-2'
  | 'unit-3'
  | 'unit-4'
  | 'unit-5'
  | 'ds-trees'
  | 'ds-graphs';

export type NodeState = 'default' | 'new' | 'cur' | 'ok' | 'bad';

export interface BaseStep {
  note: string;
}

export interface ModulePreset {
  label: string;
  apply: () => void;
}

export interface ModuleDefinition {
  id: string;
  track: TrackId;
  unitId: UnitId;
  unitLabel: string;
  title: string;
  shortDesc: string;
  examMethod: string;
}

export interface PlaybackContextValue {
  steps: BaseStep[];
  stepIndex: number;
  isPlaying: boolean;
  speed: 0.5 | 1 | 2;
  setStepIndex: (idx: number) => void;
  togglePlay: () => void;
  halt: () => void;
  setSpeed: (s: 0.5 | 1 | 2) => void;
}

export interface GraphNodePos {
  id: string;
  x: number;
  y: number;
}

export interface UndirectedEdge {
  a: string;
  b: string;
  weight?: number;
}

export interface DirectedWeightedEdge {
  from: string;
  to: string;
  w: number;
}

export interface ExamAnswerPayload {
  title: string;
  given: string;
  method: string;
  steps: string[];
  finalAnswer: string;
}
