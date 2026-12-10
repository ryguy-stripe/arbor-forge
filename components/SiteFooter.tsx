import { HStack } from "@astryxdesign/core/HStack";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { BrandBadge } from "@/components/BrandLogo";

/** Site footer with the AF badge stamp. */
export function SiteFooter() {
  return (
    <Section variant="muted" padding={6} dividers={["top"]}>
      <HStack as="footer" gap={4} vAlign="center">
        <BrandBadge size="md" />
        <VStack gap={0.5}>
          <Text weight="bold">Arbor Forge</Text>
          <Text type="supporting">Tree care for the Pacific Northwest. Trimming, removals and certified arborist advice.</Text>
        </VStack>
      </HStack>
    </Section>
  );
}
