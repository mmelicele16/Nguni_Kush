import { Suspense } from "react";
import { LocalSignIn } from "@/features/identity/components/local-sign-in";
export default function SignInPage() { return <Suspense fallback={<main className="local-auth-page"><p>Loading local sign-in…</p></main>}><LocalSignIn/></Suspense>; }
