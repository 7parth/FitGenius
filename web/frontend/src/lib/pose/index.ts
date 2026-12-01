/**
 * Public entry point of the pose engine.
 *
 * Re-exports the engine's public API for the Pose Tracker page
 * (`PoseAnalysisPage.tsx`): `RepEngine`, the `EXERCISE_CONFIG` record (also
 * aliased as `EXERCISE_DEFINITIONS`), the shared types the page consumes,
 * and the `MediaPipeLandmarkIndex` map for page-level landmark handling.
 *
 * Satisfies Requirements 4.1, 4.7 (module boundary).
 */

import { EXERCISE_CONFIG, type ExerciseConfig } from './config';
import { RepEngine } from './engine';

export { RepEngine } from './engine';
export { EXERCISE_CONFIG } from './config';

/**
 * Readability alias for `EXERCISE_CONFIG`, used by the page when listing
 * available exercises. Same object, same type.
 */
export const EXERCISE_DEFINITIONS = EXERCISE_CONFIG;

export type { PoseModelKey, ExerciseConfig, JointTriple } from './config';
export type { RepFrameInput, RepFrameOutput } from './engine';
export type { Phase, TechniqueCue } from './feedback';
export type { Landmark } from './landmarks';

export { MediaPipeLandmarkIndex } from './landmarks';

/**
 * Build a `RepEngine` for a given exercise config. Trivial convenience
 * factory matching the design's `createEngine` naming.
 */
export function createEngine(config: ExerciseConfig): RepEngine {
  return new RepEngine(config);
}
