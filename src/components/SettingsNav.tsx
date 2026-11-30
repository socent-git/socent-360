export function SettingsNav({ on }: { on: "import" | "users" | "conflicts" }) {
  const b = (k: string) => (on === k ? { fontWeight: 800 } : undefined);
  return <div style={{ display: "flex", gap: 18, alignItems: "baseline", margin: "8px 0 14px" }}><h1>settings</h1>
    <a href="/settings/import" style={b("import")}>Import register</a><a href="/settings/conflicts" style={b("conflicts")}>Data conflicts</a>
    <a href="/settings/users" style={b("users")}>Users and roles</a></div>;
}
