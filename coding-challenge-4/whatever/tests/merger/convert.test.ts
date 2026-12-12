import { describe, expect, it } from 'vitest';
import { normalise } from '../../src/core/normalise.js';
import { resolveAddresses, type ResolvedPair } from '../../src/merger/convert.js';
import type { Checked, DataSet } from '../../src/types.js';
import { exampleData } from '../support/data.js';
import { old, order } from '../support/orders.js';

const data = exampleData();

function resolved(result: Checked<ResolvedPair>): ResolvedPair {
  if (!result.ok) throw new Error(`expected addresses to resolve, got ${result.reason}`);
  return result.value;
}

const phuCuong = old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường');
const benNghe = old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé');

describe('resolveAddresses before the merger date', () => {
  it('keeps the old addresses: locality is the district, depot is the province (order-0001)', () => {
    const { from, to } = resolved(resolveAddresses(order('2025-06-30', phuCuong, benNghe), data));
    expect(from).toEqual({
      province: 'Bình Dương',
      region: 'Nam',
      localityKey: normalise('Thủ Dầu Một'),
      depot: 'Bình Dương',
    });
    expect(to).toEqual({ province: 'Hồ Chí Minh', region: 'Nam', localityKey: '1', depot: 'Hồ Chí Minh' });
  });

  it('gives the canonical province for a prefixed name (order-0002)', () => {
    const { to } = resolved(
      resolveAddresses(order('2025-06-30', benNghe, old('TP Hồ Chí Minh', 'Q.1', 'Bến Thành')), data),
    );
    expect(to).toEqual({ province: 'Hồ Chí Minh', region: 'Nam', localityKey: '1', depot: 'Hồ Chí Minh' });
  });

  it('never reads the mapping: a ward missing from it still resolves (order-0015)', () => {
    const laiThieu = old('Bình Dương', 'Thuận An', 'Lái Thiêu');
    const result = resolveAddresses(order('2025-06-30', phuCuong, laiThieu), data);
    expect(result.ok).toBe(true);
  });

  it('ignores the ward', () => {
    const a = resolved(resolveAddresses(order('2025-06-30', phuCuong, benNghe), data));
    const b = resolved(
      resolveAddresses(order('2025-06-30', phuCuong, old('Hồ Chí Minh', 'Quận 1', 'Bến Thành')), data),
    );
    expect(b.to).toEqual(a.to);
  });

  it('resolves exactly as if there were no mapping (AC-07 rule 1, unit level)', () => {
    const noMerger: DataSet = { ...data, mergerDate: '9999-12-31' };
    const o = order('2025-06-30', phuCuong, benNghe);
    expect(resolveAddresses(o, data)).toEqual(resolveAddresses(o, noMerger));
  });
});
