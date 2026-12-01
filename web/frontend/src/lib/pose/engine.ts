/**
 * `RepEngine` — dual-side rep-counting, calibration, fault-persistence, and
 * tri-state form-status state machine.
 */

import type { ExerciseConfig, PoseModelKey } from './config';
import {
  LANDMARK_SHORT_LABELS,
  MediaPipeLandmarkIndex,
  describeMissingLandmarks,
  getJoints,
  landmarkVisibility,
  perSideJoints,
  resolveSide,
  type Landmark,
} from './landmarks';
import { adaptiveEma, jointAngle } from './geometry';
import {
  checkPostureWithStatus,
  gradeRepRange,
  prioritizeCues,
  DEPTH_CUE_TEXT,
  type FormStatus,
  type Phase,
  type TechniqueCue,
} from './feedback';

export type { FormStatus, Phase } from './feedback';

export interface RepResult {
  repNumber: number;
  side: 'left' | 'right';
  status: FormStatus;
  cue: TechniqueCue | null;
  faults: string[];
  cantCheckReason: string | null;
  minAngle: number;
  maxAngle: number;
  score: number;
}

export interface SetSummary {
  totalReps: number;
  goodReps: number;
  faultyReps: number;
  cantCheckReps: number;
  mostCommonFault: { id: string; text: string; count: number } | null;
  faultCounts: Record<string, number>;
}

export interface CalibratedThresholds {
  countDownAngle: number;
  goodDownAngle: number;
  upAngle: number;
  goodUpAngle?: number;
}

export interface PoseDebugInfo {
  rawAngle: number | null;
  smoothedAngle: number | null;
  minAngle: number | null;
  maxAngle: number | null;
  sessionMinAngle: number | null;
  sessionMaxAngle: number | null;
  phase: Phase;
  landmarkVisibility: Record<string, number>;
  visibilityCutoff: number;
  rejectionReason: string | null;
  calibratedThresholds: CalibratedThresholds;
  trackingLostMs: number;
}

export interface RepFrameInput {
  landmarks: Landmark[];
  aspect: number;
  /** Optional frame timestamp (ms). Defaults to a 30 ms monotonic step. */
  timestampMs?: number;
}

export interface RepFrameOutput {
  repCount: number;
  angle: number | null;
  formScore: number;
  formStatus: FormStatus;
  cantCheckReason: string | null;
  cue: TechniqueCue | null;
  side: 'left' | 'right' | null;
  tracking: boolean;
  lastRepResult: RepResult | null;
  repHistory: RepResult[];
  setSummary: SetSummary;
  debug: PoseDebugInfo;
}

const SIDE_SWITCH_FRAMES = 5;
const FAULT_PERSIST_FRAMES = 4;
const BRIEF_LOSS_MS = 500;
const DEFAULT_FRAME_STEP_MS = 30;
const MAX_DEPTH_PENALTY = 40;
const POSTURE_PENALTY_PER_VIOLATION = 10;

const VISIBILITY_CUE: TechniqueCue = {
  id: 'visibility_lost',
  text: 'Step back until your full body is visible',
  priority: 1,
};

const FAULT_LABELS: Record<string, string> = {
  squat_torso_lean: 'Chest up — reduce forward lean',
  pushup_hip: 'Squeeze glutes — keep hips in line',
  curl_elbow_drift: 'Pin elbows to your sides',
  press_back_lean: 'Brace your core — stop leaning back',
  lunge_torso_upright: 'Stay upright — don\u2019t lean forward',
  depth_squat: DEPTH_CUE_TEXT.squat,
  depth_push_up: DEPTH_CUE_TEXT.push_up,
  depth_bicep_curl: DEPTH_CUE_TEXT.bicep_curl,
  depth_shoulder_press: DEPTH_CUE_TEXT.shoulder_press,
  depth_shoulder_press_bottom: 'Lower arms to shoulder height between reps',
  depth_lunge: DEPTH_CUE_TEXT.lunge,
};

const POSTURE_INDICES_FOR_KEY: Record<PoseModelKey, number[]> = {
  squat: [11, 12, 23, 24, 25, 26],
  push_up: [11, 12, 23, 24, 25, 26],
  bicep_curl: [11, 12, 13, 14],
  shoulder_press: [11, 12, 23, 24],
  lunge: [11, 12, 23, 24],
};

