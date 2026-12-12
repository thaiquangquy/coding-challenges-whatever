import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadData } from '../../src/data/load.js';
import { createHubResolver } from '../../src/dispatch/hubs.js';
import type { ResolvedAddress } from '../../src/types.js';

const DATA = join(import.meta.dirname, '../../../data');
const data = loadData(DATA);
const hub = createHubResolver(data);

const address = (province: string, region = 'Nam'): ResolvedAddress => ({
  province,
  region,
  localityKey: province.toLowerCase(),
  depot: province,
});

const binhDuong = address('Bình Dương');
const hoChiMinh = address('Hồ Chí Minh');

describe('hub resolver', () => {
  it('uses the province as the motorbike hub before the merger', () => {
    expect(hub(binhDuong, 'motorbike', '2025-06-30', '2025-06-30')).toBe('Bình Dương');
  });

  it('moves a slipping old motorbike order to its new province on the pickup day', () => {
    expect(hub(binhDuong, 'motorbike', '2025-07-01', '2025-06-30')).toBe('Hồ Chí Minh');
  });

  it('keeps a post-merger motorbike order on its own province', () => {
    expect(hub(hoChiMinh, 'motorbike', '2025-07-07', '2025-07-07')).toBe('Hồ Chí Minh');
  });

  it('uses the region as the truck hub and keeps it across the merger', () => {
    expect(hub(binhDuong, 'truck', '2025-06-30', '2025-06-30')).toBe('Nam');
    expect(hub(binhDuong, 'truck', '2025-07-01', '2025-06-30')).toBe('Nam');
  });
});
