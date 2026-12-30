import { themeDemoFrame } from "@workspace/lib/store-sites/theme-demo/server";

/** The address a theme's live demo is framed at (`themeDemoSrc`, F-122j). Only a frame on this host gets through. */
export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  return themeDemoFrame(request, (await params).key);
}
