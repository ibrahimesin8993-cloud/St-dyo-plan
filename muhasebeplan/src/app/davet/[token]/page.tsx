import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ROLES, UUID } from "@/lib/util";
import Logo from "../../Logo";

export const metadata: Metadata = { title: "Büro daveti", robots: { index: false }, referrer: "no-referrer" };
const MSG: Record<string, string> = { var: "Bu hesap zaten bir büroya bağlı. Davet için başka bir e-postayla hesap aç.", gecersiz: "Davet kullanılmış ya da süresi dolmuş. Büro sahibinden yenisini iste." };

async function accept(f: FormData) {
  "use server";
  const t = String(f.get("token") ?? "");
  if (!UUID.test(t)) notFound();
  const supabase = await createClient(), { data, error } = await supabase.rpc("accept_invite", { p_token: t });
  if (!error && data === "ok") redirect("/app?m=" + encodeURIComponent("Büroya katıldın"));
  redirect(`/davet/${t}?hata=${encodeURIComponent(MSG[data as string] ?? "Katılamadın, tekrar dene.")}`);
}
export default async function Davet({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ hata?: string }> }) {
  const { token } = await params, { hata } = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient(), [{ data }, { data: { user } }] = await Promise.all([supabase.rpc("public_invite", { p_token: token }), supabase.auth.getUser()]);
  const i = data as { office: string; name: string; role: string } | null;
  return (
    <div className="auth">
      <Logo dark />
      {i ? (
        <>
          <h1 style={{ marginTop: 16 }}>{i.office}</h1>
          <p>{i.name}, büroya <b>{ROLES[i.role]}</b> olarak davet edildin.</p>
          {hata && <p className="err" role="alert">{hata}</p>}
          {user ? <form action={accept}><input type="hidden" name="token" value={token} /><p className="muted">{user.email} hesabıyla katılacaksın.</p><button style={{ width: "100%" }}>Büroya katıl</button></form>
            : <div className="btns"><Link className="btn" href={`/giris?mod=kayit&davet=${token}`}>Hesap aç ve katıl</Link><Link className="btn ghost" href={`/giris?davet=${token}`}>Hesabım var</Link></div>}
        </>
      ) : <><h1 style={{ marginTop: 16 }}>Davet geçersiz</h1><p>{MSG.gecersiz}</p></>}
    </div>
  );
}
