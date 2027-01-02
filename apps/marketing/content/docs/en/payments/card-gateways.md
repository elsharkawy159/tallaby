---
title: Card payment gateways
description: Connect your own payment gateway account, such as Paymob, Kashier or PayTabs, so card payments go straight to you.
order: 30
updated: 2026-12-31
keywords: [فيزا, ماستركارد, بوابة دفع, visa, mastercard, credit card, payment gateway]
sources:
  - packages/lib/src/payments/store-gateways.lib.ts
  - packages/lib/src/payments/hosted-gateways.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/payments/gateways.client.tsx
---

If you have an account with Paymob, Kashier, EasyKash, XPay, PayTabs, Fawaterak, MyFatoorah or OPay, connect it to your Tallaby store so customers pay by card and the money goes to your account there. No account? Use [Tallaby Pay](/payments/tallaby-pay).

## Connect Paymob or Kashier

1. Open **Apps**, choose the payments category, then open **Paymob** or **Kashier**.
2. Open its **Settings** and press **Connect**.
3. Copy the keys from the gateway's dashboard and paste them. The page tells you where to find each one.
4. Choose **Live** or **Test mode** to match your keys.
5. Press **Check keys and connect**.

## Connect EasyKash

1. Ask EasyKash support to turn on Direct Payment.
2. In Tallaby, open **Apps › EasyKash › Settings**, press **Connect** and copy **Your Callback URL**.
3. In EasyKash, open Settings › Integration Settings, paste the link, choose the payment options, then save.
4. Choose to pay the fees yourself. If they're added on the buyer, paid orders won't be confirmed automatically.
5. Copy the API Key and HMAC Secret Key into Tallaby and connect.

## Connect another gateway

Open **Apps**, choose the gateway, open its **Settings** and press **Connect**. Then paste its keys:

| Gateway | What you need |
| --- | --- |
| XPay | The Secret key. It tells us if it's live or test |
| PayTabs | The Profile ID, the Server Key and the country of your account |
| Fawaterak | The API key and the Vendor Key |
| MyFatoorah | The API key and the webhook's secret key, from an Egyptian account |
| OPay | The Merchant ID, the Public key and the Secret key |

- **Fawaterak:** pay the fees yourself. If they're added on the buyer, paid orders won't be confirmed automatically.
- **MyFatoorah:** turn on the webhook and its secure key in your account first.

## After connecting

The status may stay **Waiting for first payment** until the first one arrives. Try a small real order.

The connected gateway also shows under **Store settings › Payment methods**, where you can update its keys or disconnect it.

## Good to know

- Only one gateway can be on at a time, and Tallaby Pay counts as one.
- Paymob, EasyKash, Fawaterak, MyFatoorah and OPay are for stores in Egyptian pounds. Kashier, XPay and PayTabs work in other currencies too, if your account has them.
- Fees and refunds are handled in the gateway's dashboard.

## What next

- [Payment methods](/payments/payment-methods)
- [Cancellations and returns](/orders/returns-and-cancellations)
