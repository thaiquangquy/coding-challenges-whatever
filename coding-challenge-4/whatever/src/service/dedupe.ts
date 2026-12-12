// Owner: C (Dispatch and Service). AC-08.
import type { QuoteLine } from '../types.js';

/** First output line per order_id in this run. */
export interface DedupeStore {
  get(orderId: string): QuoteLine | undefined;
  remember(line: QuoteLine): void;
}

export function createDedupeStore(): DedupeStore {
  const first = new Map<string, QuoteLine>();
  return {
    get: (orderId) => first.get(orderId),
    remember: (line) => {
      if (!first.has(line.order_id)) first.set(line.order_id, line);
    },
  };
}
