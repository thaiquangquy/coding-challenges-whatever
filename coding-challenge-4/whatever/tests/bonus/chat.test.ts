import { describe, expect, it, vi } from 'vitest';
import { createChat } from '../../bonus/chat.js';
import type { ReadMessage } from '../../bonus/to-order.js';
import { exampleData } from '../support/data.js';

const COMPLETE: ReadMessage = {
  from: { ward: 'Bến Thành', district: 'Quận 1', province: 'Hồ Chí Minh' },
  to: { ward: 'Hàng Bạc', district: 'Hoàn Kiếm', province: 'Hà Nội' },
  weight_g: 1500,
  length_cm: null,
  width_cm: null,
  height_cm: null,
};
const NO_WARD: ReadMessage = { ...COMPLETE, from: { ...COMPLETE.from, ward: null } };
const ASK_WARD = 'Địa chỉ lấy hàng ở Quận 1, Hồ Chí Minh thuộc phường/xã nào ạ?';

/** A chat with a stand-in for Haiku that gives these answers in order. */
const chatWith = (...answers: (ReadMessage | Error)[]) => {
  const read = vi.fn();
  for (const answer of answers) {
    if (answer instanceof Error) read.mockRejectedValueOnce(answer);
    else read.mockResolvedValueOnce(answer);
  }
  return { read, chat: createChat(exampleData(), '2025-07-07', read) };
};

describe('chat', () => {
  it('asks, then gives a quote once the shop has answered', async () => {
    const { chat } = chatWith(NO_WARD, COMPLETE);
    expect(await chat.say('1.5kg từ quận 1 ra Hàng Bạc')).toBe(ASK_WARD);
    const reply = await chat.say('ben thanh');
    expect(reply).toContain('44.000đ');
    expect(reply).toContain('07/07/2025');
    expect(reply).toContain('10/07/2025');
  });

  it('repeats what it understood, so the shop can spot a mistake', async () => {
    const { chat } = chatWith({ ...COMPLETE, length_cm: 30, width_cm: 20, height_cm: 10 });
    const reply = await chat.say('x');
    expect(reply).toContain('Bến Thành, Quận 1, Hồ Chí Minh');
    expect(reply).toContain('Hàng Bạc, Hoàn Kiếm, Hà Nội');
    expect(reply).toContain('1.500 g');
    expect(reply).toContain('30x20x10 cm');
  });

  it('sends Haiku the whole conversation, so a short answer makes sense', async () => {
    const { chat, read } = chatWith(NO_WARD, COMPLETE);
    await chat.say('1.5kg từ quận 1 ra Hàng Bạc');
    await chat.say('ben thanh');
    expect(read).toHaveBeenLastCalledWith(
      `Shop: 1.5kg từ quận 1 ra Hàng Bạc\nAssistant: ${ASK_WARD}\nShop: ben thanh`,
    );
  });

  it('starts a new order after a quote', async () => {
    const { chat, read } = chatWith(COMPLETE, { ...COMPLETE, weight_g: 2500 });
    await chat.say('first');
    const reply = await chat.say('second');
    expect(read).toHaveBeenLastCalledWith('Shop: second');
    // A reused order_id would repeat the first quote (AC-08).
    expect(reply).toContain('2.500 g');
    expect(reply).not.toContain('44.000đ');
  });

  it('explains an order the engine rejects, then starts a new one', async () => {
    const { chat, read } = chatWith({ ...COMPLETE, weight_g: 999_000_000 }, COMPLETE);
    expect(await chat.say('first')).toContain('quá nặng');
    expect(await chat.say('second')).toContain('44.000đ');
    expect(read).toHaveBeenLastCalledWith('Shop: second');
  });

  it('survives an error from Haiku and lets the shop send the message again', async () => {
    const { chat, read } = chatWith(NO_WARD, new Error('no network'), COMPLETE);
    await chat.say('first');
    expect(await chat.say('ben thanh')).toContain('no network');
    expect(await chat.say('ben thanh')).toContain('44.000đ');
    expect(read).toHaveBeenLastCalledWith(`Shop: first\nAssistant: ${ASK_WARD}\nShop: ben thanh`);
  });
});
