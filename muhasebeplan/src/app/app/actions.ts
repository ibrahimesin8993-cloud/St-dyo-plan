"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireOffice, access } from "@/lib/office";
import { CHARGE, FILING, HEARING, KINDS, MATTERS, MEETING, STAGES, UNITS, UUID, addDays, addMonth, at, fullDate, isDate, isTime, today, ydate } from "@/lib/util";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(s(f, k).replace(",", ".") || 0);
const on = (f: FormData, k: string) => f.get(k) === "on";
const money = (f: FormData, k: string) => Math.max(0, n(f, k) || 0);
const int = (f: FormData, k: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n(f, k)) || min));
const id0 = (f: FormData, k: string) => (UUID.test(s(f, k)) ? s(f, k) : null);
const lines = (f: FormData, k: string, max: number) => [...new Set(s(f, k).split("\n").map((x) => x.trim().slice(0, 80)).filter(Boolean))].slice(0, max);
const back = (f: FormData, fallback: string) => {
  const b = s(f, "back");
  return b.startsWith("/app") ? b : fallback;
};
function go(path: string, msg: string): never {
  revalidatePath("/app", "layout");
  const [p, hash] = path.split("#");
  redirect(p + (p.includes("?") ? "&" : "?") + "m=" + encodeURIComponent(msg) + (hash ? "#" + hash : ""));
}
type Err = { code?: string; message?: string } | null;
function why(e: Err, fallback: string): string {
  if (e?.code === "23P01") return "Bu kişinin o saatte başka görüşmesi var.";
  if (e?.code === "42501") return "Bunun için yetkin yok. Ceza dosyalarını ve gizli dosyaları yalnızca büro sahibi ile avukat / mali müşavir açabilir.";
  if (e?.message?.includes("tax_no")) return "Vergi numarası 10, T.C. kimlik numarası 11 rakam olmalı.";
  if (e?.message?.includes("MUVEKKIL")) return "Dosyanın müvekkili değiştirilemez.";
  if (e?.message?.includes("ORAN")) return "Zam oranını 0 ile 200 arasında yaz.";
  if (e?.code === "23505") return "Bu ad zaten kayıtlı";
  return fallback;
}
const METHODS = ["Havale", "Nakit", "Kart"];

/** Yazma işlemlerinden önce: giriş + aktif abonelik/deneme kontrolü (veritabanı RLS ile de engeller) */
async function ctx() {
  const c = await requireOffice();
  if (!access(c.office).active) redirect("/app/ayarlar?m=" + encodeURIComponent("Deneme süren doldu. Devam etmek için bir plan seç."));
  return c;
}
type Ctx = Awaited<ReturnType<typeof ctx>>;
const conflictNote = async ({ supabase, office }: Ctx, client: string, opponent: string) => {
  const { data } = await supabase.rpc("conflicts", { p_office: office.id, p_client: client, p_opponent: opponent });
  const l = (data ?? []) as string[];
  return l.length ? ` DİKKAT, menfaat çatışması olabilir: ${l.join("; ")}.` : "";
};

