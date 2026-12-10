import { HStack } from "@astryxdesign/core/HStack";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import type { StatusDisplay } from "@/lib/status";

export function StatusCell({ status }: { status: StatusDisplay }) {
  return (
    <HStack gap={2} vAlign="center">
      <StatusDot variant={status.variant} label={status.label} />
      <Text>{status.label}</Text>
    </HStack>
  );
}
