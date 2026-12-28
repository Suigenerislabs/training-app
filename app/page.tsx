import { UserButton } from "@clerk/nextjs";
import { Account } from "@/components/account";
import { App } from "@/components/app";

export default function Page() { return <Account><App account={<UserButton showName />} /></Account>; }
