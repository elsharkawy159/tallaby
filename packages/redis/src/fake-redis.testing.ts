import { createServer, type Socket } from "node:net";
import type { AddressInfo } from "node:net";

/** A tiny Redis server for tests: it answers what `reply` returns, and stays silent for `null`. */
export async function startFakeRedis(reply: (command: string[]) => string | null) {
  const sockets = new Set<Socket>();
  const subscribers = new Set<Socket>();
  const commands: string[][] = [];
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => {});
    let buffer = "";
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      for (;;) {
        const parsed = parseCommand(buffer);
        if (!parsed) return;
        buffer = parsed.rest;
        const name = parsed.args[0]!.toLowerCase();
        if (name === "info") socket.write(bulk("redis_version:8.0.0\r\nloading:0\r\n"));
        else if (name === "client") socket.write("+OK\r\n");
        else if (name === "hello") socket.write("%1\r\n$5\r\nproto\r\n:3\r\n");
        else {
          commands.push(parsed.args);
          if (name === "subscribe") subscribers.add(socket);
          const answer = reply(parsed.args);
          if (answer !== null) socket.write(answer);
        }
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `redis://127.0.0.1:${(server.address() as AddressInfo).port}`,
    commands,
    /** Sends the same bytes to every connection that subscribed, as a message from another instance would arrive. */
    broadcast: (raw: string) => subscribers.forEach((socket) => socket.write(raw)),
    /** Connections ever made. */
    opened: () => sockets.size,
    stop: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

export const bulk = (value: string) => `$${Buffer.byteLength(value)}\r\n${value}\r\n`;

/** One RESP array of ASCII bulk strings, or null while it is incomplete. */
function parseCommand(buffer: string): { args: string[]; rest: string } | null {
  const head = /^\*(\d+)\r\n/.exec(buffer);
  if (!head) return null;
  let at = head[0].length;
  const args: string[] = [];
  for (let i = 0; i < Number(head[1]); i++) {
    const size = /^\$(\d+)\r\n/.exec(buffer.slice(at));
    if (!size) return null;
    at += size[0].length;
    const end = at + Number(size[1]);
    if (buffer.length < end + 2) return null;
    args.push(buffer.slice(at, end));
    at = end + 2;
  }
  return { args, rest: buffer.slice(at) };
}
