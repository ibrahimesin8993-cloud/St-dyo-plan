"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function login(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") || "").trim(),
    password: String(formData.get("password") || ""),
  });
  if (error) redirect("/giris?hata=" + encodeURIComponent("E-posta veya şifre hatalı."));
  redirect("/app");
}

export async function signup(formData: FormData) {
  const supabase = await createClient();
  const origin = (await headers()).get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "";
  const password = String(formData.get("password") || "");
  if (password.length < 8) redirect("/giris?mod=kayit&hata=" + encodeURIComponent("Şifre en az 8 karakter olmalı."));
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email") || "").trim(),
    password,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) redirect("/giris?mod=kayit&hata=" + encodeURIComponent(error.message));
  if (!data.session) redirect("/giris?bilgi=" + encodeURIComponent("E-postana bir doğrulama bağlantısı gönderdik. Onayladıktan sonra giriş yap."));
  redirect("/kurulum");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
