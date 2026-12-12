// Owner: B (Merger and Distance). AC-06, AC-07.
import { isOnOrAfter } from '../core/dates.js';
import { normalise } from '../core/normalise.js';
import { hasDistrict, indexMapping, type MappingEntry, type MappingIndex } from './mapping.js';
import {
  ok,
  reject,
  type Address,
  type Checked,
  type DataSet,
  type Order,
  type ResolvedAddress,
} from '../types.js';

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
  const index = indexMapping(data);
  // Mapping checks: `from` first, then `to` (brief 2.4 rule 5).
  const from = afterMerger(order.from, index, data);
  if (!from.ok) return from;
  const to = afterMerger(order.to, index, data);
  if (!to.ok) return to;
  return ok({ from: from.value, to: to.value });
}

function afterMerger(address: Address, index: MappingIndex, data: DataSet): Checked<ResolvedAddress> {
  // An address with a district is in the old format; with none (absent or empty) the new one.
  if (hasDistrict(address)) {
    const entry = index.findOld(address.province, address.district ?? '', address.ward ?? '');
    return entry ? ok(fromEntry(entry, data)) : reject('UNKNOWN_WARD');
  }
  const entry = index.findNew(address.province, address.ward ?? '');
  return entry ? ok(fromEntry(entry, data)) : reject('UNKNOWN_NEW_ADDRESS');
}

/** From the merger date LOCAL compares wards (brief 2.4 rule 2), and the hub follows the new province. */
function fromEntry(entry: MappingEntry, data: DataSet): ResolvedAddress {
  return {
    province: entry.newProvince,
    region: regionOf(entry.newProvince, data),
    localityKey: normalise(entry.newWard),
    depot: entry.depot,
  };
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
