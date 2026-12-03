import { describe, expect, it } from "vitest";
import { checkWebhookUrl, parseWebhookUrl, postWebhook } from "./send.server";
import { fakeReceiver } from "./send.testing";

const URL_OK = "https://hooks.example.com/in?x=1";
const send = (receiver: ReturnType<typeof fakeReceiver>, url = URL_OK, timeoutMs = 200) =>
  postWebhook(url, { headers: { "content-type": "application/json" }, body: '{"a":"é"}' }, { ...receiver.transport, timeoutMs });

describe("webhook address rules", () => {
  it.each([
    ["http://hooks.example.com", "https_only"],
    ["ftp://hooks.example.com", "invalid"],
    ["file:///etc/passwd", "invalid"],
    ["not a url", "invalid"],
    ["https://", "invalid"],
    ["https://user:pass@hooks.example.com", "credentials"],
    ["https://user@hooks.example.com", "credentials"],
    ["https://hooks.example.com:8443", "port"],
    ["https://hooks.example.com:22", "port"],
    ["https://hooks.example.com.", "invalid"],
    ["https://backend/hook", "private_address"],
    ["https://localhost", "private_address"],
    [`https://hooks.example.com/${"a".repeat(2000)}`, "invalid"],
  ])("refuses %s", (url, problem) => {
    expect(parseWebhookUrl(url)).toEqual({ ok: false, problem });
  });

  it("accepts https on the default port, and drops the fragment", () => {
    expect(parseWebhookUrl("https://hooks.example.com:443/in#part")).toMatchObject({ ok: true });
    const parsed = parseWebhookUrl("https://hooks.example.com:443/in#part");
    expect(parsed.ok && parsed.url.href).toBe("https://hooks.example.com/in");
  });

  // No DNS for any of these: the parser already made an IP of them.
  it.each([
    "https://127.0.0.1",
    "https://127.1",
    "https://2130706433", // decimal 127.0.0.1
    "https://0x7f000001", // hex
    "https://0177.0.0.1", // octal
    "https://017700000001",
    "https://0",
    "https://10.0.0.5",
    "https://172.16.3.4",
    "https://192.168.1.1",
    "https://100.64.0.1",
    "https://169.254.169.254/latest/meta-data", // cloud metadata
    "https://2852039166", // the same in decimal
    "https://224.0.0.1",
    "https://255.255.255.255",
    "https://[::1]",
    "https://[::]",
    "https://[fe80::1]",
    "https://[fd00::1]",
    "https://[fec0::1]",
    "https://[ff02::1]",
    "https://[::ffff:127.0.0.1]",
    "https://[::ffff:7f00:1]",
    "https://[64:ff9b::7f00:1]", // NAT64
    "https://[2002:7f00:1::]", // 6to4
    "https://[2002:a9fe:a9fe::]",
    "https://[2001:0:53aa:64c:0:0:0:1]", // Teredo
  ])("refuses the private address %s on save and on send", async (url) => {
    const receiver = fakeReceiver();
    expect(await checkWebhookUrl(url, receiver.transport)).toEqual({ ok: false, problem: "private_address" });
    expect(await send(receiver, url)).toMatchObject({ ok: false, error: "private_address" });
    expect(receiver.lookups).toBe(0);
    expect(receiver.requests).toHaveLength(0);
  });

  it.each([
    [{ address: "10.1.2.3", family: 4 }],
    [{ address: "127.0.0.1", family: 4 }],
    [{ address: "169.254.169.254", family: 4 }],
    [{ address: "::1", family: 6 }],
    [{ address: "fd12::1", family: 6 }],
    [{ address: "::ffff:10.0.0.1", family: 6 }],
  ])("refuses a name that points to %o", async (address) => {
    const receiver = fakeReceiver({ addresses: [address] });
    expect(await checkWebhookUrl(URL_OK, receiver.transport)).toEqual({ ok: false, problem: "private_address" });
    expect(await send(receiver)).toMatchObject({ ok: false, error: "private_address" });
    expect(receiver.requests).toHaveLength(0);
  });

  it("refuses a name when any one of its addresses is private", async () => {
    const receiver = fakeReceiver({ addresses: [{ address: "93.184.215.14", family: 4 }, { address: "10.0.0.1", family: 4 }] });
    expect(await send(receiver)).toMatchObject({ error: "private_address" });
    expect(receiver.requests).toHaveLength(0);
  });

  it("refuses internal names without asking DNS, and a name that doesn't exist", async () => {
    const receiver = fakeReceiver();
    for (const url of ["https://db.internal", "https://printer.local", "https://a.localhost"]) {
      expect(await checkWebhookUrl(url, receiver.transport)).toEqual({ ok: false, problem: "private_address" });
    }
    expect(receiver.lookups).toBe(0);
    const missing = { resolve: () => Promise.reject(new Error("ENOTFOUND")) };
    expect(await checkWebhookUrl(URL_OK, missing)).toEqual({ ok: false, problem: "not_found" });
  });
});

