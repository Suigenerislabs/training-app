import { SignIn } from "@clerk/nextjs";
import { Account } from "@/components/account";

export default function Page() { return <Account><main className="door"><SignIn withSignUp fallbackRedirectUrl="/" /></main></Account>; }
