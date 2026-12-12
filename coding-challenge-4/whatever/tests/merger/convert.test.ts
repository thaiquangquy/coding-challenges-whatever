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

describe('resolveAddresses from the merger date: old-format addresses', () => {
  it('converts both addresses to their new province and ward (order-0007)', () => {
    const { from, to } = resolved(resolveAddresses(order('2025-07-07', phuCuong, benNghe), data));
    expect(from).toEqual({
      province: 'Hồ Chí Minh',
      region: 'Nam',
      localityKey: normalise('Thủ Dầu Một'),
      depot: 'Bình Dương',
    });
    expect(to).toEqual({
      province: 'Hồ Chí Minh',
      region: 'Nam',
      localityKey: normalise('Sài Gòn'),
      depot: 'Hồ Chí Minh',
    });
  });

  it('converts on the merger date itself, read from the data (order-0014)', () => {
    const { from } = resolved(resolveAddresses(order(data.mergerDate, phuCuong, benNghe), data));
    expect(from.province).toBe('Hồ Chí Minh');
  });

  it('matches prefixed input names', () => {
    const prefixed = old('Tỉnh Bình Dương', 'TP Thủ Dầu Một', 'P. Phú Cường');
    const a = resolved(resolveAddresses(order('2025-07-07', phuCuong, benNghe), data));
    const b = resolved(resolveAddresses(order('2025-07-07', prefixed, benNghe), data));
    expect(b).toEqual(a);
  });

  it('two old wards of one new ward share a locality (order-0010)', () => {
    const tanPhong = old('Hồ Chí Minh', 'Quận 7', 'Tân Phong');
    const tanQuy = old('Hồ Chí Minh', 'Quận 7', 'Tân Quy');
    const { from, to } = resolved(resolveAddresses(order('2025-07-07', tanPhong, tanQuy), data));
    expect(from.localityKey).toBe(to.localityKey);
  });

  it('two wards of one old district get different localities (order-0009)', () => {
    const benThanh = old('Hồ Chí Minh', 'Quận 1', 'Bến Thành');
    const { from, to } = resolved(resolveAddresses(order('2025-07-07', benNghe, benThanh), data));
    expect(from.localityKey).not.toBe(to.localityKey);
  });

  it('takes the region of the new province, not of the depot', () => {
    // The example data has no merged pair across regions, so move Quảng Nam to another one.
    const crossRegion: DataSet = { ...data, regions: { ...data.regions, 'Quảng Nam': 'Nam' } };
    const hoiAn = old('Quảng Nam', 'Hội An', 'Minh An');
    const { from } = resolved(resolveAddresses(order('2025-07-07', hoiAn, benNghe), crossRegion));
    expect(from).toMatchObject({ province: 'Đà Nẵng', region: 'Trung', depot: 'Quảng Nam' });
  });
});
