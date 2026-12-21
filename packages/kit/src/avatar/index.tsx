"use client";
import { cx } from "@outcraft/kit-core";
import { useState } from "react";
import "../base.css";
import "./style.css";

export interface AvatarProps {
  src?: string;
  /** Used for alt text and the initials fallback. */
  name: string;
  size?: number;
  shape?: "circle" | "square";
  status?: "online" | "busy" | "away" | "offline";
  className?: string;
}

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? "").join("");
// Deterministic hue from the name, so the same person always gets the same tint.
const hue = (name: string) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/** Image with a graceful initials fallback that fades in if the image fails. */
export function Avatar({ src, name, size = 36, shape = "circle", status, className }: AvatarProps) {
  const [state, setState] = useState<"loading" | "loaded" | "error">(src ? "loading" : "error");
  return (
    <span className={cx("oc-avatar", className)} data-shape={shape} style={{ "--size": `${size}px`, "--hue": hue(name) } as React.CSSProperties} role="img" aria-label={name}>
      {state !== "loaded" && <span className="oc-avatar__fallback" aria-hidden="true">{initials(name)}</span>}
      {src && state !== "error" && (
        <img src={src} alt="" className="oc-avatar__img" data-loaded={state === "loaded" || undefined} onLoad={() => setState("loaded")} onError={() => setState("error")} />
      )}
      {status && <span className="oc-avatar__status" data-status={status} />}
    </span>
  );
}

/** Overlapping row of avatars with a "+n" overflow. */
export function AvatarGroup({ people, max = 4, size = 32 }: { people: Array<Pick<AvatarProps, "name" | "src">>; max?: number; size?: number }) {
  const shown = people.slice(0, max), rest = people.length - shown.length;
  return (
    <span className="oc-avatar-group" role="group" aria-label={`${people.length} people`}>
      {shown.map(p => <Avatar key={p.name} {...p} size={size} />)}
      {rest > 0 && <span className="oc-avatar oc-avatar--more" style={{ "--size": `${size}px` } as React.CSSProperties} aria-label={`${rest} more`}>+{rest}</span>}
    </span>
  );
}
export default Avatar;
