// Step 4: turn what Haiku read into a complete order, or into every question for the shop at once.
import type { Address, DataSet, IsoDate, Order } from '../src/types.js';
import { closePlaces, findPlaces, type HeardAddress, type ReadAddress } from './check-address.js';

/** Haiku's answer for one message. Null means the shop did not write it. */
export interface ReadMessage {
  from: HeardAddress;
  to: HeardAddress;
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
  const from = locate(read.from, created_at, data);
  const to = locate(read.to, created_at, data);
  const { weight_g, length_cm, width_cm, height_cm } = read;
  const hasSize = length_cm !== null || width_cm !== null || height_cm !== null;

  const parcel: string[] = [];
  if (!isWhole(weight_g)) parcel.push('Kiện hàng nặng bao nhiêu ạ?');
  // The size is optional, but half a size would give a wrong price.
  if (hasSize && !(isWhole(length_cm) && isWhole(width_cm) && isWhole(height_cm))) {
    parcel.push('Anh/chị cho em xin đủ dài, rộng, cao của kiện hàng (số cm nguyên) ạ?');
  }
  const questions = [
    ...(from.sure ? [] : [askAddress('lấy hàng', read.from, from)]),
    ...(to.sure ? [] : [askAddress('giao hàng', read.to, to)]),
    ...parcel,
  ];

  const [fromPlace, toPlace] = [only(from.places), only(to.places)];
  if (!fromPlace || !toPlace || parcel.length > 0) return { questions };
  const basics = { order_id, created_at, weight_g, from: fromPlace, to: toPlace };
  const order: Order = hasSize ? { ...basics, length_cm, width_cm, height_cm } : basics;
  return questions.length === 0 ? { order } : { questions, guess: order };
}

/** The places that fit an address. Not sure: none, several, or only misspelled names fit. */
interface Located {
  places: Address[];
  sure: boolean;
  /** The places only have close names, so they are a suggestion. */
  suggested: boolean;
}

function locate(read: ReadAddress, created_at: IsoDate, data: DataSet): Located {
  const places = findPlaces(read, created_at, data);
  if (places.length > 0) return { places, sure: places.length === 1, suggested: false };
  return { places: closePlaces(read, created_at, data), sure: false, suggested: true };
}

const only = (places: Address[]): Address | undefined => (places.length === 1 ? places[0] : undefined);

/** The engine takes only positive whole grams and centimetres. */
const isWhole = (n: number | null): boolean => n !== null && Number.isInteger(n) && n > 0;

/** Asks only for what is missing, and repeats what the shop wrote so it is easy to correct. */
function askAddress(side: 'lấy hàng' | 'giao hàng', read: ReadAddress, found: Located): string {
  const choices = found.places.map(write).join(' hay ');
  if (choices !== '' && !found.suggested) return `Địa chỉ ${side} là nơi nào ạ: ${choices}?`;
  const written = write(read);
  if (written === '') {
    return `Anh/chị cho em xin địa chỉ ${side} (phường/xã, quận/huyện, tỉnh/thành phố) ạ?`;
  }
  if (!read.ward?.trim()) return `Địa chỉ ${side} ở ${written} thuộc phường/xã nào ạ?`;
  const next =
    choices === '' ? 'Anh/chị kiểm tra lại giúp em ạ?' : `Có phải ý anh/chị là ${choices} không ạ?`;
  return `Em không tìm thấy địa chỉ ${side} "${written}". ${next}`;
}

export const write = (a: ReadAddress | Address): string =>
  [a.ward, a.district, a.province].filter((name) => name?.trim()).join(', ');
