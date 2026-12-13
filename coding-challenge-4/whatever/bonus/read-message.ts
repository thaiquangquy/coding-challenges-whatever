import Anthropic from '@anthropic-ai/sdk';
import type { ReadMessage } from './to-order.js';

export async function readMessage(
  _message: string,
  _client: Anthropic = new Anthropic(),
): Promise<ReadMessage> {
  throw new Error('not implemented');
}
