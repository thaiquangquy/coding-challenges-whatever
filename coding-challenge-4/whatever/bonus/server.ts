// A small local server for page.html: one chat session, kept in memory until the server stops.
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { DataSet, IsoDate, Order, QuoteLine } from '../src/types.js';
import { createChat } from './chat.js';
import type { ReadMessage } from './to-order.js';

/** Everything the page shows. Every request answers with all of it. */
export interface PageState {
  date: IsoDate;
  messages: { who: 'shop' | 'assistant'; text: string }[];
  /** What Haiku has read of the unfinished order, or null when there is none. */
  current: ReadMessage | null;
  /** The complete order that waits for a yes from the shop, or null. */
  pending: Order | null;
  /** Finished orders with their quotes, oldest first. */
  records: { order: Order; quote: QuoteLine }[];
}

const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/;
const MAX_BODY = 10_000;

export function createChatServer(
  data: DataSet,
  date: IsoDate,
  read: (conversation: string) => Promise<ReadMessage>,
  page: string,
): Server {
  const chat = createChat(data, date, read);
  const state: PageState = { date, messages: [], current: null, pending: null, records: [] };

  async function say(text: string): Promise<void> {
    const turn = await chat.say(text);
    state.messages.push({ who: 'shop', text }, { who: 'assistant', text: turn.reply });
    state.pending = turn.quote ? null : turn.order;
    if (turn.order && turn.quote) {
      state.records.push({ order: turn.order, quote: turn.quote });
      state.current = null;
    } else if (turn.read) state.current = turn.read;
  }

  function reset(): void {
    chat.reset();
    state.messages = [];
    state.current = null;
    state.pending = null;
  }

  /** Returns the status, with the page or the state as the body. */
  async function handle(request: IncomingMessage): Promise<{ status: number; html?: string }> {
    // Haiku calls cost money, so only this page may make them. Another website can't send our host
    // name, and can't send JSON without a permission this server never gives.
    if (!LOCAL_HOST.test(request.headers.host ?? '')) return { status: 403 };
    const route = `${request.method} ${request.url}`;
    if (route === 'GET /') return { status: 200, html: page };
    if (route === 'GET /api/state') return { status: 200 };
    if (route !== 'POST /api/say' && route !== 'POST /api/reset') return { status: 404 };
    if (!request.headers['content-type']?.startsWith('application/json')) return { status: 415 };

    const text = textOf(await bodyOf(request));
    if (route === 'POST /api/reset') reset();
    else if (text === '') return { status: 400 };
    else await say(text);
    return { status: 200 };
  }

  return createServer((request, response) => {
    handle(request)
      .catch(() => ({ status: 400, html: undefined }))
      .then(({ status, html }) => {
        response.writeHead(status, {
          'content-type': `${html === undefined ? 'application/json' : 'text/html'}; charset=utf-8`,
        });
        response.end(html ?? JSON.stringify(status === 200 ? state : { error: status }));
      });
  });
}

async function bodyOf(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error('message too long');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function textOf(body: string): string {
  const { text } = JSON.parse(body) as { text?: unknown };
  return typeof text === 'string' ? text.trim() : '';
}
