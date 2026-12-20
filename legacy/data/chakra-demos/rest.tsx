import * as C from "@chakra-ui/react";
import { CommandInline } from "./upstream/command-inline";
import { PasswordInput } from "./upstream/password-input";
import { Prose } from "./upstream/prose";
import { InfoTip } from "./upstream/toggle-tip";

import { RichTextEditorBasic } from "./upstream/rich-text/rich-text-editor-basic";

const date = C.parseDate("2027-03-15");
export default {
  calendar: () => <C.DatePicker.Root inline size="sm" defaultValue={[date]} defaultFocusedValue={date} aria-label="Editorial calendar"><C.DatePicker.View view="day"><C.DatePicker.Header/><C.DatePicker.DayTable/></C.DatePicker.View><C.DatePicker.View view="month"><C.DatePicker.Header/><C.DatePicker.MonthTable/></C.DatePicker.View><C.DatePicker.View view="year"><C.DatePicker.Header/><C.DatePicker.YearTable/></C.DatePicker.View></C.DatePicker.Root>,
  command: CommandInline,
  "password-input": () => <C.Field.Root><C.Field.Label htmlFor="fixture-password">Demo password</C.Field.Label><PasswordInput id="fixture-password" defaultValue="preview only" autoComplete="off"/><C.Field.HelperText>Use the eye to show or hide the sample.</C.Field.HelperText></C.Field.Root>,
  "rich-text-editor": RichTextEditorBasic,
  prose: () => <Prose size="sm"><h2>Field notes</h2><p>A short handbook for making readable interfaces.</p><ul><li>Use clear labels.</li><li>Leave room for the important parts.</li></ul></Prose>,
  "toggle-tip": () => <C.HStack justify="center" align="center"><C.Text>Release notes</C.Text><InfoTip buttonProps={{"aria-label":"About release notes"}} contentProps={{maxW:"12rem"}}>Changes since the last release.</InfoTip></C.HStack>,
};
