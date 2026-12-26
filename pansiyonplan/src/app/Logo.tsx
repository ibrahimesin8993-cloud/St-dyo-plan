import Link from "next/link";
export default function Logo({ dark = false }: { dark?: boolean }) {
  return <Link href="/" className="logo" style={dark ? { color: "var(--brand)" } : undefined}>Pansiyon<b style={dark ? { color: "var(--link)" } : undefined}>Plan</b></Link>;
}
