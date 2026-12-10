import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { ADDRESS_FIELDS, type AddressField, type AddressParts } from "@/lib/address";

const FIELD = Object.fromEntries(ADDRESS_FIELDS.map((f) => [f.field, f])) as Record<AddressField, (typeof ADDRESS_FIELDS)[number]>;

/** Step 3: where the job is, notes for the crew, then on to payment. */
export function DetailsStep({
  values,
  onChange,
  notes,
  onNotes,
  fieldError,
  error,
  pending,
  canSubmit,
  onBack,
}: {
  values: AddressParts;
  onChange: (field: AddressField, value: string) => void;
  notes: string;
  onNotes: (value: string) => void;
  fieldError?: { field: AddressField; message: string };
  error?: string;
  pending: boolean;
  canSubmit: boolean;
  onBack: () => void;
}) {
  const input = (field: AddressField, width?: number | string) => {
    const f = FIELD[field];
    return (
      <TextInput
        label={f.label}
        value={values[field]}
        onChange={(v: string) => onChange(field, v)}
        autoComplete={f.autoComplete}
        isOptional={f.optional}
        width={width}
        status={fieldError?.field === field ? { type: "error", message: fieldError.message } : undefined}
      />
    );
  };
  return (
    <VStack gap={4} maxWidth={640}>
      <Heading level={2} tabIndex={-1}>
        Job details
      </Heading>
      <FormLayout defaultOptionality="required">
        {input("line1")}
        {input("line2")}
        <HStack gap={3} wrap="wrap" vAlign="start">
          {input("city", 240)}
          {input("state", 96)}
          {input("zip", 140)}
        </HStack>
        <TextArea label="Notes for the crew" value={notes} onChange={onNotes} isOptional rows={3} />
      </FormLayout>
      {error && !fieldError ? <Banner status="error" title={error} /> : null}
      <HStack gap={3} wrap="wrap">
        <Button variant="ghost" label="Back" onClick={onBack} />
        <Button type="submit" variant="primary" label="Book appointment" isLoading={pending} isDisabled={!canSubmit} />
      </HStack>
    </VStack>
  );
}
