// Made-up settings, deliberately different from ../data: a value hard-coded from the
// example files would fail these tests.
import type { FeesFile, Order } from '../../src/types.js';

export const FEES: FeesFile = {
  first_block_g: 2000,
  extra_block_g: 300,
  lanes: {
    LOCAL: { first_block: 11000, per_extra_block: 1000, vehicle: 'motorbike', transit_days: 0 },
    SAME_PROVINCE: { first_block: 12000, per_extra_block: 2000, vehicle: 'motorbike', transit_days: 1 },
    SAME_REGION: { first_block: 13000, per_extra_block: 3000, vehicle: 'truck', transit_days: 2 },
    CROSS_REGION: { first_block: 14000, per_extra_block: 4000, vehicle: 'truck', transit_days: 3 },
  },
  fuel: {
    motorbike: { type: 'petrol', reference_price: 10000 },
    truck: { type: 'diesel', reference_price: 8000 },
  },
  surcharge_percent_per_step: 4,
  cap_percent: 10,
};

/** A valid pre-merger order; override what the test is about. */
export function order(overrides: Partial<Order> = {}): Order {
  return {
    order_id: 'o-1',
    created_at: '2025-06-30',
    weight_g: 1500,
    from: { ward: 'Phú Cường', district: 'Thủ Dầu Một', province: 'Bình Dương' },
    to: { ward: 'Bến Nghé', district: 'Quận 1', province: 'Hồ Chí Minh' },
    ...overrides,
  };
}
