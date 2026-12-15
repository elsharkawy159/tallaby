# Liquid library: payment and delivery (F-146, plan Task 6)

Mapping of the 11 tree designs in `packages/store-sections/src/designs/payment/` to kit sections and library
entries. Read with the spec (`docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1–5.2) and
`templates/kit/README.md`.

Counts: **11 designs → 2 new kit sections (`payment-methods`, `payment-info`) + `faq` → 4 entries → 7 dropped.**

## 1. Distinct structures found

Almost every tree typed the seller's terms as fact: providers (valU, Sympl, souhoola), "up to 24 months, no down
payment", rates per term, delivery days by governorate, fees, a 2 pm cut-off, branch addresses, "100% secure",
"refund in 3–7 days". Liquid exposes the checkout's real methods (`shop.payment_methods`: `type`, `name`, `image`,
`is_card`, `icon`), so methods come from there.

| Structure | Designs |
|---|---|
| The payment methods | pay-methods (cells), pay-secure (strip) |
| Numbered steps | pay-open-box |
| Questions | pay-faq |
| Provider × term tables / one product with terms | pay-installment-table, pay-installments |
| Delivery times, zones, fees, cut-off, pickup branches | pay-days, pay-zones, pay-promise, pay-pickup |
| An example receipt | pay-receipt |

## 2. Kit sections

### 2.1 `payment-methods` (new, `sections/payment-methods.ts`)

Draws `shop.payment_methods` only (logo or icon and name); no methods = nothing drawn. Block `note`
(`method` = a checkout key, `line`): the seller's line, shown only while the store offers that method.
Layouts `cells` | `strip`; `tone`, `align`, `eyebrow`, `heading`, `line`.

### 2.2 `payment-info` (new, `sections/payment-info.ts`)

Block `item` (`title`, `value`, `line`; labels say the seller writes the value). Layouts `steps` | `table` |
`figures`. `require`: `always` | `cod` (drawn only while the checkout offers cash on delivery). `note`, `button`,
`link`. `table` and `figures` have no entry: they are there for a seller's own zones and delivery days.

## 3. Mapping

| Design | Kit section | Entry id | Preset |
|---|---|---|---|
| pay-methods | payment-methods | `pay-methods` | `cells`; notes on cash on delivery, wallets, InstaPay that say only what the method is |
| pay-secure | payment-methods | `pay-secure` | `strip`, «طرق الدفع المتاحة» (no "100% secure") |
| pay-open-box | payment-info | `pay-open-box` | `steps`, `require: cod`: order → it arrives → pay on delivery; no "open before you pay" (a policy the store may not have) |
| pay-faq | faq | `pay-faq` | 3 questions answered with what every checkout does (methods and delivery cost show before confirming) |
| pay-installments | — | — | **dropped**: providers and terms typed as fact. |
| pay-installment-table | — | — | **dropped**: provider rates per term. |
| pay-zones | — | — | **dropped**: zones, days and fees (layout `table` stays). |
| pay-days | — | — | **dropped**: delivery days by governorate (layout `figures` stays). |
| pay-promise | — | — | **dropped**: a delivery cut-off promise. |
| pay-pickup | — | — | **dropped**: branch addresses and distances. |
| pay-receipt | — | — | **dropped**: a made-up receipt with typed amounts. |

## 4. Decisions and risks

1. The methods follow Store settings › Payment methods, like the footer row; renaming a method there changes it here.
2. `pay-faq` uses the `faq` kit section (FAQ category); it composes to the same file as the FAQ entries.
3. Card pictures not shot in this task.
