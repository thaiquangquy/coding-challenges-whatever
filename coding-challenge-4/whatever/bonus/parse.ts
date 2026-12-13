// Step 5: message -> Haiku reads -> code checks -> an order line for run.sh, or questions for the shop.
import { parseArgs } from 'node:util';
import { fromEpochDay, toEpochDay } from '../src/core/dates.js';
import { loadData } from '../src/data/load.js';
import { toOrder, type ReadMessage } from './to-order.js';

/** What the command prints and its exit code: 0 an order, 2 questions, 1 an error. */
export interface Outcome {
  code: 0 | 1 | 2;
  stdout: string;
  stderr: string;
}

const USAGE = 'Usage: npm run -s parse -- --date YYYY-MM-DD [--id chat-1] [--data ../data] "message"';

export async function parse(
  args: string[],
  read: (message: string) => Promise<ReadMessage>,
): Promise<Outcome> {
  try {
    const { message, date, id, dataDir } = readArgs(args);
    const data = loadData(dataDir);
    const result = toOrder(await read(message), id, date, data);
    if ('order' in result) return { code: 0, stdout: JSON.stringify(result.order), stderr: '' };
    // Questions go to stderr, so a pipe into run.sh carries only orders.
    return { code: 2, stdout: '', stderr: result.questions.join('\n') };
  } catch (error) {
    return { code: 1, stdout: '', stderr: error instanceof Error ? error.message : String(error) };
  }
}

function readArgs(args: string[]) {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        // Required: like the engine, the parser never asks what day it is today.
        date: { type: 'string' },
        id: { type: 'string', default: 'chat-1' },
        data: { type: 'string', default: '../data' },
      },
    });
  } catch (error) {
    throw new Error(`${(error as Error).message}\n${USAGE}`, { cause: error });
  }
  const { date, id, data } = parsed.values;
  const message = parsed.positionals.join(' ').trim();
  if (message === '' || date === undefined || !isRealDate(date)) throw new Error(USAGE);
  return { message, date, id, dataDir: data };
}

/** "2025-02-30" has the right shape but comes back from the day count as another date. */
const isRealDate = (date: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) && fromEpochDay(toEpochDay(date)) === date;
