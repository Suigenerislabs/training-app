import { SignIn } from "@clerk/nextjs";

export default function Page() { return <main className="door"><SignIn withSignUp fallbackRedirectUrl="/" /></main>; }
