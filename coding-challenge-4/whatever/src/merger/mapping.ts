// Owner: B (Merger and Distance). The mapping.csv index, built once per data set.
import { normalise } from '../core/normalise.js';
import type { DataSet } from '../types.js';

/** Where an address lives after the merger. */
export interface MappingEntry {
  /** Canonical new province name, as written in mapping.csv. */
  newProvince: string;
  /** Canonical new ward name, as written in mapping.csv. */
  newWard: string;
  /** Old province the wards of the new ward came from: the depot of the distance rule. */
  depot: string;
}

export interface MappingIndex {
  /** The row for an old-format address, or undefined when the mapping has none. */
  findOld(province: string, district: string, ward: string): MappingEntry | undefined;
  /** The row for a new-format address, or undefined when the mapping has none. */
  findNew(province: string, ward: string): MappingEntry | undefined;
}

/** A control character cannot appear in a name, so joined keys never collide. */
const SEP = '\u0001';
const keyOf = (...names: string[]): string => names.map(normalise).join(SEP);

const cache = new WeakMap<DataSet, MappingIndex>();

/** The index for this data set, built on first use and reused after that. */
export function indexMapping(data: DataSet): MappingIndex {
  let index = cache.get(data);
  if (!index) {
    index = buildIndex(data);
    cache.set(data, index);
  }
  return index;
}

function buildIndex(data: DataSet): MappingIndex {
  const byOld = new Map<string, MappingEntry>();
  for (const row of data.mapping) {
    byOld.set(keyOf(row.old_province, row.old_district, row.old_ward), {
      newProvince: row.new_province,
      newWard: row.new_ward,
      depot: '', // filled in by the next feat commit
    });
  }
  return {
    findOld: (province, district, ward) => byOld.get(keyOf(province, district, ward)),
    findNew: () => undefined, // filled in by the next feat commit
  };
}
