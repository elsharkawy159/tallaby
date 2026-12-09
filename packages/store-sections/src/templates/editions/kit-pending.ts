/**
 * Edition-ready looks that still REQUIRE slots outside the niche content kit
 * (F-139e, `kit.ts`), each with those slots, as `kit.test.ts` computes them.
 * Generated on 2026-12-09; it only shrinks: converting a look to the kit
 * (F-139e2…) removes its entry, and the test fails while a listed look
 * already conforms or its list is stale. Never add a look here.
 */
export const KIT_PENDING_LOOKS: Readonly<Record<string, readonly string[]>> = {
};
