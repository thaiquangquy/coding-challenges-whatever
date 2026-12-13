# Reading messy Vietnamese addresses with a small language model

**Status:** built and measured once, on 50 made-up messages.

## Abstract

Vietnamese shops send delivery requests as chat messages: no accents, spelling mistakes, teencode, and
old or new addresses since the 2025 province merger. Our quote engine needs a strict order with exact names.
We connect the two with a small language model, Claude Haiku 5.5. The model reads the message and says which
known place it most likely means. Ordinary code then checks that place against the data, and the shop confirms
the order before it gets a price. The model never decides a price, a date or a valid address. We describe the
method, and an experiment on 50 labelled messages that compares four versions: no AI, the model alone, the
model with a list of valid places, and the same with longer instructions. The right result goes from 29 of 50
messages without AI to 46 of 50 with the full system, which gave no wrong order without a warning. The list of places
helped most. The longer instructions hardly changed the number of right results, but they removed two wrong weights.

## 1. The problem

**Input:** one or more chat messages from a shop.
**Output:** an order the engine accepts, or a question for the shop.

```text
2 ký từ hàn bạc hoàng kím hà lội giao thạch than hải châo đà nẳng
```

```json
{
  "weight_g": 2000,
  "from": { "ward": "Hàng Bạc", "district": "Hoàn Kiếm", "province": "Hà Nội" },
  "to": { "ward": "Thạch Thang", "district": "Hải Châu", "province": "Đà Nẵng" }
}
```

Three things make this hard:

1. **One message has many kinds of errors.** The example has missing letters (`hàn` for Hàng), a local accent
   (`lội` for Nội) and wrong accents (`nẳng` for Nẵng).
2. **A small change can be another real place.** Tân Quy and Tân Quý are both wards of Ho Chi Minh City, so
   correcting a name can also break it.
3. **A wrong answer costs more than a question.** A question costs the shop one reply. A wrong address gives a
   wrong price and sends the parcel to the wrong place.

So the goal is not only to be right often. It is to **be right, or ask**.

## 2. Why use a language model

| Approach | Good at | Fails when |
| --- | --- | --- |
| Fixed patterns | Weights such as `1.5kg`, known short forms | The wording is new |
| Letter distance (Levenshtein [1]) | One or two wrong letters | The word is far from the name, or a landmark is used |
| Language model | Meaning, word order, slang, several errors at once | It can make things up, and does not know our data |

The last cell is the main design problem. The method below uses the model for its strength, and keeps every
decision that must be exact in ordinary code.

## 3. Method

```text
chat message
   │
   ▼
1. READ      Haiku      message + list of valid places  ->  fixed JSON fields
   ▼
2. CHECK     code       is each place in mapping.csv?
   ▼
3. DECIDE    code       sure / "did you mean...?" / ask
   ▼
4. CONFIRM   the shop   "ok", or a correction (back to step 1)
   ▼
5. PRICE     engine     lane, fee, fuel, pickup day, promised date
```

### 3.1 Read

Haiku gets the instructions, the valid places for the order date and the conversation. It must answer in a fixed
JSON shape (structured output), so the answer always has the same fields. For each address it returns:

| Field | Meaning | Why we need it |
| --- | --- | --- |
| `written` | The shop's exact words for the ward | Shows when the model changed a name |
| `ward`, `district`, `province` | The names in full, with accents | Can be looked up in the data |
| `places` | The valid places it may mean: none, one or several | Lets the model say that it is not sure |

It also returns the weight and the size, or `null` when the shop did not write them.

**The list of places matters.** In an early version Haiku did not see it. Given the example above, it corrected
`hà lội` to Hà Nội, but left "Hàn Bạc" as it was, because nothing told it that Hàng Bạc was a valid ward. The model
knew Vietnamese but not our data. Giving a model the facts it needs inside the prompt is the idea behind
retrieval-augmented generation [2]. Our list is short enough to send whole.

### 3.2 Check and decide

| What the code finds | Result |
| --- | --- |
| The shop's own words are the name of one valid place, with or without accents | **Sure** |
| The model corrected the name, or chose one place | **Suggest:** "Em hiểu ... là ..., đúng không ạ?" |
| Several places fit | **Ask** which one |
| The shop wrote only a district or a province | **Ask** for the ward, even if the model chose one |
| The model found nothing, but a name looks alike | **Suggest** it (letter distance, as a backup) |
| Nothing fits | **Ask** the shop to check the address |

