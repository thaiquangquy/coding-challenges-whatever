// The baseline for step 6: the same job without an LLM.
import type { DataSet } from '../src/types.js';
import type { ReadMessage } from './to-order.js';

export function readWithRules(_message: string, _data: DataSet): ReadMessage {
  const nothing = { ward: null, district: null, province: null };
  return { from: nothing, to: nothing, weight_g: null, length_cm: null, width_cm: null, height_cm: null };
}