// ---------- Müvekkiller ----------
const clientRow = (f: FormData) => ({
  kind: s(f, "kind") === "gercek" ? "gercek" : "tuzel", name: s(f, "name").slice(0, 160), contact: s(f, "contact").slice(0, 100) || null, phone: s(f, "phone").slice(0, 30) || null, email: s(f, "email").slice(0, 200) || null, tax_no: s(f, "tax_no").replace(/\s/g, "") || null,
  tax_office: s(f, "tax_office").slice(0, 60) || null, since: isDate(s(f, "since")) ? s(f, "since") : today(), monthly_fee: money(f, "monthly_fee"), withhold: on(f, "withhold"), note: s(f, "note").slice(0, 500) || null,
});
/** Seçilen beyanname türlerini yazar. Kaldırılan türün bekleyen beyannamesi "verilmeyecek" olur, geri seçilince yeniden açılır. */
async function saveDuties({ supabase, office }: Ctx, client: string, ids: string[]) {
  const { data: old } = await supabase.from("client_duties").select("duty_type_id").eq("client_id", client);
  const had = (old ?? []).map((x) => x.duty_type_id as string), gone = had.filter((x) => !ids.includes(x)), fresh = ids.filter((x) => !had.includes(x));
  if (gone.length) {
    await supabase.from("client_duties").delete().eq("client_id", client).in("duty_type_id", gone);
    await supabase.from("filings").update({ status: "yok" }).eq("client_id", client).in("duty_type_id", gone).in("status", ["bekliyor", "hazir"]);
  }
  if (!fresh.length) return null;
  const { error } = await supabase.from("client_duties").insert(fresh.map((d) => ({ client_id: client, duty_type_id: d, office_id: office.id })));
  if (!error && had.length + gone.length > 0) await supabase.from("filings").update({ status: "bekliyor" }).eq("client_id", client).in("duty_type_id", fresh).eq("status", "yok").gte("due_on", today());
  return error;
}
export async function addClient(f: FormData) {
  const c = await ctx(), { supabase, office } = c, row = clientRow(f), to = "/app/muvekkiller";
  if (row.name.length < 2) go(to, "Adı ya da unvanı yaz");
  const warn = await conflictNote(c, row.name, "");
  const { data, error } = await supabase.from("clients").insert({ ...row, office_id: office.id, doc_list: lines(f, "doc_list", 20), consent_at: on(f, "consent") ? new Date().toISOString() : null }).select("id").single();
  if (error || !data) go(to, why(error, "Müvekkil eklenemedi, alanları kontrol et"));
  const e2 = await saveDuties(c, data.id, f.getAll("duty").map(String).filter((x) => UUID.test(x)));
  const open = n(f, "opening");
  if (open > 0) await supabase.from("charges").insert({ office_id: office.id, client_id: data.id, kind: "devir", title: "Önceki dönemden devreden borç", amount: open, due_on: today() });
  const mt = id0(f, "meeting");
  if (mt) await supabase.from("meetings").update({ client_id: data.id }).eq("id", mt);
  await supabase.rpc("fill_office", { p_office: office.id });
  go(`${to}/${data.id}`, `Müvekkil eklendi.${e2 ? " Beyannameleri kaydedilemedi, aşağıdan yeniden seç." : ""}${warn}`);
}
export async function updateClient(f: FormData) {
  const { supabase, office } = await ctx(), id = s(f, "id"), here = `/app/muvekkiller/${id}`;
  const { data: old } = await supabase.from("clients").select("consent_at").eq("id", id).maybeSingle();
  const { error } = await supabase.from("clients").update({ ...clientRow(f), active: on(f, "active"), share_page: on(f, "share_page"), consent_at: on(f, "consent") ? old?.consent_at ?? new Date().toISOString() : null }).eq("id", id);
  await supabase.rpc("fill_office", { p_office: office.id });
  go(here, error ? why(error, "Kaydedilemedi, alanları kontrol et") : "Kaydedildi");
}
export async function saveWork(f: FormData) {
  const c = await ctx(), { supabase, office } = c, id = s(f, "id"), here = `/app/muvekkiller/${id}`;
  const list = lines(f, "doc_list", 20), { error } = await supabase.from("clients").update({ doc_list: list }).eq("id", id);
  // Bu dönemin henüz gelmemiş listesi de güncellensin
  const period = addMonth(today().slice(0, 7), -1) + "-01", { data: now } = await supabase.from("doc_items").select("id,name,sent_at,got_at").eq("client_id", id).eq("period", period), have = now ?? [];
  const drop = have.filter((x) => !list.includes(x.name) && !x.sent_at && !x.got_at).map((x) => x.id), add = list.filter((x) => !have.some((y) => y.name === x));
  if (!error && drop.length) await supabase.from("doc_items").delete().in("id", drop);
  if (!error && have.length && add.length) await supabase.from("doc_items").insert(add.map((name) => ({ office_id: office.id, client_id: id, period, name })));
  const e2 = f.has("duties") ? await saveDuties(c, id, f.getAll("duty").map(String).filter((x) => UUID.test(x))) : null;
  await supabase.rpc("fill_office", { p_office: office.id });
  go(here, error || e2 ? "Kaydedilemedi, tekrar dene" : "Beyanname ve evrak listesi kaydedildi");
}
export async function deleteClient(f: FormData) {
  const { supabase, owner } = await requireOffice(); // KVKK silme talebi deneme bitse de yerine getirilebilir
  const id = s(f, "id"), here = `/app/muvekkiller/${id}`;
  if (!owner) go(here, "Müvekkili kalıcı olarak yalnızca büro sahibi silebilir");
  if (s(f, "confirm") !== "SİL") go(here, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("clients").delete().eq("id", id).select("id");
  go("/app/muvekkiller", error || !data?.length ? "Silinemedi" : "Müvekkil ve bütün kayıtları kalıcı olarak silindi");
}
/** Bağlantı yanlış kişinin eline geçtiyse yenilenir */
export async function renewClientLink(f: FormData) {
  const { supabase } = await ctx(), id = s(f, "id"), { error } = await supabase.from("clients").update({ token: randomUUID() }).eq("id", id);
  go(`/app/muvekkiller/${id}`, error ? "Yenilenemedi" : "Bağlantı yenilendi, eskisi artık açılmaz. Yenisini gönder.");
}

// ---------- Beyannameler ----------
export async function saveFiling(f: FormData) {
  const { supabase } = await ctx(), id = s(f, "id"), to = back(f, "/app/beyanname"), st = s(f, "status");
  if (!(st in FILING)) go(to, "Geçersiz durum");
  const row: Record<string, unknown> = { status: st };
  if (f.has("amount")) row.amount = s(f, "amount") === "" ? null : money(f, "amount");
  const { data, error } = await supabase.from("filings").update(row).eq("id", id).select("name, clients(name)").maybeSingle();
  const who = (data?.clients as unknown as { name: string } | null)?.name;
  go(to, error || !data ? "Kaydedilemedi, tutarı kontrol et" : `${who}, ${data.name}: ${FILING[st][0].toLocaleLowerCase("tr")}`);
}
export async function updateFiling(f: FormData) {
  const { supabase } = await ctx(), id = s(f, "id"), to = back(f, "/app/beyanname"), due = s(f, "due_on"), pay = s(f, "pay_on");
  if (!isDate(due) || (pay && !isDate(pay))) go(to, "Tarihi kontrol et");
  const { data: old } = await supabase.from("filings").select("due_on,due_fixed").eq("id", id).maybeSingle();
  if (!old) go(to, "Beyanname bulunamadı");
  const { error } = await supabase.from("filings").update({ due_on: due, due_fixed: old.due_fixed || old.due_on !== due, amount: s(f, "amount") === "" ? null : money(f, "amount"), pay_on: pay || null, assignee: id0(f, "assignee"), note: s(f, "note").slice(0, 300) || null }).eq("id", id);
  go(to, error ? "Kaydedilemedi, alanları kontrol et" : "Beyanname güncellendi");
}
export async function extendFilings(f: FormData) {
  const { supabase, office } = await ctx(), [type, period] = s(f, "group").split("|"), due = s(f, "due");
  if (!UUID.test(type ?? "") || !isDate(period) || !isDate(due) || due < today()) go("/app/beyanname", "Beyannameyi ve bugünden sonraki yeni tarihi seç");
  const { data, error } = await supabase.rpc("extend_filings", { p_office: office.id, p_type: type, p_period: period, p_due: due });
  go(`/app/beyanname?ay=${due.slice(0, 7)}`, error || !data ? "Değişecek bekleyen beyanname yok" : `${data} müvekkilin son günü ${ydate(due)} oldu`);
}
/** WhatsApp açılırken çağrılır: müvekkile haber verildi */
export async function markTold(table: "filings" | "hearings", id: string) {
  const { supabase, office } = await requireOffice();
  if (!access(office).active || !["filings", "hearings"].includes(table)) return;
  await supabase.from(table).update({ told_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/app", "layout");
}
export async function saveDutyType(f: FormData) {
  const { supabase, office, owner } = await ctx(), id = id0(f, "id"), to = "/app/beyanname/turler";
  if (!owner) go(to, OWNER_ONLY);
  const last = s(f, "last_offset");
  const row = { name: s(f, "name").slice(0, 60), period: ["aylik", "uc_aylik", "yillik"].includes(s(f, "period")) ? s(f, "period") : "aylik", due_day: int(f, "due_day", 1, 31), due_offset: int(f, "due_offset", 1, 12), last_offset: last === "" ? null : Math.min(12, Math.round(money(f, "last_offset"))), who: ["gercek", "tuzel"].includes(s(f, "who")) ? s(f, "who") : "hepsi", suggest: on(f, "suggest") };
  if (row.name.length < 2) go(to, "Beyannamenin adını yaz");
  const { error } = id ? await supabase.from("duty_types").update({ ...row, active: on(f, "active") }).eq("id", id) : await supabase.from("duty_types").insert({ ...row, office_id: office.id, sort: 50 });
  if (!error) await supabase.rpc("fill_office", { p_office: office.id });
  go(to, error ? why(error, "Kaydedilemedi") : id ? "Kaydedildi. Bekleyen beyannamelerin son günü yeniden hesaplandı." : "Eklendi. Müvekkil kartından verecek olanları işaretle.");
}

// ---------- Evrak ----------
/** Kutuları işaretli evrak geldi, işaretsiz olan gelmedi sayılır */
export async function saveDocs(f: FormData) {
  const { supabase } = await ctx(), all = s(f, "all").split(",").filter((x) => UUID.test(x)), got = f.getAll("got").map(String), to = back(f, "/app/evrak");
  const yes = all.filter((x) => got.includes(x)), no = all.filter((x) => !got.includes(x));
  const r = await Promise.all([
    yes.length ? supabase.from("doc_items").update({ got_at: new Date().toISOString() }).in("id", yes).is("got_at", null) : null,
    no.length ? supabase.from("doc_items").update({ got_at: null }).in("id", no).not("got_at", "is", null) : null,
  ]);
  go(to, r.some((x) => x?.error) ? "Kaydedilemedi" : !no.length ? "Evrak tamam" : `Kaydedildi, ${no.length} evrak eksik`);
}

// ---------- Dosyalar ----------
const matterRow = (f: FormData) => ({
  kind: s(f, "kind") in MATTERS ? s(f, "kind") : "dava", title: s(f, "title").slice(0, 120), court: s(f, "court").slice(0, 120) || null, file_no: s(f, "file_no").slice(0, 40) || null, opponent: s(f, "opponent").slice(0, 160) || null, recess: on(f, "recess"), restricted: on(f, "restricted"), assignee: id0(f, "assignee"),
});
export async function addMatter(f: FormData) {
  const c = await ctx(), { supabase, office } = c, client = id0(f, "client_id"), row = matterRow(f), to = "/app/dosyalar";
  if (!client) go(to, "Önce müvekkili seç");
  if (row.title.length < 2) go(to, "Dosyanın konusunu yaz");
  const warn = row.opponent ? await conflictNote(c, "", row.opponent) : "";
  // id'yi biz veriyoruz: yetkisi olmayan kullanıcıda insert zaten reddedilir
  const id = randomUUID(), { error } = await supabase.from("matters").insert({ ...row, id, office_id: office.id, client_id: client });
  if (error) go(to, why(error, "Dosya açılamadı, alanları kontrol et"));
  go(`${to}/${id}`, `Dosya açıldı.${warn}`);
}
export async function updateMatter(f: FormData) {
  const c = await ctx(), id = s(f, "id"), here = `/app/dosyalar/${id}`, row = matterRow(f);
  if (row.title.length < 2) go(here, "Dosyanın konusunu yaz");
  const { error } = await c.supabase.from("matters").update({ ...row, stage: s(f, "stage") in STAGES ? s(f, "stage") : "acik" }).eq("id", id);
  go(here, error ? why(error, "Kaydedilemedi, alanları kontrol et") : `Dosya güncellendi.${row.opponent ? await conflictNote(c, "", row.opponent) : ""}`);
}
export async function deleteMatter(f: FormData) {
  const { supabase } = await ctx(), id = s(f, "id");
  if (s(f, "confirm") !== "SİL") go(`/app/dosyalar/${id}`, "Silmek için kutuya büyük harflerle SİL yaz");
  const { data, error } = await supabase.from("matters").delete().eq("id", id).select("id");
  go(error || !data?.length ? `/app/dosyalar/${id}` : "/app/dosyalar", error || !data?.length ? "Dosyayı yalnızca büro sahibi ya da avukat / mali müşavir silebilir" : "Dosya, duruşmaları, süreleri ve notlarıyla silindi");
}
export async function addNote(f: FormData) {
  const { supabase, office, user } = await ctx(), id = s(f, "id"), body = s(f, "body").slice(0, 4000);
  if (!body) go(`/app/dosyalar/${id}`, "Notu yaz");
  const { error } = await supabase.from("matter_notes").insert({ office_id: office.id, matter_id: id, body, author: user.id });
  go(`/app/dosyalar/${id}#notlar`, error ? why(error, "Not kaydedilemedi") : "Not kaydedildi");
}
export async function deleteNote(f: FormData) {
  const { supabase } = await ctx(), { error } = await supabase.from("matter_notes").delete().eq("id", s(f, "note"));
  go(`/app/dosyalar/${s(f, "id")}#notlar`, error ? "Silinemedi" : "Not silindi");
}

// ---------- Duruşmalar ----------
/** Aynı kişinin iki saat içindeki başka duruşması varsa uyarır; mahkeme saatini büro seçemediği için engellemez */
async function clash({ supabase }: Ctx, id: string, starts: string, who: string | null) {
  if (!who) return "";
  const a = new Date(new Date(starts).getTime() - 2 * 36e5).toISOString(), b = new Date(new Date(starts).getTime() + 2 * 36e5).toISOString();
  const [{ data }, { data: mt }] = await Promise.all([
    supabase.from("hearings").select("id, assignee, matters!inner(title, assignee)").eq("status", "planli").neq("id", id).gt("starts_at", a).lt("starts_at", b),
    supabase.from("meetings").select("name").eq("user_id", who).in("status", ["talep", "onayli"]).gt("starts_at", a).lt("starts_at", b),
  ]);
  const hit = ((data ?? []) as unknown as { assignee: string | null; matters: { title: string; assignee: string | null } }[]).find((x) => (x.assignee ?? x.matters.assignee) === who);
  return hit ? ` Dikkat: aynı kişinin yakın saatte "${hit.matters.title}" duruşması var.` : mt?.length ? ` Dikkat: aynı kişinin yakın saatte ${mt[0].name} ile görüşmesi var.` : "";
}
export async function addHearing(f: FormData) {
  const c = await ctx(), { supabase, office } = c, mid = s(f, "matter_id"), here = `/app/dosyalar/${mid}`, d = s(f, "day"), t = s(f, "time"), who = id0(f, "assignee");
  if (!isDate(d) || !isTime(t)) go(here, "Gün ve saati kontrol et");
  const prev = id0(f, "prev"), id = randomUUID();
  const { data: mt } = await supabase.from("matters").select("assignee").eq("id", mid).maybeSingle();
  const { error } = await supabase.from("hearings").insert({ id, office_id: office.id, matter_id: mid, kind: s(f, "kind") in HEARING ? s(f, "kind") : "durusma", starts_at: at(d, t), place: s(f, "place").slice(0, 160) || null, assignee: who });
  if (error) go(here, why(error, "Duruşma eklenemedi, alanları kontrol et"));
  if (prev) await supabase.from("hearings").update({ status: "yapildi", result: s(f, "result").slice(0, 1000) || null }).eq("id", prev);
  go(here, `${fullDate(d)} ${t} eklendi.${await clash(c, id, at(d, t), who ?? mt?.assignee ?? null)}`);
}
export async function updateHearing(f: FormData) {
  const c = await ctx(), id = s(f, "id"), here = back(f, "/app"), d = s(f, "day"), t = s(f, "time"), st = s(f, "status");
  if (!isDate(d) || !isTime(t)) go(here, "Gün ve saati kontrol et");
  const { data: old } = await c.supabase.from("hearings").select("starts_at").eq("id", id).maybeSingle(), moved = !!old && new Date(old.starts_at).getTime() !== new Date(at(d, t)).getTime();
  const { error } = await c.supabase.from("hearings").update({ starts_at: at(d, t), place: s(f, "place").slice(0, 160) || null, status: ["planli", "yapildi", "iptal"].includes(st) ? st : "planli", result: s(f, "result").slice(0, 1000) || null, assignee: id0(f, "assignee"), ...(moved ? { told_at: null } : {}) }).eq("id", id);
  go(here, error ? "Kaydedilemedi" : `Duruşma güncellendi.${moved ? ` Gün ve saat değişti, müvekkile yeniden haber ver.${await clash(c, id, at(d, t), id0(f, "assignee"))}` : ""}`);
}

// ---------- Süreler ve işler ----------
export async function addDeadline(f: FormData) {
  const { supabase, office } = await ctx(), mid = id0(f, "matter_id"), here = back(f, "/app"), from = s(f, "from"), unit = s(f, "unit"), count = int(f, "count", 1, 1000), e = on(f, "etebligat"), rec = on(f, "recess"), title = s(f, "title").slice(0, 160);
  if (title.length < 2 || !isDate(from) || !(unit in UNITS)) go(here, "Sürenin adını, tebliğ tarihini ve uzunluğunu yaz");
  const { data } = await supabase.rpc("calc_deadline", { p_office: office.id, p_from: from, p_n: count, p_unit: unit, p_etebligat: e, p_recess: rec });
  const r = data as { served: string; raw: string; due: string; recess: boolean } | null;
  if (!r) go(here, "Süre hesaplanamadı");
  const basis = [`${e ? `E-tebligat ${ydate(from)}, tebliğ sayıldığı gün ${ydate(r.served)}` : `Tebliğ ${ydate(from)}`}`, `${count} ${UNITS[unit]}`, r.recess && `${ydate(r.raw)} adli tatile denk geldiği için 7 Eylül'e uzadı`, (r.recess ? `${r.raw.slice(0, 4)}-09-07` : r.raw) !== r.due && "son gün tatil olduğu için ilk iş gününe kaydı"].filter(Boolean).join(" · ");
  const { error } = await supabase.from("tasks").insert({ office_id: office.id, matter_id: mid, kind: "sure", title, due_on: r.due, basis: basis.slice(0, 300), assignee: id0(f, "assignee") });
  go(here, error ? why(error, "Süre kaydedilemedi") : `${title}: son gün ${fullDate(r.due)}. Hesabı dosyadan doğrula.`);
}
export async function addTask(f: FormData) {
  const { supabase, office } = await ctx(), here = back(f, "/app"), title = s(f, "title").slice(0, 160), due = s(f, "due_on");
  if (title.length < 2 || !isDate(due)) go(here, "İşi ve son gününü yaz");
  const { error } = await supabase.from("tasks").insert({ office_id: office.id, matter_id: id0(f, "matter_id"), client_id: id0(f, "client_id"), kind: s(f, "kind") === "sure" ? "sure" : "is", title, due_on: due, assignee: id0(f, "assignee") });
  go(here, error ? why(error, "Eklenemedi") : `${title} eklendi, son gün ${ydate(due)}`);
}
export async function setTask(f: FormData) {
  const { supabase } = await ctx(), done = s(f, "done") === "1", { error } = await supabase.from("tasks").update({ done_at: done ? new Date().toISOString() : null }).eq("id", s(f, "id"));
  go(back(f, "/app"), error ? "Güncellenemedi" : done ? "Bitti olarak işaretlendi" : "Yeniden açıldı");
}
export async function moveTask(f: FormData) {
  const { supabase } = await ctx(), due = s(f, "due_on");
  if (!isDate(due)) go(back(f, "/app"), "Tarihi kontrol et");
  const { error } = await supabase.from("tasks").update({ due_on: due, assignee: id0(f, "assignee") }).eq("id", s(f, "id"));
  go(back(f, "/app"), error ? "Güncellenemedi" : `Son gün ${ydate(due)} oldu`);
}
export async function deleteTask(f: FormData) {
  const { supabase } = await ctx(), { error } = await supabase.from("tasks").delete().eq("id", s(f, "id"));
  go(back(f, "/app"), error ? "Silinemedi" : "Silindi");
}

// ---------- Görüşmeler ----------
export async function addMeeting(f: FormData) {
  const { supabase, office } = await ctx(), to = "/app/gorusmeler", d = s(f, "day"), t = s(f, "time"), client = id0(f, "client_id");
  if (!isDate(d) || !isTime(t)) go(to, "Gün ve saati kontrol et");
  let name = s(f, "name").slice(0, 100), phone = s(f, "phone").slice(0, 30);
  if (client) { const { data } = await supabase.from("clients").select("name,contact,phone").eq("id", client).maybeSingle(); name = (data?.contact || data?.name || name).slice(0, 100); phone = phone || data?.phone || ""; }
  if (name.length < 2) go(to, "Müvekkili seç ya da görüşülecek kişinin adını yaz");
  const { error } = await supabase.from("meetings").insert({ office_id: office.id, client_id: client, user_id: id0(f, "user_id"), name, phone: phone || null, topic: s(f, "topic").slice(0, 80) || null, starts_at: at(d, t), minutes: int(f, "minutes", 10, 480), note: s(f, "note").slice(0, 500) || null });
  go(to, error ? why(error, "Görüşme eklenemedi, alanları kontrol et") : `${name} ile görüşme eklendi: ${fullDate(d)} ${t}`);
}
export async function setMeeting(f: FormData) {
  const { supabase } = await ctx(), st = s(f, "status"), to = back(f, "/app/gorusmeler");
  if (!(st in MEETING)) go(to, "Geçersiz durum");
  const { error } = await supabase.from("meetings").update({ status: st }).eq("id", s(f, "id"));
  go(to, error ? why(error, "Güncellenemedi") : `Görüşme: ${MEETING[st][0].toLocaleLowerCase("tr")}`);
}

// ---------- Ücret ve tahsilat ----------
export async function addCharge(f: FormData) {
  const { supabase, office } = await ctx(), to = back(f, "/app/ucretler"), kind = s(f, "kind") in CHARGE && s(f, "kind") !== "aylik" ? s(f, "kind") : "ucret", amount = money(f, "amount"), client = id0(f, "client_id");
  if (!client || !(amount > 0)) go(to, "Müvekkili ve tutarı yaz");
  const { data: c } = await supabase.from("clients").select("withhold").eq("id", client).maybeSingle(), fee = kind === "ucret"; // masraf ve devirde KDV / stopaj yok
  const { error } = await supabase.from("charges").insert({ office_id: office.id, client_id: client, matter_id: id0(f, "matter_id"), kind, title: s(f, "title").slice(0, 120) || CHARGE[kind], amount, vat_rate: fee ? office.vat_rate : 0, withhold_rate: fee && c?.withhold ? office.withhold_rate : 0, due_on: isDate(s(f, "due_on")) ? s(f, "due_on") : today() });
  go(to, error ? why(error, "Kaydedilemedi, alanları kontrol et") : `${CHARGE[kind]} hesaba yazıldı`);
}
export async function saveCharge(f: FormData) {
  const { supabase } = await ctx(), amount = money(f, "amount"), to = back(f, "/app/ucretler");
  if (!(amount > 0)) go(to, "Tutarı yaz. Bu ay ücret almayacaksan satırı sil.");
  const { error } = await supabase.from("charges").update({ amount, receipt_no: s(f, "receipt_no").slice(0, 40) || null, ...(isDate(s(f, "due_on")) ? { due_on: s(f, "due_on") } : {}) }).eq("id", s(f, "id"));
  go(to, error ? "Kaydedilemedi" : "Ücret satırı güncellendi");
}
export async function deleteCharge(f: FormData) {
  const { supabase } = await ctx(), { error } = await supabase.from("charges").delete().eq("id", s(f, "id"));
  go(back(f, "/app/ucretler"), error ? "Silinemedi" : "Ücret satırı silindi");
}
export async function raiseFees(f: FormData) {
  const { supabase, office, owner } = await ctx(), pct = n(f, "pct");
  if (!owner) go("/app/ucretler", OWNER_ONLY);
  const { data, error } = await supabase.rpc("raise_fees", { p_office: office.id, p_pct: pct });
  go("/app/ucretler", error ? why(error, "Zam yapılamadı") : `${data} müvekkilin aylık ücreti %${pct.toLocaleString("tr-TR")} arttı. Yeni tutar bir sonraki aydan itibaren yazılır.`);
}
export async function addPayment(f: FormData) {
  const { supabase, office } = await ctx(), to = back(f, "/app/ucretler"), amount = n(f, "amount"), kind = ["avans", "iade"].includes(s(f, "kind")) ? s(f, "kind") : "odeme";
  if (!(amount > 0)) go(to, "Tutarı yaz");
  const { error } = await supabase.from("payments").insert({ office_id: office.id, client_id: id0(f, "client_id"), kind, amount, method: METHODS.includes(s(f, "method")) ? s(f, "method") : "Havale", date: isDate(s(f, "date")) ? s(f, "date") : today(), note: s(f, "note").slice(0, 200) || null });
  go(to, error ? "Ödeme kaydedilemedi" : kind === "iade" ? "İade kaydedildi" : kind === "avans" ? "Masraf avansı kaydedildi" : "Ödeme kaydedildi");
}
export async function deletePayment(f: FormData) {
  const { supabase } = await ctx(), { error } = await supabase.from("payments").delete().eq("id", s(f, "id"));
  go(back(f, "/app/ucretler"), error ? "Silinemedi" : "Ödeme silindi");
}

// ---------- Ekip ve tatiller ----------
const OWNER_ONLY = "Bunu yalnızca büro sahibi değiştirebilir";
export async function addInvite(f: FormData) {
  const { supabase, office, owner } = await ctx(), name = s(f, "name").slice(0, 60);
  if (!owner) go("/app/ekip", OWNER_ONLY);
  if (!name) go("/app/ekip", "Kişinin adını yaz");
  const { error } = await supabase.from("office_invites").insert({ office_id: office.id, name, role: s(f, "role") === "uzman" ? "uzman" : "staff" });
  go("/app/ekip", error ? "Davet oluşturulamadı" : `${name} için davet hazır. Bağlantıyı gönder, 7 gün geçerli.`);
}
export async function deleteInvite(f: FormData) {
  const { supabase } = await ctx(), { error } = await supabase.from("office_invites").delete().eq("id", s(f, "id"));
  go("/app/ekip", error ? "Silinemedi" : "Davet iptal edildi");
}
export async function saveMember(f: FormData) {
  const { supabase, office } = await ctx();
  const { error } = await supabase.rpc("save_member", { p_office: office.id, p_user: s(f, "user_id"), p_name: s(f, "name"), p_role: s(f, "role"), p_meets: on(f, "meets") });
  go("/app/ekip", error ? "Kaydedilemedi" : "Kaydedildi");
}
export async function removeMember(f: FormData) {
  const { supabase, office } = await requireOffice();
  const { data, error } = await supabase.rpc("remove_member", { p_office: office.id, p_user: s(f, "user_id") });
  go("/app/ekip", !error && data === "ok" ? "Erişimi kapatıldı. Açık işlerinin sorumlusu boş kaldı, Panel'den dağıt." : data === "gorusme" ? "Önce bu kişinin ileri tarihli görüşmelerini iptal et ya da tamamla" : "Çıkarılamadı");
}
export async function addDayOff(f: FormData) {
  const { supabase, office, owner } = await ctx(), a = s(f, "starts"), b = s(f, "ends") || a;
  if (!owner) go("/app/ekip", OWNER_ONLY);
  if (!isDate(a) || !isDate(b) || b < a || addDays(a, 60) < b || !s(f, "name")) go("/app/ekip#tatil", "Tatilin adını ve tarihlerini kontrol et");
  const { error } = await supabase.from("days_off").insert({ office_id: office.id, name: s(f, "name").slice(0, 80), starts: a, ends: b, official: on(f, "official") });
  if (!error) await supabase.rpc("fill_office", { p_office: office.id });
  go("/app/ekip#tatil", error ? "Eklenemedi" : on(f, "official") ? "Resmî tatil eklendi, bekleyen beyannamelerin son günü yeniden hesaplandı" : "Eklendi, o günlere online görüşme alınmaz");
}
export async function deleteDayOff(f: FormData) {
  const { supabase, office } = await ctx(), { error } = await supabase.from("days_off").delete().eq("id", s(f, "id"));
  await supabase.rpc("fill_office", { p_office: office.id });
  go("/app/ekip#tatil", error ? "Silinemedi" : "Silindi");
}

// ---------- Ayarlar ----------
export async function updateSettings(f: FormData) {
  const { supabase, office, owner } = await ctx();
  if (!owner) go("/app/ayarlar", OWNER_ONLY);
  const kind = s(f, "kind"), a = s(f, "work_start"), b = s(f, "work_end");
  if (!isTime(a) || !isTime(b) || b <= a) go("/app/ayarlar", "Çalışma saatlerini kontrol et");
  const { error } = await supabase.rpc("update_office", {
    p_id: office.id,
    p: {
      name: s(f, "name") || office.name, kind: kind in KINDS ? kind : office.kind, phone: s(f, "phone").slice(0, 30), about: s(f, "about").slice(0, 600), address: s(f, "address").slice(0, 300), booking_enabled: on(f, "booking"), work_start: a, work_end: b, work_days: f.getAll("work_day").map(Number), topics: lines(f, "topics", 20),
      meeting_min: n(f, "meeting_min"), notice_hours: n(f, "notice_hours"), ahead_days: n(f, "ahead_days"), fee_day: n(f, "fee_day"), vat_rate: n(f, "vat_rate"), withhold_rate: n(f, "withhold_rate"), payment_note: s(f, "payment_note").slice(0, 300),
    },
  });
  go("/app/ayarlar", error ? "Kaydedilemedi, sayıları kontrol et" : "Ayarlar kaydedildi");
}
