import { UserButton } from "@clerk/nextjs";
import { App } from "@/components/app";

export default function Page() { return <App account={<UserButton showName />} />; }
