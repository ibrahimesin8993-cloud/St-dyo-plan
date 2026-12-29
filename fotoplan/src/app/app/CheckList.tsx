"use client";
import { useState, useTransition } from "react";

/** Kontrol listesi: işaret anında kaydedilir; kaydedilemezse geri alınır */
export default function CheckList({ items, done, save, disabled }: { items: string[]; done: number[]; save: (done: number[]) => Promise<boolean>; disabled?: boolean }) {
  const [on, setOn] = useState(done), [err, setErr] = useState(false), [pending, start] = useTransition();
  const toggle = (n: number) => {
    const old = on, next = on.includes(n) ? on.filter((x) => x !== n) : [...on, n];
    setOn(next); setErr(false);
    start(async () => { if (!(await save(next).catch(() => false))) { setOn(old); setErr(true); } });
  };
  return (
    <>
      <ul className="todo">{items.map((t, i) => <li key={i}><label><input type="checkbox" checked={on.includes(i + 1)} disabled={disabled || pending} onChange={() => toggle(i + 1)} /><span>{t}</span></label></li>)}</ul>
      {err && <p className="err" role="alert">Kaydedilemedi. İnternetini kontrol edip tekrar dene.</p>}
    </>
  );
}
