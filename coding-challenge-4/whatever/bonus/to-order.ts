import type { DataSet, IsoDate, Order } from '../src/types.js';
import type { ReadAddress } from './check-address.js';

/** Haiku's answer for one message. Null means the shop did not write it. */
export interface ReadMessage {
  from: ReadAddress;
  to: ReadAddress;
  weight_g: number | null;
}

/** A complete order, or every question the shop still has to answer. */
export type ParseResult = { order: Order } | { questions: string[] };

export function toOrder(
  _read: ReadMessage,
  _order_id: string,
  _created_at: IsoDate,
  _data: DataSet,
): ParseResult {
  throw new Error('not implemented');
}
