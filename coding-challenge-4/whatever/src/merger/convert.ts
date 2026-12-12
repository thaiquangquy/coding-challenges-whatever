// Owner: B (Merger and Distance). AC-06, AC-07.
import { isOnOrAfter } from '../core/dates.js';
import { normalise } from '../core/normalise.js';
import { notImplemented } from '../core/notImplemented.js';
import { ok, type Address, type Checked, type DataSet, type Order, type ResolvedAddress } from '../types.js';

export interface ResolvedPair {
  from: ResolvedAddress;
  to: ResolvedAddress;
}

/**
 * Before the merger date: keep the old addresses (no conversion), locality = district.
 * From the merger date: convert both to the new format, locality = ward.
 * Rejects UNKNOWN_WARD / UNKNOWN_NEW_ADDRESS, checking `from` before `to`.
 */
export function resolveAddresses(order: Order, data: DataSet): Checked<ResolvedPair> {
  if (!isOnOrAfter(order.created_at, data.mergerDate)) {
    // Old orders keep their price (AC-07 rule 1): the mapping is never read.
    return ok({ from: beforeMerger(order.from, data), to: beforeMerger(order.to, data) });
  }
  return notImplemented('merger/convert after the merger date');
}

function beforeMerger(address: Address, data: DataSet): ResolvedAddress {
  // validateInput (A) already rejected unknown provinces and missing districts.
  const province = data.provinceByKey.get(normalise(address.province)) ?? address.province;
  return {
    province,
    region: regionOf(province, data),
    localityKey: normalise(address.district ?? ''),
    depot: province,
  };
}

function regionOf(province: string, data: DataSet): string {
  const region = data.regions[province];
  // Every province in provinces.json has a region; a gap is broken data, not a lane.
  if (region === undefined) throw new Error(`regions.json has no region for ${province}`);
  return region;
}
