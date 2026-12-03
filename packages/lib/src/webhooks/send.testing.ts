/**
 * Test-only receiver: stands in for DNS and node:https, so webhook tests make
 * no network call. Never imported by app code.
 */
import { EventEmitter } from "node:events";
import type { ClientRequest, IncomingMessage } from "node:http";
import type { RequestOptions } from "node:https";
import type { WebhookTransport } from "./send.server";

export type ReceivedRequest = {
  options: RequestOptions;
  headers: Record<string, string>;
  body: string;
  /** The address the connection would really go to. */
  connectedTo: string;
};

export function fakeReceiver(initial: { status?: number; body?: string; addresses?: { address: string; family: number }[] } = {}) {
  const receiver = {
    /** The answer's status; "hang" never answers; an error code fails the connection. */
    status: (initial.status ?? 200) as number | "hang" | `E${string}` | `CERT_${string}`,
    body: initial.body ?? "ok",
    /** Answers headers and a first chunk, then stalls. */
    stallBody: false,
    /** What DNS says now; each lookup is counted. */
    addresses: initial.addresses ?? [{ address: "93.184.215.14", family: 4 }],
    lookups: 0,
    requests: [] as ReceivedRequest[],
    bytesSent: 0,
    transport: {} as WebhookTransport,
  };

  receiver.transport = {
    resolve: async () => {
      receiver.lookups += 1;
      return receiver.addresses;
    },
    request: (options, onResponse) => {
      const request = new EventEmitter() as EventEmitter & { destroyed: boolean; end: (data: Buffer) => void; destroy: () => void };
      request.destroyed = false;
      request.destroy = () => {
        request.destroyed = true;
      };
      request.end = (data) => {
        let connectedTo = "";
        const lookup = options.lookup as unknown as (host: string, o: object, cb: (e: null, address: string) => void) => void;
        lookup(String(options.hostname), {}, (_error, address) => {
          connectedTo = address;
        });
        receiver.requests.push({ options, headers: options.headers as Record<string, string>, body: data.toString("utf8"), connectedTo });
        setImmediate(() => {
          if (receiver.status === "hang") return;
          if (typeof receiver.status === "string") return request.emit("error", Object.assign(new Error("failed"), { code: receiver.status }));
          const response = new EventEmitter() as EventEmitter & { statusCode: number; headers: object };
          response.statusCode = receiver.status;
          response.headers = {};
          onResponse(response as unknown as IncomingMessage);
          for (let i = 0; i < receiver.body.length && !request.destroyed; i += 256) {
            const chunk = Buffer.from(receiver.body.slice(i, i + 256));
            receiver.bytesSent += chunk.byteLength;
            response.emit("data", chunk);
          }
          if (!receiver.stallBody && !request.destroyed) response.emit("end");
        });
      };
      return request as unknown as ClientRequest;
    },
  };
  return receiver;
}
