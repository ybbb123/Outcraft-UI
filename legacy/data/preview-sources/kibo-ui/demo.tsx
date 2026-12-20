import { Comparison, ComparisonItem, ComparisonHandle } from "./index";

export default function Demo() {
  return <Comparison aria-label="Compare day and night" mode="drag"
    className="touch-pan-y rounded-xl bg-zinc-900" style={{width:"min(100%, 360px)",height:116}}>
    <ComparisonItem position="left" className="flex items-center justify-end bg-zinc-900 px-5 text-white">
      <span className="font-medium">Night mode</span>
    </ComparisonItem>
    <ComparisonItem position="right" className="flex items-center justify-start bg-violet-100 px-5 text-violet-950">
      <span className="font-medium">Day mode</span>
    </ComparisonItem>
    <ComparisonHandle />
  </Comparison>;
}
