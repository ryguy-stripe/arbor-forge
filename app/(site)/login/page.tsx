import { Center } from "@astryxdesign/core/Center";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { logIn } from "./actions";

export const metadata: Metadata = { title: "Log in" };

export default function LogInPage() {
  return (
    <Center padding={10}>
      <Suspense>
        <AuthForm mode="login" action={logIn} />
      </Suspense>
    </Center>
  );
}
