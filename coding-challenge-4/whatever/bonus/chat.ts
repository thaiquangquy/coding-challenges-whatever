// A chat session: keep asking until the order is complete, then quote it with the engine.
import { createEngine } from '../src/engine.js';
import type { DataSet, IsoDate, Order, QuoteLine, Reason } from '../src/types.js';
import { toOrder, write, type ReadMessage } from './to-order.js';

export interface Chat {
  /** Takes what the shop typed and returns the reply. */
  say(text: string): Promise<string>;
}

export function createChat(
  data: DataSet,
  created_at: IsoDate,
  read: (conversation: string) => Promise<ReadMessage>,
): Chat {
  const engine = createEngine(data); // One engine per session, so hubs fill up across its orders.
  let orderNumber = 1;
  let lines: string[] = []; // The conversation about the current order.

  return {
    async say(text) {
      const conversation = [...lines, `Shop: ${text}`];
      let found: ReadMessage;
      try {
        found = await read(conversation.join('\n'));
      } catch (error) {
        // The line is not kept, so the shop can simply send it again.
        return `Em chưa đọc được tin nhắn, anh/chị gửi lại giúp em ạ. (${(error as Error).message})`;
      }

      const result = toOrder(found, `chat-${orderNumber}`, created_at, data);
      if ('questions' in result) {
        const reply = result.questions.join('\n');
        lines = [...conversation, `Assistant: ${reply}`];
        return reply;
      }
      // The next message is a new order, with its own id.
      orderNumber++;
      lines = [];
      return `${summary(result.order)}\n${answer(engine.quote(result.order))}`;
    },
  };
}

const vnd = (n: unknown): string => Number(n).toLocaleString('vi-VN');
const day = (date: IsoDate): string => date.split('-').reverse().join('/');

function summary(order: Order): string {
  const size = order.length_cm ? `, ${order.length_cm}x${order.width_cm}x${order.height_cm} cm` : '';
  return `Đơn hàng: ${vnd(order.weight_g)} g${size}, từ ${place(order.from)} đến ${place(order.to)}.`;
}

const place = (a: Order['from']): string =>
  write({ ward: a.ward ?? null, district: a.district ?? null, province: a.province });

const REJECTED: Partial<Record<Reason, string>> = {
  TOO_HEAVY: 'kiện hàng quá nặng so với sức chứa một ngày của kho',
  NO_ROUTE: 'chưa có tuyến đường giữa hai nơi này',
  NO_PRICE_BOARD: 'chưa có bảng giá cho ngày này',
};

function answer(quote: QuoteLine): string {
  if (quote.reason) return `Rất tiếc, em không nhận được đơn này: ${REJECTED[quote.reason] ?? quote.reason}.`;
  return `Phí giao hàng: ${vnd(quote.total)}đ. Lấy hàng ngày ${day(quote.pickup_date!)}, dự kiến giao ngày ${day(quote.promised_date!)}.`;
}
