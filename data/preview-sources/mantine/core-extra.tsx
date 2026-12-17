import { useRef, useState } from "react";
import * as M from "@mantine/core";
import { useReducedMotion, type SetFloatingWindowPosition } from "@mantine/hooks";
import { mount } from "./frame";

const choices = ["Design", "Engineering", "Operations"];
const sections = ["Overview", "Palette", "Handoff"];
const channels = ["In progress", "Awaiting review", "Approved", "Archived"];
const files = [
  {value: "design", label: "Design", children: [{value: "wireframes", label: "Wireframes"}, {value: "tokens", label: "Tokens"}]},
  {value: "team", label: "Team", children: [{value: "briefs", label: "Briefs"}, {value: "notes", label: "Notes"}]},
];
const cities = [
  {value: "Asia", label: "Asia", children: [{value: "Singapore", label: "Singapore"}, {value: "Tokyo", label: "Tokyo"}]},
  {value: "Europe", label: "Europe", children: [{value: "Oslo", label: "Oslo"}, {value: "Helsinki", label: "Helsinki"}]},
];
const profiles = [{id: "mira", display: "Mira Chen"}, {id: "nora", display: "Nora Tan"}, {id: "lee", display: "Lee Park"}];
const dropdown = {withinPortal: false, position: "bottom" as const, offset: 4};
const imageSvg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 158'><defs><linearGradient id='s' x2='1' y2='1' gradientUnits='objectBoundingBox'><stop stop-color='#162554'/><stop offset='1' stop-color='#6741d9'/></linearGradient></defs><path fill='url(#s)' d='M0 0h320v158H0z'/><circle fill='#a5d8ff' cx='240' cy='37' r='18'/><path fill='#6c64dd' d='M0 133 98 46l49 49 49-29 92 92H0z'/><path fill='#344298' d='M93 158l113-65 114 47v18z'/></svg>";
const background = "data:image/svg+xml;base64," + btoa(imageSvg);

function Art({after}: {after?: boolean}) {
  return <svg className="mc-art" aria-hidden="true" viewBox="0 0 320 148" preserveAspectRatio="xMidYMid slice">
    <rect width="320" height="148" fill={after ? "#e0e7ff" : "#ecf3f3"} />
    <path d="M40 123 Q86 41 141 85 T226 50 T284 24" fill="none" stroke={after ? "#6741d9" : "#8da29f"} strokeWidth="5" strokeLinecap="round" />
    <path d="M40 123 Q86 41 141 85 T226 50 T284 24V135H40Z" fill={after ? "#a8b5ff" : "#c3d6d2"} opacity=".44" />
    {[[40,123],[141,85],[226,50],[284,24]].map(([x,y])=><circle key={x} cx={x} cy={y} r="5" fill={after ? "#4833b4" : "#466562"} />)}
  </svg>;
}

function StudioCombobox() {
  const store = M.useCombobox({onDropdownClose: () => store.resetSelectedOption()});
  const [picked, setPicked] = useState("Design");
  return <M.Combobox store={store} withinPortal={false} onOptionSubmit={(item) => {setPicked(item); store.closeDropdown();}}>
    <M.Combobox.Target>
      <M.InputBase label="Team assignment" size="sm" component="button" onClick={() => store.toggleDropdown()}
        rightSection={<M.Combobox.Chevron />} rightSectionPointerEvents="none">{picked}</M.InputBase>
    </M.Combobox.Target>
    <M.Combobox.Dropdown><M.Combobox.Options>
      {choices.map(name=><M.Combobox.Option key={name} value={name} active={picked===name}>{name}</M.Combobox.Option>)}
    </M.Combobox.Options></M.Combobox.Dropdown>
  </M.Combobox>;
}

function MovingIndicator() {
  const [picked,setPicked] = useState("Palette");
  const [parent,setParent] = useState<HTMLDivElement | null>(null);
  const [target,setTarget] = useState<HTMLButtonElement | null>(null);
  return <M.Stack gap={8}><div ref={setParent} className="mc-indicator">
      {sections.map(name=><M.UnstyledButton key={name} ref={name===picked?setTarget:undefined}
        aria-pressed={name===picked} onClick={()=>setPicked(name)}>{name}</M.UnstyledButton>)}
      <M.FloatingIndicator target={target} parent={parent} className="mc-indicator-marker" />
    </div><M.Text size="xs" c="dimmed" ta="center">{picked} selected</M.Text></M.Stack>;
}

