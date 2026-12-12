import { describe, expect, it } from 'vitest';
import { indexMapping } from '../../src/merger/mapping.js';
import { exampleData } from '../support/data.js';

const data = exampleData();

describe('indexMapping: old addresses', () => {
  const index = indexMapping(data);

  it('finds a row by its old province, district and ward', () => {
    expect(index.findOld('Bình Dương', 'Thủ Dầu Một', 'Phú Cường')).toMatchObject({
      newProvince: 'Hồ Chí Minh',
      newWard: 'Thủ Dầu Một',
    });
  });

  it('matches names through normalise()', () => {
    const plain = index.findOld('Hồ Chí Minh', 'Quận 1', 'Bến Nghé');
    expect(plain).toMatchObject({ newProvince: 'Hồ Chí Minh', newWard: 'Sài Gòn' });
    expect(index.findOld('TP Hồ Chí Minh', 'Q.1', 'P. Bến Nghé')).toEqual(plain);
    expect(index.findOld('  thành phố hồ chí minh ', 'q 1', 'phường bến nghé')).toEqual(plain);
  });

  it('returns nothing for a ward that is not in the mapping', () => {
    expect(index.findOld('Bình Dương', 'Thuận An', 'Lái Thiêu')).toBeUndefined();
  });

  it('does not match a ward under the wrong district', () => {
    expect(index.findOld('Hồ Chí Minh', 'Quận 7', 'Bến Nghé')).toBeUndefined();
  });

  it('is built once per data set', () => {
    expect(indexMapping(data)).toBe(index);
  });
});
