/**
 * The thread one conversion runs in, started by `worker-client.server.ts`. It
 * gets the page, answers once and ends. No environment, no other message.
 */
import { parentPort, workerData } from "node:worker_threads";
import { convertHtmlPage } from "./convert.server";
import type { ConvertHtmlOptions } from "./types";

const { html, options } = workerData as { html: string; options: ConvertHtmlOptions };

void convertHtmlPage(html, options).then((result) => parentPort?.postMessage(result));
