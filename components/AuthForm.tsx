"use client";

import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import type { AuthFormState } from "@/lib/auth/form-state";

type Props = {
  mode: "signup" | "login";
  action: (prev: AuthFormState, form: FormData) => Promise<AuthFormState>;
};

const COPY = {
  signup: { title: "Create your account", submit: "Create account", switchText: "Already have an account?", switchLabel: "Log in", switchHref: "/login" },
  login: { title: "Log in", submit: "Log in", switchText: "New to Arbor Forge?", switchLabel: "Create an account", switchHref: "/signup" },
};

export function AuthForm({ mode, action }: Props) {
  const next = useSearchParams().get("next") ?? "";
  const [state, formAction, pending] = useActionState((prev: AuthFormState, form: FormData) => {
    form.set("next", next);
    return action(prev, form);
  }, {});
  const [name, setName] = useState(state.values?.name ?? "");
  const [email, setEmail] = useState(state.values?.email ?? "");
  const [password, setPassword] = useState("");
  const copy = COPY[mode];
  const errorStatus = (message?: string) => (message ? { type: "error" as const, message } : undefined);

  return (
    <Card padding={6} width="100%" maxWidth={440}>
      <form action={formAction}>
        <VStack gap={5}>
          <Heading level={1}>{copy.title}</Heading>
          {state.error ? <Banner status="error" title={state.error} /> : null}
          <FormLayout defaultOptionality="required">
            {mode === "signup" ? (
              <TextInput
                label="Name"
                htmlName="name"
                value={name}
                onChange={setName}
                autoComplete="name"
                status={errorStatus(state.fieldErrors?.name)}
              />
            ) : null}
            <TextInput
              label="Email"
              type="email"
              htmlName="email"
              value={email}
              onChange={setEmail}
              autoComplete="email"
              status={errorStatus(state.fieldErrors?.email)}
            />
            <TextInput
              label="Password"
              type="password"
              htmlName="password"
              value={password}
              onChange={setPassword}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              description={mode === "signup" ? "At least 8 characters." : undefined}
              status={errorStatus(state.fieldErrors?.password)}
            />
          </FormLayout>
          <Button type="submit" variant="primary" label={copy.submit} isLoading={pending} width="100%" />
          <Text color="secondary">
            {copy.switchText} <Link href={copy.switchHref}>{copy.switchLabel}</Link>
          </Text>
        </VStack>
      </form>
    </Card>
  );
}
