import { describe, expect, it } from 'vitest';
import { findPlaces, newNameOf } from '../../bonus/check-address.js';
import type { Address, DataSet } from '../../src/types.js';
import { exampleData } from '../support/data.js';
import { neu, old } from '../support/orders.js';

const BEFORE = '2025-06-30';
const AFTER = '2025-07-07';

const find = (
  [ward, district, province]: [string | null, string | null, string | null],
  date = AFTER,
  data: DataSet = exampleData(),
) => findPlaces({ ward, district, province }, date, data);

describe('findPlaces: one place fits', () => {
  it('finds an old address and returns the names of the data', () => {
    expect(find(['p.phú cường', 'TP thủ dầu một', 'bình dương'])).toEqual([
      old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường'),
    ]);
  });

  it('finds a new address after the merger', () => {
    expect(find(['Sài Gòn', null, 'Hồ Chí Minh'])).toEqual([neu('Hồ Chí Minh', 'Sài Gòn')]);
  });

  it('finds the place when the shop left out the district or the province', () => {
    const benNghe = [old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé')];
    expect(find(['Bến Nghé', null, 'Hồ Chí Minh'])).toEqual(benNghe);
    expect(find(['Bến Nghé', 'Quận 1', null])).toEqual(benNghe);
  });

  it('returns one place when an old and a new ward share a name and are the same place', () => {
    expect(find(['Bến Thành', null, 'Hồ Chí Minh'])).toEqual([neu('Hồ Chí Minh', 'Bến Thành')]);
  });
});

describe('findPlaces: nothing fits', () => {
  it('rejects a ward that is not in the data', () => {
    expect(find(['Phú Mỹ Hưng', 'Quận 7', 'Hồ Chí Minh'])).toEqual([]);
  });

  it('rejects a real ward in the wrong district or province', () => {
    expect(find(['Bến Nghé', 'Quận 7', 'Hồ Chí Minh'])).toEqual([]);
    expect(find(['Bến Nghé', 'Quận 1', 'Hà Nội'])).toEqual([]);
  });

  it('rejects a new address before the merger', () => {
    expect(find(['Sài Gòn', null, 'Hồ Chí Minh'], BEFORE)).toEqual([]);
  });

  it('never picks a ward when the shop gave none', () => {
    expect(find([null, 'Quận 1', 'Hồ Chí Minh'])).toEqual([]);
    expect(find(['  ', 'Quận 1', 'Hồ Chí Minh'])).toEqual([]);
  });
});

describe('findPlaces: several places fit', () => {
  it('returns all of them, so the shop can be asked', () => {
    const data: DataSet = {
      ...exampleData(),
      mapping: [
        ...exampleData().mapping,
        {
          old_province: 'Đồng Nai',
          old_district: 'Long Khánh',
          old_ward: 'Phú Cường',
          new_province: 'Đồng Nai',
          new_ward: 'Long Khánh',
          effective_from: '2025-07-01',
        },
      ],
    };
    const both = [old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường'), old('Đồng Nai', 'Long Khánh', 'Phú Cường')];
    expect(find(['Phú Cường', null, null], AFTER, data)).toEqual(both);
    expect(find(['Phú Cường', null, null], BEFORE, data)).toEqual(both);
  });
});

describe('newNameOf', () => {
  const benNghe = old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé');
  const name = (address: Address, date = AFTER) => newNameOf(address, date, exampleData());

  it('gives the new address of an old one after the merger', () => {
    expect(name(benNghe)).toEqual(neu('Hồ Chí Minh', 'Sài Gòn'));
    expect(name(old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường'))).toEqual(neu('Hồ Chí Minh', 'Thủ Dầu Một'));
  });

  it('starts on the merger date itself', () => {
    expect(name(benNghe, '2025-06-30')).toBeNull();
    expect(name(benNghe, '2025-07-01')).not.toBeNull();
  });

  it('has nothing to add to a new address', () => {
    expect(name(neu('Hồ Chí Minh', 'Sài Gòn'))).toBeNull();
  });
});
