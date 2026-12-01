/**
 * Public entry point of the pose engine.
 */

import { EXERCISE_CONFIG, type ExerciseConfig } from './config';
import { RepEngine } from './engine';

export { RepEngine } from './engine';
export { EXERCISE_CONFIG } from './config';

export const EXERCISE_DEFINITIONS = EXERCISE_CONFIG;

export type {
  PoseModelKey,
  ExerciseConfig,
  JointTriple,
  CalibrationBounds,
} from './config';
export type {
  CalibratedThresholds,
  PoseDebugInfo,
  RepFrameInput,
  RepFrameOutput,
  RepResult,
  SetSummary,
} from './engine';
export type { FormStatus, Phase, PostureEvaluation, TechniqueCue } from './feedback';
export type { Landmark } from './landmarks';

export { MediaPipeLandmarkIndex } from './landmarks';

export function createEngine(config: ExerciseConfig): RepEngine {
  return new RepEngine(config);
}
