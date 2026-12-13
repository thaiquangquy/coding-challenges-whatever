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
  const chat = createChat(exampleData(), '2025-07-07', read);
  const reply = async (text: string) => (await chat.say(text)).reply;
  return { read, chat, reply };
};

describe('chat', () => {
  it('asks, then gives a quote once the shop has answered', async () => {
    const { reply } = chatWith(NO_WARD, COMPLETE);
    expect(await reply('1.5kg từ quận 1 ra Hàng Bạc')).toBe(ASK_WARD);
    const text = await reply('ben thanh');
    expect(text).toContain('44.000đ');
    expect(text).toContain('07/07/2025');
    expect(text).toContain('10/07/2025');
  });

  it('repeats what it understood, so the shop can spot a mistake', async () => {
    const { reply } = chatWith({ ...COMPLETE, length_cm: 30, width_cm: 20, height_cm: 10 });
    const text = await reply('x');
    expect(text).toContain('Bến Thành, Quận 1, Hồ Chí Minh');
    expect(text).toContain('Hàng Bạc, Hoàn Kiếm, Hà Nội');
    expect(text).toContain('1.500 g');
    expect(text).toContain('30x20x10 cm');
  });

  it('sends Haiku the whole conversation, so a short answer makes sense', async () => {
    const { reply, read } = chatWith(NO_WARD, COMPLETE);
    await reply('1.5kg từ quận 1 ra Hàng Bạc');
    await reply('ben thanh');
    expect(read).toHaveBeenLastCalledWith(
      `Shop: 1.5kg từ quận 1 ra Hàng Bạc\nAssistant: ${ASK_WARD}\nShop: ben thanh`,
    );
  });

  it('starts a new order after a quote', async () => {
    const { reply, read } = chatWith(COMPLETE, { ...COMPLETE, weight_g: 2500 });
    await reply('first');
    const text = await reply('second');
    expect(read).toHaveBeenLastCalledWith('Shop: second');
    // A reused order_id would repeat the first quote (AC-08).
    expect(text).toContain('2.500 g');
    expect(text).not.toContain('44.000đ');
  });

  it('explains an order the engine rejects, then starts a new one', async () => {
    const { reply, read } = chatWith({ ...COMPLETE, weight_g: 999_000_000 }, COMPLETE);
    expect(await reply('first')).toContain('quá nặng');
    expect(await reply('second')).toContain('44.000đ');
    expect(read).toHaveBeenLastCalledWith('Shop: second');
  });

  it('survives an error from Haiku and lets the shop send the message again', async () => {
    const { reply, read } = chatWith(NO_WARD, new Error('no network'), COMPLETE);
    await reply('first');
    expect(await reply('ben thanh')).toContain('no network');
    expect(await reply('ben thanh')).toContain('44.000đ');
    expect(read).toHaveBeenLastCalledWith(`Shop: first\nAssistant: ${ASK_WARD}\nShop: ben thanh`);
  });

  it('returns what Haiku has read while the order is not complete', async () => {
    const { chat } = chatWith(NO_WARD);
    expect(await chat.say('x')).toEqual({ reply: ASK_WARD, read: NO_WARD, order: null, quote: null });
  });

  it('returns the structured order and the quote of the engine', async () => {
    const { chat } = chatWith(COMPLETE);
    expect(await chat.say('x')).toMatchObject({
      read: COMPLETE,
      order: { order_id: 'chat-1', created_at: '2025-07-07', weight_g: 1500, from: COMPLETE.from },
      quote: { order_id: 'chat-1', status: 'quoted', lane: 'CROSS_REGION', total: 44000 },
    });
  });

  it('forgets the unfinished order on reset', async () => {
    const { chat, read } = chatWith(NO_WARD, COMPLETE);
    await chat.say('first');
    chat.reset();
    await chat.say('second');
    expect(read).toHaveBeenLastCalledWith('Shop: second');
  });
});