interface SideTracker {
  side: 'left' | 'right';
  emaState: number | null;
  rawAngle: number | null;
  phase: Phase;
  minAngle: number;
  maxAngle: number;
  lastRepMin: number | null;
  lastRepMax: number | null;
  enteredFrame: number;
  closingPeak: number;
  closingStableCount: number;
  prevAngle: number | null;
  pairedConsumed: boolean;
  faultStreaks: Map<string, number>;
  confirmedFaults: Set<string>;
  confirmedFaultCues: Map<string, TechniqueCue>;
  sawCantCheck: boolean;
  cantCheckReason: string | null;
  inShallowAttempt: boolean;
  shallowAttemptMin: number;
}

function createSideTracker(side: 'left' | 'right'): SideTracker {
  return {
    side,
    emaState: null,
    rawAngle: null,
    phase: 'rest',
    minAngle: Infinity,
    maxAngle: -Infinity,
    lastRepMin: null,
    lastRepMax: null,
    enteredFrame: -1,
    closingPeak: -Infinity,
    closingStableCount: 0,
    prevAngle: null,
    pairedConsumed: false,
    faultStreaks: new Map(),
    confirmedFaults: new Set(),
    confirmedFaultCues: new Map(),
    sawCantCheck: false,
    cantCheckReason: null,
    inShallowAttempt: false,
    shallowAttemptMin: Infinity,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function emptySummary(): SetSummary {
  return {
    totalReps: 0,
    goodReps: 0,
    faultyReps: 0,
    cantCheckReps: 0,
    mostCommonFault: null,
    faultCounts: {},
  };
}

export class RepEngine {
  private readonly config: ExerciseConfig;
  private thresholds: CalibratedThresholds;

  private repCount = 0;
  private lastRepScore = 100;
  private repHistory: RepResult[] = [];
  private lastRepResult: RepResult | null = null;
  private faultCounts: Record<string, number> = {};

  private leftTracker: SideTracker = createSideTracker('left');
  private rightTracker: SideTracker = createSideTracker('right');

  private activeSide: 'left' | 'right' = 'left';
  private switchStreak = 0;

  private frameIndex = 0;
  private syntheticTimeMs = 0;
  private lostAtMs: number | null = null;
  private trackingLostMs = 0;
  private rejectionReason: string | null = null;

  private sessionMinAngle: number | null = null;
  private sessionMaxAngle: number | null = null;

  private lastOutput!: RepFrameOutput;

  constructor(config: ExerciseConfig) {
    this.config = config;
    this.thresholds = this.defaultThresholds();
    this.reset();
  }

  private defaultThresholds(): CalibratedThresholds {
    return {
      countDownAngle: this.config.downAngle,
      goodDownAngle: this.config.targetDepthDeg ?? this.config.downAngle,
      upAngle: this.config.upAngle,
      goodUpAngle: this.config.targetUpDeg,
    };
  }

  reset(): void {
    this.repCount = 0;
    this.lastRepScore = 100;
    this.repHistory = [];
    this.lastRepResult = null;
    this.faultCounts = {};
    this.thresholds = this.defaultThresholds();
    this.leftTracker = createSideTracker('left');
    this.rightTracker = createSideTracker('right');
    this.activeSide = 'left';
    this.switchStreak = 0;
    this.frameIndex = 0;
    this.syntheticTimeMs = 0;
    this.lostAtMs = null;
    this.trackingLostMs = 0;
    this.rejectionReason = null;
    this.sessionMinAngle = null;
    this.sessionMaxAngle = null;

    this.lastOutput = {
      repCount: 0,
      angle: null,
      formScore: 100,
      formStatus: 'CANT_CHECK',
      cantCheckReason: 'Waiting for pose',
      cue: null,
      side: null,
      tracking: false,
      lastRepResult: null,
      repHistory: [],
      setSummary: emptySummary(),
      debug: this.buildDebugInfo(null, {}),
    };
  }

  snapshot(): RepFrameOutput {
    return this.lastOutput;
  }

  /**
   * Calibrate lenient/strict ROM thresholds from recorded session min/max
   * values, clamped inside `config.calibrationBounds`.
   */
  calibrate(options?: { adaptBottom?: boolean }): CalibratedThresholds {
    const bounds = this.config.calibrationBounds;
    if (!bounds) {
      return { ...this.thresholds };
    }
    if (this.sessionMinAngle === null || this.sessionMaxAngle === null) {
      return { ...this.thresholds };
    }
    const rom = this.sessionMaxAngle - this.sessionMinAngle;
    if (rom < 25) {
      return { ...this.thresholds };
    }

    const adaptedUp = clamp(
      Math.round(this.sessionMaxAngle - 10),
      bounds.minTopDeg,
      bounds.maxTopDeg,
    );

    const baseGoodDown = this.config.targetDepthDeg ?? this.config.downAngle;
    let adaptedGoodDown = this.thresholds.goodDownAngle;
    if (options?.adaptBottom) {
      adaptedGoodDown = clamp(
        Math.round(this.sessionMinAngle + 6),
        bounds.minBottomDeg,
        bounds.maxBottomDeg,
      );
    } else if (this.sessionMinAngle < baseGoodDown) {
      // Never loosen good-form depth beyond the configured standard automatically.
      adaptedGoodDown = clamp(
        Math.round(Math.min(baseGoodDown, this.sessionMinAngle + 10)),
        bounds.minBottomDeg,
        baseGoodDown,
      );
    }

    const adaptedCountDown = clamp(
      Math.max(this.config.downAngle, adaptedGoodDown + 12),
      bounds.minBottomDeg,
      bounds.maxBottomDeg,
    );

    this.thresholds = {
      countDownAngle: adaptedCountDown,
      goodDownAngle: adaptedGoodDown,
      upAngle: adaptedUp,
      goodUpAngle: this.config.targetUpDeg
        ? clamp(
            Math.max(this.config.targetUpDeg, Math.round(this.sessionMaxAngle - 5)),
            bounds.minTopDeg,
            bounds.maxTopDeg,
          )
        : undefined,
    };

    return { ...this.thresholds };
  }

  process(input: RepFrameInput): RepFrameOutput {
    this.frameIndex += 1;
    const nowMs =
      typeof input?.timestampMs === 'number'
        ? input.timestampMs
        : (this.syntheticTimeMs += DEFAULT_FRAME_STEP_MS);

    const landmarks = input?.landmarks;
    const aspect = typeof input?.aspect === 'number' && input.aspect > 0 ? input.aspect : 1;

    if (!Array.isArray(landmarks) || landmarks.length < 33) {
      return this.notTracking(nowMs, landmarks ?? [], 'body not visible');
    }

    const visMap = this.collectVisibilityMap(landmarks);

    const leftOk = this.primaryVisible(landmarks, 'left');
    const rightOk =
      this.config.sideMode !== 'strict' && this.primaryVisible(landmarks, 'right');

    if (!leftOk && !rightOk) {
      const { left, right } = perSideJoints(this.config.primaryJoints);
      const checkIndices =
        this.config.sideMode === 'strict'
          ? left
          : this.activeSide === 'right'
            ? right
            : left;
      const reason =
        describeMissingLandmarks(landmarks, checkIndices, this.config.visibilityMin) ??
        'body not visible';
      return this.notTracking(nowMs, landmarks, reason, visMap);
    }

    // Tracking is alive — clear tracking loss timer.
    this.lostAtMs = null;
    this.trackingLostMs = 0;

    const isAlternating =
      this.config.sideMode === 'alternating' || this.config.sideMode === 'either';

    if (!isAlternating) {
      // Bilateral / strict single-side tracking (pick best visible side).
      this.updateBestSide(landmarks, leftOk, rightOk);
      const tracker =
        this.activeSide === 'right' ? this.rightTracker : this.leftTracker;
      const step = this.stepSideTracker(tracker, landmarks, aspect);
      const output = this.assembleOutput(tracker, step.cue, step.cantCheckReason, visMap);
      this.lastOutput = output;
      return output;
    }

    // Alternating / independent left + right tracking.
    let leftStep: { cue: TechniqueCue | null; cantCheckReason: string | null; closedRep: boolean } | null = null;
    let rightStep: { cue: TechniqueCue | null; cantCheckReason: string | null; closedRep: boolean } | null = null;

    if (leftOk) {
      leftStep = this.stepSideTracker(this.leftTracker, landmarks, aspect, false);
    }
    if (rightOk) {
      rightStep = this.stepSideTracker(this.rightTracker, landmarks, aspect, false);
    }

    // Detect simultaneous bilateral motion so 1 two-arm/two-leg rep isn't double-counted.
    this.pairSimultaneousReps();

    // Commit any closed reps after bilateral pairing check.
    if (leftStep?.closedRep) {
      this.commitClosedRep(this.leftTracker);
    }
    if (rightStep?.closedRep) {
      this.commitClosedRep(this.rightTracker);
    }

    // Choose which side to highlight on screen.
    this.pickDisplaySide(landmarks, leftOk, rightOk);
    const displayTracker =
      this.activeSide === 'right' ? this.rightTracker : this.leftTracker;
    const displayStep = this.activeSide === 'right' ? rightStep : leftStep;

    const output = this.assembleOutput(
      displayTracker,
      displayStep?.cue ?? null,
      displayStep?.cantCheckReason ?? null,
      visMap,
    );
    this.lastOutput = output;
    return output;
  }

  // -- Per-side state machine -----------------------------------------------

  private stepSideTracker(
    tracker: SideTracker,
    landmarks: Landmark[],
    aspect: number,
    commitImmediately: boolean = true,
  ): { cue: TechniqueCue | null; cantCheckReason: string | null; closedRep: boolean } {
    const triple = getJoints(this.config, tracker.side);
    const a = landmarks[triple[0]];
    const b = landmarks[triple[1]];
    const c = landmarks[triple[2]];
    const raw = jointAngle(a, b, c, aspect);
    const minAlpha = this.config.smoothingAlphaMin ?? this.config.smoothingAlpha;
    const maxAlpha = this.config.smoothingAlphaMax ?? Math.max(minAlpha, 0.85);
    const smoothed = adaptiveEma(raw, tracker.emaState, minAlpha, maxAlpha, 12);
    tracker.rawAngle = raw;
    tracker.emaState = smoothed;

    this.sessionMinAngle =
      this.sessionMinAngle === null ? smoothed : Math.min(this.sessionMinAngle, smoothed);
    this.sessionMaxAngle =
      this.sessionMaxAngle === null ? smoothed : Math.max(this.sessionMaxAngle, smoothed);

    // Evaluate posture with visibility checks & fault persistence.
    const postureEval = checkPostureWithStatus(landmarks, this.config, tracker.side, aspect);
    const activePostureCue = this.updateFaultPersistence(tracker, postureEval);

    // Drive phase machine.
    const closedRep = this.driveSideState(tracker, smoothed);

    if (closedRep && commitImmediately) {
      this.commitClosedRep(tracker);
    }

    // Live depth cue (only if user actually turned around shallow or is peaking shallow in target/closing).
    const liveDepthCue = this.liveDepthWarning(tracker, smoothed);

    const cue = prioritizeCues([liveDepthCue, activePostureCue]);
    const cantCheckReason = postureEval.cantCheckReason;

    return { cue, cantCheckReason, closedRep };
  }

  private updateFaultPersistence(
    tracker: SideTracker,
    postureEval: { cue: TechniqueCue | null; cantCheckReason: string | null },
  ): TechniqueCue | null {
    if (postureEval.cantCheckReason) {
      if (tracker.phase !== 'rest') {
        tracker.sawCantCheck = true;
        tracker.cantCheckReason = postureEval.cantCheckReason;
      }
      tracker.faultStreaks.clear();
      return null;
    }

    const activeId = postureEval.cue?.id ?? null;
    for (const key of Array.from(tracker.faultStreaks.keys())) {
      if (key !== activeId) {
        tracker.faultStreaks.delete(key);
      }
    }

    if (!postureEval.cue) {
      return null;
    }

    const streak = (tracker.faultStreaks.get(postureEval.cue.id) ?? 0) + 1;
    tracker.faultStreaks.set(postureEval.cue.id, streak);

    if (streak >= FAULT_PERSIST_FRAMES) {
      if (tracker.phase !== 'rest') {
        tracker.confirmedFaults.add(postureEval.cue.id);
        tracker.confirmedFaultCues.set(postureEval.cue.id, postureEval.cue);
      }
      return postureEval.cue;
    }

    return null;
  }

  private driveSideState(tracker: SideTracker, smoothed: number): boolean {
    const { countDownAngle, upAngle } = this.thresholds;
    const hyst = this.config.hysteresisDeg;
    const enterThreshold = countDownAngle + hyst;
    const exitThreshold = upAngle - hyst;
    let closedRep = false;

    switch (tracker.phase) {
      case 'rest': {
        // Track shallow attempts that dip below standing/rest without reaching countDownAngle.
        if (smoothed < exitThreshold - 5) {
          tracker.inShallowAttempt = true;
          tracker.shallowAttemptMin = Math.min(tracker.shallowAttemptMin, smoothed);
        } else if (tracker.inShallowAttempt && smoothed >= exitThreshold) {
          this.rejectionReason = `Too shallow (min ${Math.round(tracker.shallowAttemptMin)}°, need ≤ ${Math.round(enterThreshold)}°)`;
          tracker.inShallowAttempt = false;
          tracker.shallowAttemptMin = Infinity;
        }

        if (smoothed <= enterThreshold) {
          tracker.phase = 'target';
          tracker.minAngle = smoothed;
          tracker.maxAngle = smoothed;
          tracker.enteredFrame = this.frameIndex;
          tracker.closingPeak = -Infinity;
          tracker.closingStableCount = 0;
          tracker.pairedConsumed = false;
          tracker.confirmedFaults.clear();
          tracker.confirmedFaultCues.clear();
          tracker.sawCantCheck = false;
          tracker.cantCheckReason = null;
          tracker.inShallowAttempt = false;
          tracker.shallowAttemptMin = Infinity;
          this.rejectionReason = null;
        }
        break;
      }

      case 'target': {
        tracker.minAngle = Math.min(tracker.minAngle, smoothed);
        tracker.maxAngle = Math.max(tracker.maxAngle, smoothed);

        if (smoothed >= exitThreshold) {
          if (this.config.key === 'shoulder_press') {
            // Shoulder press peaks at overhead lockout — wait in closing to capture full lockout peak.
            tracker.phase = 'closing';
            tracker.closingPeak = smoothed;
            tracker.closingStableCount = 0;
            const strictUp = this.thresholds.goodUpAngle ?? this.config.targetUpDeg ?? upAngle;
            if (smoothed >= strictUp) {
              closedRep = true;
              tracker.phase = 'rest';
            }
          } else {
            closedRep = true;
            tracker.phase = 'rest';
          }
        }
        break;
      }

      case 'closing': {
        tracker.minAngle = Math.min(tracker.minAngle, smoothed);
        tracker.maxAngle = Math.max(tracker.maxAngle, smoothed);
        tracker.closingPeak = Math.max(tracker.closingPeak, smoothed);

        const strictUp = this.thresholds.goodUpAngle ?? this.config.targetUpDeg ?? upAngle;
        const delta =
          tracker.prevAngle === null ? 99 : Math.abs(smoothed - tracker.prevAngle);
        tracker.closingStableCount = delta < 1.5 ? tracker.closingStableCount + 1 : 0;

        if (
          smoothed >= strictUp ||
          smoothed < tracker.closingPeak - 6 ||
          tracker.closingStableCount >= 3 ||
          smoothed <= enterThreshold
        ) {
          closedRep = true;
          tracker.phase = smoothed <= enterThreshold ? 'target' : 'rest';
          if (tracker.phase === 'target') {
            tracker.minAngle = smoothed;
            tracker.maxAngle = smoothed;
            tracker.enteredFrame = this.frameIndex;
          }
        }
        break;
      }
    }

    tracker.prevAngle = smoothed;
    return closedRep;
  }

  private pairSimultaneousReps(): void {
    const l = this.leftTracker;
    const r = this.rightTracker;
    if (
      l.phase !== 'rest' &&
      r.phase !== 'rest' &&
      !l.pairedConsumed &&
      !r.pairedConsumed &&
      Math.abs(l.enteredFrame - r.enteredFrame) <= 6
    ) {
      // Mark the secondary (right) side as paired with the simultaneous left rep
      // so a synchronized two-limb movement counts as 1 rep, not 2.
      r.pairedConsumed = true;
    }
  }

  private commitClosedRep(tracker: SideTracker): void {
    tracker.lastRepMin = Math.round(tracker.minAngle * 10) / 10;
    tracker.lastRepMax = Math.round(tracker.maxAngle * 10) / 10;

    if (tracker.pairedConsumed) {
      tracker.pairedConsumed = false;
      return;
    }

    this.repCount += 1;

    const depthCue = gradeRepRange(
      tracker.minAngle,
      tracker.maxAngle,
      this.config,
      this.thresholds.goodDownAngle,
      this.thresholds.goodUpAngle,
    );

    const allFaultCues: TechniqueCue[] = [...tracker.confirmedFaultCues.values()];
    if (depthCue) {
      allFaultCues.push(depthCue);
    }

    const bestCue = prioritizeCues(allFaultCues);
    const faults = Array.from(
      new Set([
        ...tracker.confirmedFaults,
        ...(depthCue ? [depthCue.id] : []),
      ]),
    );

    let status: FormStatus;
    if (bestCue) {
      status = 'FIX';
    } else if (tracker.sawCantCheck) {
      status = 'CANT_CHECK';
    } else {
      status = 'GOOD';
    }

    const score = this.scoreRep(tracker.minAngle, tracker.maxAngle, faults);
    this.lastRepScore = score;

    const result: RepResult = {
      repNumber: this.repCount,
      side: tracker.side,
      status,
      cue: bestCue,
      faults,
      cantCheckReason: status === 'CANT_CHECK' ? tracker.cantCheckReason : null,
      minAngle: tracker.lastRepMin,
      maxAngle: tracker.lastRepMax,
      score,
    };

    this.lastRepResult = result;
    this.repHistory = [...this.repHistory, result];

    for (const f of faults) {
      this.faultCounts[f] = (this.faultCounts[f] ?? 0) + 1;
    }

    if (this.repHistory.length >= 2) {
      this.calibrate();
    }
  }

  private liveDepthWarning(tracker: SideTracker, smoothed: number): TechniqueCue | null {
    if (tracker.phase === 'rest') return null;

    if (this.config.key === 'shoulder_press') {
      if (tracker.phase === 'closing') {
        const strictUp = this.thresholds.goodUpAngle ?? this.config.targetUpDeg ?? this.thresholds.upAngle;
        if (smoothed < tracker.closingPeak - 3 && tracker.closingPeak < strictUp) {
          return {
            id: 'depth_shoulder_press',
            text: DEPTH_CUE_TEXT.shoulder_press,
            priority: 2,
          };
        }
      }
      return null;
    }

    // Only warn about depth once the user has clearly started rising from a shallow bottom.
    if (
      tracker.phase === 'target' &&
      smoothed > tracker.minAngle + 6 &&
      tracker.minAngle > this.thresholds.goodDownAngle
    ) {
      return {
        id: `depth_${this.config.key}`,
        text: DEPTH_CUE_TEXT[this.config.key],
        priority: 2,
      };
    }

    return null;
  }

  private scoreRep(minAngle: number, maxAngle: number, faults: string[]): number {
    let depthPenalty = 0;

    if (this.config.key === 'shoulder_press') {
      const strictUp = this.thresholds.goodUpAngle ?? this.config.targetUpDeg ?? this.thresholds.upAngle;
      const range = strictUp - this.thresholds.countDownAngle;
      if (range > 0 && maxAngle < strictUp) {
        const shortfall = Math.min(strictUp - maxAngle, range);
        depthPenalty = (shortfall / range) * MAX_DEPTH_PENALTY;
      }
    } else {
      const target = this.thresholds.goodDownAngle;
      const range = this.thresholds.upAngle - target;
      if (range > 0 && minAngle > target) {
        const shortfall = Math.min(minAngle - target, range);
        depthPenalty = (shortfall / range) * MAX_DEPTH_PENALTY;
      }
    }

    const postureFaultsCount = faults.filter((f) => !f.startsWith('depth_')).length;
    const posturePenalty = postureFaultsCount * POSTURE_PENALTY_PER_VIOLATION;

    return clamp(Math.round(100 - depthPenalty - posturePenalty), 0, 100);
  }

  // -- Side resolution ------------------------------------------------------

  private updateBestSide(
    landmarks: Landmark[],
    leftOk: boolean,
    rightOk: boolean,
  ): void {
    if (this.config.sideMode === 'strict') {
      this.activeSide = 'left';
      return;
    }

    const best = resolveSide(this.config, landmarks);
    if (best === this.activeSide) {
      this.switchStreak = 0;
      return;
    }

    const currentOk = this.activeSide === 'left' ? leftOk : rightOk;
    if (!currentOk) {
      this.activeSide = best;
      this.switchStreak = 0;
      return;
    }

    this.switchStreak += 1;
    if (this.switchStreak >= SIDE_SWITCH_FRAMES) {
      this.activeSide = best;
      this.switchStreak = 0;
    }
  }

  private pickDisplaySide(
    landmarks: Landmark[],
    leftOk: boolean,
    rightOk: boolean,
  ): void {
    if (leftOk && !rightOk) {
      this.activeSide = 'left';
      return;
    }
    if (rightOk && !leftOk) {
      this.activeSide = 'right';
      return;
    }

    const lActive = this.leftTracker.phase !== 'rest';
    const rActive = this.rightTracker.phase !== 'rest';
    if (lActive && !rActive) {
      this.activeSide = 'left';
      return;
    }
    if (rActive && !lActive) {
      this.activeSide = 'right';
      return;
    }

    this.activeSide = resolveSide(this.config, landmarks);
  }

  private primaryVisible(landmarks: Landmark[], side: 'left' | 'right'): boolean {
    const { left, right } = perSideJoints(this.config.primaryJoints);
    const triple = side === 'right' ? right : left;
    for (const idx of triple) {
      if (landmarkVisibility(landmarks[idx]) < this.config.visibilityMin) {
        return false;
      }
    }
    return true;
  }

  // -- Output & debug builders ----------------------------------------------

  private assembleOutput(
    tracker: SideTracker,
    cue: TechniqueCue | null,
    cantCheckReason: string | null,
    visMap: Record<string, number>,
  ): RepFrameOutput {
    let formStatus: FormStatus;
    let resolvedCantCheck: string | null = null;

    if (cue) {
      formStatus = 'FIX';
    } else if (cantCheckReason) {
      formStatus = 'CANT_CHECK';
      resolvedCantCheck = cantCheckReason;
    } else {
      formStatus = 'GOOD';
    }

    const angle =
      tracker.emaState === null ? null : Math.round(tracker.emaState * 10) / 10;

    return {
      repCount: this.repCount,
      angle,
      formScore: this.lastRepScore,
      formStatus,
      cantCheckReason: resolvedCantCheck,
      cue,
      side: tracker.side,
      tracking: true,
      lastRepResult: this.lastRepResult,
      repHistory: this.repHistory,
      setSummary: this.buildSetSummary(),
      debug: this.buildDebugInfo(tracker, visMap),
    };
  }

  private notTracking(
    nowMs: number,
    landmarks: Landmark[],
    reason: string,
    visMap: Record<string, number> = {},
  ): RepFrameOutput {
    if (this.lostAtMs === null) {
      this.lostAtMs = nowMs;
    }
    this.trackingLostMs = Math.max(0, nowMs - this.lostAtMs);

    if (this.trackingLostMs >= BRIEF_LOSS_MS) {
      const hadActiveRep =
        this.leftTracker.phase !== 'rest' || this.rightTracker.phase !== 'rest';
      if (hadActiveRep) {
        this.rejectionReason = 'Tracking lost (>0.5s) — rep reset';
      }
      this.leftTracker.phase = 'rest';
      this.leftTracker.emaState = null;
      this.leftTracker.faultStreaks.clear();
      this.rightTracker.phase = 'rest';
      this.rightTracker.emaState = null;
      this.rightTracker.faultStreaks.clear();
    }

    const tracker =
      this.activeSide === 'right' ? this.rightTracker : this.leftTracker;
    const map =
      Object.keys(visMap).length > 0 || !Array.isArray(landmarks) || landmarks.length < 33
        ? visMap
        : this.collectVisibilityMap(landmarks);

    const output: RepFrameOutput = {
      repCount: this.repCount,
      angle: tracker.emaState === null ? null : Math.round(tracker.emaState * 10) / 10,
      formScore: this.lastRepScore,
      formStatus: 'CANT_CHECK',
      cantCheckReason: reason,
      cue: VISIBILITY_CUE,
      side: this.activeSide,
      tracking: false,
      lastRepResult: this.lastRepResult,
      repHistory: this.repHistory,
      setSummary: this.buildSetSummary(),
      debug: this.buildDebugInfo(tracker, map),
    };
    this.lastOutput = output;
    return output;
  }

  private buildSetSummary(): SetSummary {
    let goodReps = 0;
    let faultyReps = 0;
    let cantCheckReps = 0;

    for (const r of this.repHistory) {
      if (r.status === 'GOOD') goodReps += 1;
      else if (r.status === 'FIX') faultyReps += 1;
      else cantCheckReps += 1;
    }

    let mostCommonFault: { id: string; text: string; count: number } | null = null;
    for (const [id, count] of Object.entries(this.faultCounts)) {
      if (!mostCommonFault || count > mostCommonFault.count) {
        mostCommonFault = {
          id,
          text: FAULT_LABELS[id] ?? id.replace(/_/g, ' '),
          count,
        };
      }
    }

    return {
      totalReps: this.repHistory.length,
      goodReps,
      faultyReps,
      cantCheckReps,
      mostCommonFault,
      faultCounts: { ...this.faultCounts },
    };
  }

  private buildDebugInfo(
    tracker: SideTracker | null,
    visMap: Record<string, number>,
  ): PoseDebugInfo {
    const minVal =
      tracker && tracker.phase !== 'rest' && Number.isFinite(tracker.minAngle)
        ? Math.round(tracker.minAngle * 10) / 10
        : tracker?.lastRepMin ?? null;
    const maxVal =
      tracker && tracker.phase !== 'rest' && Number.isFinite(tracker.maxAngle)
        ? Math.round(tracker.maxAngle * 10) / 10
        : tracker?.lastRepMax ?? null;

    return {
      rawAngle: tracker?.rawAngle !== null && tracker?.rawAngle !== undefined
        ? Math.round(tracker.rawAngle * 10) / 10
        : null,
      smoothedAngle: tracker?.emaState !== null && tracker?.emaState !== undefined
        ? Math.round(tracker.emaState * 10) / 10
        : null,
      minAngle: minVal,
      maxAngle: maxVal,
      sessionMinAngle:
        this.sessionMinAngle !== null ? Math.round(this.sessionMinAngle * 10) / 10 : null,
      sessionMaxAngle:
        this.sessionMaxAngle !== null ? Math.round(this.sessionMaxAngle * 10) / 10 : null,
      phase: tracker?.phase ?? 'rest',
      landmarkVisibility: visMap,
      visibilityCutoff: this.config.visibilityMin,
      rejectionReason: this.rejectionReason,
      calibratedThresholds: { ...this.thresholds },
      trackingLostMs: Math.round(this.trackingLostMs),
    };
  }

  private collectVisibilityMap(landmarks: Landmark[]): Record<string, number> {
    const { left, right } = perSideJoints(this.config.primaryJoints);
    const indices = new Set<number>([
      ...left,
      ...(this.config.sideMode === 'strict' ? [] : right),
      ...(POSTURE_INDICES_FOR_KEY[this.config.key] ?? []),
    ]);
    const out: Record<string, number> = {};
    for (const idx of Array.from(indices).sort((a, b) => a - b)) {
      const label = LANDMARK_SHORT_LABELS[idx] ?? `#${idx}`;
      out[label] = Math.round(landmarkVisibility(landmarks[idx]) * 100) / 100;
    }
    return out;
  }
}

export { MediaPipeLandmarkIndex };
