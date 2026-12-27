/**
 * name.com CORE v1 client (ROADMAP.md F-133b, docs/plans/buy-domain-namecom.md §2).
 *
 * Server-only. Env (dashboard and crons, never NEXT_PUBLIC_*, never logged):
 *   NAMECOM_API_BASE   https://api.name.com (production) or https://api.dev.name.com (sandbox)
 *   NAMECOM_USERNAME   account username (sandbox: username + "-test")
 *   NAMECOM_API_TOKEN  API token for that host
 *
 * Every call goes through one throttle (the account limit is 20/s and 3,000/h
 * for ALL sellers together). Errors are NamecomError with a code and
 * `definite`: true only when name.com clearly refused, so the caller may
 * refund; false (timeouts, 5xx, 429) means "we don't know if it happened".
 */

export type NamecomErrorCode =
  | "config"
  | "unauthorized"
  | "invalid"
  | "price_changed"
  | "no_credit"
  | "unavailable"
  | "legal"
  | "idempotency_conflict"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "maintenance"
  | "timeout"
  | "unknown";

export class NamecomError extends Error {
  constructor(
    readonly code: NamecomErrorCode,
    readonly status: number | null,
    message: string,
    /** True when the request surely had no effect (safe to refund a purchase). */
    readonly definite: boolean,
  ) {
    super(message);
    this.name = "NamecomError";
  }
}

export type NamecomConfig = { baseUrl: string; username: string; token: string };

const ALLOWED_HOSTS = new Set(["api.name.com", "api.dev.name.com"]);

export function namecomConfig(env: Record<string, string | undefined> = process.env): NamecomConfig {
  const baseUrl = env.NAMECOM_API_BASE?.trim().replace(/\/+$/, "");
  const username = env.NAMECOM_USERNAME?.trim();
  const token = env.NAMECOM_API_TOKEN?.trim();
  if (!baseUrl || !username || !token) {
    throw new NamecomError("config", null, "NAMECOM_API_BASE, NAMECOM_USERNAME and NAMECOM_API_TOKEN must be set", true);
  }
  let host: string;
  try {
    host = new URL(baseUrl).host;
  } catch {
    throw new NamecomError("config", null, "NAMECOM_API_BASE is not a URL", true);
  }
  if (!ALLOWED_HOSTS.has(host)) throw new NamecomError("config", null, `NAMECOM_API_BASE host ${host} is not name.com`, true);
  return { baseUrl, username, token };
}

/** True when the client talks to the sandbox (DNS there never resolves publicly). */
export function isNamecomSandbox(config: NamecomConfig): boolean {
  return new URL(config.baseUrl).host === "api.dev.name.com";
}

// ---------------------------------------------------------------- throttle

/** At most one request every 100 ms from this process: 10/s, half the account limit. */
const MIN_GAP_MS = 100;
let nextSlot = 0;

async function throttle(): Promise<void> {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + MIN_GAP_MS;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));
}

/** Test hook: forget the throttle state. */
export function resetNamecomThrottleForTests(): void {
  nextSlot = 0;
}

// ---------------------------------------------------------------- request

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type RequestOptions = {
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  idempotencyKey?: string;
  timeoutMs?: number;
  /** Whether a 400/402/409/422/451 means "surely not done" (true for create and renew). */
  refusalIsDefinite?: boolean;
};

export type NamecomFetch = typeof fetch;

function mapStatus(status: number, message: string): NamecomErrorCode {
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 402) return "no_credit";
  if (status === 404) return "not_found";
  if (status === 409) return /idempotency/i.test(message) ? "idempotency_conflict" : "conflict";
  if (status === 400) return /price/i.test(message) ? "price_changed" : "invalid";
  if (status === 422) return "unavailable";
  if (status === 451) return "legal";
  if (status === 429) return "rate_limited";
  if (status === 503) return "maintenance";
  return "unknown";
}

/**
 * Codes after which a create or renew surely did nothing. Not
 * `idempotency_conflict`: it means the key was used before with another body,
 * so the first request may have bought the domain; the order is looked up instead.
 */
const DEFINITE_REFUSALS = new Set<NamecomErrorCode>([
  "invalid",
  "price_changed",
  "no_credit",
  "unavailable",
  "legal",
  "unauthorized",
  "not_found",
]);

