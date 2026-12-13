import { createServer, type Server } from 'node:http';
import type { DataSet, IsoDate, Order, QuoteLine } from '../src/types.js';
import type { ReadMessage } from './to-order.js';

/** Everything the page shows. Every request answers with all of it. */
export interface PageState {
  date: IsoDate;
  messages: { who: 'shop' | 'assistant'; text: string }[];
  /** What Haiku has read of the unfinished order, or null when there is none. */
  current: ReadMessage | null;
  /** Finished orders with their quotes, oldest first. */
  records: { order: Order; quote: QuoteLine }[];
}

export function createChatServer(
  _data: DataSet,
  _date: IsoDate,
  _read: (conversation: string) => Promise<ReadMessage>,
  _page: string,
): Server {
  return createServer((_request, response) => response.writeHead(501).end());
}
