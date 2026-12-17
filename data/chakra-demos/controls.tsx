import * as C from "@chakra-ui/react";
import { useState } from "react";
const values = ["Draft","Review","Published"];
const letters = ["A","B","C"];
const name = "Release notes";
const checks = (label) => <><C.Checkbox.HiddenInput/><C.Checkbox.Control><C.Checkbox.Indicator/></C.Checkbox.Control><C.Checkbox.Label>{label}</C.Checkbox.Label></>;
function DismissDemo(){const [open,set]=useState(true);return open?<C.HStack p="2" borderWidth="1px" borderRadius="md"><C.Text>Draft saved</C.Text><C.CloseButton aria-label="Dismiss draft notification" onClick={()=>set(false)}/></C.HStack>:<C.Button size="sm" onClick={()=>set(true)}>Show it again</C.Button>}
function ButtonDemo(){const [saved,setSaved]=useState(false); return <C.Button colorPalette="purple" onClick={()=>setSaved(!saved)}>{saved?"Saved":"Save draft"}</C.Button>}
export default {
  "alert":()=> <C.Alert.Root status="info"><C.Alert.Indicator/><C.Alert.Content><C.Alert.Title>Draft ready</C.Alert.Title><C.Alert.Description>Share it when the team has reviewed it.</C.Alert.Description></C.Alert.Content></C.Alert.Root>,
  "avatar":()=> <C.Avatar.Root colorPalette="purple"><C.Avatar.Fallback name="Mila Quinn"/></C.Avatar.Root>,
  "breadcrumb":()=> <C.Breadcrumb.Root><C.Breadcrumb.List><C.Breadcrumb.Item><C.Breadcrumb.Link href="#workspace">Workspace</C.Breadcrumb.Link></C.Breadcrumb.Item><C.Breadcrumb.Separator/><C.Breadcrumb.Item><C.Breadcrumb.CurrentLink>Drafts</C.Breadcrumb.CurrentLink></C.Breadcrumb.Item></C.Breadcrumb.List></C.Breadcrumb.Root>,
  "button":()=> <ButtonDemo/>,
  "card":()=> <C.Card.Root size="sm"><C.Card.Body><C.Card.Title>Review drafts</C.Card.Title><C.Card.Description>Two drafts are ready for a second look.</C.Card.Description></C.Card.Body></C.Card.Root>,
  "checkbox":()=> <C.Checkbox.Root colorPalette="purple">{checks("Notify reviewers")}</C.Checkbox.Root>,
  "checkmark":()=> <C.HStack><C.Checkmark checked colorPalette="purple"/><C.Text>Ready</C.Text></C.HStack>,
  "close-button":()=> <DismissDemo/>,
  "collapsible":()=> <C.Collapsible.Root><C.Collapsible.Trigger asChild><C.Button variant="outline">Show draft details</C.Button></C.Collapsible.Trigger><C.Collapsible.Content><C.Text py="2">Two drafts have changed since Monday.</C.Text></C.Collapsible.Content></C.Collapsible.Root>,
  "color-swatch":()=> <C.HStack>{["#7c3aed","#047857","#0284c7"].map(value=><C.ColorSwatch key={value} value={value} size="lg"/>)}</C.HStack>,
  "data-list":()=> <C.DataList.Root orientation="horizontal">{[["Status","In review"],["Owner","Mila"]].map(([k,v])=><C.DataList.Item key={k}><C.DataList.ItemLabel>{k}</C.DataList.ItemLabel><C.DataList.ItemValue>{v}</C.DataList.ItemValue></C.DataList.Item>)}</C.DataList.Root>,
  "dialog":()=> <C.Dialog.Root><C.Dialog.Trigger asChild><C.Button>Open review dialog</C.Button></C.Dialog.Trigger><C.Portal><C.Dialog.Backdrop/><C.Dialog.Positioner><C.Dialog.Content m="3"><C.Dialog.Header><C.Dialog.Title>Review drafts</C.Dialog.Title></C.Dialog.Header><C.Dialog.Body>Two drafts are ready to read.</C.Dialog.Body><C.Dialog.Footer><C.Dialog.CloseTrigger asChild><C.Button>Done</C.Button></C.Dialog.CloseTrigger></C.Dialog.Footer></C.Dialog.Content></C.Dialog.Positioner></C.Portal></C.Dialog.Root>,
  "editable":()=> <C.Editable.Root defaultValue={name}><C.Editable.Preview/><C.Editable.Input aria-label="Draft title"/></C.Editable.Root>,
  "field":()=> <C.Field.Root><C.Field.Label>Draft title</C.Field.Label><C.Input placeholder={name}/><C.Field.HelperText>Shown to your team.</C.Field.HelperText></C.Field.Root>,
  "input":()=> <C.Input aria-label="Draft title" placeholder={name}/>,
  "native-select":()=> <C.NativeSelect.Root><C.NativeSelect.Field aria-label="Draft status" defaultValue={values[0]}>{values.map(v=><option key={v}>{v}</option>)}</C.NativeSelect.Field><C.NativeSelect.Indicator/></C.NativeSelect.Root>,
  "number-input":()=> <C.NumberInput.Root defaultValue="2" min={1} max={5}><C.NumberInput.Label>Copies</C.NumberInput.Label><C.NumberInput.Control><C.NumberInput.IncrementTrigger/><C.NumberInput.DecrementTrigger/></C.NumberInput.Control><C.NumberInput.Input/></C.NumberInput.Root>,
  "pin-input":()=> <C.PinInput.Root><C.PinInput.Label>Verification code</C.PinInput.Label><C.PinInput.HiddenInput/><C.PinInput.Control>{[0,1,2].map(index=><C.PinInput.Input key={index} index={index}/>)}</C.PinInput.Control></C.PinInput.Root>,
  "popover":()=> <C.Popover.Root><C.Popover.Trigger asChild><C.Button variant="outline">Review details</C.Button></C.Popover.Trigger><C.Portal><C.Popover.Positioner><C.Popover.Content maxW="min(250px, 90vw)"><C.Popover.Arrow/><C.Popover.Body><C.Popover.Title>Drafts</C.Popover.Title>Two drafts are in review.</C.Popover.Body></C.Popover.Content></C.Popover.Positioner></C.Portal></C.Popover.Root>,
  "progress":()=> <C.Progress.Root value={68} colorPalette="purple"><C.Progress.Label>Import progress</C.Progress.Label><C.Progress.Track><C.Progress.Range/></C.Progress.Track></C.Progress.Root>,
  "progress-circle":()=> <C.ProgressCircle.Root value={68} colorPalette="purple"><C.ProgressCircle.Circle><C.ProgressCircle.Track/><C.ProgressCircle.Range/></C.ProgressCircle.Circle><C.ProgressCircle.ValueText/></C.ProgressCircle.Root>,
  "radio":()=> <C.RadioGroup.Root defaultValue={letters[0]} aria-label="Version"><C.HStack>{letters.map(v=><C.RadioGroup.Item key={v} value={v}><C.RadioGroup.ItemHiddenInput/><C.RadioGroup.ItemIndicator/><C.RadioGroup.ItemText>{v}</C.RadioGroup.ItemText></C.RadioGroup.Item>)}</C.HStack></C.RadioGroup.Root>,
  "rating":()=> <C.RatingGroup.Root defaultValue={3} count={5} aria-label="Rating"><C.RatingGroup.HiddenInput/><C.RatingGroup.Control>{[1,2,3,4,5].map(index=><C.RatingGroup.Item key={index} index={index}><C.RatingGroup.ItemIndicator/></C.RatingGroup.Item>)}</C.RatingGroup.Control></C.RatingGroup.Root>,
  "segmented-control":()=> <C.SegmentGroup.Root defaultValue="Week" aria-label="Period"><C.SegmentGroup.Indicator/><C.SegmentGroup.Items items={["Day","Week","Month"]}/></C.SegmentGroup.Root>,
  "slider":()=> <C.Slider.Root defaultValue={[55]} colorPalette="purple"><C.Slider.Label>Opacity</C.Slider.Label><C.Slider.Control><C.Slider.Track><C.Slider.Range/></C.Slider.Track><C.Slider.Thumb index={0}><C.Slider.HiddenInput/></C.Slider.Thumb></C.Slider.Control></C.Slider.Root>,
  "stat":()=> <C.Stat.Root><C.Stat.Label>Ready for review</C.Stat.Label><C.Stat.ValueText>12</C.Stat.ValueText><C.Stat.HelpText>Across three teams</C.Stat.HelpText></C.Stat.Root>,
  "switch":()=> <C.Switch.Root colorPalette="purple"><C.Switch.HiddenInput/><C.Switch.Control><C.Switch.Thumb/></C.Switch.Control><C.Switch.Label>Publish updates</C.Switch.Label></C.Switch.Root>,
  "table":()=> <C.Table.Root size="sm"><C.Table.Header><C.Table.Row><C.Table.ColumnHeader>Draft</C.Table.ColumnHeader><C.Table.ColumnHeader>Status</C.Table.ColumnHeader></C.Table.Row></C.Table.Header><C.Table.Body><C.Table.Row><C.Table.Cell>Release notes</C.Table.Cell><C.Table.Cell>In review</C.Table.Cell></C.Table.Row></C.Table.Body></C.Table.Root>,
  "textarea":()=> <C.Textarea aria-label="Review notes" placeholder="Add a review note…" rows={3}/>,
};
