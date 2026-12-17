import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Masonry from "@mui/lab/Masonry";
import BasicTimeline from "./upstream/BasicTimeline";
import BasicMenubar from "./upstream/basic/BasicMenubar";
import NumberField from "./upstream/NumberField";
import TransferList from "./upstream/TransferList";

export const demo_masonry = () => <Masonry columns={3} spacing={1} defaultHeight={160} defaultColumns={3} defaultSpacing={1}>{[52,32,66,35,56,28,49,68,31].map((height,i)=><Paper variant="outlined" key={i} sx={{height,textAlign:"center",display:"grid",placeItems:"center",bgcolor:i % 2 ? "background.paper" : "action.hover"}}>{i+1}</Paper>)}</Masonry>;
export const demo_menubar = BasicMenubar;
export const demo_number_field = () => <Box sx={{display:"grid",gap:1.5}}><NumberField label="Copies" size="small" min={1} max={20} defaultValue={3}/></Box>;
export const demo_timeline = BasicTimeline;
export const demo_transfer_list = TransferList;
