import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const ADMIN_PREFIX = "/admin";
const PUBLIC_PATHS = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/set-password",
  "/account-disabled",
  "/auth/callback",
];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: getUser() validates the JWT against the auth server.
  // getSession() only reads the cookie and must never be used for
  // authorization decisions.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user) {
    if (isPublicPath(pathname)) return response;
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // Already logged in and hitting /login etc — send them home. /set-password
  // is excluded: an authenticated user with must_change_password can (and
  // must) still reach it, checked further below — otherwise this rule and
  // that one redirect each other forever.
  if (isPublicPath(pathname) && pathname !== "/account-disabled" && pathname !== "/set-password") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("status, role, must_change_password")
    .eq("id", user.id)
    .single();

  if (!profile || profile.status === "disabled") {
    await supabase.auth.signOut();
    const url = request.nextUrl.clone();
    url.pathname = "/account-disabled";
    return NextResponse.redirect(url);
  }

  if (profile.must_change_password && pathname !== "/set-password") {
    const url = request.nextUrl.clone();
    url.pathname = "/set-password";
    return NextResponse.redirect(url);
  }

  if (pathname.startsWith(ADMIN_PREFIX) && profile.role !== "admin" && profile.role !== "super_admin") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}
