"use client";
import {
  Accordion, Avatar, AvatarGroup, Badge, Button, Card, CardBody, CardFooter, CardHeader, Checkbox, Combobox, CommandPalette, ContextMenu,
  Dialog, Field, Input, Kbd, Menu, Popover, RadioGroup, SegmentedControl, Select, Sheet, Slider, Switch, Tabs, Textarea, Tooltip, toast,
} from "@outcraft/kit";
import { useState } from "react";

const fruits = ["Apple", "Apricot", "Avocado", "Banana", "Blackberry", "Blueberry", "Cherry", "Clementine", "Coconut", "Date", "Dragonfruit", "Fig", "Grape", "Guava", "Kiwi", "Lemon", "Lime", "Lychee", "Mango", "Melon", "Nectarine", "Orange", "Papaya", "Peach", "Pear", "Pineapple", "Plum", "Pomegranate", "Raspberry", "Strawberry"];

const Dot = () => <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="currentColor" /></svg>;

export const demos: Record<string, () => React.ReactElement> = {
  button: () => (
    <div className="demo-row">
      <Button variant="primary">Publish</Button>
      <Button>Save draft</Button>
      <Button variant="accent">Upgrade</Button>
      <Button variant="ghost">Cancel</Button>
      <Button variant="danger">Delete</Button>
      <LoadingButton />
    </div>
  ),
  field: () => (
    <div className="demo-stack">
      <Field label="Email" hint="We never share it."><Input type="email" placeholder="you@studio.com" clearable /></Field>
      <Field label="Handle" error="That handle is taken."><Input defaultValue="outcraft" prefix="@" /></Field>
      <Field label="Bio"><Textarea placeholder="A line or two about you" /></Field>
    </div>
  ),
  checkbox: () => <CheckboxDemo />,
  radio: () => (
    <RadioGroup aria-label="Plan" defaultValue="pro" options={[
      { value: "free", label: "Hobby", description: "For side projects" },
      { value: "pro", label: "Pro", description: "Everything, for one person" },
      { value: "team", label: "Team", description: "Shared presets and themes", disabled: true },
    ]} />
  ),
  switch: () => (
    <div className="demo-stack">
      <Switch label="Reduce motion" description="Snap instead of spring" />
      <Switch label="Live preview" defaultChecked />
    </div>
  ),
  slider: () => <Field label="Intensity"><Slider defaultValue={62} format={v => `${v}%`} /></Field>,
  segmented: () => (
    <SegmentedControl aria-label="View" defaultValue="grid" options={[{ value: "grid", label: "Grid" }, { value: "list", label: "List" }, { value: "board", label: "Board" }]} />
  ),
  select: () => (
    <div className="demo-stack" style={{ maxWidth: 280 }}>
      <Field label="Framework">
        <Select placeholder="Choose a framework" options={[
          { label: "React", options: [{ value: "next", label: "Next.js", description: "App Router" }, { value: "remix", label: "React Router" }, { value: "vite", label: "Vite" }] },
          { label: "Other", options: [{ value: "astro", label: "Astro" }, { value: "svelte", label: "SvelteKit", disabled: true }] },
        ]} />
      </Field>
    </div>
  ),
  combobox: () => (
    <div style={{ maxWidth: 280 }}>
      <Field label="Fruit"><Combobox options={fruits.map(f => ({ value: f.toLowerCase(), label: f }))} placeholder="Search fruit…" /></Field>
    </div>
  ),
  menu: () => <MenuDemo />,
  "context-menu": () => (
    <ContextMenu aria-label="Canvas actions" items={[
      { label: "Copy", shortcut: "⌘C", onSelect: () => toast("Copied") },
      { label: "Paste", shortcut: "⌘V", onSelect: () => toast("Pasted") },
      { type: "separator" },
      { type: "submenu", label: "Arrange", items: [{ label: "Bring to front" }, { label: "Send to back" }] },
      { label: "Delete", danger: true, onSelect: () => toast.error("Deleted") },
    ]}>
      <div className="demo-canvas" tabIndex={0}>Right-click or long-press here</div>
    </ContextMenu>
  ),
  command: () => <CommandDemo />,
  dialog: () => <DialogDemo />,
  sheet: () => (
    <div className="demo-row">
      <Sheet trigger={<Button>Open sheet</Button>} title="Filters" description="Drag me back to the edge to close." footer={<Button variant="primary">Apply</Button>}>
        <div className="demo-stack"><Switch label="In stock only" /><Field label="Max price"><Slider defaultValue={40} format={v => `$${v}`} /></Field></div>
      </Sheet>
      <Sheet side="bottom" trigger={<Button>Bottom sheet</Button>} title="Share">
        <p>Flick down to dismiss.</p>
      </Sheet>
    </div>
  ),
  popover: () => (
    <Popover arrow aria-label="Invite" trigger={<Button>Invite</Button>}>
      <div className="demo-stack"><Field label="Email"><Input placeholder="name@studio.com" /></Field><Button variant="primary">Send invite</Button></div>
    </Popover>
  ),
  tooltip: () => (
    <div className="demo-row">
      <Tooltip content="Bold" shortcut="⌘B"><Button iconOnly aria-label="Bold"><b>B</b></Button></Tooltip>
      <Tooltip content="Italic" shortcut="⌘I"><Button iconOnly aria-label="Italic"><i>I</i></Button></Tooltip>
      <Tooltip content="Underline" shortcut="⌘U"><Button iconOnly aria-label="Underline"><u>U</u></Button></Tooltip>
    </div>
  ),
  toast: () => (
    <div className="demo-row">
      <Button onClick={() => toast.success("Preset saved", { description: "Mercury · 12 params" })}>Success</Button>
      <Button onClick={() => toast("Link copied", { action: { label: "Undo", onClick: () => {} } })}>With action</Button>
      <Button onClick={() => toast.promise(new Promise(r => setTimeout(r, 1600)), { loading: "Publishing…", success: "Published", error: "Failed" })}>Promise</Button>
    </div>
  ),
  tabs: () => (
    <div className="demo-stack">
      <Tabs aria-label="Project" items={[
        { value: "overview", label: "Overview", content: <p>Everything at a glance.</p> },
        { value: "activity", label: "Activity", content: <p>Recent changes.</p> },
        { value: "settings", label: "Settings", content: <p>Configure the project.</p> },
      ]} />
      <Tabs aria-label="Range" variant="pill" items={[
        { value: "d", label: "Day", content: null }, { value: "w", label: "Week", content: null }, { value: "m", label: "Month", content: null },
      ]} />
    </div>
  ),
  accordion: () => (
    <Accordion items={[
      { value: "a", title: "Do I own the code?", content: "Yes. Every component installs as readable source in your repo." },
      { value: "b", title: "Does it work without JavaScript?", content: "Static content renders on the server; interactive behaviour needs JavaScript." },
      { value: "c", title: "Can I theme it?", content: "Every surface reads about thirty CSS custom properties." },
    ]} />
  ),
  card: () => (
    <Card variant="raised" style={{ maxWidth: 360 }}>
      <CardHeader title="Fluid Canvas" description="Stable-fluids dye that follows the cursor." action={<Badge tone="accent">New</Badge>} />
      <CardBody>4.8 KB gzip · Moderate GPU load</CardBody>
      <CardFooter><Button variant="ghost">Docs</Button><Button variant="primary">Install</Button></CardFooter>
    </Card>
  ),
  badge: () => (
    <div className="demo-row">
      <Badge>Draft</Badge><Badge tone="accent">Beta</Badge><Badge tone="success" dot="live">Live</Badge><Badge tone="warning" dot>Degraded</Badge><Badge tone="danger" variant="solid">3</Badge><Badge variant="outline">v3.0</Badge>
    </div>
  ),
  avatar: () => (
    <div className="demo-row">
      <Avatar name="Ada Lovelace" status="online" size={40} />
      <Avatar name="Grace Hopper" shape="square" size={40} />
      <AvatarGroup people={[{ name: "Ada Lovelace" }, { name: "Alan Turing" }, { name: "Grace Hopper" }, { name: "Edsger Dijkstra" }, { name: "Barbara Liskov" }, { name: "Ken Thompson" }]} />
    </div>
  ),
  kbd: () => <div className="demo-row"><Kbd keys="mod+k" /><Kbd keys="mod+shift+p" /><Kbd>Esc</Kbd></div>,
};

