"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { UUID } from "@/lib/util";

/** Davetle gelen kişi giriş yaptıktan sonra davetine döner */
const invite = (f: FormData) => { const t = String(f.get("davet") ?? ""); return UUID.test(t) ? t : null; };

export async function login(formData: FormData) {
  const supabase = await createClient(), t = invite(formData), q = t ? `&davet=${t}` : "";
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") || "").trim(),
    password: String(formData.get("password") || ""),
  });
  if (error) redirect("/giris?hata=" + encodeURIComponent("E-posta veya şifre hatalı.") + q);
  redirect(t ? `/davet/${t}` : "/app");
}

export async function signup(formData: FormData) {
  const supabase = await createClient(), t = invite(formData), q = t ? `&davet=${t}` : "";
  const origin = (await headers()).get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "";
  const password = String(formData.get("password") || "");
  if (password.length < 8) redirect("/giris?mod=kayit&hata=" + encodeURIComponent("Şifre en az 8 karakter olmalı.") + q);
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email") || "").trim(),
    password,
    options: { emailRedirectTo: `${origin}/auth/callback${t ? `?davet=${t}` : ""}` },
  });
  if (error) redirect("/giris?mod=kayit&hata=" + encodeURIComponent(error.message) + q);
  if (!data.session) redirect("/giris?bilgi=" + encodeURIComponent("E-postana bir doğrulama bağlantısı gönderdik. Onayladıktan sonra giriş yap.") + q);
  redirect(t ? `/davet/${t}` : "/kurulum");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
