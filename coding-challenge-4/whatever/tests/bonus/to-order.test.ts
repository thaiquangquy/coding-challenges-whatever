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

const NO_SIZE = { length_cm: null, width_cm: null, height_cm: null };

/** Reads a message with no size, unless the test gives one. */
const parse = (
  message: Pick<ReadMessage, 'from' | 'to' | 'weight_g'> & Partial<ReadMessage>,
  data: DataSet = exampleData(),
) => toOrder({ ...NO_SIZE, ...message }, 'chat-1', '2025-07-07', data);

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

describe('toOrder: parcel size', () => {
  const parcel = { from: PHU_CUONG, to: BEN_NGHE, weight_g: 1000 };
  const ASK_SIZE = { questions: ['Anh/chị cho em xin đủ dài, rộng, cao của kiện hàng (số cm nguyên) ạ?'] };

  it('passes the size on, so a big light parcel is charged by its size', () => {
    const result = parse({ ...parcel, length_cm: 30, width_cm: 20, height_cm: 20 });
    if (!('order' in result)) throw new Error('expected an order');
    expect(result.order).toMatchObject({ length_cm: 30, width_cm: 20, height_cm: 20 });
    expect(createEngine(exampleData()).quote(result.order).chargeable_g).toBe(2400);
  });

  it('leaves the size out of the order when the shop gave none', () => {
    const result = parse(parcel);
    if (!('order' in result)) throw new Error('expected an order');
    expect(result.order).not.toHaveProperty('length_cm');
  });

  it('asks when only a part of the size is given', () => {
    expect(parse({ ...parcel, length_cm: 30, width_cm: 20 })).toEqual(ASK_SIZE);
  });

  it.each([0, -20, 20.5])('asks when one side is %s cm', (height_cm) => {
    expect(parse({ ...parcel, length_cm: 30, width_cm: 20, height_cm })).toEqual(ASK_SIZE);
  });

  it('asks for the size together with the rest', () => {
    const result = parse({ ...parcel, weight_g: null, length_cm: 30 });
    expect(result).toEqual({ questions: ['Kiện hàng nặng bao nhiêu ạ?', ...ASK_SIZE.questions] });
  });
});

describe('toOrder: misspelled addresses', () => {
  const MISSPELLED = read('Hàn Bạc', 'Hoàng Kim', 'Hà Nội');
  const ASK =
    'Em không tìm thấy địa chỉ lấy hàng "Hàn Bạc, Hoàng Kim, Hà Nội". Có phải ý anh/chị là Hàng Bạc, Hoàn Kiếm, Hà Nội không ạ?';

  it('suggests the close place and offers the order it would give', () => {
    const result = parse({ from: MISSPELLED, to: BEN_NGHE, weight_g: 500 });
    expect(result).toMatchObject({
      questions: [ASK],
      guess: { weight_g: 500, from: old('Hà Nội', 'Hoàn Kiếm', 'Hàng Bạc') },
    });
    expect(result).not.toHaveProperty('order');
  });

  it('offers no order while something else is missing', () => {
    const result = parse({ from: MISSPELLED, to: BEN_NGHE, weight_g: null });
    expect(result).toEqual({ questions: [ASK, 'Kiện hàng nặng bao nhiêu ạ?'] });
  });
});