function LoadingButton() {
  const [loading, setLoading] = useState(false);
  return <Button variant="primary" loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1400); }}>Deploy</Button>;
}

function CheckboxDemo() {
  const [items, setItems] = useState([true, false, true]);
  const all = items.every(Boolean), some = items.some(Boolean);
  return (
    <div className="demo-stack">
      <Checkbox label="All notifications" checked={all ? true : some ? "indeterminate" : false} onCheckedChange={v => setItems(items.map(() => v === true))} />
      <div className="demo-stack" style={{ paddingInlineStart: 28 }}>
        {["Mentions", "Comments", "Releases"].map((l, i) => (
          <Checkbox key={l} label={l} checked={items[i]} onCheckedChange={v => setItems(items.map((x, k) => (k === i ? v === true : x)))} />
        ))}
      </div>
    </div>
  );
}

function MenuDemo() {
  const [grid, setGrid] = useState(true);
  return (
    <Menu aria-label="File" trigger={<Button>File</Button>} items={[
      { label: "New file", shortcut: "⌘N", icon: <Dot />, onSelect: () => toast("New file") },
      { label: "Open…", shortcut: "⌘O", onSelect: () => toast("Open") },
      { type: "submenu", label: "Open recent", items: [{ label: "landing.tsx" }, { label: "studio.tsx" }, { type: "separator" }, { label: "Clear recent" }] },
      { type: "separator" },
      { type: "checkbox", label: "Show grid", checked: grid, onCheckedChange: setGrid },
      { type: "separator" },
      { label: "Delete", danger: true, shortcut: "⌫", onSelect: () => toast.error("Deleted") },
    ]} />
  );
}

function CommandDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open palette <Kbd keys="mod+k" size="sm" /></Button>
      <CommandPalette open={open} onOpenChange={setOpen} hotkey={null} groups={[
        { heading: "Originals", items: ["Particle Morph", "Fluid Canvas", "Optical Glass", "Elastic Type", "Portal Transition", "Ferrofluid"].map(l => ({ label: l, onSelect: () => toast(l) })) },
        { heading: "Kit", items: ["Select", "Combobox", "Menu", "Dialog", "Command palette", "Toast"].map(l => ({ label: l, onSelect: () => toast(l) })) },
        { heading: "Actions", items: [{ label: "Toggle theme", shortcut: "⌘D", keywords: ["dark", "light"], onSelect: () => toast("Theme") }, { label: "Copy MCP URL", onSelect: () => toast("Copied") }] },
      ]} />
    </>
  );
}

function DialogDemo() {
  const [open, setOpen] = useState(false);
  return (
    <div className="demo-row">
      <Dialog trigger={<Button>Edit profile</Button>} title="Edit profile" description="Changes apply across your workspace." footer={<><Button variant="ghost">Cancel</Button><Button variant="primary">Save</Button></>}>
        <div className="demo-stack"><Field label="Name"><Input defaultValue="Ada Lovelace" /></Field></div>
      </Dialog>
      <Button variant="danger" onClick={() => setOpen(true)}>Delete project</Button>
      <Dialog role="alertdialog" open={open} onOpenChange={setOpen} size="sm" title="Delete this project?" description="This removes 14 presets. It cannot be undone."
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="danger" onClick={() => { setOpen(false); toast.error("Project deleted"); }}>Delete</Button></>} />
    </div>
  );
}
