export interface Q { query<T = any>(sql: string, params?: unknown[]): Promise<T[]> }
export interface Db extends Q { tx<T>(fn: (q: Q) => Promise<T>): Promise<T> }
