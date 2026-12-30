import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { UUID } from "@/lib/util";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code"), davet = searchParams.get("davet") ?? "";
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${UUID.test(davet) ? `/davet/${davet}` : "/app"}`);
  }
  return NextResponse.redirect(`${origin}/giris?hata=${encodeURIComponent("Doğrulama bağlantısı geçersiz veya süresi dolmuş.")}`);
}
