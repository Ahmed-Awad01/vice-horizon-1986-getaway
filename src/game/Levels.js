/**
 * Difficulty level definitions (Level 1-3) backed by Constants.LEVELS.
 */
import { LEVELS } from '../core/Constants.js';

export function getLevelConfig(levelId) {
  return LEVELS.find((lvl) => lvl.id === levelId) || LEVELS[0];
}

export function getAllLevels() {
  return LEVELS;
}