Two algorithms are used here:

- **Accent folding** removes the accents, so `hang bac` is Hàng Bạc. A *wrong* accent does not count as the same
  name, because it may be another place.
- **Levenshtein distance** counts the letters to add, drop or change. Names under 9 letters may differ by one, longer
  ones by two. Names with a number never match this way, so Quận 4 can not become Quận 1.

### 3.3 Confirm

The chat repeats the whole order and waits for a yes. Nothing is priced before that, because a quote also takes
room in the hub.

### 3.4 What stops a made-up answer

| The model makes up | Caught by |
| --- | --- |
| A place that does not exist | The code: it is not in the data |
| A different real place | Usually the "Em hiểu ..." question, then the shop |
| A weight or a size | **Only the shop**, in the last confirmation |
| A price or a date | Not possible: the engine calculates them |

## 4. Experiment

**Question:** what does each part add, and do longer instructions help or hurt?

| Version | Reads the message | Sees valid places | Instructions |
| --- | --- | --- | --- |
| A | Code: name search, letter distance, fixed words | Yes | None |
| B | Haiku | No | 285 words |
| C | Haiku | Yes | 406 words, with 22 places |
| D (in use) | Haiku | Yes | 680 words, with tips on teencode, Telex, accents and weights |

Each version differs from the one before it by one part, and all four use the same code for steps 2 and 3.

**Messages.** There are 50 made-up messages in [`bonus/messages.json`](../../bonus/messages.json), each with the right answer:

- **First set, 33 messages:** clean, no accents, short forms, new addresses and missing details. They were
  written before the tips in version D.
- **Messy set, 17 messages:** most have several kinds of errors. They also hold traps, such as a real ward that is not
  in our data.

**Grades.** Each result gets one grade:

| Grade | Meaning | Cost |
| --- | --- | --- |
| right | The correct order, or the correct question | None |
| suggested | The correct order, after "did you mean ...?" | None: the shop confirms anyway |
| asked | A question that was not needed, or the wrong question | One reply |
| wrong suggestion | "Did you mean" the wrong place | The shop is warned |
| **wrong** | A wrong order without a warning | **The worst: only the last confirmation can catch it** |

We look at two numbers: **success** (right + suggested) and **wrong**.

**How we will decide.** The tips stay only if D has more successes than C and no more wrong orders. Otherwise we use
the shorter instructions.

## 5. Results

| Version | Messages | Right | Suggested | Asked | Wrong suggestion | Wrong | Success |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A. No AI | First (33) | 23 | 1 | 8 | 1 | 0 | 24/33 |
| | Messy (17) | 3 | 2 | 9 | 1 | 2 | 5/17 |
| B. Haiku | First (33) | 21 | 2 | 8 | 1 | 1 | 23/33 |
| | Messy (17) | 6 | 4 | 7 | 0 | 0 | 10/17 |
| C. Haiku + places | First (33) | 25 | 5 | 1 | 0 | 2 | 30/33 |
| | Messy (17) | 7 | 8 | 2 | 0 | 0 | 15/17 |
| D. Haiku + places + tips | First (33) | 24 | 6 | 3 | 0 | 0 | 30/33 |
| | Messy (17) | 6 | 10 | 1 | 0 | 0 | 16/17 |

| All 50 messages | A | B | C | D |
| --- | ---: | ---: | ---: | ---: |
| **Success** | 29 | 33 | 45 | **46** |
| **Wrong, without a warning** | 2 | 1 | 2 | **0** |

### 5.1 The list of places helped most

Haiku alone (B) is only a little better than no AI (A): 33 against 29. With the list of places (C) it reaches 45. Without
the list, Haiku often found the ward but did not put it in the `ward` field, or did not see that a name such as
"Sài Gòn" can be a ward.

### 5.2 The longer instructions removed wrong weights

C and D are almost equal in success: 45 and 46. D was right on four messages where C was not, and C on three where D was
not, so this gap may be luck. The difference is in the **wrong** orders:

| The shop wrote | Right | B | C | D |
| --- | ---: | ---: | ---: | ---: |
| `hàng 5 cân` | 5,000 g | 2,500 g | 2,500 g | 5,000 g |
| `7 lạng` | 700 g | 350 g | 350 g | 700 g |