function WindowDemo() {
  const position = useRef<SetFloatingWindowPosition | null>(null);
  return <M.Stack gap={8}>
    <M.Text fw={600} size="sm">Canvas inspector</M.Text>
    <M.Text size="xs" c="dimmed">Drag the note by its title bar.</M.Text>
    <M.Button variant="light" size="xs" onClick={()=>position.current?.({bottom:14,right:14})}>Reset position</M.Button>
    <M.FloatingWindow setPositionRef={position} withinPortal={false} constrainToViewport constrainOffset={8}
      initialPosition={{bottom:14,right:14}} dragHandleSelector=".mc-grip" w={152} p={8} shadow="md" withBorder>
      <M.Text className="mc-grip" fw={650} size="xs">↔  Review note</M.Text>
      <M.Text size="xs" c="dimmed" mt={4}>Spacing is approved.</M.Text>
    </M.FloatingWindow>
  </M.Stack>;
}

function ContentsDemo() {
  const host = useRef<HTMLDivElement | null>(null);
  return <div className="mc-contents">
    <M.TableOfContents variant="light" size="xs" minDepthToOffset={3}
      scrollSpyOptions={{selector: ".mc-contents-scroll h3", scrollHost: host, offset: 8}}
      getControlProps={({data})=>({children:data.value,onClick:()=>host.current?.scrollTo({top:data.getNode().offsetTop - 5})})} />
    <div ref={host} className="mc-contents-scroll" tabIndex={0} aria-label="Studio brief">
      {sections.map((name,i)=><section key={name}><h3>{name}</h3><p>{["A short brief for the studio.","Accent colours for clear state changes.","Send the reviewed files to the team."][i]}</p></section>)}
    </div>
  </div>;
}

function TourDemo() {
  const [open,setOpen] = useState(false);
  return <M.Stack gap={10}>
    <M.Group justify="space-between" align="center"><M.Text size="sm" fw={650}>Studio tools</M.Text>
      <M.Button size="compact-xs" variant="light" onClick={()=>setOpen(true)}>Take tour</M.Button></M.Group>
    <M.Group grow gap={8}><M.Badge id="mc-inbox" size="lg" variant="light">Inbox</M.Badge>
      <M.Badge id="mc-review" size="lg" variant="light" color="teal">Review</M.Badge></M.Group>
    {open && <M.Tour active onClose={()=>setOpen(false)} withinPortal={false} maxWidth={194}
      withCloseButton={false} withScrollIntoView={false} labels={{next:"Next",back:"Back",close:"Done"}}>
      <M.Tour.Step target="#mc-inbox" position="bottom" title="Catch new briefs">Inbox gathers new requests.</M.Tour.Step>
      <M.Tour.Step target="#mc-review" position="bottom" title="Check your drafts">Review shows work awaiting feedback.</M.Tour.Step>
    </M.Tour>}
  </M.Stack>;
}

