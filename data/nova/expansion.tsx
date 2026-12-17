import { useState } from "react";
import { ArrowLeft, Check, FileText, Minus, Plus, Search } from "lucide-react";

const stack = "w-full max-w-[264px] space-y-3 text-left text-sm";
const quiet = "text-muted-foreground";
const sample = "overflow-hidden rounded-lg border bg-muted/60";
function trigger(Base, Button, text) {
  return Base ? {render:<Button variant="outline"/>,children:text}
    : {asChild:true,children:<Button variant="outline">{text}</Button>};
}
export const expansion = {
  accordion: ({Accordion,AccordionItem,AccordionTrigger,AccordionContent}) => <Accordion className={stack} defaultValue={["design"]}><AccordionItem value="design"><AccordionTrigger>Design notes</AccordionTrigger><AccordionContent>Use a clear title and keep related actions together.</AccordionContent></AccordionItem><AccordionItem value="handoff"><AccordionTrigger>Delivery checklist</AccordionTrigger><AccordionContent>Attach the prototype and verify the mobile layout.</AccordionContent></AccordionItem></Accordion>,
  "aspect-ratio": ({AspectRatio}) => <div className="w-full max-w-[240px]"><AspectRatio ratio={16/9}><div data-ratio-sample className="grid h-full place-content-center rounded-lg bg-linear-to-br from-blue-100 to-violet-100 text-blue-950"><strong>16 : 9</strong></div></AspectRatio></div>,
  badge: ({Badge}) => <div className="flex flex-wrap items-center justify-center gap-2"><Badge><Check/> Ready</Badge><Badge variant="secondary">Draft</Badge><Badge variant="outline">In review</Badge></div>,
  breadcrumb: ({Breadcrumb,BreadcrumbList,BreadcrumbItem,BreadcrumbLink,BreadcrumbSeparator,BreadcrumbPage}) => <Breadcrumb><BreadcrumbList><BreadcrumbItem><BreadcrumbLink href="#workspace">Workspace</BreadcrumbLink></BreadcrumbItem><BreadcrumbSeparator/><BreadcrumbItem><BreadcrumbLink href="#library">Library</BreadcrumbLink></BreadcrumbItem><BreadcrumbSeparator/><BreadcrumbItem><BreadcrumbPage>Colors</BreadcrumbPage></BreadcrumbItem></BreadcrumbList></Breadcrumb>,
  button: ({Button})=>{const [saved,setSaved]=useState(false);return <Button onClick={()=>setSaved(x=>!x)}>{saved?<Check/>:<Plus/>}{saved?"Added":"Add item"}</Button>},
  "button-group": ({ButtonGroup,ButtonGroupSeparator},{Button})=>{const [count,setCount]=useState(1);return <div className="flex flex-col items-center gap-2"><ButtonGroup><Button aria-label="Decrease copies" variant="outline" onClick={()=>setCount(n=>Math.max(1,n-1))}><Minus/></Button><ButtonGroupSeparator/><Button aria-label="Increase copies" variant="outline" onClick={()=>setCount(n=>n+1)}><Plus/></Button></ButtonGroup><output aria-live="polite">{count} {count===1?"copy":"copies"}</output></div>},
  carousel: ({Carousel,CarouselContent,CarouselItem,CarouselPrevious,CarouselNext}) => <Carousel className="w-[min(calc(100%-88px),176px)]" aria-label="Color collection"><CarouselContent>{[["Glacier","bg-sky-100 text-sky-950"],["Lilac","bg-violet-100 text-violet-950"],["Clover","bg-emerald-100 text-emerald-950"]].map(([label,shade])=><CarouselItem key={label}><div className={"grid h-24 place-content-center rounded-lg font-medium "+shade}>{label}</div></CarouselItem>)}</CarouselContent><CarouselPrevious className="-left-10!"/><CarouselNext className="-right-10!"/></Carousel>,
  checkbox: ({Checkbox}) => <label className="flex items-center gap-2 text-sm"><Checkbox aria-label="Include a copy"/> Include a copy</label>,
  command: ({Command,CommandInput,CommandList,CommandEmpty,CommandGroup,CommandItem}) => {
    const [active,setActive]=useState("");return <div className={stack}><Command className="max-h-32 border"><CommandInput placeholder="Find an action"/><CommandList><CommandEmpty>No results</CommandEmpty><CommandGroup>{["Open docs","Share link","View drafts"].map(x=><CommandItem key={x} onSelect={()=>setActive(x)}>{x}</CommandItem>)}</CommandGroup></CommandList></Command>{active && <output>{active} selected</output>}</div>;
  },
  dialog: ({Dialog,DialogTrigger,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter,DialogClose},{Button},base) => <Dialog><DialogTrigger {...trigger(base,Button,"Open draft")}/><DialogContent className="max-w-[calc(100%-24px)]! sm:max-w-sm!"><DialogHeader><DialogTitle>Review your draft</DialogTitle><DialogDescription>Changes are saved locally as you edit.</DialogDescription></DialogHeader><DialogFooter><DialogClose {...trigger(base,Button,"Done")}/></DialogFooter></DialogContent></Dialog>,
  direction: ({DirectionProvider,useDirection},{Button},base) => {
    const [rtl,setRtl]=useState(false), dir=rtl?"rtl":"ltr";
    const Value=()=>{const current=useDirection();return <div dir={current} className="flex items-center gap-2 rounded-md border p-2"><ArrowLeft className={current==="rtl"?"size-4 rotate-180":"size-4"}/><output>{current==="rtl"?"Right to left":"Left to right"}</output></div>};
    return <div className={stack}><DirectionProvider {...(base?{direction:dir}:{dir})}><Value/></DirectionProvider><Button size="sm" variant="outline" onClick={()=>setRtl(x=>!x)}>Switch direction</Button></div>;
  },
  "dropdown-menu": ({DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuItem},{Button},base)=>{
    const [selected,setSelected]=useState("");return <div className="grid place-items-center gap-2"><DropdownMenu><DropdownMenuTrigger {...trigger(base,Button,"Sort results")}/><DropdownMenuContent className="min-w-36"><DropdownMenuItem onClick={()=>setSelected("Newest first")}>Newest first</DropdownMenuItem><DropdownMenuItem onClick={()=>setSelected("Name A–Z")}>Name A–Z</DropdownMenuItem></DropdownMenuContent></DropdownMenu><output>{selected}</output></div>;
  },
  field: ({Field,FieldLabel,FieldDescription,FieldError},{Button})=>{
    const [error,setError]=useState(false), [value,setValue]=useState(""); const check=()=>setError(!value.trim());return <div className={stack}><Field data-invalid={error||undefined}><FieldLabel htmlFor="team">Team name</FieldLabel><input id="team" name="team" value={value} onChange={e=>setValue(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")check()}} aria-invalid={error} className="w-full rounded-md border px-2 py-1.5" placeholder="Design team"/><FieldDescription>Visible to workspace members.</FieldDescription>{error && <FieldError>Enter a team name.</FieldError>}</Field><Button type="button" size="sm" onClick={check}>Validate</Button></div>;
  },
  "hover-card": ({HoverCard,HoverCardTrigger,HoverCardContent},_,base) => {
    const [open,setOpen]=useState(false);
    const link=<a className="text-sm underline" href="#profile" onClick={e=>{e.preventDefault();setOpen(true)}}>@jordan</a>;
    return <HoverCard open={open} onOpenChange={setOpen}><HoverCardTrigger {...(base?{render:link}:{asChild:true,children:link})}>{base?"@jordan":link}</HoverCardTrigger><HoverCardContent className="w-48"><strong>Jordan Lee</strong><p className="text-sm text-muted-foreground">Design systems contributor.</p></HoverCardContent></HoverCard>;
  },
  input: ({Input})=><label className={stack}>Workspace slug<Input className="mt-1" placeholder="team-site" aria-label="Workspace slug"/></label>,
  "input-group": ({InputGroup,InputGroupAddon,InputGroupInput}) => <InputGroup className="w-full max-w-[240px]"><InputGroupAddon><Search aria-hidden="true"/></InputGroupAddon><InputGroupInput aria-label="Search docs" placeholder="Search docs"/></InputGroup>,
  item: ({Item,ItemMedia,ItemContent,ItemTitle,ItemDescription,ItemActions},{Button})=>{
    const [done,setDone]=useState(false);return <Item variant="outline" className="w-full max-w-[276px]"><ItemMedia variant="icon"><FileText/></ItemMedia><ItemContent><ItemTitle>Design spec</ItemTitle><ItemDescription>{done?"Marked as read":"Updated today"}</ItemDescription></ItemContent><ItemActions><Button aria-label="Mark as read" variant="ghost" size="icon-sm" onClick={()=>setDone(true)}><Check/></Button></ItemActions></Item>;
  },
  "native-select": ({NativeSelect,NativeSelectOption})=><label className={stack}>Density<NativeSelect className="mt-1" aria-label="Density" defaultValue="compact"><NativeSelectOption value="compact">Compact</NativeSelectOption><NativeSelectOption value="comfortable">Comfortable</NativeSelectOption><NativeSelectOption value="spacious">Spacious</NativeSelectOption></NativeSelect></label>,
  pagination: ({Pagination,PaginationContent,PaginationItem,PaginationLink,PaginationNext})=>{
    const [page,setPage]=useState(1);const activate=(e,n)=>{e.preventDefault();setPage(n)};return <Pagination><PaginationContent>{[1,2,3].map(n=><PaginationItem key={n}><PaginationLink role="link" href={"#page-"+n} isActive={page===n} onClick={e=>activate(e,n)}>{n}</PaginationLink></PaginationItem>)}<PaginationItem><PaginationNext href="#next" onClick={e=>activate(e,Math.min(3,page+1))}/></PaginationItem></PaginationContent></Pagination>;
  },
  resizable: ({ResizablePanelGroup,ResizablePanel,ResizableHandle})=><ResizablePanelGroup orientation="horizontal" className={"max-h-28! max-w-[252px] "+sample}><ResizablePanel defaultSize="50%" minSize="24%"><div className="grid h-full min-h-24 place-content-center text-xs">Editor</div></ResizablePanel><ResizableHandle withHandle aria-label="Resize panels"/><ResizablePanel defaultSize="50%" minSize="24%"><div className="grid h-full min-h-24 place-content-center bg-background text-xs">Preview</div></ResizablePanel></ResizablePanelGroup>,
  "scroll-area": ({ScrollArea})=><ScrollArea className="h-28 w-[226px] rounded-lg border"><div className="space-y-2 px-3 py-2 text-sm">{["Aurora","Carbon","Denim","Evergreen","Frost","Graphite","Indigo","Juniper","Lavender"].map(name=><div key={name} className="border-b pb-1">{name}</div>)}</div></ScrollArea>,
  select: ({Select,SelectTrigger,SelectValue,SelectContent,SelectItem},_,base)=>{
    const items=[{label:"Personal",value:"personal"},{label:"Team",value:"team"}];return <Select {...(base?{items}:{})} defaultValue="personal"><SelectTrigger aria-label="Workspace type" className="w-40"><SelectValue/></SelectTrigger><SelectContent>{items.map(({value,label})=><SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>;
  },
  separator: ({Separator})=><div className={stack}><strong>Project settings</strong><Separator/><div className={quiet}>General · Access · Billing</div></div>,
  sheet: ({Sheet,SheetTrigger,SheetContent,SheetHeader,SheetTitle,SheetDescription},{Button},base) => <Sheet><SheetTrigger {...trigger(base,Button,"Preview settings")}/><SheetContent className="max-w-[calc(100%-26px)]!"><SheetHeader><SheetTitle>Preview settings</SheetTitle><SheetDescription>These controls only affect this demo.</SheetDescription></SheetHeader></SheetContent></Sheet>,
  slider: ({Slider}) => {const [value,setValue]=useState(40);return <div className={stack}><div className="flex justify-between">Zoom <output>{value}%</output></div><Slider defaultValue={[40]} getAriaLabel={()=>"Zoom"} min={0} max={100} onValueChange={v=>setValue(Array.isArray(v)?v[0]:v)}/></div>},
  spinner: ({Spinner},{Button})=>{const [loading,setLoading]=useState(true);return <Button variant="outline" aria-label={loading?"Syncing files":"Files synced"} onClick={()=>setLoading(x=>!x)}>{loading?<Spinner aria-hidden="true"/>:<Check/>}{loading?"Syncing files":"Files synced"}</Button>},
  switch: ({Switch})=><label className="flex items-center gap-2 text-sm"><Switch defaultChecked aria-label="Allow updates"/> Allow updates</label>,
  tabs: ({Tabs,TabsList,TabsTrigger,TabsContent}) => <Tabs defaultValue="overview" className={stack}><TabsList><TabsTrigger value="overview">Overview</TabsTrigger><TabsTrigger value="activity">Activity</TabsTrigger></TabsList><TabsContent value="overview" className="min-h-7">3 active projects</TabsContent><TabsContent value="activity" className="min-h-7">Two releases this week</TabsContent></Tabs>,
  textarea: ({Textarea})=><label className={stack}>Handoff notes<Textarea className="mt-1" placeholder="Add a note for your team" aria-label="Handoff notes"/></label>,
  toast: ({Toaster,toast},{Button})=><><Button variant="outline" onClick={()=>toast.add({type:"success",title:"Draft saved",description:"Synced to this workspace."})}>Save draft</Button><Toaster/></>,
  "toggle-group": ({ToggleGroup,ToggleGroupItem},_,base)=><ToggleGroup {...(base?{}:{type:"multiple"})} defaultValue={["label"]} variant="outline" aria-label="Item fields"><ToggleGroupItem value="label" aria-label="Show label">Label</ToggleGroupItem><ToggleGroupItem value="code" aria-label="Show code">Code</ToggleGroupItem></ToggleGroup>,
};
