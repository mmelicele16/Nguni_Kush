"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export interface LoginState {
  error?: string;
}

export async function loginAction(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = typeof fd.get("email") === "string" ? (fd.get("email") as string) : "";
  const password = typeof fd.get("password") === "string" ? (fd.get("password") as string) : "";
  if (!email || !password || email.length > 254 || password.length > 128) {
    return { error: "Enter your email and password." };
  }

  let result;
  try {
    result = await auth.signIn(email, password);
  } catch (err) {
    console.error("signIn failed:", err);
    return { error: "Something went wrong on our side. Please try again." };
  }
  if (!result.ok) return { error: result.error };
  redirect(result.next); // fixed internal targets only — no user-supplied redirect (no open redirect)
}
