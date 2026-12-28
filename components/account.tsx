import { ClerkProvider } from "@clerk/nextjs";
import type { ReactNode } from "react";

/** Around the pages that need sign-in. A shared workout goes without. */
export const Account = ({ children }: { children: ReactNode }) => <ClerkProvider signInUrl="/sign-in" afterSignOutUrl="/sign-in">{children}</ClerkProvider>;
