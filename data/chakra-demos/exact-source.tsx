import { useRef } from "react";
import { Box, Button, HStack, Input, Portal, Stack, Text } from "@chakra-ui/react";
import { useTour } from "@ark-ui/react/tour";
import * as NavigationMenu from "./upstream/source/components/navigation-menu/namespace";
import * as Tour from "./upstream/source/components/tour/namespace";

function NavigationFixture() {
  const offer = (name: string, label: string) => <NavigationMenu.Item value={name.toLowerCase()} key={name}><NavigationMenu.Trigger>{name}<NavigationMenu.TriggerIndicator/></NavigationMenu.Trigger><NavigationMenu.Content><Stack w="10rem" gap="1"><NavigationMenu.Link onClick={(event)=>event.preventDefault()} href={"#"+label.toLowerCase()}>{label}</NavigationMenu.Link><NavigationMenu.Link onClick={(event)=>event.preventDefault()} href="#help">Get help</NavigationMenu.Link></Stack></NavigationMenu.Content></NavigationMenu.Item>;
  return <Stack align="center" minH="9rem" gap="3"><Text fontSize="xs" fontWeight="semibold" color="fg.muted">WORKSPACE</Text><NavigationMenu.Root aria-label="Workspace" openOnHover={false}><NavigationMenu.List>{offer("Products","Analytics")}{offer("Resources","Guides")}</NavigationMenu.List><NavigationMenu.ViewportPositioner align="start"><NavigationMenu.Viewport/></NavigationMenu.ViewportPositioner></NavigationMenu.Root></Stack>;
}
function TourFixture() {
  const searchRef=useRef<HTMLInputElement>(null);
  const tour=useTour({steps:[
    {id:"welcome",type:"dialog",title:"Meet your workspace",description:"A quick look at your workspace tools.",actions:[{label:"Show me",action:"next"}]},
    {id:"search",type:"tooltip",target:()=>searchRef.current,title:"Find your work",description:"Search for a project by name.",actions:[{label:"Done",action:"dismiss"}]},
  ]});
  return <Box><HStack justify="space-between" mb="3"><Text fontWeight="semibold">Workspace</Text><Button size="xs" variant="outline" onClick={()=>tour.start()}>Take tour</Button></HStack><Input aria-label="Search projects" ref={searchRef} placeholder="Search projects" size="sm"/><Tour.Root tour={tour}><Portal><Tour.Backdrop/><Tour.Spotlight/><Tour.Positioner><Tour.Content w="min(15rem, calc(100vw - 2rem))"><Tour.Arrow><Tour.ArrowTip/></Tour.Arrow><Tour.CloseTrigger aria-label="Close tour"/><Tour.Title/><Tour.Description/><Tour.Control><Tour.ProgressText/><Tour.Actions>{actions=>actions.map(action=><Tour.ActionTrigger action={action} asChild key={action.label}><Button size="xs">{action.label}</Button></Tour.ActionTrigger>)}</Tour.Actions></Tour.Control></Tour.Content></Tour.Positioner></Portal></Tour.Root></Box>;
}
export default { "navigation-menu": NavigationFixture, tour: TourFixture };
