type Env = Record<string, string | undefined>;

export declare function withDevNoindex<T extends { headers?: () => Promise<any[]> | any[] }>(config: T, env?: Env): T;
export declare function noindexResponse(response: Response, env?: Env): Response;
