// Step 4: turn what Haiku read into a complete order, or into every question for the shop at once.
import type { Address, DataSet, IsoDate, Order } from '../src/types.js';
import { findPlaces, type ReadAddress } from './check-address.js';

/** Haiku's answer for one message. Null means the shop did not write it. */
export interface ReadMessage {
  from: ReadAddress;
  to: ReadAddress;
  weight_g: number | null;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
}

/**
 * A complete order, or every question the shop still has to answer. `guess` is the order when the
 * only questions are "did you mean this place?": it needs a yes from the shop before it is used.
 */
export type ParseResult = { order: Order } | { questions: string[]; guess?: Order };

export function toOrder(
  read: ReadMessage,
  order_id: string,
  created_at: IsoDate,
  data: DataSet,
): ParseResult {
  const fromPlaces = findPlaces(read.from, created_at, data);
  const toPlaces = findPlaces(read.to, created_at, data);
  const { weight_g, length_cm, width_cm, height_cm } = read;
  const hasSize = length_cm !== null || width_cm !== null || height_cm !== null;

  const questions: string[] = [];
  if (fromPlaces.length !== 1) questions.push(askAddress('lấy hàng', read.from, fromPlaces));
  if (toPlaces.length !== 1) questions.push(askAddress('giao hàng', read.to, toPlaces));
  if (!isWhole(weight_g)) questions.push('Kiện hàng nặng bao nhiêu ạ?');
  // The size is optional, but half a size would give a wrong price.
  if (hasSize && !(isWhole(length_cm) && isWhole(width_cm) && isWhole(height_cm))) {
    questions.push('Anh/chị cho em xin đủ dài, rộng, cao của kiện hàng (số cm nguyên) ạ?');
  }
  if (questions.length > 0) return { questions };

  const order: Order = { order_id, created_at, weight_g, from: fromPlaces[0]!, to: toPlaces[0]! };
  return { order: hasSize ? { ...order, length_cm, width_cm, height_cm } : order };
}

/** The engine takes only positive whole grams and centimetres. */
const isWhole = (n: number | null): boolean => n !== null && Number.isInteger(n) && n > 0;

/** Asks only for what is missing, and repeats what the shop wrote so it is easy to correct. */
function askAddress(side: 'lấy hàng' | 'giao hàng', read: ReadAddress, places: Address[]): string {
  if (places.length > 1) return `Địa chỉ ${side} là nơi nào ạ: ${places.map(write).join(' hay ')}?`;
  const written = write(read);
  if (written === '') {
    return `Anh/chị cho em xin địa chỉ ${side} (phường/xã, quận/huyện, tỉnh/thành phố) ạ?`;
  }
  if (!read.ward?.trim()) return `Địa chỉ ${side} ở ${written} thuộc phường/xã nào ạ?`;
  return `Em không tìm thấy địa chỉ ${side} "${written}". Anh/chị kiểm tra lại giúp em ạ?`;
}

export const write = (a: ReadAddress | Address): string =>
  [a.ward, a.district, a.province].filter((name) => name?.trim()).join(', ');
