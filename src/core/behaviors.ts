import behaviorsData from '../data/behaviors.json' with { type: 'json' };
import type { BehaviorEntry } from './types.js';

export const BEHAVIORS: BehaviorEntry[] = behaviorsData.behaviors as BehaviorEntry[];
export const TOTAL_RULES: number = behaviorsData.totalRules;
export const DISTINCT_BEHAVIORS_COUNT: number = behaviorsData.distinctBehaviors;
