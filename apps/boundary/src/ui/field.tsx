// Small helper under an input: shows the problem in red once the person has typed something, else a hint.
export function FieldNote({ id, problem, hint }: { id: string; problem?: string | null; hint?: string }) {
  return (
    <div id={id} role={problem ? "alert" : undefined} style={{ minHeight: 18, fontSize: 13, fontWeight: problem ? 600 : 400, color: problem ? "#FF8A7A" : "var(--muted)" }}>
      {problem || hint || ""}
    </div>
  );
}
