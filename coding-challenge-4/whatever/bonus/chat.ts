import type { DataSet, IsoDate } from '../src/types.js';
import type { ReadMessage } from './to-order.js';

export interface Chat {
  /** Takes what the shop typed and returns the reply. */
  say(text: string): Promise<string>;
}

export function createChat(
  _data: DataSet,
  _created_at: IsoDate,
  _read: (conversation: string) => Promise<ReadMessage>,
): Chat {
  return {
    say: async () => {
      throw new Error('not implemented');
    },
  };
}
