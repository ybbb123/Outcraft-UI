import {useState} from "react";
import {Check, FileText, GitBranch, MessageCircle, X} from "lucide-react";
const shell="w-full max-w-[272px] space-y-2 text-sm";
const options=["Astro","Nuxt","Remix","SvelteKit"];
const split=(base,Button,text)=>base?{render:<Button variant="outline"/>,children:text}:{asChild:true,children:<Button variant="outline">{text}</Button>};
const navClick=e=>e.preventDefault();
const december=new Date(2026,11,1);

export const paired = {
  attachment: ({Attachment,AttachmentMedia,AttachmentTitle,AttachmentDescription,AttachmentActions,AttachmentAction,AttachmentContent},{Button})=>{
    const [isAttached,setAttached]=useState(true);
    return <div className={shell}>{isAttached?<Attachment><AttachmentMedia><FileText/></AttachmentMedia><AttachmentContent><AttachmentTitle>launch-notes.txt</AttachmentTitle><AttachmentDescription>Text document · 2 KB</AttachmentDescription></AttachmentContent><AttachmentActions><AttachmentAction aria-label="Remove attachment" onClick={()=>setAttached(false)}><X/></AttachmentAction></AttachmentActions></Attachment>:<Button variant="outline" onClick={()=>setAttached(true)}>Restore attachment</Button>}</div>;
  },
  bubble: ({BubbleGroup,Bubble,BubbleContent})=><BubbleGroup className={shell}><Bubble><BubbleContent>Preview ready for review?</BubbleContent></Bubble><Bubble align="end" variant="outline"><BubbleContent>Yes, just shipped it.</BubbleContent></Bubble></BubbleGroup>,
  calendar: ({Calendar})=>{
    const [date,setDate]=useState(new Date(2026,11,12));return <div className="nova-compact-calendar grid place-items-center gap-1"><Calendar mode="single" selected={date} onSelect={setDate} defaultMonth={december} className="rounded-lg border [--cell-size:27px]" /><output className="text-xs text-muted-foreground">{date?date.toLocaleDateString("en-GB",{month:"long",day:"numeric",year:"numeric"}):"No date selected"}</output></div>;
  },
  "code-block": ({CodeBlock,CodeBlockHeader,CodeBlockTitle,CodeBlockContent})=><CodeBlock className="w-[min(100%,250px)]"><CodeBlockHeader><CodeBlockTitle>preview.ts</CodeBlockTitle></CodeBlockHeader><CodeBlockContent lineNumbers>{"const label = \"Preview\";\nrender(label);"}</CodeBlockContent></CodeBlock>,
  combobox: ({Combobox,ComboboxInput,ComboboxContent,ComboboxEmpty,ComboboxList,ComboboxItem})=>
    <div className="w-full max-w-[240px]"><Combobox items={options}><ComboboxInput placeholder="Choose a framework" aria-label="Framework"/><ComboboxContent><ComboboxEmpty>No matches.</ComboboxEmpty><ComboboxList>{name=><ComboboxItem value={name} key={name}>{name}</ComboboxItem>}</ComboboxList></ComboboxContent></Combobox></div>,
  "context-menu": ({ContextMenu,ContextMenuTrigger,ContextMenuContent,ContextMenuItem})=>{
    const [chosen,setChosen]=useState("");
    return <div className="grid place-items-center gap-2 text-sm"><ContextMenu><ContextMenuTrigger tabIndex={0} className="grid h-20 w-48 touch-none place-items-center rounded-lg border border-dashed text-center select-none">Right-click or hold</ContextMenuTrigger><ContextMenuContent className="min-w-32"><ContextMenuItem onClick={()=>setChosen("Pinned note")}>Pin note</ContextMenuItem><ContextMenuItem onClick={()=>setChosen("Moved to drafts")}>Move to drafts</ContextMenuItem></ContextMenuContent></ContextMenu><output>{chosen}</output></div>;
  },
  drawer: ({Drawer,DrawerTrigger,DrawerContent,DrawerTitle,DrawerDescription,DrawerHeader,DrawerFooter,DrawerClose},{Button},base)=>
    <Drawer><DrawerTrigger {...split(base,Button,"Open summary")}/><DrawerContent><DrawerHeader><DrawerTitle>Release summary</DrawerTitle><DrawerDescription>Three updates are ready to review.</DrawerDescription></DrawerHeader><DrawerFooter><DrawerClose {...split(base,Button,"Done")}/></DrawerFooter></DrawerContent></Drawer>,
  "input-otp": ({InputOTP,InputOTPGroup,InputOTPSlot,InputOTPSeparator})=>{
    const [complete,setComplete]=useState(false);return <div className="grid place-items-center gap-2 text-sm"><InputOTP maxLength={6} inputMode="numeric" pattern="[0-9]+" aria-label="Six digit code" onChange={v=>setComplete(v.length===6)}><InputOTPGroup>{[0,1,2].map(i=><InputOTPSlot index={i} key={i}/>)}</InputOTPGroup><InputOTPSeparator/><InputOTPGroup>{[3,4,5].map(i=><InputOTPSlot index={i} key={i}/>)}</InputOTPGroup></InputOTP><output className="text-xs text-muted-foreground">{complete?"Code entered":"Enter six digits"}</output></div>;
  },
  marker: ({Marker,MarkerIcon,MarkerContent})=><div className="flex items-center gap-2 text-sm"><Marker><MarkerIcon><GitBranch/></MarkerIcon><MarkerContent>preview/next</MarkerContent></Marker><span className="text-muted-foreground">Source branch</span></div>,
  menubar: ({Menubar,MenubarMenu,MenubarTrigger,MenubarContent,MenubarItem})=>{
    const [choice,setChoice]=useState("");
    return <div className="grid place-items-center gap-1 text-sm"><Menubar><MenubarMenu><MenubarTrigger>File</MenubarTrigger><MenubarContent><MenubarItem onClick={()=>setChoice("Created draft")}>New draft</MenubarItem></MenubarContent></MenubarMenu><MenubarMenu><MenubarTrigger>View</MenubarTrigger><MenubarContent><MenubarItem onClick={()=>setChoice("Compact view")}>Compact view</MenubarItem></MenubarContent></MenubarMenu></Menubar><output>{choice}</output></div>;
  },
  message: ({MessageGroup,Message,MessageAvatar,MessageContent,MessageHeader,MessageFooter})=>
    <MessageGroup className={shell}><Message><MessageAvatar><span className="grid size-6 place-content-center rounded-full bg-blue-100 text-xs">JL</span></MessageAvatar><MessageContent><MessageHeader><strong>Jordan</strong></MessageHeader><div>How’s the mobile spacing?</div><MessageFooter>10:42</MessageFooter></MessageContent></Message><Message align="end"><MessageContent><MessageHeader><strong>Riley</strong></MessageHeader><div>Clean on the small screen.</div><MessageFooter>10:43</MessageFooter></MessageContent></Message></MessageGroup>,
  "navigation-menu": ({NavigationMenu,NavigationMenuList,NavigationMenuItem,NavigationMenuTrigger,NavigationMenuContent,NavigationMenuLink})=>{
    const [selected,setSelected]=useState("");const go=(e,label)=>{navClick(e);setSelected(label)};
    return <div className="grid min-h-30 place-items-start justify-items-center gap-1"><NavigationMenu><NavigationMenuList><NavigationMenuItem><NavigationMenuTrigger>Explore</NavigationMenuTrigger><NavigationMenuContent><div className="grid w-40 gap-1"><NavigationMenuLink href="#components" onClick={e=>go(e,"Components")}>Components</NavigationMenuLink><NavigationMenuLink href="#patterns" onClick={e=>go(e,"Patterns")}>Patterns</NavigationMenuLink></div></NavigationMenuContent></NavigationMenuItem><NavigationMenuItem><NavigationMenuLink href="#about" onClick={e=>go(e,"About")}>About</NavigationMenuLink></NavigationMenuItem></NavigationMenuList></NavigationMenu><output className="text-center text-sm">{selected}</output></div>;
  },
  trace: ({Trace,TraceLine,TraceTitle,TraceIcon,TraceDescription,TraceCollapsible,TraceCollapsibleTrigger,TraceCollapsibleContent})=><Trace className={shell}><TraceLine><TraceIcon><Check/></TraceIcon><TraceTitle>Checked component metadata</TraceTitle></TraceLine><TraceCollapsible><TraceCollapsibleTrigger><TraceLine><TraceIcon><MessageCircle/></TraceIcon><TraceTitle>View review notes</TraceTitle></TraceLine></TraceCollapsibleTrigger><TraceCollapsibleContent><TraceDescription>All controls fit at phone width.</TraceDescription></TraceCollapsibleContent></TraceCollapsible></Trace>,
};
