// Owner: C (Dispatch and Service). AC-05, AC-06 rule 6.
//
// The hub is where capacity is counted. A motorbike hub is a province and a
// truck hub is a region (brief 2.1). Hubs follow provinces: from the merger date
// a motorbike order uses the hub of its new province, so an old order that slips
// past the merger is picked up from the merged hub while its lane and price stay
// the same. Truck hubs do not change.
import { isOnOrAfter } from '../core/dates.js';
import type { DataSet, IsoDate, ResolvedAddress, Vehicle } from '../types.js';

export const MOTORBIKE = 'motorbike';

export type HubResolver = (
  origin: ResolvedAddress,
  vehicle: Vehicle,
  pickupDay: IsoDate,
  createdAt: IsoDate,
) => string;

function oldProvinceToNewProvince(data: DataSet): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  for (const row of data.mapping) {
    if (!map.has(row.old_province)) map.set(row.old_province, row.new_province);
  }
  return map;
}

/**
 * Resolves the hub for `pickupDay`.
 * `createdAt` says whether the address is old format: before the merger the
 * merger step keeps it unchanged, from the merger it converts it.
 */
export function createHubResolver(data: DataSet): HubResolver {
  const oldToNew = oldProvinceToNewProvince(data);

  return (origin, vehicle, pickupDay, createdAt) => {
    if (vehicle !== MOTORBIKE) return origin.region; // truck hubs do not change

    const addressIsOldFormat = !isOnOrAfter(createdAt, data.mergerDate);
    const pickupIsAfterMerger = isOnOrAfter(pickupDay, data.mergerDate);
    if (addressIsOldFormat && pickupIsAfterMerger) {
      return oldToNew.get(origin.province) ?? origin.province;
    }
    return origin.province;
  };
}
