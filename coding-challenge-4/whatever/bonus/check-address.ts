import type { Address, DataSet, IsoDate } from '../src/types.js';

/** An address as Haiku read it. Null means the shop did not write that part. */
export interface ReadAddress {
  ward: string | null;
  district: string | null;
  province: string | null;
}

/** Every place in mapping.csv that fits what the shop wrote. */
export function findPlaces(_read: ReadAddress, _created_at: IsoDate, _data: DataSet): Address[] {
  throw new Error('not implemented');
}
