/** The shapes the tests need. The code itself is plain JavaScript so Vercel can run it as it is. */
export function isPublicIp(ip: string): boolean;
export class Refusal extends Error { constructor(status: number, code: string, message: string); status: number; code: string }
export function readAddress(typed: unknown): URL;
export type Resolve = (name: string, options?: object) => Promise<{ address: string; family: number }[]>;
export function assertPublic(url: URL, resolve?: Resolve): Promise<void>;
