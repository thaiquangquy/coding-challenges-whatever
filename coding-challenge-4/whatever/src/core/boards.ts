// The one "latest board on or before the date" lookup, shared by fuel and capacity (brief 2.1).
import type { Board, IsoDate } from '../types.js';
import { compare } from './dates.js';

/**
 * The board in force on `date`: the last one whose effective_from is on or before it.
 * `boards` must be sorted oldest first (the loader does this). Undefined when the date
 * is before the first board, e.g. NO_PRICE_BOARD for fuel.
 */
export function boardOn<T extends Board>(boards: readonly T[], date: IsoDate): T | undefined {
  let lo = 0;
  let hi = boards.length - 1;
  let found: T | undefined;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const board = boards[mid]!;
    if (compare(board.effective_from, date) <= 0) {
      found = board;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

/** Copy sorted by effective_from, oldest first. */
export function sortBoards<T extends Board>(boards: readonly T[]): T[] {
  return [...boards].sort((a, b) => compare(a.effective_from, b.effective_from));
}
