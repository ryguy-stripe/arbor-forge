import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Calendar, type ISODateString } from "@astryxdesign/core/Calendar";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import { VStack } from "@astryxdesign/core/VStack";
import type { CSSProperties } from "react";
import type { SlotOption } from "@/app/(site)/book/actions";
import { isWeekend } from "@/lib/calendar";

// Pushes the times down past the calendar's padding, month header and weekday
// row, so the first time lines up with the first row of dates. Mirrors the
// Astryx Calendar styles (calendar padding, header row of element-md buttons
// and its gap, and the element-md + spacing-1 weekday row).
export const TIMES_OFFSET =
  "calc(var(--spacing-3) + var(--size-element-md) + var(--spacing-2) + var(--size-element-md) + var(--spacing-1))";
const timesColumn: CSSProperties = { paddingBlockStart: TIMES_OFFSET };

/** Step 2: pick a date, then a time. Choosing a time moves the wizard on. */
export function DateTimeStep({
  minDate,
  date,
  slot,
  slots,
  loading,
  error,
  onDate,
  onSlot,
  onBack,
}: {
  minDate: string;
  date: string | null;
  slot: string | null;
  slots: SlotOption[];
  loading: boolean;
  error?: string;
  onDate: (date: string) => void;
  onSlot: (slot: string) => void;
  onBack: () => void;
}) {
  return (
    <VStack gap={4}>
      <Heading level={2} tabIndex={-1}>
        Pick a date and time
      </Heading>
      <Text color="secondary">
        Weekdays 8 AM–4 PM. Weekends 10 AM–4 PM,{" "}
        <Text color="accent" weight="bold">
          with a 25% weekend premium
        </Text>
        .
      </Text>
      {error ? <Banner status="error" title={error} /> : null}
      <HStack gap={8} wrap="wrap" vAlign="start">
        <Calendar min={minDate as ISODateString} value={date as ISODateString | null} onChange={(v: ISODateString) => onDate(v)} />
        <VStack gap={3} style={timesColumn}>
          {date === null ? (
            <Text color="secondary">Select a date to see available times.</Text>
          ) : loading ? (
            <Spinner label="Loading times" />
          ) : slots.some((s) => s.available) ? (
            <ToggleButtonGroup
              label="Time slot"
              type="single"
              orientation="vertical"
              value={slot}
              onChange={(value: string | string[] | null) => {
                if (typeof value === "string") onSlot(value);
              }}
            >
              {slots.map((s) => (
                <ToggleButton key={s.slot} value={s.slot} label={s.available ? s.label : `${s.label} — booked`} isDisabled={!s.available} />
              ))}
            </ToggleButtonGroup>
          ) : (
            <Text color="secondary">No times left on this day. Try another date.</Text>
          )}
          {date !== null && isWeekend(date) ? <Text type="supporting">Weekend +25%</Text> : null}
        </VStack>
      </HStack>
      <HStack>
        <Button variant="ghost" label="Back" onClick={onBack} />
      </HStack>
    </VStack>
  );
}
