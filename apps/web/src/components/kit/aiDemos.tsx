"use client";
import {
  AgentTimeline, Attachment, Button, Citation, DropZone, Message, MessageThread, ModelPicker, PromptInput, Reasoning, Sources,
  StreamingText, Suggestions, TokenMeter, ToolCall, VoiceOrb, type AgentStep,
} from "@outcraft/kit";
import { useEffect, useRef, useState } from "react";

const models = [
  { id: "opus", name: "Claude Opus", provider: "Anthropic", tags: ["Reasoning"], context: 1_000_000 },
  { id: "sonnet", name: "Claude Sonnet", provider: "Anthropic", tags: ["Fast"], context: 1_000_000 },
  { id: "local", name: "Llama 4 8B", provider: "Local", tags: ["Offline"], context: 128_000 },
];

const ANSWER = "Ferrofluid spikes form where magnetic pressure beats surface tension. The Original models that balance as a lit distance field: each frame, spikes grow toward the cursor's field strength and relax under a spring, so they feel heavy rather than springy. Raymarching the field gives the chrome its depth.";

/** Runs a scripted agent turn so every AI component is seen working together. */
function useScriptedTurn() {
  const [phase, setPhase] = useState<"idle" | "thinking" | "tool" | "answer" | "done">("idle");
  const [text, setText] = useState("");
  const [toolStart, setToolStart] = useState(0);
  const timers = useRef<number[]>([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const run = () => {
    clear(); setText(""); setPhase("thinking");
    at(1800, () => { setPhase("tool"); setToolStart(Date.now()); });
    at(3400, () => setPhase("answer"));
    // Deliver the answer in bursty chunks, the way a network does.
    let sent = 0;
    for (let i = 0; i < 14; i++) at(3500 + i * 180 + (i % 4) * 90, () => { sent = Math.min(ANSWER.length, sent + Math.ceil(ANSWER.length / 14)); setText(ANSWER.slice(0, sent)); });
    at(3500 + 14 * 200 + 400, () => setPhase("done"));
  };
  const stop = () => { clear(); setPhase("done"); };
  useEffect(() => clear, []);
  return { phase, text, toolStart, run, stop };
}

export function AgentChatDemo() {
  const turn = useScriptedTurn();
  const [asked, setAsked] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const busy = turn.phase !== "idle" && turn.phase !== "done";
  const send = (q: string) => { setAsked(q); turn.run(); };
  return (
    <div className="ai-demo">
      <div className="ai-demo__thread">
        <MessageThread aria-label="Demo conversation">
          {!asked && <Message role="system">Ask about any Original.</Message>}
          {asked && <Message role="user">{asked}</Message>}
          {asked && (
            <Message role="assistant" author="Outcraft">
              <div style={{ display: "grid", gap: 12 }}>
                <Reasoning thinking={turn.phase === "thinking"}>Looking up how the ferrofluid Original models spikes, then explaining it without code.</Reasoning>
                {turn.phase !== "thinking" && (
                  <ToolCall name="get_original" title="Reading ferrofluid’s schema" status={turn.phase === "tool" ? "running" : "done"} startedAt={turn.toolStart}
                    durationMs={1600} input={{ slug: "ferrofluid" }} output={{ params: 12, presets: ["mercury", "ink", "chrome"] }} />
                )}
                {(turn.phase === "answer" || turn.phase === "done") && turn.text && (
                  <StreamingText text={turn.text} streaming={turn.phase === "answer"} />
                )}
                {turn.phase === "done" && (
                  <>
                    <p style={{ margin: 0, fontSize: 14, color: "var(--oc-text-2)" }}>Sources <Citation index={1} source={{ title: "Ferrofluid — Outcraft Studio", url: "https://ybc-ui-components.vercel.app/originals/ferrofluid", snippet: "A magnetic liquid surface that reacts to the cursor and audio level." }} /></p>
                  </>
                )}
              </div>
            </Message>
          )}
        </MessageThread>
      </div>
      {!asked && <Suggestions items={["How do the ferrofluid spikes work?", "Which Original suits a pricing page?", "Make the glass more iridescent"]} onSelect={send} />}
      <PromptInput value={draft} onValueChange={setDraft} onSubmit={send} busy={busy} onStop={turn.stop}
        commands={[{ name: "original", description: "Insert an Original" }, { name: "kit", description: "Insert a Kit component" }, { name: "theme", description: "Apply a theme" }]}
        tools={<ModelPicker models={models} />} meta={<TokenMeter used={busy ? 48_200 : 31_900} limit={200_000} />} />
    </div>
  );
}

export const aiDemos: Record<string, () => React.ReactElement> = {
  "prompt-input": () => <AgentChatDemo />,
  "streaming-text": () => <StreamingDemo />,
  reasoning: () => <ReasoningDemo />,
  "tool-call": () => (
    <div className="demo-stack" style={{ maxWidth: 520 }}>
      <ToolCall name="search_components" title="Searching the archive for “date picker”" status="done" durationMs={412} input={{ query: "date picker", limit: 5 }} output={{ results: 7 }} />
      <ToolCall name="fetch_url" status="error" durationMs={3020} input={{ url: "https://example.com/spec" }} output="Timed out after 3s" />
      <ToolCall name="run_tests" title="Running the Kit test suite" status="running" startedAt={Date.now()} />
    </div>
  ),
  citation: () => (
    <div className="demo-stack" style={{ maxWidth: 560 }}>
      <p style={{ margin: 0, lineHeight: 1.7 }}>Springs that keep their velocity feel continuous when interrupted<Citation index={1} source={{ title: "Animations on the web", url: "https://animations.dev", snippet: "Interruptible animations should start from the current state and velocity." }} />, which CSS keyframes cannot do<Citation index={2} source={{ title: "Motion documentation", url: "https://motion.dev/docs", snippet: "Springs incorporate the velocity of existing gestures and animations." }} />.</p>
      <Sources sources={[{ title: "Animations on the web", url: "https://animations.dev" }, { title: "Motion documentation", url: "https://motion.dev/docs" }]} />
    </div>
  ),
  "model-picker": () => <div style={{ maxWidth: 260 }}><ModelPicker models={models} size="md" /></div>,
  "agent-timeline": () => <TimelineDemo />,
  "token-meter": () => (
    <div className="demo-stack" style={{ maxWidth: 360 }}>
      <div className="demo-row"><TokenMeter used={12_000} limit={200_000} /><TokenMeter used={170_000} limit={200_000} /><TokenMeter used={200_000} limit={200_000} /></div>
      <TokenMeter variant="bar" used={131_400} limit={200_000} />
    </div>
  ),
  "drop-zone": () => <DropDemo />,
  "voice-orb": () => <OrbDemo />,
  suggestions: () => <Suggestions items={["Summarise this page", "Draft a reply", "Find similar components", "Explain the shader"]} onSelect={() => {}} />,
  "message-thread": () => (
    <div style={{ height: 260, maxWidth: 560 }}>
      <MessageThread>
        <Message role="user">Can the Kit theme follow my brand?</Message>
        <Message role="assistant" author="Outcraft">Yes. Every component reads about thirty CSS custom properties. Set them once on a parent and the whole Kit follows.</Message>
        <Message role="user">Even dark mode?</Message>
        <Message role="assistant" author="Outcraft">Put data-oc-theme=&quot;dark&quot; on any ancestor, or &quot;auto&quot; to follow the system.</Message>
      </MessageThread>
    </div>
  ),
};

function StreamingDemo() {
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const start = () => {
    setText(""); setStreaming(true);
    let n = 0;
    const id = setInterval(() => {
      n += 6 + Math.round(Math.random() * 30);
      setText(ANSWER.slice(0, n));
      if (n >= ANSWER.length) { clearInterval(id); setStreaming(false); }
    }, 220);
  };
  return <div className="demo-stack" style={{ maxWidth: 560 }}><Button onClick={start}>Stream a reply</Button><StreamingText text={text} streaming={streaming} /></div>;
}

function ReasoningDemo() {
  const [thinking, setThinking] = useState(false);
  return (
    <div className="demo-stack" style={{ maxWidth: 560 }}>
      <Button onClick={() => { setThinking(true); setTimeout(() => setThinking(false), 2600); }}>Think</Button>
      <Reasoning thinking={thinking}>The user wants a dropdown that feels native. Native selects can’t be styled; a custom listbox needs typeahead, Home/End and focus return…</Reasoning>
    </div>
  );
}

function TimelineDemo() {
  const [i, setI] = useState(1);
  const [t0] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setI(x => (x >= 4 ? 1 : x + 1)), 1800); return () => clearInterval(id); }, []);
  const titles = ["Read the brief", "Pick Originals for the hero", "Compose the Kit sections", "Write the page", "Run accessibility checks"];
  const steps: AgentStep[] = titles.map((title, k) => ({ id: title, title, status: k < i ? "done" : k === i ? "running" : "pending", startedAt: k === i ? t0 : undefined, durationMs: k < i ? 900 + k * 310 : undefined }));
  return <div style={{ maxWidth: 420 }}><AgentTimeline steps={steps} /></div>;
}

