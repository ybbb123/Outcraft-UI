import { mergeRefs } from "@outcraft/kit-core";
import { cloneElement, isValidElement } from "react";

type AnyProps = Record<string, unknown>;

/**
 * Clone a trigger element, merging our ref and props into its own. Event
 * handlers run theirs first, then ours unless they called preventDefault.
 */
export function cloneTrigger(trigger: React.ReactNode, ref: React.Ref<HTMLElement>, props: AnyProps) {
  if (!isValidElement(trigger)) return trigger;
  const own = trigger.props as AnyProps;
  const merged: AnyProps = { ...props };
  for (const key of Object.keys(props)) {
    const theirs = own[key], ours = props[key];
    if (/^on[A-Z]/.test(key) && typeof theirs === "function" && typeof ours === "function") {
      merged[key] = (e: { defaultPrevented?: boolean }) => {
        (theirs as (e: unknown) => void)(e);
        if (!e?.defaultPrevented) (ours as (e: unknown) => void)(e);
      };
    }
  }
  const ownRef = (own.ref ?? (trigger as unknown as { ref?: React.Ref<HTMLElement> }).ref) as React.Ref<HTMLElement> | undefined;
  merged.ref = mergeRefs(ownRef, ref);
  return cloneElement(trigger, merged);
}
