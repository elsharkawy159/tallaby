import { SignupPixelData } from "../_components/signup-pixel.data";

export type NewSellerParams = Promise<Record<string, string | string[] | undefined>>;

/** A new seller who came from talent.tallaby.com lands here from signup (?welcome=1&signup=…), not on home. */
export async function NewSeller({ searchParams }: { searchParams: NewSellerParams }) {
  const { welcome, signup } = await searchParams;
  return welcome === "1" && signup ? <SignupPixelData signup={signup} /> : null;
}
