import { Blockquote } from "@astryxdesign/core/Blockquote";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { VStack } from "@astryxdesign/core/VStack";
import { TESTIMONIALS } from "@/lib/marketing-content";

/** Customer quotes in a card grid (the Astryx BlockquoteTestimonials block). */
export function Testimonials() {
  return (
    <Section variant="muted" padding={10}>
      <VStack gap={6}>
        <Heading level={2}>What our customers say</Heading>
        <Grid columns={{ minWidth: 280 }} gap={4}>
          {TESTIMONIALS.map((t) => (
            <Card key={t.name} padding={6}>
              <Blockquote cite={`${t.name}, ${t.place}`}>{t.quote}</Blockquote>
            </Card>
          ))}
        </Grid>
      </VStack>
    </Section>
  );
}
