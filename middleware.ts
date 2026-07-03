import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { CookieOptions } from "@supabase/ssr";
import {
  INACTIVITY_TIMEOUT_MS,
  SESSION_LAST_ACTIVITY_COOKIE,
  SESSION_REMEMBER_COOKIE
} from "@/lib/auth/session-policy";

const PROTECTED_PATHS = ["/admin", "/my-spots", "/profile", "/api/ai-summary", "/api/sync-conditions"];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const rememberSession = request.cookies.get(SESSION_REMEMBER_COOKIE)?.value === "true";
  const lastActivityValue = request.cookies.get(SESSION_LAST_ACTIVITY_COOKIE)?.value;
  const lastActivity = lastActivityValue ? Number(lastActivityValue) : 0;
  const sessionTimedOut =
    !rememberSession &&
    Number.isFinite(lastActivity) &&
    lastActivity > 0 &&
    Date.now() - lastActivity >= INACTIVITY_TIMEOUT_MS;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        }
      }
    }
  );

  if (sessionTimedOut) {
    await supabase.auth.signOut();
    response.cookies.delete(SESSION_LAST_ACTIVITY_COOKIE);

    if (PROTECTED_PATHS.some((path) => request.nextUrl.pathname.startsWith(path))) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/auth/login";
      loginUrl.searchParams.set("reason", "timeout");

      const redirectResponse = NextResponse.redirect(loginUrl);
      response.cookies.getAll().forEach((cookie) => {
        redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
      });

      return redirectResponse;
    }

    return response;
  }

  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
