import React from "react";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import AppBar from "@mui/material/AppBar";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Pagination from "@mui/material/Pagination";
import Stepper from "@mui/material/Stepper";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";

function TabsDemo(){const [v,set]=React.useState(0);return <><Tabs value={v} onChange={(_,x)=>set(x)} aria-label="Project views" variant="fullWidth"><Tab id="preview-tab-0" aria-controls="preview-tab-panel" label="Overview"/><Tab id="preview-tab-1" aria-controls="preview-tab-panel" label="Activity"/></Tabs><Box role="tabpanel" id="preview-tab-panel" aria-labelledby={`preview-tab-${v}`} sx={{p:1.5}}>{v===0?"Your workspace summary.":"Recent updates appear here."}</Box></>}
export const demo_accordion=()=> <Accordion disableGutters><AccordionSummary id="shipping-heading" aria-controls="shipping-panel" expandIcon={<span aria-hidden="true">⌄</span>}>Shipping details</AccordionSummary><AccordionDetails>Pickup is available on weekdays.</AccordionDetails></Accordion>;
export const demo_app_bar=()=> <AppBar position="static" elevation={1} sx={{borderRadius:1}}><Toolbar variant="dense"><Typography variant="subtitle1">Workspace</Typography><Box sx={{flex:1}}/><Typography variant="body2">01</Typography></Toolbar></AppBar>;
export const demo_bottom_navigation=()=>{const [v,set]=React.useState(0);return <BottomNavigation showLabels value={v} onChange={(_,x)=>set(x)}>{["Home","Saved","Profile"].map((x,i)=><BottomNavigationAction key={x} label={x} icon={<span aria-hidden="true">{["⌂","♡","◉"][i]}</span>}/>)}</BottomNavigation>};
export const demo_breadcrumbs=()=>{const [v,set]=React.useState("Draft");return <Breadcrumbs aria-label="Workspace location">{["Home","Projects"].map(x=><Link key={x} component="button" variant="body2" onClick={()=>set(x)}>{x}</Link>)}<Typography variant="body2">{v}</Typography></Breadcrumbs>};
export const demo_link=()=>{const [v,set]=React.useState(false);return <Link component="button" onClick={()=>set(!v)}>{v?"Back to overview":"View activity"}</Link>};
export const demo_pagination=()=> <Pagination count={5} size="small" color="primary"/>;
export const demo_stepper=()=> {const [v,set]=React.useState(0);return <><Stepper activeStep={v} alternativeLabel>{["Plan","Review","Share"].map(x=><Step key={x}><StepLabel>{x}</StepLabel></Step>)}</Stepper><Button size="small" sx={{mt:1}} onClick={()=>set((v+1)%3)}>Next step</Button></>};
export const demo_tabs=TabsDemo;
