import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

import type { NextRequest } from "next/server";

import { sanitizeRedirectPath } from "@/lib/auth/redirect";

function copyCookies(from: NextResponse, to: NextResponse): void {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
}

function isAuthRoute(pathname: string): boolean {
  return pathname === "/login" || pathname === "/recuperar-senha";
}

function isPublicRoute(pathname: string): boolean {
  return (
    pathname === "/cadastro" ||
    pathname === "/termos" ||
    pathname === "/privacidade" ||
    pathname === "/login" ||
    pathname === "/recuperar-senha" ||
    pathname === "/redefinir-senha" ||
    pathname === "/auth/callback"
  );
}

function isPublicAuthFlowRoute(pathname: string): boolean {
  return pathname.startsWith("/auth") || pathname === "/redefinir-senha";
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set.",
    );
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([headerName, headerValue]) => {
          supabaseResponse.headers.set(headerName, headerValue);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, searchParams } = request.nextUrl;

  if (isPublicAuthFlowRoute(pathname)) {
    return supabaseResponse;
  }

  // Disabled profiles must not retain access through an existing authenticated session.
  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile || profile.is_active !== true) {
      await supabase.auth.signOut();
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = profile?.is_active === false ? "?mensagem=conta-desativada" : "?mensagem=perfil-indisponivel";
      const redirectResponse = NextResponse.redirect(loginUrl);
      copyCookies(supabaseResponse, redirectResponse);
      return redirectResponse;
    }
  }

  if (!user && isPublicRoute(pathname)) {
    return supabaseResponse;
  }

  if (!user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    const requestedPath = `${pathname}${request.nextUrl.search}`;
    const safeRedirect = sanitizeRedirectPath(requestedPath, "/dashboard");
    loginUrl.search = "";
    loginUrl.searchParams.set("redirectTo", safeRedirect);
    const redirectResponse = NextResponse.redirect(loginUrl);
    copyCookies(supabaseResponse, redirectResponse);
    return redirectResponse;
  }

  if (isAuthRoute(pathname)) {
    const destination = sanitizeRedirectPath(searchParams.get("redirectTo"), "/dashboard");
    const redirectUrl = request.nextUrl.clone();
    const target = new URL(destination, request.url);
    redirectUrl.pathname = target.pathname;
    redirectUrl.search = target.search;
    const redirectResponse = NextResponse.redirect(redirectUrl);
    copyCookies(supabaseResponse, redirectResponse);
    return redirectResponse;
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - common static asset extensions
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

