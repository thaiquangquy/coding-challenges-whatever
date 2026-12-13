import { describe, expect, it } from 'vitest';
import type { ReadAddress } from '../../bonus/check-address.js';
import { toOrder, type ReadMessage } from '../../bonus/to-order.js';
import { createEngine } from '../../src/engine.js';
import type { DataSet } from '../../src/types.js';
import { exampleData } from '../support/data.js';
import { old } from '../support/orders.js';

const read = (ward: string | null, district: string | null, province: string | null): ReadAddress => ({
  ward,
  district,
  province,
});
const PHU_CUONG = read('Phú Cường', 'Thủ Dầu Một', 'Bình Dương');
const BEN_NGHE = read('Bến Nghé', 'Quận 1', 'Hồ Chí Minh');
const HANG_BAC = read('Hàng Bạc', 'Hoàn Kiếm', 'Hà Nội');
const NOTHING = read(null, null, null);

const parse = (message: ReadMessage, data: DataSet = exampleData()) =>
  toOrder(message, 'chat-1', '2025-07-07', data);

/** What the agreed examples should give once Haiku has read them. #1 and #2 read the same. */
describe('toOrder: the agreed examples', () => {
  const example1 = { from: PHU_CUONG, to: BEN_NGHE, weight_g: 1500 };

  it('#1 and #2 give a complete order with the old addresses kept', () => {
    expect(parse(example1)).toEqual({
      order: {
        order_id: 'chat-1',
        created_at: '2025-07-07',
        weight_g: 1500,
        from: old('Bình Dương', 'Thủ Dầu Một', 'Phú Cường'),
        to: old('Hồ Chí Minh', 'Quận 1', 'Bến Nghé'),
      },
    });
  });

  it('#1 and #2 get the quote of worked example order-0007', () => {
    const result = parse(example1);
    if (!('order' in result)) throw new Error('expected an order');
    expect(createEngine(exampleData()).quote(result.order)).toMatchObject({
      status: 'quoted',
      total: 26000,
      promised_date: '2025-07-08',
    });
  });

  it('#3 asks which ward in Quận 1', () => {
    expect(parse({ from: read(null, 'Quận 1', 'Hồ Chí Minh'), to: HANG_BAC, weight_g: 1500 })).toEqual({
      questions: ['Địa chỉ lấy hàng ở Quận 1, Hồ Chí Minh thuộc phường/xã nào ạ?'],
    });
  });

  it('#4 asks for the weight', () => {
    expect(parse({ from: BEN_NGHE, to: HANG_BAC, weight_g: null })).toEqual({
      questions: ['Kiện hàng nặng bao nhiêu ạ?'],
    });
  });
});

describe('toOrder: questions', () => {
  it('asks for everything that is missing at once', () => {
    expect(parse({ from: NOTHING, to: NOTHING, weight_g: null })).toEqual({
      questions: [
        'Anh/chị cho em xin địa chỉ lấy hàng (phường/xã, quận/huyện, tỉnh/thành phố) ạ?',
        'Anh/chị cho em xin địa chỉ giao hàng (phường/xã, quận/huyện, tỉnh/thành phố) ạ?',
        'Kiện hàng nặng bao nhiêu ạ?',
      ],
    });
  });

  it('repeats an address it cannot find, so the shop can correct it', () => {
    expect(
      parse({ from: BEN_NGHE, to: read('Phú Mỹ Hưng', 'Quận 7', 'Hồ Chí Minh'), weight_g: 500 }),
    ).toEqual({
      questions: [
        'Em không tìm thấy địa chỉ giao hàng "Phú Mỹ Hưng, Quận 7, Hồ Chí Minh". Anh/chị kiểm tra lại giúp em ạ?',
      ],
    });
  });

  it('lists the places when several fit', () => {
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
    expect(parse({ from: read('Phú Cường', null, null), to: HANG_BAC, weight_g: 500 }, data)).toEqual({
      questions: [
        'Địa chỉ lấy hàng là nơi nào ạ: Phú Cường, Thủ Dầu Một, Bình Dương hay Phú Cường, Long Khánh, Đồng Nai?',
      ],
    });
  });

  it.each([0, -5, 1500.5])('asks for the weight when Haiku read %s grams', (weight_g) => {
    expect(parse({ from: BEN_NGHE, to: HANG_BAC, weight_g })).toEqual({
      questions: ['Kiện hàng nặng bao nhiêu ạ?'],
    });
  });
});
