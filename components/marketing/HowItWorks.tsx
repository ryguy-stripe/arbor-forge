import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { STEPS } from "@/lib/marketing-content";

/** Three numbered steps from booking to a finished job. */
export function HowItWorks() {
  return (
    <Section padding={10}>
      <VStack gap={6}>
        <Heading level={2}>How it works</Heading>
        <Grid columns={{ minWidth: 240 }} gap={6}>
          {STEPS.map((step, i) => (
            <VStack key={step.title} gap={2}>
              <Heading level={3} color="accent">
                {i + 1}. {step.title}
              </Heading>
              <Text color="secondary">{step.body}</Text>
            </VStack>
          ))}
        </Grid>
      </VStack>
    </Section>
  );
}
