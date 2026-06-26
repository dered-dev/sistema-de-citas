import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Maneja el redireccionamiento del enlace mágico (flujo PKCE con `code`).
 * Es el destino por defecto de signInWithOtp -> emailRedirectTo.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/reservar";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
    // Diagnóstico: típicamente "code verifier" ausente (PKCE cross-context).
    console.error("[auth/callback] exchangeCodeForSession:", error.message);
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
