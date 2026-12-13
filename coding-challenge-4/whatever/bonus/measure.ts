// Step 6: grades what the parser made of a labelled message.
import type { DataSet, IsoDate } from '../src/types.js';
import type { ParseResult } from './to-order.js';

export type Field = 'from' | 'to' | 'weight' | 'size';

/** One line of messages.json: a made-up message and what a careful person would make of it. */
export interface LabelledMessage {
  id: string;
  /** `first`: written before the instructions on messy writing. `messy`: several errors in one message. */
  set: 'first' | 'messy';
  kinds: string[];
  date: IsoDate;
  text: string;
  /** The right order, with places written as in placeNames(), or what must be asked. */
  expect: { from: string; to: string; weight_g: number; size?: number[] } | { ask: Field[] };
}

/**
 * right: the correct order, or the correct questions.
 * suggested: the correct order, after "did you mean this place?".
 * asked: a question that was not needed. It costs the shop a reply.
 * wrong suggestion: "did you mean" the wrong place. The shop is warned.
 * wrong: a wrong order with no warning. Only the last "is this right?" can catch it.
 * failed: no answer from Haiku.
 */
export const GRADES = ['right', 'suggested', 'asked', 'wrong suggestion', 'wrong', 'failed'] as const;
export type Grade = (typeof GRADES)[number];

export function gradeOf(_message: LabelledMessage, _result: ParseResult, _data: DataSet): Grade {
  return 'failed';
}

/** How many messages got each grade. */
export function countGrades(_grades: Grade[]): Record<Grade, number> {
  return { right: 0, suggested: 0, asked: 0, 'wrong suggestion': 0, wrong: 0, failed: 0 };
}
