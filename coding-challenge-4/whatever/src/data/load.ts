// Reads the data folder once into one DataSet. Nothing else reads these files.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sortBoards } from '../core/boards.js';
import { normalise } from '../core/normalise.js';
import type {
  CapacityBoard,
  DataSet,
  FeesFile,
  FuelBoard,
  MappingRow,
  ProvincesFile,
  RegionsFile,
  RoadsFile,
} from '../types.js';

const readJson = <T>(dir: string, file: string): T => JSON.parse(readFileSync(join(dir, file), 'utf8')) as T;

const MAPPING_COLUMNS = [
  'old_province',
  'old_district',
  'old_ward',
  'new_province',
  'new_ward',
  'effective_from',
] as const;

/** Splits one CSV line, honouring double-quoted fields and "" escapes. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      out.push(field);
      field = '';
    } else field += c;
  }
  out.push(field);
  return out.map((f) => f.trim());
}

export function parseMappingCsv(text: string): MappingRow[] {
  const BOM = String.fromCharCode(0xfeff);
  const lines = (text.startsWith(BOM) ? text.slice(1) : text)
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '');
  const [header, ...rows] = lines;
  if (header === undefined) return [];
  const cols = splitCsvLine(header);
  const index = MAPPING_COLUMNS.map((name) => {
    const i = cols.indexOf(name);
    if (i < 0) throw new Error(`mapping.csv: missing column ${name}`);
    return i;
  });
  return rows.map((line) => {
    const f = splitCsvLine(line);
    const [op, od, ow, np, nw, ef] = index.map((i) => (f[i] ?? '').normalize('NFC'));
    return {
      old_province: op!,
      old_district: od!,
      old_ward: ow!,
      new_province: np!,
      new_ward: nw!,
      effective_from: ef!,
    };
  });
}

function mergerDateOf(mapping: readonly MappingRow[]): string {
  const first = mapping[0];
  if (!first) throw new Error('mapping.csv has no rows, so there is no merger date');
  const other = mapping.find((r) => r.effective_from !== first.effective_from);
  if (other) {
    throw new Error(
      `mapping.csv: effective_from differs between rows (${first.effective_from} vs ${other.effective_from})`,
    );
  }
  return first.effective_from;
}

/** NFC-normalises every string in a parsed JSON value, keys included. */
function nfc<T>(value: T): T {
  if (typeof value === 'string') return value.normalize('NFC') as T;
  if (Array.isArray(value)) return value.map(nfc) as T;
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k.normalize('NFC'), nfc(v)])) as T;
  }
  return value;
}

export function loadData(dir: string): DataSet {
  const fees = nfc(readJson<FeesFile>(dir, 'fees.json'));
  const provinces = nfc(readJson<ProvincesFile>(dir, 'provinces.json'));
  const regions = nfc(readJson<RegionsFile>(dir, 'regions.json'));
  const fuelBoards = sortBoards(nfc(readJson<FuelBoard[]>(dir, 'fuel-prices.json')));
  const capacityBoards = sortBoards(nfc(readJson<CapacityBoard[]>(dir, 'capacity.json')));
  const roads = nfc(readJson<RoadsFile>(dir, 'roads.json'));
  const mapping = parseMappingCsv(readFileSync(join(dir, 'mapping.csv'), 'utf8'));

  const provinceByKey = new Map<string, string>();
  for (const name of provinces) provinceByKey.set(normalise(name), name);

  return {
    fees,
    provinces,
    regions,
    provinceByKey,
    fuelBoards,
    capacityBoards,
    mapping,
    mergerDate: mergerDateOf(mapping),
    roads,
    distanceDate: roads.effective_from,
  };
}
