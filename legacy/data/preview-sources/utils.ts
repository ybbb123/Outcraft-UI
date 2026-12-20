import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...values: ClassValue[]) => twMerge(clsx(values));
export type WithoutChildrenOrChild<T> = Omit<T, "children" | "child">;
