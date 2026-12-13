// Step 2: Haiku reads one shop message. It only copies out what the shop wrote; nothing is checked here.
import Anthropic from '@anthropic-ai/sdk';
import type { ReadMessage } from './to-order.js';

const INSTRUCTIONS = `You read delivery requests that Vietnamese shops send by chat.
Copy out the pickup address (from), the delivery address (to), the weight in grams
and the parcel size in centimetres (length, width, height, in the order written).
Write place names in full, with correct accents: "q1 sài gòn" is district "Quận 1", province "Hồ Chí Minh".
Keep old addresses as they are written. Do not convert them to the new provinces or wards.
Use null for anything the shop did not write. Never fill it in yourself.
The text may be a chat about one order. Copy only what the Shop wrote; the Assistant's lines show what an answer is about.
A later line from the Shop completes or corrects the earlier ones.
When the Shop agrees with a place the Assistant suggests, use that place.`;

const text = { type: ['string', 'null'] };
const address = {
  type: 'object',
  properties: { ward: text, district: text, province: text },
  required: ['ward', 'district', 'province'],
  additionalProperties: false,
};
const number = { type: ['number', 'null'] };
/** The shape Haiku's answer must have: ReadMessage in to-order.ts. */
const ANSWER = {
  type: 'object',
  properties: {
    from: address,
    to: address,
    weight_g: number,
    length_cm: number,
    width_cm: number,
    height_cm: number,
  },
  required: ['from', 'to', 'weight_g', 'length_cm', 'width_cm', 'height_cm'],
  additionalProperties: false,
};

export async function readMessage(
  message: string,
  _places: string[],
  client: Anthropic = new Anthropic(),
): Promise<ReadMessage> {
  const reply = await client.messages.create({
    model: 'claude-haiku-5-5',
    max_tokens: 16000,
    system: INSTRUCTIONS,
    messages: [{ role: 'user', content: message }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER } },
  });
  if (reply.stop_reason !== 'end_turn') throw new Error(`Haiku stopped early: ${reply.stop_reason}`);
  const json = reply.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
  return JSON.parse(json) as ReadMessage;
}
