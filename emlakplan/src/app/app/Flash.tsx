export default function Flash({ m }: { m?: string }) {
  if (!m) return null;
  return <div className="note" role="status">{m}</div>;
}
