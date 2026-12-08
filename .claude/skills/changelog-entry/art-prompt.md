# Changelog illustration prompt (Codex image generation)

Fill `{FEATURE}` with one plain English sentence about the object to draw (what the feature is, as a thing, never a screen of text). Keep everything else word for word, so every card looks the same.

```
Use your image generation tool to create ONE square image, 1024x1024, then save it as a PNG at {OUT_PATH} (create the folder if needed; overwrite if it exists). Do nothing else in the repo.

Subject: {FEATURE}

Style (fixed, do not vary):
- A single, centred object illustration in soft, rounded 3D clay style, slightly isometric, like a premium app icon scene.
- Palette only: deep teal #145163, teal #1f6f86, light teal #d9ecf0, warm amber #fdad28, soft cream #fff6e5, white. No other hues.
- Plain pure white background (#ffffff), no scene, no floor line, only a soft teal-tinted contact shadow under the object.
- Generous empty margin: the object fills about 70% of the frame.
- No text, letters, numbers, logos, brand marks, UI screenshots, people, hands, faces or flags.
- Clean, calm, friendly; matte surfaces, soft studio light from the top-left.
```

Examples of `{FEATURE}`:
- "A chat bubble with a small parcel and a check mark, for automatic WhatsApp order messages."
- "A gift box tied with a ribbon next to two smaller boxes, for product bundles."
- "A tape measure looped around a folded shirt, for size charts."
