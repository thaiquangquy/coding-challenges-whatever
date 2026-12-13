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

/** A complete order, or every question the shop still has to answer. */
export type ParseResult = { order: Order } | { questions: string[] };

export function toOrder(
  read: ReadMessage,
  order_id: string,
  created_at: IsoDate,
  data: DataSet,
): ParseResult {
  const fromPlaces = findPlaces(read.from, created_at, data);
  const toPlaces = findPlaces(read.to, created_at, data);
  const { weight_g } = read;

  const questions: string[] = [];
  if (fromPlaces.length !== 1) questions.push(askAddress('lấy hàng', read.from, fromPlaces));
  if (toPlaces.length !== 1) questions.push(askAddress('giao hàng', read.to, toPlaces));
  if (weight_g === null || !Number.isInteger(weight_g) || weight_g <= 0) {
    questions.push('Kiện hàng nặng bao nhiêu ạ?');
  }
  if (questions.length > 0) return { questions };

  return { order: { order_id, created_at, weight_g, from: fromPlaces[0]!, to: toPlaces[0]! } };
}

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

const write = (a: ReadAddress | Address): string =>
  [a.ward, a.district, a.province].filter((name) => name?.trim()).join(', ');
