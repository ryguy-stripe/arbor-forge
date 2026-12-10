import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { CredentialBadge } from "@/components/marketing/CredentialBadge";
import { CREDENTIALS } from "@/lib/marketing-content";

/** The (made-up) organisations and credentials, as a row of badges. */
export function CredentialsBar() {
  return (
    <Section variant="muted" padding={8}>
      <VStack gap={6} hAlign="center">
        <Heading level={2} justify="center">
          Certified, accredited and insured
        </Heading>
        <HStack wrap="wrap" hAlign="center" gap={8}>
          {CREDENTIALS.map((c) => (
            <VStack key={c.id} gap={2} hAlign="center" maxWidth={140}>
              <CredentialBadge credential={c} />
              <Text type="supporting" justify="center">
                {c.org}
              </Text>
            </VStack>
          ))}
        </HStack>
      </VStack>
    </Section>
  );
}
