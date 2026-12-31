/** What one import request may hold: a server action refuses more than 1 MB, and small steps keep the counter moving. */
/** Few, because each request also copies its rows' photos. */
const BATCH_MAX_ROWS = 10;
const BATCH_MAX_BYTES = 400_000;

/** The largest file the import reads: it travels in one request too. */
export const IMPORT_FILE_MAX_BYTES = 1_000_000;

/** The rows as requests, in order. A row larger than the limit goes on its own. */
export function importBatches<T>(rows: readonly T[], maxRows = BATCH_MAX_ROWS, maxBytes = BATCH_MAX_BYTES): T[][] {
  const encoder = new TextEncoder();
  const batches: T[][] = [];
  let bytes = 0;
  for (const row of rows) {
    const size = encoder.encode(JSON.stringify(row)).length;
    const last = batches.at(-1);
    if (last && last.length < maxRows && bytes + size <= maxBytes) {
      last.push(row);
      bytes += size;
    } else {
      batches.push([row]);
      bytes = size;
    }
  }
  return batches;
}
