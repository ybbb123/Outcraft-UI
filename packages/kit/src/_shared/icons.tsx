/** Small stroke icons used inside Kit components. 16px grid, 1.5px stroke, currentColor. */
const base = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const Check = (p: React.SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M3.5 8.5l3 3 6-7" /></svg>;
export const ChevronDown = (p: React.SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M4 6l4 4 4-4" /></svg>;
export const ChevronRight = (p: React.SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M6 4l4 4-4 4" /></svg>;
export const Close = (p: React.SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M4 4l8 8M12 4l-8 8" /></svg>;
export const Search = (p: React.SVGProps<SVGSVGElement>) => <svg {...base} {...p}><circle cx="7" cy="7" r="4.25" /><path d="M10.25 10.25L13 13" /></svg>;
export const Minus = (p: React.SVGProps<SVGSVGElement>) => <svg {...base} {...p}><path d="M4 8h8" /></svg>;
export const Spinner = (p: React.SVGProps<SVGSVGElement>) => (
  <svg {...base} {...p} className={["oc-spin", p.className].filter(Boolean).join(" ")}>
    <path d="M8 2.25a5.75 5.75 0 1 1-5.75 5.75" />
  </svg>
);
