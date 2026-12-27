"use client";
import { useEffect, useRef, useState } from "react";

/** The section on a phone. It is a second copy of a heavy page, so it waits until you are nearly there. */
export function PhoneFrame({ src, title }: { src: string; title: string }) {
  const box = useRef<HTMLDivElement>(null), [near, setNear] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { setNear(true); seen.disconnect(); } }, { rootMargin: "300px 0px" });
    // The section above takes a moment to reach its full height, and until then this is close by.
    const wait = setTimeout(() => seen.observe(box.current!), 1500);
    return () => { clearTimeout(wait); seen.disconnect(); };
  }, []);
  return <div ref={box} className="phone__body">{near ? <iframe src={src} title={title} /> : null}</div>;
}
