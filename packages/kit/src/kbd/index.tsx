"use client";
import { cx, useIsoLayoutEffect } from "@outcraft/kit-core";
import { useState } from "react";
import "../base.css";
import "./style.css";

const symbols: Record<string, string> = { cmd: "⌘", meta: "⌘", shift: "⇧", alt: "⌥", option: "⌥", ctrl: "⌃", enter: "↵", return: "↵", esc: "Esc", escape: "Esc", tab: "⇥", backspace: "⌫", up: "↑", down: "↓", left: "←", right: "→", space: "Space" };

export interface KbdProps extends React.HTMLAttributes<HTMLElement> {
  /** A shortcut like "mod+shift+p"; renders each key as its own cap. */
  keys?: string;
  size?: "sm" | "md";
}

/** Keyboard key caps. Pass `keys="mod+k"` for a shortcut or children for a single key. */
export function Kbd({ keys, size = "md", className, children, ...rest }: KbdProps) {
  return keys ? <Combo keys={keys} size={size} className={className} {...rest} /> : <kbd className={cx("oc-kbd", className)} data-size={size} {...rest}>{children}</kbd>;
}

function Combo({ keys, size, className, ...rest }: KbdProps & { keys: string }) {
  // "mod" is ⌘ on Apple platforms and Ctrl elsewhere; decided after mount so server HTML matches.
  const [mac, setMac] = useState(true);
  useIsoLayoutEffect(() => { setMac(/Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)); }, []);
  const parts = keys.split("+").map(k => {
    const key = k.toLowerCase();
    if (key === "mod") return mac ? "⌘" : "Ctrl";
    if (!mac && key === "alt") return "Alt";
    if (!mac && key === "shift") return "Shift";
    return symbols[key] ?? (k.length === 1 ? k.toUpperCase() : k);
  });
  return (
    <kbd className={cx("oc-kbd-combo", className)} {...rest}>
      {parts.map((p, i) => <kbd key={i} className="oc-kbd" data-size={size}>{p}</kbd>)}
    </kbd>
  );
}
export default Kbd;