Versions B and C read half of the real weight. That is what the Chinese units of the same name would give (a *jin* is 500 g and a
*liang* 50 g), which is a likely cause, though we did not test it. In Vietnam they are 1,000 g and 100 g. The code can not notice
this, because 2,500 g is a possible weight. One line in the tips, `"2 cân" 2000, "3 lạng" 300`, states the right units.

By the rule in section 4, **we keep the tips**: one more success, and two fewer wrong orders.

### 5.3 What version D still gets wrong

All four failures are questions that were not needed, or not complete. None is a wrong order.

| Message | What happened |
| --- | --- |
| "p. Hội An đà nẵng -> p. Hoàn Kiếm hà nội" | Took the new ward Hoàn Kiếm for the old district of the same name |
| "phường Bình Phước Đồng Nai giao đặc khu Phú Quốc An Giang" | Missed both new wards. They share a name with an old province and an old district |
| "từ quận 1 sài gòn ra Hàng Bạc..." | Asked for the pickup ward, which is right, but also asked to confirm Hàng Bạc, which was written correctly |
| "từ tân quý tân phú hcm ra hàng đào..." | The same: an extra question about Hàng Đào |

So the weak spot is not slang or spelling. It is **new wards that took the name of an old district or province**.

### 5.4 What version A shows

Name search is good enough for tidy messages. It breaks in three ways:

- **Word order:** "Giao đến Bến Thành ... Lấy từ Quang Vinh" puts the delivery first, and it finds no pickup address.
- **Distance from the name:** Telex keys left in the text (`hafng ddaof`) are too many letters away.
- **False certainty:** Hàng Gai is a real ward that is not in our data. Version A took the next name it knew, Hoàn Kiếm,
  as the ward. It also took Tân Quý in Tân Phú district for Tân Quy in Quận 7, because it ignores accents. Both gave a
  wrong order without a warning, the most serious kind of error.

### 5.5 Run it again

```bash
npm run -s measure
```

It needs `ANTHROPIC_API_KEY` and makes 150 calls to Haiku. Every answer behind these tables is in
[`bonus/results.jsonl`](../../bonus/results.jsonl).

## 6. Limits

- **The messages are not from real shops.** The challenge bans client data. The same author (an AI assistant) wrote the
  messages, the labels and the instructions, so the scores may be too high. Messages from other people would be a better test.
- **The messy set was written after the tips,** so it may favour version D. The first set is the fairer one for C against D.
- **Version A was improved after seeing these messages,** which favours it a little.
- **50 messages is a small test, and it ran once.** 46/50 means a true rate somewhere between about 81% and 97% (95% interval).
  No wrong orders in 50 does not mean there will never be one. Haiku can also answer differently the next time.
- **Only single messages are measured,** not corrections over several messages.
- **The data has 12 old wards.** The whole country has thousands, too many to send each time. A search would first have to
  pick a short list.
- **The check on changed names trusts the model** to copy the shop's words into `written`. If it copies them wrongly, the
  "Em hiểu ..." question may not appear, and only the last confirmation is left.
- **Messages go to an outside service.** With real shops, phone numbers and names should be removed first.

## 7. Conclusion

The design gives each part the job it does best: **the model understands, the code checks, and the shop decides.** The engine
did not change, and the engine calculates every price. On this small test the full system got 46 of 50 messages right,
against 29 without AI, and its four failures were questions, not wrong orders.

Two lessons apply beyond this project. **Giving the model our data helped more than giving it more instructions.** And an
instruction is worth its length when it states a fact the model gets wrong, such as what a *cân* weighs.

## References

1. V. I. Levenshtein, "Binary codes capable of correcting deletions, insertions, and reversals", *Soviet Physics Doklady*, 1966.
2. P. Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", *NeurIPS*, 2020.

## Where to find it

| Part | File |
| --- | --- |
| Instructions and the call to Haiku | [`bonus/read-message.ts`](../../bonus/read-message.ts) |
| Looking up places | [`bonus/check-address.ts`](../../bonus/check-address.ts) |
| Letter distance and accent folding | [`bonus/close-name.ts`](../../bonus/close-name.ts) |
| Order, suggestion or question | [`bonus/to-order.ts`](../../bonus/to-order.ts) |
| Version A | [`bonus/rules-reader.ts`](../../bonus/rules-reader.ts) |
| Grades | [`bonus/measure.ts`](../../bonus/measure.ts) |
