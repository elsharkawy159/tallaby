# AI product photos (F-81) and automatic model choice (F-186): cost study

Status: **study, 2026-12-28. Nothing built; waits for the owner.** Prices were read from the providers' pages that day. No image was generated, so quality is not tested. EGP at 53.9 a dollar (the rate of the 2026-12-23 switch).

## 1. What one photo costs

Points follow the F-136 rule (1 point covers $0.003 of cost). A bought point sells at EGP 0.50.

| Job | Option | Cost each | EGP | Points | Bought points, EGP |
|---|---|---:|---:|---:|---:|
| Remove background | Our own copy of BiRefNet (MIT licence), in the browser or on our server | $0 per call | 0 | 0-1 | 0-0.50 |
| Remove background | Bria on fal.ai | $0.018 | 0.97 | 6 | 3.00 |
| Remove background | Photoroom (monthly plan) | $0.02 | 1.08 | 7 | 3.50 |
| Edit or new scene, 1K | FLUX 3.1 Image Fast | $0.015 | 0.81 | 5 | 2.50 |
| Edit or new scene, 1K | FLUX 3.1 Image Quality | $0.03 | 1.62 | 10 | 5.00 |
| Edit or new scene, 1K | `gemini-3.1-flash-lite-image` | ~$0.034 | 1.83 | 12 | 6.00 |
| Edit or new scene, 1K | `gemini-nano-banana-3` (the only Gemini one with transparent output) | ~$0.036 | 1.93 | 12 | 6.00 |
| Edit or new scene, 1K | `gemini-3.1-flash-image` | ~$0.068 | 3.65 | 23 | 11.50 |
| Edit or new scene, 1K | `gemini-3-pro-image` | ~$0.136 | 7.31 | 46 | 23.00 |
| Edit or new scene, 1K | `gpt-image-2.5` medium | $0.013 + the input photo (size in tokens not found) | - | measure | - |

- Gemini rows assume 1,120 tokens for the input photo; the provider's figure for ordinary edits was not found. It moves the cost by under $0.002.
- FLUX has a 25% discount until 2026-12-31; the table uses the full price.
- remove.bg now redirects to Canva's pricing, so it was left out.
- `gemini-2.5-flash-image` shuts down 2027-03-15. Don't start on it.
- Not counted: photo storage, server time, retries the seller asks for.

## 2. Per month

| Photos a month | Own background removal | FLUX Fast | Gemini lite image |
|---|---:|---:|---:|
| 2,000 (100 sellers x 20) | $0 per call | $30 | $68 |
| 20,000 (1,000 sellers x 20) | $0 per call | $300 (EGP 16,170) | $679 (EGP 36,600) |

The most a seller's free weekly points can cost us does not change, because points are priced by cost: Free 30 a week = $0.09, Basic 150 = $0.45, Pro 500 = $1.50. Photos would make more sellers use all of them. At 12 points, Free covers 2 photos a week, Basic 12, Pro 41.

## 3. Recommendation for photos

1. **"Clean photo" (first).** Cut the product out, then code (`sharp`) adds a white background, centres it, makes it square and evens the light. The product's pixels are never redrawn, so colour, label and shape stay true, and the original resolution is kept. 1 point, or free.
2. **"New background" (second).** An image model draws only the empty scene; code puts the real cut-out product on top. 5-12 points, by the model that wins the test.
3. **Not offered: product photos from text alone.** A shopper would order something that doesn't exist (AI-D8). A free-form edit that redraws the product has the same risk in a smaller form.

Rules: the original is always kept, the seller sees before/after and confirms, a failed result is refunded, daily cap and `checkDailySpend` apply. This changes the 2026-12-13 decision "no image generation", which was for the website agent.

Needed in code first: `packages/ai` has no image call, and `MODEL_PRICES` has no price for image output ($30 per 1M), so an image would be logged far too cheap.

Test before building: 30 real seller photos (clothes, glass, jewellery, Arabic labels, dark and busy backgrounds) through BiRefNet, Bria, FLUX Fast, Gemini lite and GPT Image 2.5. Under $5 in calls at the prices above.

## 4. Automatic model choice

**Today:** one switch in Admin sets the model for every feature. A `fast` tier with backups, and a `smart` tier used only for "Try with the stronger AI".

**Proposal: code picks by task, not another AI.** Each feature already sends its name, so a table in `packages/ai/src/models.ts` is enough. Asking a model to choose adds a call and a wait to every request, to answer a question the code can answer.

| Task | First choice | Why |
|---|---|---|
| Live chat, website edits | Gemini 3.1 Flash-Lite | Fastest measured (1.8 s against 2.4 s) |
| Product autofill, one product | Gemini 3.1 Flash-Lite | 4.2 s against 7.4 s; the seller is waiting |
| Many products from a file, translation | Claude Haiku 5.5, after an Arabic test | Cheaper per token; nobody waits on one row |
| Reading photos and PDFs | Gemini 3.1 Flash-Lite | Measured there; not measured on Claude |
| Code that failed the checks | Stronger model, only on the seller's click | Already built |
| Photos | The image table above | New |

"Auto" becomes a fourth choice in Admin and the default. The three existing choices stay as a manual override. Moving up to a stronger model happens only when code sees a failed check, never on a guess.

**Size of the saving:** small. Haiku cost 29% less on the autofill and 13% less on a website edit (docs/ai.md section 6). An autofill is $0.002, so 10,000 of them save about $6. The gain is quality per task and not paying Sonnet prices ($0.029 to $0.037 a call) for simple work.

## 5. Two fixes due before 2027-01-01

`gemini-3.6-flash` doubles that day ($1.50 in, $7.50 out per 1M).

1. **Backup order.** When both Flash-Lite models fail, the chain tries `gemini-3.6-flash` before Claude Haiku, which will be 15x cheaper per token. Swap them.
2. **`site_edit_smart` price.** Its 12 points were set on a $0.0345 worst case. That becomes $0.069, which needs 23 points under our rule. It matters only if `AI_MODEL_SMART` is `gemini-3.6-flash` in production (not checked).

## 6. Order of work

1. The two fixes in section 5.
2. The 30-photo test.
3. "Clean photo".
4. "Auto" in Admin, after an Arabic test of Haiku on bulk copy.
5. "New background".

Sources: [Gemini](https://aistudio.google.com/docs/pricing), [OpenAI](https://developers.openai.com/api/docs/pricing), [FLUX](https://bfl.ai/pricing), [Photoroom](https://www.photoroom.com/api/pricing), [Bria on fal.ai](https://fal.ai/models/fal-ai/bria/background/remove), [BiRefNet](https://huggingface.co/onnx-community/BiRefNet-ONNX/tree/main).