export function createNamecomClient(config: NamecomConfig, fetchImpl: NamecomFetch = fetch) {
  const auth = `Basic ${Buffer.from(`${config.username}:${config.token}`).toString("base64")}`;

  async function request<T>(method: Method, path: string, options: RequestOptions = {}): Promise<T> {
    // Paths keep their literal ":" (domains:search); only the domain is encoded by callers.
    const url = new URL(`${config.baseUrl}/core/v1${path}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const headers: Record<string, string> = { Authorization: auth, Accept: "application/json" };
    // name.com answers 415 without it on every write, even with no body.
    if (method !== "GET" && method !== "DELETE") headers["Content-Type"] = "application/json";
    if (options.idempotencyKey) headers["X-Idempotency-Key"] = options.idempotencyKey;

    await throttle();
    let response: Response;
    try {
      response = await fetchImpl(url, {
        method,
        headers,
        body: options.body === undefined ? (headers["Content-Type"] ? "{}" : undefined) : JSON.stringify(options.body),
        signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
        cache: "no-store",
      });
    } catch (error) {
      const name = (error as { name?: string })?.name;
      const timedOut = name === "TimeoutError" || name === "AbortError";
      throw new NamecomError(timedOut ? "timeout" : "unknown", null, `name.com ${method} ${path} failed: ${name ?? "network"}`, false);
    }

    if (response.status === 204) return undefined as T;
    const text = await response.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    if (!response.ok) {
      const body = (json ?? {}) as { message?: unknown; details?: unknown };
      const message = [body.message, body.details].filter((part) => typeof part === "string" && part).join(": ") || `HTTP ${response.status}`;
      const code = mapStatus(response.status, message);
      const definite = options.refusalIsDefinite ? DEFINITE_REFUSALS.has(code) : code !== "unknown" && code !== "maintenance" && code !== "rate_limited";
      throw new NamecomError(code, response.status, `name.com ${method} ${path}: ${message}`.slice(0, 500), definite);
    }
    return json as T;
  }

  const enc = (domain: string) => encodeURIComponent(domain);

  return {
    /** Exact names, up to 50. Its prices are the ones to pass to createDomain. */
    checkAvailability(domainNames: string[]) {
      return request<{ results: NamecomSearchResult[] }>("POST", "/domains:checkAvailability", {
        body: { domainNames, purchaseType: "registration" },
      }).then((r) => r.results ?? []);
    },

    /** Suggestions for a keyword, limited to our endings. */
    search(keyword: string, tldFilter: readonly string[], timeoutMs = 5_000) {
      return request<{ results: NamecomSearchResult[] }>("POST", "/domains:search", {
        body: { keyword, tldFilter, timeout: timeoutMs, purchaseType: "registration" },
        timeoutMs: timeoutMs + 5_000,
      }).then((r) => r.results ?? []);
    },

    getPricing(domainName: string, years = 1) {
      return request<NamecomPricing>("GET", `/domains/${enc(domainName)}:getPricing`, { query: { years } });
    },

    /** `tlds` goes as one comma-separated value: repeated params keep only one, and an unsold ending returns the whole list (sandbox, 2026-12-27). */
    tldPricing(tlds: readonly string[], duration = 1) {
      return request<{ pricing: NamecomTldPrice[] }>("GET", "/tldpricing", { query: { tlds: tlds.join(","), duration, perPage: 100 } }).then(
        (r) => r.pricing ?? [],
      );
    },

    /**
     * Registers a domain. `idempotencyKey` = our order id: a retry within an
     * hour returns the first result instead of buying twice.
     */
    createDomain(input: NamecomCreateDomainInput, idempotencyKey: string) {
      return request<NamecomCreateDomainResponse>("POST", "/domains", {
        body: {
          domain: {
            domainName: input.domainName,
            contacts: input.contacts,
            privacyEnabled: input.privacyEnabled,
            autorenewEnabled: input.autorenewEnabled,
            locked: input.locked,
          },
          years: input.years,
          purchasePrice: input.purchasePrice,
          purchaseType: "registration",
        },
        idempotencyKey,
        timeoutMs: 45_000,
        refusalIsDefinite: true,
      });
    },

    getDomain(domainName: string) {
      return request<NamecomDomain>("GET", `/domains/${enc(domainName)}`);
    },

    /** No idempotency key exists for renew: callers check expireDate before any retry. */
    renewDomain(domainName: string, years = 1) {
      return request<NamecomRenewResponse>("POST", `/domains/${enc(domainName)}:renew`, {
        body: { years },
        timeoutMs: 45_000,
        refusalIsDefinite: true,
      });
    },

    updateDomain(domainName: string, patch: { autorenewEnabled?: boolean; privacyEnabled?: boolean; locked?: boolean }) {
      return request<NamecomDomain>("PATCH", `/domains/${enc(domainName)}`, { body: patch });
    },

    async listRecords(domainName: string): Promise<NamecomRecord[]> {
      const records: NamecomRecord[] = [];
      for (let page = 1; page <= 10; page++) {
        const result = await request<{ records?: NamecomRecord[]; nextPage?: number | null }>("GET", `/domains/${enc(domainName)}/records`, {
          query: { page, perPage: 500 },
        });
        records.push(...(result.records ?? []));
        if (!result.nextPage) break;
      }
      return records;
    },

    createRecord(domainName: string, record: NamecomRecordInput) {
      return request<NamecomRecord>("POST", `/domains/${enc(domainName)}/records`, { body: record });
    },

    updateRecord(domainName: string, id: number, record: NamecomRecordInput) {
      return request<NamecomRecord>("PUT", `/domains/${enc(domainName)}/records/${id}`, { body: record });
    },

    deleteRecord(domainName: string, id: number) {
      return request<void>("DELETE", `/domains/${enc(domainName)}/records/${id}`);
    },

    /** Our prepaid credit in USD. */
    balance() {
      return request<{ balance: number }>("GET", "/accountinfo/balance").then((r) => r.balance);
    },

    listOrders(filter: { domainName?: string; type?: string; orderStatus?: string } = {}) {
      return request<{ orders?: NamecomOrder[] }>("GET", "/orders", {
        query: { ...filter, dir: "desc", perPage: 50 },
      }).then((r) => r.orders ?? []);
    },

    listUnverifiedContacts() {
      return request<{ unverifiedContacts?: NamecomUnverifiedContact[] }>("GET", "/contacts/unverified", {
        query: { perPage: 1000 },
      }).then((r) => r.unverifiedContacts ?? []);
    },

    subscribe(eventName: string, url: string) {
      return request<{ subscription: { id: number } }>("POST", "/notifications", { body: { eventName, url, active: true } });
    },
  };
}

export type NamecomClient = ReturnType<typeof createNamecomClient>;

/** The client for the current env; throws NamecomError("config") when unset. */
export function namecomClient(): NamecomClient {
  return createNamecomClient(namecomConfig());
}

// ---------------------------------------------------------------- types

export type NamecomSearchResult = {
  domainName: string;
  sld: string;
  tld: string;
  purchasable: boolean;
  premium?: boolean;
  purchasePrice?: number;
  renewalPrice?: number;
  purchaseType?: string;
  reason?: string;
};

export type NamecomPricing = {
  premium: boolean;
  purchasePrice: number | null;
  renewalPrice: number | null;
  transferPrice: number | null;
};

export type NamecomTldPrice = {
  tld: string;
  duration: number;
  registrationPrice: number | null;
  renewalPrice: number | null;
  domainRestorationPrice: number | null;
};

/** A contact as name.com wants it: country ISO-2, phone E.164 (+201001234567). */
export type NamecomContact = {
  firstName: string;
  lastName: string;
  companyName?: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone: string;
  email: string;
};

export type NamecomCreateDomainInput = {
  domainName: string;
  contacts: { registrant: NamecomContact; admin: NamecomContact; tech: NamecomContact; billing: NamecomContact };
  privacyEnabled: boolean;
  autorenewEnabled: boolean;
  locked: boolean;
  years: number;
  purchasePrice: number;
};

export type NamecomDomain = {
  domainName: string;
  createDate: string;
  expireDate: string;
  autorenewEnabled: boolean;
  locked: boolean;
  privacyEnabled: boolean;
  renewalPrice?: number;
  nameservers?: string[];
};

export type NamecomCreateDomainResponse = { order: number; totalPaid: number; domain: NamecomDomain };
export type NamecomRenewResponse = { order: number; totalPaid: number; domain: NamecomDomain };

export type NamecomRecordType = "A" | "AAAA" | "ANAME" | "CNAME" | "MX" | "NS" | "SRV" | "TXT";
export type NamecomRecordInput = { host: string; type: NamecomRecordType; answer: string; ttl: number; priority?: number };
export type NamecomRecord = { id: number; domainName?: string; host: string | null; fqdn?: string; type: string | null; answer: string; ttl?: number; priority?: number };

export type NamecomOrder = {
  id: number;
  createDate: string;
  status: string;
  finalAmount?: number;
  orderItems?: { name: string | null; tld: string | null; type: string; status: string; price?: number | null }[];
};

export type NamecomUnverifiedContact = { verificationId: number; createDate: string; verifyBy: string; email: string; domains: string[] };
