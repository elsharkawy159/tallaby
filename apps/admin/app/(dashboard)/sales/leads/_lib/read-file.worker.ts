/** Reads a chosen file away from the page, which stays usable. Nothing leaves the browser here. */
import { readSheets } from "./read-sheet.lib";

const scope = self as unknown as { onmessage: (event: MessageEvent<{ name: string; bytes: ArrayBuffer }>) => void; postMessage: (answer: unknown) => void };
scope.onmessage = ({ data }) => scope.postMessage(readSheets(data.name, new Uint8Array(data.bytes)));
