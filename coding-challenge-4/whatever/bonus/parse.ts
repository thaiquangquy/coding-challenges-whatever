import type { ReadMessage } from './to-order.js';

/** What the command prints and its exit code. */
export interface Outcome {
  code: 0 | 1 | 2;
  stdout: string;
  stderr: string;
}

export async function parse(
  _args: string[],
  _read: (message: string) => Promise<ReadMessage>,
): Promise<Outcome> {
  throw new Error('not implemented');
}