function CoreExtra({id}: {id: string}) {
  const [open,setOpen] = useState(id==="affix");
  const [text,setText] = useState("Draft");
  const [num,setNum] = useState(48);
  const reduceMotion = useReducedMotion();
  switch (id) {
    case 'affix': return (
      <M.Stack gap={8}><M.Text size="sm" fw={650}>Quick actions</M.Text>
        <M.Button variant="light" size="xs" onClick={()=>setOpen(!open)}>{open ? "Hide floating action" : "Show floating action"}</M.Button>
        {open && <M.Affix withinPortal={false} position={{bottom:12,right:12}}><M.Button size="compact-xs" onClick={()=>setOpen(false)}>Done</M.Button></M.Affix>}
      </M.Stack>
    );
    case 'angle-slider': return <M.Stack align="center" gap={10}><M.Text size="xs" c="dimmed">Object rotation</M.Text>
      <M.AngleSlider size={92} thumbSize={16} step={15} defaultValue={45} withLabel aria-label="Object rotation" /></M.Stack>;
    case 'app-shell': return (
      <M.AppShell mode="static" h={136} header={{height:32}} navbar={{width:88,breakpoint:0,collapsed:{desktop:open,mobile:open}}}
        padding={8} className="mc-app-shell" data-nav-hidden={open}>
        <M.AppShell.Header><M.Group px={8} h="100%" gap={8}><M.Burger opened={!open} onClick={()=>setOpen(!open)} size={14} aria-label="Toggle workspace navigation"/><M.Text size="xs" fw={700}>Studio</M.Text></M.Group></M.AppShell.Header>
        <M.AppShell.Navbar p={6}><M.NavLink label="Projects" active styles={{label:{fontSize:10}}}/></M.AppShell.Navbar>
        <M.AppShell.Main><M.Text size="xs" fw={650}>Atlas review</M.Text><M.Text size="xs" c="dimmed">Two tasks open.</M.Text></M.AppShell.Main>
      </M.AppShell>
    );
    case 'background-image': return <M.BackgroundImage src={background} radius="md" className="mc-background">
      <M.Text c="white" fw={700} size="sm">North ridge</M.Text><M.Text size="xs" c="white">Original landscape study</M.Text>
    </M.BackgroundImage>;
    case 'cascader': return <M.Cascader size="sm" label="Workshop location" data={cities}
      placeholder="Choose a region" withColumns maxDisplayedLevels={2} columnWidth={105} searchable maxDropdownHeight={115} comboboxProps={dropdown} />;
    case 'color-wheel': return <M.Stack align="center" gap={8}><M.ColorWheel size={104} thickness={14} step={5} value={num} onChange={setNum}
      withThumbIndicator aria-label="Accent hue" /><M.Text size="xs" c="dimmed" role="status">Hue · {num}°</M.Text></M.Stack>;
    case 'combobox': return <StudioCombobox />;
    case 'combobox-popover': return <M.ComboboxPopover data={choices} defaultValue="Design" maxDropdownHeight={120}
      comboboxProps={dropdown} onChange={(choice)=>setText(choice ?? "No team")}>
      <M.ComboboxPopover.Target><M.Button size="xs" variant="light">Team: {text==="Draft" ? "Design" : text}</M.Button></M.ComboboxPopover.Target>
    </M.ComboboxPopover>;
    case 'compare-slider': return (
      <M.CompareSlider h={126} position={num} aria-label="Compare two chart treatments"
        before={<Art />} after={<Art after />} withHandle keyboardStep={10} onPositionChange={setNum}>
        <span className="mc-visually-hidden" role="status">Comparison position {Math.round(num)} percent</span>
      </M.CompareSlider>
    );
    case 'data-list': return <M.DataList orientation="horizontal" size="sm">
      {Object.entries({Collection:"Atlas", Stage:"In review", Owner:"Mira"}).map(([label,value])=><M.DataList.Item key={label}><M.DataList.ItemLabel>{label}</M.DataList.ItemLabel><M.DataList.ItemValue>{value}</M.DataList.ItemValue></M.DataList.Item>)}
    </M.DataList>;
    case 'empty-state': return <M.EmptyState size="xs" title={open?"Brief created":"No briefs yet"}
      description={open?"Your workspace is ready.":"Add a brief to start the review."} color={open?"teal":"indigo"} icon={<span aria-hidden="true">{open?"✓":"＋"}</span>}>
      <M.Button variant="light" size="compact-xs" onClick={()=>setOpen(!open)}>{open?"Start over":"Create brief"}</M.Button>
    </M.EmptyState>;
    case 'floating-indicator': return <MovingIndicator />;
    case 'floating-window': return <WindowDemo />;
    case 'marquee': return <M.Stack gap={10}><M.Marquee key={open?"paused":"running"} duration={open?0:8400} repeat={3} pauseOnHover
      className={open ? "mc-marquee-paused" : undefined} gap={8}>{["Field notes","Studio tools","Colour systems","Built for the web"].map((name,i)=><M.Badge size="lg" key={name} color={i%2?"teal":"indigo"} variant="light">{name}</M.Badge>)}</M.Marquee>
      <M.Button size="compact-xs" variant="subtle" aria-pressed={open} onClick={()=>setOpen(!open)}>{open?"Play marquee":"Pause marquee"}</M.Button></M.Stack>;
    case 'mask-input': return <M.MaskInput size="sm" label="Order reference" mask="99-9999" placeholder="00-0000"
      defaultValue="27-4001" onComplete={(value)=>setText(value)} description={text==="Draft"?"Format: 00-0000":`Reference · ${text}`} />;
    case 'mentions': return <M.Mentions size="sm" minRows={2} maxRows={2} label="Review note"
      placeholder="Type @ to mention someone" suggestionsDisplay="overlay" suggestionsPlacement="below"
      comboboxProps={dropdown} maxDropdownHeight={90}>
      <M.Mentions.Mention trigger="@" data={profiles} />
    </M.Mentions>;
    case 'menubar': return <M.Stack gap={8}><M.Menubar loop>
      <M.Menubar.Menu withinPortal={false}><M.Menubar.Target><M.Button variant="subtle" size="compact-sm">File</M.Button></M.Menubar.Target>
        <M.Menubar.Dropdown><M.Menu.Item onClick={()=>setText("Revision saved")}>Save revision</M.Menu.Item><M.Menu.Item onClick={()=>setText("Draft created")}>New draft</M.Menu.Item></M.Menubar.Dropdown></M.Menubar.Menu>
      <M.Menubar.Menu withinPortal={false}><M.Menubar.Target><M.Button variant="subtle" size="compact-sm">View</M.Button></M.Menubar.Target>
        <M.Menubar.Dropdown><M.Menu.Item onClick={()=>setText("Grid enabled")}>Show grid</M.Menu.Item></M.Menubar.Dropdown></M.Menubar.Menu>
    </M.Menubar><M.Text size="xs" c="dimmed" role="status">{text}</M.Text></M.Stack>;
    case 'overflow-list': return <M.OverflowList data={channels} w="100%" gap={5} maxRows={1} maxVisibleItems={2}
      renderItem={label=><M.Badge size="sm" variant="light" color="indigo">{label}</M.Badge>}
      renderOverflow={items=><span><M.Menu withinPortal={false}><M.Menu.Target><M.Button size="compact-xs" variant="light" aria-label={`${items.length} more statuses`}>+{items.length}</M.Button></M.Menu.Target>
        <M.Menu.Dropdown>{items.map(label=><M.Menu.Item key={label} onClick={()=>setText(label)}>{label===text?`✓ ${label}`:label}</M.Menu.Item>)}</M.Menu.Dropdown></M.Menu></span>} />;
    case 'persona': return <M.Stack align="center" gap={8}><M.Persona name="Mira Chen" secondaryText="Product designer" avatar={{color:"indigo",children:"MC"}} presence={open?"away":"available"} />
      <M.Button size="compact-xs" variant="subtle" aria-pressed={open} onClick={()=>setOpen(!open)}>{open?"Set available":"Set away"}</M.Button></M.Stack>;
    case 'phone-input': return <M.PhoneInput size="sm" label="Contact number" defaultCountry="GB" onlyCountries={["SG","JP","GB"]} defaultValue="+447700900077"
      maxDropdownHeight={112} comboboxProps={dropdown} renderFlag={country=><span aria-hidden="true">{country?.iso2?.toUpperCase() ?? "—"}</span>} />;
    case 'qr-code': return <M.Stack align="center" gap={8} className="mc-qr"><M.QRCode value={open?"https://example.org/review":"https://example.org/brief"} size={89}
      color="dark.9" margin={4} aria-label={open?"QR for example review":"QR for example brief"} />
      <M.SegmentedControl data={["Brief","Review"]} size="xs" value={open?"Review":"Brief"} onChange={item=>setOpen(item==="Review")} aria-label="What to encode" /></M.Stack>;
    case 'rolling-number': return <M.Stack align="center" gap={8}><M.Text size="xs" c="dimmed">Workshop registrations</M.Text>
      <M.RollingNumber value={1230 + num} fz={32} fw={650} tabularNumbers thousandSeparator="," withLiveRegion />
      <M.Button size="compact-xs" variant="light" onClick={()=>setNum(n=>n+8)}>Add eight</M.Button></M.Stack>;
    case 'scroller': return <M.Scroller draggable scrollAmount={92} startControlProps={{"aria-label":"Scroll categories left"}} endControlProps={{"aria-label":"Scroll categories right"}}>
      <M.Group gap={8} wrap="nowrap" w="max-content" p={4}>{["Layout","Animation","Forms","Data","Navigation"].map((name,i)=><M.Badge key={name} color={i%2?"teal":"indigo"} size="lg" variant="light">{name}</M.Badge>)}</M.Group>
    </M.Scroller>;
    case 'splitter': return <M.Splitter h={103} withHandle className="mc-splitter" getHandleProps={()=>({"aria-label":"Resize canvas and layers"})}>
      <M.Splitter.Pane defaultSize="58%" min="30%" onDoubleClick={()=>setOpen(!open)}><M.Text size="xs" fw={650}>Canvas</M.Text><M.Text size="xs" c="dimmed">Draft 2</M.Text></M.Splitter.Pane>
      <M.Splitter.Pane defaultSize="42%" min="26%"><M.Text size="xs" fw={650}>Layers</M.Text><M.Text size="xs" c="dimmed">{open?"Selected":"3 visible"}</M.Text></M.Splitter.Pane>
    </M.Splitter>;
    case 'stat': return <M.Stat p="xs" className="mc-stat"><M.Stat.Label>Design reviews</M.Stat.Label><M.Stat.Value>{open?"26":"24"}</M.Stat.Value>
      <M.Stat.Diff value={open?14:12} /><M.Button size="compact-xs" variant="subtle" onClick={()=>setOpen(!open)}>{open?"Last week":"This week"}</M.Button></M.Stat>;
    case 'table-of-contents': return <ContentsDemo />;
    case 'tilt': return <M.Stack align="center" gap={6}><M.Tilt w="100%" maxRotate={reduceMotion?0:12} withGlare={!reduceMotion} radius="md" className="mc-tilt">
      <M.Tilt.Layer depth={20}><M.Text size="xs" c="indigo.1">STUDIO / 04</M.Text><M.Text fw={700} size="lg" c="white">Field notes</M.Text></M.Tilt.Layer>
      <M.Tilt.Layer depth={40}><M.Text c="indigo.1" size="xs">A collection of small details</M.Text></M.Tilt.Layer>
    </M.Tilt><M.Button size="compact-xs" variant="light" aria-pressed={open} onClick={()=>setOpen(!open)}>{open?"Pinned":"Pin this card"}</M.Button></M.Stack>;
    case 'toggle': return <M.Group justify="center"><M.Toggle active={open} onActiveChange={setOpen} autoWidth px={8} size="sm" aria-label="Pin review">{open?"★ Pinned":"☆ Pin review"}</M.Toggle></M.Group>;
    case 'toolbar': return <M.Stack align="center" gap={8}><M.Toolbar aria-label="Draft formatting" size="sm" withBorder>
      <M.Toolbar.ToggleGroup type="multiple" value={open?["bold"]:[]} onChange={selected=>setOpen(selected.includes("bold"))}>
        <M.Toolbar.ToggleItem value="bold" aria-label="Bold"><strong aria-hidden="true">B</strong></M.Toolbar.ToggleItem>
      </M.Toolbar.ToggleGroup><M.Toolbar.Divider />
      <M.Toolbar.Toggle aria-label="Center alignment" active={text==="center"} onClick={()=>setText(text==="center"?"left":"center")}><span aria-hidden="true">☰</span></M.Toolbar.Toggle>
    </M.Toolbar><M.Text w="100%" ta={text==="center"?"center":"left"} fw={open?700:400} size="sm">Studio field notes</M.Text></M.Stack>;
    case 'tour': return <TourDemo />;
    case 'tree': return <M.Tree data={files} selectOnClick expandOnClick withLines levelOffset={16} aria-label="Studio files"
      renderNode={({node,hasChildren,expanded,elementProps})=><M.Group {...elementProps} gap={6} wrap="nowrap" py={3}><span aria-hidden="true">{hasChildren?(expanded?"⌄":"›"):"·"}</span><M.Text size="sm">{node.label}</M.Text></M.Group>} />;
    case 'tree-select': return <M.TreeSelect label="Choose a folder" placeholder="Pick a project folder" size="sm"
      data={files} defaultExpandedValues={["design"]} searchable comboboxProps={dropdown} maxDropdownHeight={120} withLines />;
    case 'typography': return <M.Typography className="mc-typography">
      <h3>Good field notes</h3><p>Record the change, not the entire conversation.</p>
      <blockquote>Make the next step clear.</blockquote>
    </M.Typography>;
    default: return null;
  }
}

export const start = (id: string) => mount(id, CoreExtra, "core-extra");
