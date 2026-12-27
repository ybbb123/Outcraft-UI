import type { IncomingMessage, ServerResponse } from "node:http";
import type { Browser } from "puppeteer-core";
import type { Resolve } from "./address.mjs";

interface Screen { width: number; height: number; deviceScaleFactor: number; isMobile?: boolean; hasTouch?: boolean }
export interface Limits { time: number; perDay: number; perVisitor: number; window: number; atOnce: number; desk: Screen; phone: Screen; height: number; requests: number; redirects: number; bytes: number }
export interface Gate { enter(who: string): () => void }
export interface CaptureOptions { phone?: boolean; connect?: () => Promise<Browser>; resolve?: Resolve; limits?: Limits }
export const LIMITS: Limits;
export const LOCAL: { ignoreDefaultArgs: string[] };
export function connectBrowser(env?: Record<string, string | undefined>): Promise<Browser>;
export function createGate(limits?: Limits, now?: () => number): Gate;
export function capture(url: URL, options?: CaptureOptions): Promise<Buffer>;
export function captureHandler(options?: CaptureOptions & { gate?: Gate }): (req: IncomingMessage, res: ServerResponse) => Promise<void>;
