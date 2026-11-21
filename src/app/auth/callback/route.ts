import { NextResponse } from "next/server";

import type { NextRequest } from "next/server";

import { sanitizeRedirectPath } from "@/lib/auth/redirect";
import { normalizeOptionalText } from "@/lib/format/text";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextParam = requestUrl.searchParams.get("next");

  if (!code) {
    const loginUrl = new URL("/login?mensagem=link-invalido", requestUrl.origin);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      const loginUrl = new URL("/login?mensagem=link-invalido", requestUrl.origin);
      return NextResponse.redirect(loginUrl);
    }

    const user = data.user;
    if (user) {
      try {
        const fullName = normalizeOptionalText(
          typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null,
        );
        const phone = normalizeOptionalText(
          typeof user.user_metadata?.phone === "string" ? user.user_metadata.phone : null,
        );

        if (fullName || phone) {
          const { data: profile, error: readError } = await supabase
            .from("profiles")
            .select("full_name,phone")
            .eq("id", user.id)
            .maybeSingle();

          if (readError) {
            console.error("auth/callback: falha secundária no perfil", {
              event: "profile_metadata_read_failed",
              code: readError.code ?? null,
            });
          } else {
            const patch: { full_name?: string; phone?: string } = {};
            if (fullName && !normalizeOptionalText(profile?.full_name ?? null)) {
              patch.full_name = fullName;
            }
            if (phone && !normalizeOptionalText(profile?.phone ?? null)) {
              patch.phone = phone;
            }
            if (Object.keys(patch).length > 0) {
              const { error: updateError } = await supabase
                .from("profiles")
                .update(patch)
                .eq("id", user.id);
              if (updateError) {
                console.error("auth/callback: falha secundária no perfil", {
                  event: "profile_metadata_update_failed",
                  code: updateError.code ?? null,
                });
              }
            }
          }
        }
      } catch {
        console.error("auth/callback: falha secundária no perfil", {
          event: "profile_metadata_sync_exception",
        });
        // Não interromper o acesso do usuário.
      }
    }
  } catch {
    const loginUrl = new URL("/login?mensagem=link-invalido", requestUrl.origin);
    return NextResponse.redirect(loginUrl);
  }

  const fallback = nextParam === "/redefinir-senha" ? "/redefinir-senha" : "/dashboard";
  const destination = sanitizeRedirectPath(nextParam, fallback);
  return NextResponse.redirect(new URL(destination, requestUrl.origin));
}
