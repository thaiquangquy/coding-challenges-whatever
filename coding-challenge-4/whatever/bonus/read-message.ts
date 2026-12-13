// Step 2: Haiku reads one shop message and says which known place each address means.
// Nothing is trusted here: to-order.ts checks every place, and the shop confirms it.
import Anthropic from '@anthropic-ai/sdk';
import type { ReadMessage } from './to-order.js';

const INSTRUCTIONS = `You read delivery requests that Vietnamese shops send by chat.
Copy out the pickup address (from), the delivery address (to), the weight in grams
and the parcel size in centimetres (length, width, height, in the order written).
Use null for anything the shop did not write. Never fill it in yourself.
The text may be a chat about one order. Copy only what the Shop wrote; the Assistant's lines show what an answer is about.
A later line from the Shop completes or corrects the earlier ones.
When the Shop agrees with a place the Assistant suggests, use that place, and its ward name as "written".

For each address:
- "written" is the shop's exact words for the ward, with their typing mistakes and without the district or province. If the shop gave a landmark, street or market instead of a ward, it is those words. It is null when the shop gave only a district or a province.
- "ward", "district" and "province" are the names in full, with correct accents: "q1 sài gòn" is district "Quận 1", province "Hồ Chí Minh". Keep old addresses as they are. Do not convert them to the new provinces or wards.
- "places" are the known places below that the shop most likely means, copied exactly. Think about how people mistype: missing, extra or swapped letters, wrong accents, Telex typing left in the text, words written as they sound in a local accent, abbreviations and teencode, and what you know about landmarks. The district and the province must fit too.
  Give one place when it is clearly the one meant, and several when more than one is likely.
  Give none when "written" is null, or when the shop means a real place that is not in the list, even if a listed name looks similar.

Known places:
`;

const text = { type: ['string', 'null'] };
const address = {
  type: 'object',
  properties: {
    written: text,
    ward: text,
    district: text,
    province: text,
    places: { type: 'array', items: { type: 'string' } },
  },
  required: ['written', 'ward', 'district', 'province', 'places'],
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
  places: string[],
  client: Anthropic = new Anthropic(),
): Promise<ReadMessage> {
  const reply = await client.messages.create({
    model: 'claude-haiku-5-5',
    max_tokens: 16000,
    system: INSTRUCTIONS + places.join('\n'),
    messages: [{ role: 'user', content: message }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER } },
  });
  if (reply.stop_reason !== 'end_turn') throw new Error(`Haiku stopped early: ${reply.stop_reason}`);
  const json = reply.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
  return JSON.parse(json) as ReadMessage;
}
