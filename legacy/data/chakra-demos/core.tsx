import * as C from "@chakra-ui/react";
import { useState } from "react";

const photo = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120"><path fill="#e2e8f0" d="M0 0h240v120H0z"/><path fill="#818cf8" d="m0 107 60-53 56 34 48-55 76 60v27H0z"/><circle fill="#fbbf24" cx="60" cy="28" r="12"/></svg>');
const tile = (text) => <C.Center key={text} p="3" bg="purple.subtle" borderRadius="md">{text}</C.Center>;
const entries = [
  ["summary", "Summary", "An overview of team activity."],
  ["details", "Details", "Two draft reports are ready for review."],
];
function Reveal(){const [open,setOpen]=useState(false); return <C.Stack><C.Button aria-expanded={open} onClick={()=>setOpen(!open)}>Toggle status</C.Button><C.Presence present={open} animationName={{_open:"fade-in",_closed:"fade-out"}} animationDuration="moderate"><C.Badge>Ready for review</C.Badge></C.Presence></C.Stack>}
export default {
  "absolute-center": () => <C.Box pos="relative" minH="104px" bg="purple.subtle" borderRadius="md"><C.AbsoluteCenter><C.Badge colorPalette="purple">Centered</C.Badge></C.AbsoluteCenter></C.Box>,
  "aspect-ratio": () => <C.AspectRatio ratio={2}><C.Image src={photo} alt="Illustrated mountains at sunset" borderRadius="md"/></C.AspectRatio>,
  "badge": () => <C.HStack><C.Badge colorPalette="green">Published</C.Badge><C.Badge colorPalette="purple">In review</C.Badge></C.HStack>,
  "blockquote": () => <C.Blockquote.Root colorPalette="purple"><C.Blockquote.Content>Small details make good tools easier to use.</C.Blockquote.Content><C.Blockquote.Caption>Design notebook</C.Blockquote.Caption></C.Blockquote.Root>,
  "box": () => <C.Box p="4" bg="purple.subtle" borderWidth="1px" borderRadius="lg">A flexible content container.</C.Box>,
  "center": () => <C.Center p="4" minH="80px" bg="purple.subtle" borderRadius="md">Centered content</C.Center>,
  "code": () => <C.Code colorPalette="purple">npm run build</C.Code>,
  "container": () => <C.Container maxW="230px" bg="purple.subtle" p="3" borderRadius="md">Constrained content</C.Container>,
  "em": () => <C.Text>Review the <C.Em>original source</C.Em> before publishing.</C.Text>,
  "flex": () => <C.Flex justify="space-between">{tile("Draft")}{tile("Published")}</C.Flex>,
  "float": () => <C.Box position="relative" p="5" borderWidth="1px" borderRadius="md"><C.Float><C.Badge colorPalette="purple">New</C.Badge></C.Float>Draft board</C.Box>,
  "for": () => <C.List.Root ps="4"><C.For each={["Outline", "Draft", "Review"]}>{item => <C.List.Item key={item}>{item}</C.List.Item>}</C.For></C.List.Root>,
  "format-byte": () => <C.Text>Archive size: <C.FormatByte value={2680000}/></C.Text>,
  "format-number": () => <C.Text>Completed: <C.FormatNumber value={0.72} style="percent"/></C.Text>,
  "grid": () => <C.Grid templateColumns="repeat(2,minmax(0,1fr))" gap="2">{["Draft","Review","Publish","Archive"].map(tile)}</C.Grid>,
  "group": () => <C.Group attached><C.Button variant="outline">Day</C.Button><C.Button variant="outline">Week</C.Button></C.Group>,
  "heading": () => <C.Stack gap="1"><C.Heading size="lg">Release notes</C.Heading><C.Text color="fg.muted" textStyle="sm">New tools for your workflow.</C.Text></C.Stack>,
  "highlight": () => <C.Text><C.Highlight query="review" styles={{bg:"purple.subtle", color:"purple.fg"}}>Your draft is ready to review.</C.Highlight></C.Text>,
  "icon": () => <C.HStack><C.Icon asChild color="purple.700" boxSize="6"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></C.Icon><C.Text>Verified</C.Text></C.HStack>,
  "image": () => <C.Image src={photo} alt="Illustrated mountains at sunset" borderRadius="md"/>,
  "kbd": () => <C.HStack><C.Kbd>Ctrl</C.Kbd><C.Text>+</C.Text><C.Kbd>K</C.Kbd></C.HStack>,
  "link": () => <C.Stack><C.Link href="#preview-notes" colorPalette="purple" variant="underline">Jump to notes</C.Link><C.Text id="preview-notes">Review summary</C.Text></C.Stack>,
  "list": () => <C.List.Root ps="4" as="ol"><C.List.Item>Open the draft</C.List.Item><C.List.Item>Review changes</C.List.Item></C.List.Root>,
  "locale-provider": () => <C.LocaleProvider locale="fr-FR"><C.Text><C.FormatNumber value={1350} style="currency" currency="EUR"/></C.Text></C.LocaleProvider>,
  "mark": () => <C.Text>Changes must be reviewed <C.Mark colorPalette="purple">before Friday</C.Mark>.</C.Text>,
  "presence": () => <Reveal/>,
  "separator": () => <C.Stack><C.Text>Draft settings</C.Text><C.Separator/><C.Text>Publishing settings</C.Text></C.Stack>,
  "show": () => <C.Show when={0} fallback={<C.Text>No drafts yet.</C.Text>}><C.Text>Drafts available</C.Text></C.Show>,
  "simple-grid": () => <C.SimpleGrid columns={2} gap="2">{["Draft","Review","Publish","Archive"].map(tile)}</C.SimpleGrid>,
  "skeleton": () => <C.Stack><C.Skeleton height="4" width="65%"/><C.Skeleton height="4" width="95%"/><C.Skeleton height="4" width="83%"/></C.Stack>,
  "spinner": () => <C.HStack><C.Spinner color="purple.500"/><C.Text>Syncing drafts…</C.Text></C.HStack>,
  "stack": () => <C.Stack gap="2"><C.Badge alignSelf="start">Label</C.Badge><C.Text>Stacked vertically with a fixed gap.</C.Text></C.Stack>,
  "status": () => <C.Status.Root colorPalette="green"><C.Status.Indicator/>All systems operational</C.Status.Root>,
  "tag": () => <C.Tag.Root colorPalette="purple"><C.Tag.Label>Design review</C.Tag.Label></C.Tag.Root>,
  "text": () => <C.Stack><C.Text fontWeight="semibold">Review summary</C.Text><C.Text color="fg.muted" textStyle="sm">Three drafts have changed since Monday.</C.Text></C.Stack>,
  "theme": () => <C.Theme appearance="dark" colorPalette="purple" p="4" borderRadius="md" bg="bg" color="fg"><C.Button>Scoped dark theme</C.Button></C.Theme>,
  "visually-hidden": () => <C.Button><C.VisuallyHidden>Save draft</C.VisuallyHidden><span aria-hidden="true">✓</span></C.Button>,
  "wrap": () => <C.Wrap gap="2">{["Workflow","Design","Drafts","Release","Review"].map(t=> <C.Badge key={t} colorPalette="purple">{t}</C.Badge>)}</C.Wrap>,
  "tabs": () => <C.Tabs.Root defaultValue="summary"><C.Tabs.List>{entries.map(([id,title])=> <C.Tabs.Trigger key={id} value={id}>{title}</C.Tabs.Trigger>)}</C.Tabs.List>{entries.map(([id,,body])=> <C.Tabs.Content key={id} value={id}>{body}</C.Tabs.Content>)}</C.Tabs.Root>,
  "accordion": () => <C.Accordion.Root collapsible>{entries.map(([id,title,body])=> <C.Accordion.Item key={id} value={id}><C.Accordion.ItemTrigger>{title}<C.Accordion.ItemIndicator/></C.Accordion.ItemTrigger><C.Accordion.ItemContent><C.Accordion.ItemBody>{body}</C.Accordion.ItemBody></C.Accordion.ItemContent></C.Accordion.Item>)}</C.Accordion.Root>,
};
