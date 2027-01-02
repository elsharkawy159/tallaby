import { logServerError } from "@workspace/db/log";
import { getServiceClient } from "@workspace/db/supabase/service";

/** The first 16 bytes and the size of a private file that was uploaded, or null when it isn't there. */
export async function readStoredStart(bucket: string, path: string): Promise<{ head: Uint8Array; size: number } | null> {
  try {
    const { data, error } = await getServiceClient().storage.from(bucket).createSignedUrl(path, 60);
    if (error || !data) return null;
    const response = await fetch(data.signedUrl, { headers: { Range: "bytes=0-15" }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok || !response.body) return null;
    // Only the first bytes, also when the whole file came back.
    const reader = response.body.getReader();
    const head: number[] = [];
    while (head.length < 16) {
      const { done, value } = await reader.read();
      if (done) break;
      head.push(...value.subarray(0, 16 - head.length));
    }
    await reader.cancel();
    const size = Number(/\/(\d+)$/.exec(response.headers.get("content-range") ?? "")?.[1] ?? response.headers.get("content-length") ?? 0);
    return { head: Uint8Array.from(head), size };
  } catch (error) {
    // The name only: the address in the message opens the file.
    logServerError("storage", "read file failed", { bucket }, new Error((error as Error)?.name ?? "unknown"));
    return null;
  }
}
