// Owner: B (Merger and Distance). The mapping.csv index, built once per data set.
import { notImplemented } from '../core/notImplemented.js';
import type { DataSet } from '../types.js';

/** Where an address lives after the merger. */
export interface MappingEntry {
  /** Canonical new province name, as written in mapping.csv. */
  newProvince: string;
  /** Canonical new ward name, as written in mapping.csv. */
  newWard: string;
}

export interface MappingIndex {
  /** The row for an old-format address, or undefined when the mapping has none. */
  findOld(province: string, district: string, ward: string): MappingEntry | undefined;
}

export function indexMapping(_data: DataSet): MappingIndex {
  return notImplemented('merger/mapping.indexMapping');
}
