import net from "node:net";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { oneQueryPerConnection } from "./one-query-per-connection";

const message = (type: string, body = Buffer.alloc(0)) => {
  const head = Buffer.alloc(5);
  head.write(type, 0, "latin1");
  head.writeUInt32BE(body.length + 4, 1);
  return Buffer.concat([head, body]);
};
const text = (value: string) => Buffer.from(`${value}\0`);

/**
 * Speaks just enough of the Postgres protocol to answer every query after a
 * short wait, and records what each connection was asked while it still owed an answer.
 */
async function startFakeServer() {
  const connections: string[][] = [];
  let mostUnanswered = 0;

  const server = net.createServer((socket) => {
    const statements: string[] = [];
    const parsed: string[] = [];
    connections.push(statements);
    let unanswered = 0;
    let inTransaction = false;
    let started = false;
    let rest = Buffer.alloc(0);
    let answers = Promise.resolve();

    const answer = (...parts: Buffer[]) => {
      answers = answers.then(async () => {
        await new Promise((resolve) => setTimeout(resolve, 2));
        if (!socket.destroyed) socket.write(Buffer.concat(parts));
      });
    };
    const finish = (statement: string, ...before: Buffer[]) => {
      if (statement.startsWith("begin")) inTransaction = true;
      if (statement === "commit" || statement === "rollback") inTransaction = false;
      const tag = statement.startsWith("begin") ? "BEGIN" : statement.toUpperCase().split(" ")[0]!;
      answer(...before, message("C", text(tag)), message("Z", Buffer.from(inTransaction ? "T" : "I")));
      answers = answers.then(() => {
        unanswered -= 1;
      });
    };
    const receive = (statement: string) => {
      statements.push(statement);
      unanswered += 1;
      mostUnanswered = Math.max(mostUnanswered, unanswered);
    };

    socket.on("error", () => {});
    socket.on("data", (chunk: Buffer) => {
      rest = Buffer.concat([rest, chunk]);
      for (;;) {
        if (!started) {
          if (rest.length < 4 || rest.length < rest.readUInt32BE(0)) return;
          rest = rest.subarray(rest.readUInt32BE(0));
          started = true;
          answer(message("R", Buffer.alloc(4)), message("Z", Buffer.from("I")));
          continue;
        }
        if (rest.length < 5 || rest.length < rest.readUInt32BE(1) + 1) return;
        const type = String.fromCharCode(rest[0]!);
        const body = rest.subarray(5, rest.readUInt32BE(1) + 1);
        rest = rest.subarray(rest.readUInt32BE(1) + 1);
        if (type === "Q") {
          const statement = body.toString("utf8", 0, body.length - 1).trim();
          receive(statement);
          finish(statement);
        } else if (type === "P") {
          const statement = body.toString("utf8", 1, body.indexOf(0, 1));
          parsed.push(statement);
          receive(statement);
        } else if (type === "D") {
          // ParseComplete, one int4 parameter, no columns.
          answer(message("1"), message("t", Buffer.from([0, 1, 0, 0, 0, 23])), message("n"));
        } else if (type === "S") {
          finish(parsed.shift()!, message("2"));
        }
      }
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    port: (server.address() as net.AddressInfo).port,
    connections,
    mostUnanswered: () => mostUnanswered,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

describe("one query per connection", () => {
  let server: Awaited<ReturnType<typeof startFakeServer>>;
  let client: postgres.Sql;

  const open = () =>
    postgres(`postgres://test@127.0.0.1:${server.port}/test`, { max: 2, prepare: false, fetch_types: false, onnotice: () => {} });

  beforeEach(async () => {
    server = await startFakeServer();
  });
  afterEach(async () => {
    await client.end({ timeout: 1 });
    await server.close();
  });

  it("is needed: the library alone sends a second query before the first is answered", async () => {
    client = open();
    await Promise.all(Array.from({ length: 12 }, () => client.unsafe("select 1")));
    // If this fails after an upgrade, the library no longer does it and the wrapper can go.
    expect(server.mostUnanswered()).toBeGreaterThan(1);
  });

  it("waits for each answer when there is more work than connections", async () => {
    client = oneQueryPerConnection(open());
    const work = Array.from({ length: 30 }, (_, i) =>
      i % 3 === 0
        ? client.unsafe("select 1")
        : i % 3 === 1
          ? client.unsafe("select $1::int", [i])
          : client.begin((tx) => tx.unsafe("select 1")),
    );
    await expect(Promise.all(work)).resolves.toHaveLength(30);
    expect(server.connections).toHaveLength(2);
    expect(server.mostUnanswered()).toBe(1);
  });

  it("keeps a transaction's statements together on one connection", async () => {
    client = oneQueryPerConnection(open());
    await Promise.all([
      ...Array.from({ length: 8 }, (_, i) =>
        client.begin(async (tx) => {
          await tx.unsafe(`select 'a${i}'`);
          await tx.unsafe(`select 'b${i}'`);
        }),
      ),
      ...Array.from({ length: 8 }, () => client.unsafe("select 1")),
    ]);
    const all = server.connections.map((statements) => statements.join("; ")).join("; ");
    for (let i = 0; i < 8; i++) expect(all).toContain(`begin; select 'a${i}'; select 'b${i}'; commit`);
  });

  it("covers the queries Drizzle sends, with and without values", async () => {
    client = oneQueryPerConnection(open());
    const db = drizzle(client);
    await Promise.all(
      Array.from({ length: 12 }, (_, i) => (i % 2 ? db.execute(sql`select 1`) : db.execute(sql`select ${i}::int`))),
    );
    await db.transaction((tx) => tx.execute(sql`select 1`));
    expect(server.mostUnanswered()).toBe(1);
  });

  it("still accepts the options in place of the values", async () => {
    client = oneQueryPerConnection(open());
    await client.unsafe("select 1", { prepare: false } as never);
    expect(server.connections.flat()).toEqual(["select 1"]);
  });
});