function DropDemo() {
  const [files, setFiles] = useState<File[]>([]);
  return (
    <div className="demo-stack" style={{ maxWidth: 440 }}>
      <DropZone accept="image/*,.pdf" maxSize={10 * 1_048_576} onFiles={f => setFiles(x => [...x, ...f])} />
      <div className="demo-row">
        <Attachment name="brief.pdf" size={248_000} />
        <Attachment name="hero-reference.png" size={1_900_000} progress={0.62} />
        {files.map(f => <Attachment key={f.name} name={f.name} size={f.size} onRemove={() => setFiles(x => x.filter(y => y !== f))} />)}
      </div>
    </div>
  );
}

function OrbDemo() {
  const [state, setState] = useState<"idle" | "listening" | "thinking" | "speaking">("speaking");
  const [level, setLevel] = useState(0);
  useEffect(() => {
    let f = 0;
    const tick = (t: number) => {
      const speak = state === "speaking" ? 0.35 + 0.35 * Math.abs(Math.sin(t / 180)) * Math.abs(Math.sin(t / 470)) : state === "listening" ? 0.15 + 0.1 * Math.sin(t / 300) : 0;
      setLevel(speak);
      f = requestAnimationFrame(tick);
    };
    f = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(f);
  }, [state]);
  return (
    <div className="demo-row" style={{ gap: 24 }}>
      <VoiceOrb state={state} level={level} size={180} />
      <div className="demo-row">{(["idle", "listening", "thinking", "speaking"] as const).map(s => <Button key={s} size="sm" variant={s === state ? "primary" : "secondary"} onClick={() => setState(s)}>{s}</Button>)}</div>
    </div>
  );
}