describe("postWebhook", () => {
  it("connects to the address it checked, even when DNS changes its answer (rebinding)", async () => {
    const receiver = fakeReceiver();
    const { resolve } = receiver.transport;
    receiver.transport.resolve = async (host) => {
      const answer = await resolve!(host);
      receiver.addresses = [{ address: "127.0.0.1", family: 4 }];
      return answer;
    };
    expect(await send(receiver)).toMatchObject({ ok: true, status: 200 });
    expect(receiver.lookups).toBe(1);
    expect(receiver.requests[0]!.connectedTo).toBe("93.184.215.14");
    // The next send checks again, and is refused.
    expect(await send(receiver)).toMatchObject({ ok: false, error: "private_address" });
    expect(receiver.requests).toHaveLength(1);
  });

  it("sends a plain POST to port 443, for the name's certificate, on a connection of its own", async () => {
    const receiver = fakeReceiver({ addresses: [{ address: "2606:2800:21f::1", family: 6 }, { address: "93.184.215.14", family: 4 }] });
    await send(receiver);
    const { options, headers, body, connectedTo } = receiver.requests[0]!;
    expect(options).toMatchObject({ method: "POST", port: 443, hostname: "hooks.example.com", servername: "hooks.example.com", path: "/in?x=1", agent: false, rejectUnauthorized: true });
    expect(headers).toMatchObject({ host: "hooks.example.com", "content-length": String(Buffer.byteLength(body)) });
    expect(connectedTo).toBe("93.184.215.14");
  });

  it("never follows a redirect", async () => {
    const receiver = fakeReceiver({ status: 302, body: "" });
    expect(await send(receiver)).toMatchObject({ ok: false, status: 302, error: "redirect" });
    expect(receiver.requests).toHaveLength(1);
  });

  it("takes only 2xx as success", async () => {
    for (const [status, ok] of [[200, true], [204, true], [299, true], [400, false], [404, false], [410, false], [500, false]] as const) {
      const receiver = fakeReceiver({ status });
      expect(await send(receiver)).toMatchObject({ ok, status, error: ok ? null : "http_error" });
    }
  });

  it("reads at most 1 KB of the answer, without control characters", async () => {
    const receiver = fakeReceiver({ status: 500, body: `a\u0000b\u001b${"x".repeat(50_000)}` });
    const result = await send(receiver);
    expect(result.body!.startsWith("abx")).toBe(true);
    expect(result.body!.length).toBeLessThanOrEqual(1024);
    expect(receiver.bytesSent).toBeLessThanOrEqual(1024 + 256);
  });

  it("gives up after the time limit, whether DNS, the server or its body is slow", async () => {
    const receiver = fakeReceiver({ status: 200 });
    receiver.status = "hang";
    expect(await send(receiver, URL_OK, 40)).toMatchObject({ ok: false, error: "timeout", status: null });
    const slowDns = { ...receiver.transport, resolve: () => new Promise<never>(() => undefined), timeoutMs: 40 };
    expect(await postWebhook(URL_OK, { headers: {}, body: "{}" }, slowDns)).toMatchObject({ ok: false, error: "timeout" });
    // The status is the answer; a body that never ends doesn't change it.
    const stalled = fakeReceiver({ status: 200, body: "part" });
    stalled.stallBody = true;
    expect(await send(stalled, URL_OK, 40)).toMatchObject({ ok: true, status: 200, body: "part" });
  });

  it("says when the connection or the certificate failed", async () => {
    const receiver = fakeReceiver();
    receiver.status = "ECONNREFUSED";
    expect(await send(receiver)).toMatchObject({ ok: false, error: "connection_failed" });
    receiver.status = "CERT_HAS_EXPIRED";
    expect(await send(receiver)).toMatchObject({ ok: false, error: "certificate" });
  });
});
