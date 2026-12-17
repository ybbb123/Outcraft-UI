import { Activity, LayoutDashboard, Settings } from "lucide-react"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "./shadcn/carousel"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./shadcn/command"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./shadcn/resizable"
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "./shadcn/accordion"
import { Badge } from "./shadcn/badge"
import { Button } from "./shadcn/button"
import { Checkbox } from "./shadcn/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./shadcn/dialog"
import { Input } from "./shadcn/input"
import { Separator } from "./shadcn/separator"
import { Slider } from "./shadcn/slider"
import { Switch } from "./shadcn/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./shadcn/tabs"
import { Textarea } from "./shadcn/textarea"

function Stack({ children }) {
  return <div className="w-full max-w-[320px] space-y-3 text-sm">{children}</div>
}
export function AccordionDemo() {
  return <Stack><Accordion type="single" collapsible defaultValue="setup">
    <AccordionItem value="setup"><AccordionTrigger>What do I need to start?</AccordionTrigger><AccordionContent>Install the component in your UI project and style it with your theme.</AccordionContent></AccordionItem>
    <AccordionItem value="keys"><AccordionTrigger>Can I use the keyboard?</AccordionTrigger><AccordionContent>Use Tab to focus a section and Enter to open it.</AccordionContent></AccordionItem>
    <AccordionItem value="style"><AccordionTrigger>Can I change the styles?</AccordionTrigger><AccordionContent>Yes. The component source lives in your project.</AccordionContent></AccordionItem>
  </Accordion></Stack>
}
export function BadgeDemo() {
  return <div className="flex flex-wrap items-center justify-center gap-2"><Badge>Stable</Badge><Badge variant="secondary">Beta</Badge><Badge variant="outline">Planned</Badge></div>
}
export function ButtonDemo() {
  return <div className="flex flex-wrap items-center justify-center gap-2"><Button onClick={(event) => { event.currentTarget.textContent = "Saved"; }}>Save changes</Button><Button variant="outline" onClick={(event) => { event.currentTarget.textContent = "Copied"; }}>Copy</Button></div>
}
export function CheckboxDemo() {
  return <label className="flex items-center gap-3 text-sm"><Checkbox id="updates" defaultChecked />Send product updates</label>
}
export function DialogDemo() {
  return <Dialog><DialogTrigger asChild><Button variant="outline">Edit profile</Button></DialogTrigger><DialogContent className="w-[calc(100%-32px)] max-w-[340px] gap-2 p-4"><DialogTitle>Edit profile</DialogTitle><DialogDescription>Update the name others see.</DialogDescription><label className="text-sm">Display name<Input className="mt-2" defaultValue="Taylor" /></label></DialogContent></Dialog>
}
export function InputDemo() {
  return <Stack><label htmlFor="contact">Email address</label><Input id="contact" type="email" placeholder="name@example.com" /></Stack>
}
export function SeparatorDemo() {
  return <Stack><div className="space-y-1"><strong>Project settings</strong><p className="text-muted-foreground">Manage how your team works.</p></div><Separator/><div className="flex h-5 items-center gap-3">General<Separator orientation="vertical"/>Members<Separator orientation="vertical"/>Billing</div></Stack>
}
export function SliderDemo() {
  return <Stack><label id="volume-label">Volume</label><Slider aria-labelledby="volume-label" defaultValue={[55]} min={0} max={100} step={5} /></Stack>
}
export function SwitchDemo() {
  return <label className="flex items-center gap-3 text-sm"><Switch id="notifications" defaultChecked />Push notifications</label>
}
export function TabsDemo() {
  return <Stack><Tabs defaultValue="account"><TabsList><TabsTrigger value="account">Account</TabsTrigger><TabsTrigger value="security">Security</TabsTrigger></TabsList><TabsContent value="account" className="rounded-lg border p-3">Manage your account details.</TabsContent><TabsContent value="security" className="rounded-lg border p-3">Manage sign-in and verification.</TabsContent></Tabs></Stack>
}
export function TextareaDemo() {
  return <Stack><label htmlFor="feedback">Feedback</label><Textarea id="feedback" placeholder="What could we improve?" /></Stack>
}

export function CarouselDemo() {
  return <Carousel aria-label="Weekend collections" className="w-[calc(100%-64px)] max-w-[265px]">
    <CarouselContent>
      {[
        { number: "01", name: "Alpine", subtitle: "A quieter kind of weekend", tone: "bg-indigo-100 text-indigo-950" },
        { number: "02", name: "Seaside", subtitle: "Take the scenic route", tone: "bg-cyan-100 text-cyan-950" },
        { number: "03", name: "Woodland", subtitle: "A little off the grid", tone: "bg-emerald-100 text-emerald-950" },
      ].map(({number,name,subtitle,tone}) =>
        <CarouselItem key={number}><div className={`flex h-[124px] flex-col justify-between rounded-xl p-4 ${tone}`}>
          <span className="text-xs font-medium tracking-widest opacity-70">{number} / 03</span>
          <div><strong className="block text-xl leading-tight">{name}</strong><span className="text-xs">{subtitle}</span></div>
        </div></CarouselItem>
      )}
    </CarouselContent>
    <CarouselPrevious className="-left-9" /><CarouselNext className="-right-9" />
  </Carousel>
}
export function CommandDemo() {
  return <div className="w-full max-w-[288px]">
    <Command label="Project commands" className="rounded-xl border shadow-sm">
      <CommandInput placeholder="Find a command…" />
      <CommandList className="max-h-[132px]">
        <CommandEmpty>No matching commands.</CommandEmpty>
        <CommandGroup heading="Workspace">
          <CommandItem value="dashboard"><LayoutDashboard /> Dashboard</CommandItem>
          <CommandItem value="activity"><Activity /> Activity</CommandItem>
          <CommandItem value="settings"><Settings /> Settings</CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  </div>
}
export function ResizableDemo() {
  return <ResizablePanelGroup orientation="horizontal" aria-label="Resize the workspace panels" className="h-[134px] w-full max-w-[320px] rounded-xl border">
    <ResizablePanel id="workspace" defaultSize="58%" minSize="30%">
      <div className="flex h-full items-center justify-center bg-muted px-2 text-xs font-medium">Workspace</div>
    </ResizablePanel>
    <ResizableHandle withHandle aria-label="Resize panes" />
    <ResizablePanel id="details" defaultSize="42%" minSize="27%">
      <div className="flex h-full items-center justify-center px-2 text-xs font-medium">Details</div>
    </ResizablePanel>
  </ResizablePanelGroup>
}
