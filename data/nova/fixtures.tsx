import {useState} from "react"
import {Activity, CircleAlert, FolderOpen} from "lucide-react"

const stack = "w-full max-w-[288px] space-y-3 text-left text-sm"
export const fixtures = {
  alert: ({Alert, AlertTitle, AlertDescription}) => <Alert className="w-full max-w-[288px]"><CircleAlert/><AlertTitle>Changes not published</AlertTitle><AlertDescription>Your draft is saved for next time.</AlertDescription></Alert>,
  "alert-dialog": ({AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction}, {Button}, base) => {
    const [open,setOpen]=useState(false), [done,setDone]=useState(false);
    return <AlertDialog open={open} onOpenChange={setOpen}><AlertDialogTrigger {...(base ? {render:<Button variant="outline"/>} : {asChild:true})}>{base ? "Archive draft" : <Button variant="outline">Archive draft</Button>}</AlertDialogTrigger>{done && <output>Draft archived</output>}<AlertDialogContent size="sm" className="max-w-[calc(100%-24px)]!"><AlertDialogTitle>Archive this draft?</AlertDialogTitle><AlertDialogDescription>You can restore it later.</AlertDialogDescription><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={()=>{setDone(true);setOpen(false)}}>Archive</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  },
  avatar: ({Avatar, AvatarFallback}) => <div className="flex items-center gap-3 text-sm"><Avatar><AvatarFallback>JL</AvatarFallback></Avatar><div><strong className="block">Jordan Lee</strong><span className="text-muted-foreground">Design team</span></div></div>,
  card: ({Card,CardHeader,CardTitle,CardDescription,CardContent}, {Button}) => {
    const [saved,setSaved]=useState(false);
    return <Card className="w-full max-w-[268px]"><CardHeader><CardTitle>Workspace alerts</CardTitle><CardDescription>Get an alert when your team ships.</CardDescription></CardHeader><CardContent><Button onClick={()=>setSaved(!saved)}>{saved?"Enabled":"Enable alerts"}</Button></CardContent></Card>
  },
  collapsible: ({Collapsible,CollapsibleTrigger,CollapsibleContent}, {Button}, base) => <Collapsible className={stack}><CollapsibleTrigger {...(base ? {render:<Button variant="outline"/>} : {asChild:true})}>{base ? "Project details" : <Button variant="outline">Project details</Button>}</CollapsibleTrigger><CollapsibleContent className="rounded-lg border p-3">Updated today by the design team.</CollapsibleContent></Collapsible>,
  empty: ({Empty,EmptyDescription,EmptyHeader,EmptyMedia,EmptyTitle}) => <Empty className="w-full max-w-[288px] border p-4"><EmptyHeader><EmptyMedia variant="icon"><FolderOpen/></EmptyMedia><EmptyTitle>No folders yet</EmptyTitle><EmptyDescription>Start by organizing your drafts.</EmptyDescription></EmptyHeader></Empty>,
  kbd: ({Kbd,KbdGroup}) => <div className="flex items-center gap-3 text-sm">Quick search<KbdGroup><Kbd>Ctrl</Kbd><Kbd>K</Kbd></KbdGroup></div>,
  label: ({Label}) => <div className={stack}><Label htmlFor="nova-email">Email address</Label><input className="w-full rounded-lg border px-3 py-2" id="nova-email" type="email" placeholder="you@example.com" /></div>,
  popover: ({Popover,PopoverTrigger,PopoverContent,PopoverTitle,PopoverDescription}, {Button}, base) => <Popover><PopoverTrigger {...(base ? {render:<Button variant="outline"/>} : {asChild:true})}>{base ? "View details" : <Button variant="outline">View details</Button>}</PopoverTrigger><PopoverContent className="w-[min(210px,85vw)]"><PopoverTitle>Team visibility</PopoverTitle><PopoverDescription>Only members can see these drafts.</PopoverDescription></PopoverContent></Popover>,
  progress: ({Progress}, {Button}) => {
    const [value,setValue]=useState(30);
    return <div className={stack}><div className="flex justify-between">Importing files <output>{value}%</output></div><Progress value={value} aria-label="Importing files"/><Button variant="outline" size="sm" onClick={()=>setValue(Math.min(value+20,100))}>Advance</Button></div>
  },
  "radio-group": ({RadioGroup,RadioGroupItem}) => <RadioGroup className={stack} defaultValue="weekly" aria-label="Digest frequency">{["Daily","Weekly","Never"].map(name=><label key={name} className="flex items-center gap-2"><RadioGroupItem value={name.toLowerCase()} aria-label={name}/>{name}</label>)}</RadioGroup>,
  skeleton: ({Skeleton}, {Button}) => {
    const [loading,setLoading]=useState(true);
    return <div className={stack}>{loading?<div aria-label="Loading preview" className="space-y-2"><Skeleton className="h-4 w-32"/><Skeleton className="h-3 w-full"/><Skeleton className="h-3 w-3/4"/></div>:<div><strong>Release notes</strong><p>The latest changes are ready to read.</p></div>}<Button variant="outline" size="sm" onClick={()=>setLoading(!loading)}>{loading?"Finish loading":"Reset"}</Button></div>
  },
  table: ({Table,TableHeader,TableRow,TableHead,TableBody,TableCell}) => <div className="w-full max-w-[280px]"><Table aria-label="Recent releases"><TableHeader><TableRow><TableHead>Release</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody><TableRow><TableCell>Design tokens</TableCell><TableCell>Ready</TableCell></TableRow><TableRow><TableCell>Docs update</TableCell><TableCell>Draft</TableCell></TableRow></TableBody></Table></div>,
  toggle: ({Toggle}) => <Toggle variant="outline" aria-label="Show activity"><Activity/> Show activity</Toggle>,
  tooltip: ({TooltipProvider,Tooltip,TooltipTrigger,TooltipContent}, {Button}, base) => <TooltipProvider><Tooltip><TooltipTrigger {...(base ? {render:<Button variant="outline"/>} : {asChild:true})}>{base ? "Quick search" : <Button variant="outline">Quick search</Button>}</TooltipTrigger><TooltipContent>Open search with Ctrl + K</TooltipContent></Tooltip></TooltipProvider>,
}
