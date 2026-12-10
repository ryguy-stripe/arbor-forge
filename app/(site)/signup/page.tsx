import { Center } from "@astryxdesign/core/Center";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { signUp } from "./actions";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage() {
  return (
    <Center padding={10}>
      <Suspense>
        <AuthForm mode="signup" action={signUp} />
      </Suspense>
    </Center>
  );
}
