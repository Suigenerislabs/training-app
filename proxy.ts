import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const open = createRouteMatcher(["/sign-in(.*)", "/api/(.*)"]);   // every API route checks for itself

export default clerkMiddleware(async (auth, req) => { if (!open(req)) await auth.protect(); }, { signInUrl: "/sign-in" });

export const config = {
  matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|wasm|webmanifest)).*)", "/(api|trpc)(.*)", "/__clerk/(.*)"],
};
