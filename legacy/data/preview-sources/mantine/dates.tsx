import { useState } from "react";
import { Button, Flex, Stack, Text } from "@mantine/core";
import {
  Calendar, DateInput, DatePicker, DatePickerInput, DateTimePicker,
  InlineDateTimePicker, MaskedDateInput, MiniCalendar, MonthPicker, MonthPickerInput, QuarterPicker, QuarterPickerInput,
  TimeGrid, TimeInput, TimePicker, TimeValue, WeekPicker, WeekPickerInput,
  YearPicker, YearPickerInput,
} from "@mantine/dates";
import { mount } from "./frame";
import "@mantine/dates/styles.css";

const exampleDay = "2027-03-16";
const timeSlots = ["09:30", "10:15", "11:00", "13:30", "14:15", "15:00"];
const formatted = new Intl.DateTimeFormat("en", {month: "short", day: "numeric", year: "numeric", timeZone: "UTC"});
const humanDate = (day: string) => formatted.format(new Date(day + "T00:00:00Z"));
const controls = {
  previousMonth: "Previous month",
  nextMonth: "Next month",
  monthLevelControl: "Choose month",
  previousYear: "Previous year",
  nextYear: "Next year",
  yearLevelControl: "Choose year",
  previousDecade: "Previous decade",
  nextDecade: "Next decade",
};
const calendar = { defaultDate: exampleDay, size: "xs" as const, ariaLabels: controls };
const input = { size: "xs" as const, popoverProps: { position: "bottom", withinPortal: false, offset: 4 } as const };
const dayLabel = (day: string) => ({ "aria-label": humanDate(day) });

function DatesFixture({id}: {id: string}) {
  const [choice, setChoice] = useState<string | null>(exampleDay);
  const [activeWeek, setActiveWeek] = useState<string | null>(exampleDay);
  const [time, setTime] = useState<string | null>("10:15");
  const [posted, setPosted] = useState(false);
  switch (id) {
    case 'calendar': return (
      <Calendar {...calendar} getDayProps={(day) => ({
        ...dayLabel(day),
        selected: day === choice,
        onClick: () => setChoice(day),
      })} />
    );
    case 'date-picker': return (
      <DatePicker {...calendar} aria-label="Workshop days" type="range"
        defaultValue={["2027-03-12", exampleDay]} getDayProps={dayLabel} />
    );
    case 'date-input': return (
      <DateInput {...input} label="Review date" defaultDate={exampleDay}
        defaultValue={exampleDay} valueFormat="DD MMM YYYY" clearable clearButtonProps={{"aria-label":"Clear date"}} />
    );
    case 'date-picker-input': return (
      <DatePickerInput {...input} {...calendar} label="Collection date"
        defaultValue={exampleDay} valueFormat="DD MMM YYYY" clearable getDayProps={dayLabel} />
    );
    case 'date-time-picker': return (
      <DateTimePicker {...input} {...calendar} label="Workshop starts"
        defaultValue={exampleDay + " 10:15:00"} valueFormat="DD MMM, HH:mm" getDayProps={dayLabel} />
    );
    case 'inline-date-time-picker': return (
      <InlineDateTimePicker {...calendar} defaultValue={exampleDay + " 10:15:00"}
        getDayProps={dayLabel} onChange={() => setPosted(false)} onSubmit={() => setPosted(true)}
        submitButtonProps={{"aria-label": posted ? "Session confirmed" : "Confirm session", title: posted ? "Session confirmed" : "Confirm session"}} />
    );
    case 'masked-date-input': return (
      <MaskedDateInput {...input} {...calendar} label="Registration date" defaultValue={exampleDay} getDayProps={dayLabel} />
    );
    case 'mini-calendar': return (
      <Stack w="100%" gap="xs">
        <Text size="sm" fw={600}>Workshop week</Text>
        <MiniCalendar size="xs" numberOfDays={4} defaultDate={exampleDay} value={choice} onChange={setChoice} getDayProps={dayLabel} />
        <Text size="xs" c="dimmed" role="status">{choice ? humanDate(choice) : "Choose a date"}</Text>
      </Stack>
    );
    case 'month-picker': return <MonthPicker {...calendar} aria-label="Reporting month" defaultValue={exampleDay} />;
    case 'month-picker-input': return <MonthPickerInput {...input} {...calendar} label="Reporting month" defaultValue={exampleDay} clearable />;
    case 'quarter-picker': return <QuarterPicker {...calendar} aria-label="Reporting quarter" defaultValue={exampleDay} />;
    case 'quarter-picker-input': return <QuarterPickerInput {...input} {...calendar} label="Reporting quarter" defaultValue={exampleDay} clearable />;
    case 'year-picker': return <YearPicker {...calendar} aria-label="Reporting year" defaultValue={exampleDay} />;
    case 'year-picker-input': return <YearPickerInput {...input} {...calendar} label="Reporting year" defaultValue={exampleDay} clearable />;
    case 'week-picker': return <WeekPicker {...calendar} aria-label="Workshop week" value={activeWeek} onChange={setActiveWeek} getDayProps={dayLabel} />;
    case 'week-picker-input': return <WeekPickerInput {...input} {...calendar} label="Workshop week" placeholder="Choose a week" getDayProps={dayLabel} />;
    case 'time-grid': return (
      <Stack w="100%" gap="xs">
        <Text size="sm" fw={600}>Available sessions</Text>
        <TimeGrid data={timeSlots} simpleGridProps={{cols: 3, spacing: "xs"}} size="xs" value={time}
          onChange={setTime} disableTime={(value) => value === "11:00"} />
        <Text role="status" size="xs" c="dimmed">{time ? `Selected · ${time.slice(0, 5)}` : "Choose a time"}</Text>
      </Stack>
    );
    case 'time-input': return <TimeInput label="Quiet hours start" defaultValue="18:30" />;
    case 'time-picker': return <TimePicker label="Workshop starts" withDropdown format="24h" popoverProps={{withinPortal: false, offset: 4, position: "bottom"}}
      presets={timeSlots} maxDropdownContentHeight={99} hoursInputLabel="Hours" minutesInputLabel="Minutes" value={time ?? ""} onChange={setTime} />;
    case 'time-value': return (
      <Stack w="100%" align="center" gap="sm">
        <Text size="xs" c="dimmed">Doors open at</Text>
        <Text size="xl" fw={650}><TimeValue value="14:15:00" format={time === "12" ? "12h" : "24h"} /></Text>
        <Flex gap="xs">
          <Button variant={time === "12" ? "filled" : "light"} size="compact-xs" onClick={() => setTime("12")}>12-hour</Button>
          <Button variant={time !== "12" ? "filled" : "light"} size="compact-xs" onClick={() => setTime("24")}>24-hour</Button>
        </Flex>
      </Stack>
    );
    default: return null;
  }
}

export const start = (id: string) => mount(id, DatesFixture, "dates");
