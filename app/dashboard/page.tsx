"use client";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import Reports from "./Reports";

const db = createClient();
const TABS = ["Dashboard", "Daily Cutting", "Roll Allocation", "Employees", "Roll Submission", "Reports", "Settings"];
const day = (d: string | Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const nice = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

async function all(table: string) {
  const rows: any[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await db.from(table).select("*").order("id").range(i, i + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return <div className="overflow-x-auto bg-white"><table className="w-full text-sm">
    <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

export default function App() {
  const [tab, setTab] = useState(TABS[0]);
  const [data, setData] = useState<Record<string, any[]> | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState(day(new Date()));
  const [emp, setEmp] = useState("");
  const [pick, setPick] = useState("");
  const [edit, setEdit] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    try {
      const names = ["cutting_rolls", "roll_allocations", "roll_submissions", "employees", "colors"];
      const res = await Promise.all(names.map(all));
      setData(Object.fromEntries(names.map((n, i) => [n, res[i]])));
    } catch (e: any) { setMsg(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!data) return <p className="p-8">{msg || "Loading…"}</p>;
  const { employees, colors } = data;
  const rolls = data.cutting_rolls.map((r) => ({
    ...r,
    color: colors.find((c) => c.id === r.color_id)?.name,
    alloc: data.roll_allocations.find((a) => a.roll_id === r.id),
    sub: data.roll_submissions.find((s) => s.roll_id === r.id),
  })).sort((a, b) => b.cutting_date.localeCompare(a.cutting_date) || b.created_at.localeCompare(a.created_at));
  const name = (id?: string) => employees.find((e) => e.id === id)?.name ?? "—";

  async function run(q: PromiseLike<{ error: any }>, ok: string) {
    setBusy(true);
    const { error } = await q;
    setMsg(error ? error.message : ok);
    await load();
    setBusy(false);
    return !error;
  }
  const form = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
  };

  const submit = (r: any) => confirm(`Submit full roll ${r.roll_number}, ${r.color}, ${r.quantity} pieces?`) &&
    run(db.from("roll_submissions").insert({ roll_id: r.id, employee_id: r.alloc.employee_id }), "Roll submitted");

  const rollTable = (list: any[], actions?: (r: any) => ReactNode) => (
    <Table head={["Roll ID", "Cut date", "Color", "Quantity", "Employee", "Submitted", ""]}>
      {list.map((r) => (
        <tr key={r.id} className={r.status === "GREEN" ? "bg-green-100" : "bg-red-100"}>
          <td>{r.roll_number}</td><td>{nice(r.cutting_date)}</td><td>{r.color}</td><td>{r.quantity}</td>
          <td>{name(r.alloc?.employee_id)}</td>
          <td>{r.sub ? new Date(r.sub.submission_date).toLocaleString("en-IN") : "—"}</td>
          <td>{actions?.(r)}</td>
        </tr>))}
      {!list.length && <tr><td colSpan={7}>No rolls here yet.</td></tr>}
    </Table>);
  const submitButton = (r: any) => r.alloc && !r.sub && <button disabled={busy} onClick={() => submit(r)}>Submit full roll</button>;

  let body: ReactNode;
  if (tab === "Dashboard") {
    const cut = rolls.filter((r) => r.cutting_date === date);
    const cards = [
      ["Cutting rolls on date", cut.length], ["Cutting quantity on date", cut.reduce((s, r) => s + r.quantity, 0)],
      ["Available rolls", rolls.filter((r) => !r.alloc).length], ["Allocated rolls", rolls.filter((r) => r.alloc).length],
      ["Fully submitted", rolls.filter((r) => r.sub).length], ["Not submitted", rolls.filter((r) => !r.sub).length],
      ["Total employees", employees.length]];
    body = <>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{cards.map(([l, v]) =>
        <div key={l} className="border-t-4 border-teal-600 bg-white p-3">{l}<div className="text-2xl font-bold">{v}</div></div>)}</div>
      <h2 className="font-bold">Cutting entries</h2>{rollTable(cut)}
      <h2 className="font-bold">Recent allocations</h2>
      {rollTable(rolls.filter((r) => r.alloc).sort((a, b) => b.alloc.created_at.localeCompare(a.alloc.created_at)).slice(0, 5))}
      <h2 className="font-bold">Recent submissions</h2>
      {rollTable(rolls.filter((r) => r.sub).sort((a, b) => b.sub.created_at.localeCompare(a.sub.created_at)).slice(0, 5))}
    </>;
  } else if (tab === "Daily Cutting") {
    body = <>
      <form key={edit?.id ?? "new"} className="grid gap-2 md:grid-cols-5" onSubmit={async (e) => {
        const v = form(e);
        const row = { cutting_date: v.cutting_date, color_id: v.color_id, quantity: Number(v.quantity), notes: v.notes };
        const t = db.from("cutting_rolls");
        if (await run(edit ? t.update(row).eq("id", edit.id) : t.insert(row), "Roll saved")) setEdit(null);
      }}>
        <input name="cutting_date" type="date" required defaultValue={edit?.cutting_date ?? day(new Date())} />
        <select name="color_id" required defaultValue={edit?.color_id ?? ""}><option value="">Color</option>
          {colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <input name="quantity" type="number" min="1" required placeholder="Pieces" defaultValue={edit?.quantity} />
        <input name="notes" placeholder="Notes" defaultValue={edit?.notes ?? ""} />
        <button disabled={busy}>{edit ? "Save changes" : "Add roll"}</button>
      </form>
      {rollTable(rolls, (r) => !r.alloc && <span className="flex gap-1">
        <button onClick={() => setEdit(r)}>Edit</button>
        <button className="bg-red-700" disabled={busy} onClick={() => confirm(`Delete ${r.roll_number}?`) &&
          run(db.from("cutting_rolls").delete().eq("id", r.id), "Roll deleted")}>Delete</button></span>)}
    </>;
  } else if (tab === "Roll Allocation") {
    const r = rolls.find((x) => x.id === pick && !x.alloc);
    body = <>
      <form className="grid max-w-md gap-2" onSubmit={async (e) => {
        const v = form(e);
        if (await run(db.from("roll_allocations").insert({ roll_id: pick, employee_id: v.employee_id, allocation_date: v.allocation_date }), "Roll allocated")) setPick("");
      }}>
        <input name="allocation_date" type="date" required defaultValue={day(new Date())} />
        <select name="employee_id" required><option value="">Employee</option>
          {employees.filter((e) => e.active).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
        <select value={pick} required onChange={(e) => setPick(e.target.value)}><option value="">Available roll</option>
          {rolls.filter((x) => !x.alloc).map((x) => <option key={x.id} value={x.id}>{`${x.roll_number} | ${x.color} | ${x.quantity} pieces`}</option>)}</select>
        {r && <p>{r.color}, cut {nice(r.cutting_date)}, {r.quantity} pieces</p>}
        <button disabled={busy}>Confirm allocation</button>
      </form>
      <h2 className="font-bold">Allocation history</h2>{rollTable(rolls.filter((x) => x.alloc))}
    </>;
  } else if (tab === "Employees") {
    const person = employees.find((e) => e.id === emp);
    const actions = (e: any) => <span className="flex flex-wrap gap-1">
      <button disabled={busy} onClick={() => { const n = prompt("Employee name", e.name)?.trim(); if (n) run(db.from("employees").update({ name: n }).eq("id", e.id), "Name saved"); }}>Edit</button>
      <button disabled={busy} onClick={() => run(db.from("employees").update({ active: !e.active }).eq("id", e.id), "Employee updated")}>{e.active ? "Deactivate" : "Activate"}</button>
      <button className="bg-red-700" disabled={busy} onClick={async () => {
        if (rolls.some((r) => r.alloc?.employee_id === e.id)) return setMsg(`${e.name} has roll history. Deactivate instead of deleting.`);
        if (confirm(`Delete ${e.name}?`) && await run(db.from("employees").delete().eq("id", e.id), "Employee deleted")) setEmp("");
      }}>Delete</button></span>;
    if (!person) body = <>
      <form className="flex gap-2" onSubmit={(e) => { const f = e.currentTarget; const v = form(e);
        run(db.from("employees").insert({ name: v.name.trim() }), "Employee added").then((ok) => ok && f.reset()); }}>
        <input name="name" required placeholder="Employee name" /><button disabled={busy}>Add</button></form>
      <Table head={["Name", "Status", ""]}>{employees.map((e) => <tr key={e.id}>
        <td><button className="bg-transparent px-0 font-bold text-teal-700 underline" onClick={() => { setEmp(e.id); setFilter(""); setSearch(""); setMsg(""); }}>{e.name}</button></td><td>{e.active ? "Active" : "Inactive"}</td>
        <td>{actions(e)}</td>
      </tr>)}</Table></>;
    else {
      const mine = rolls.filter((r) => r.alloc?.employee_id === emp);
      const sum = (l: any[]) => l.reduce((s, r) => s + r.quantity, 0);
      const done = mine.filter((r) => r.sub), open = mine.filter((r) => !r.sub);
      const shown = mine.filter((r) => (!filter || r.alloc.allocation_date === filter) && r.roll_number.toLowerCase().includes(search.toLowerCase()));
      body = <>
        <button onClick={() => setEmp("")}>Back</button>
        <h2 className="text-xl font-bold">{person.name}{!person.active && " (inactive)"}</h2>
        {actions(person)}
        <p>Rolls received: {mine.length} | Pieces received: {sum(mine)} | Submitted rolls: {done.length} | Not submitted: {open.length} | Pieces submitted: {sum(done)} | Pending pieces: {sum(open)}</p>
        <div className="grid gap-2 md:grid-cols-2">
          <input type="date" aria-label="Allocation date" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <input placeholder="Search Roll ID" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        {[...new Set<string>(shown.map((r) => r.alloc.allocation_date))].sort().reverse().map((d) =>
          <section key={d}><h3 className="font-bold">{nice(d)}</h3>{rollTable(shown.filter((r) => r.alloc.allocation_date === d), submitButton)}</section>)}
      </>;
    }
  } else if (tab === "Roll Submission") {
    const pcs = (l: any[]) => l.reduce((s, r) => s + r.quantity, 0);
    body = <>{employees.map((e) => {
      const mine = rolls.filter((r) => r.alloc?.employee_id === e.id);
      if (!mine.length) return null;
      const done = mine.filter((r) => r.sub), open = mine.filter((r) => !r.sub);
      return <section key={e.id} className="space-y-2 rounded-lg border-t-4 border-blue-950 bg-white p-3">
        <h2 className="text-xl font-bold">{e.name}</h2>
        <p><span className="text-green-700">Submitted: {done.length} rolls, {pcs(done)} pieces</span>{" | "}
          <span className="text-red-700">Not submitted: {open.length} rolls, {pcs(open)} pieces</span></p>
        {rollTable([...open, ...done], submitButton)}
      </section>;
    })}
    {!rolls.some((r) => r.alloc) && <p>No rolls allocated yet.</p>}</>;
  } else if (tab === "Reports") {
    body = <Reports rolls={rolls} employees={employees} />;
  } else {
    body = <>
      <form className="flex gap-2" onSubmit={(e) => { const v = form(e); run(db.from("colors").insert({ name: v.name.trim() }), "Color added"); }}>
        <input name="name" required placeholder="New color" /><button disabled={busy}>Add color</button></form>
      <p>{colors.map((c) => c.name).join(", ")}</p></>;
  }

  return (
    <div className="min-h-screen md:flex">
      <nav className="flex flex-wrap gap-1 bg-blue-950 p-3 md:w-52 md:flex-col">
        <strong className="p-2 text-xl text-white">SR Textile</strong>
        {TABS.map((t) => <button key={t} className={`text-left ${t === tab ? "" : "bg-transparent"}`}
          onClick={() => { setTab(t); setMsg(""); setEmp(""); setEdit(null); }}>{t}</button>)}
        <button className="bg-transparent text-left" onClick={async () => { await db.auth.signOut(); location.href = "/login"; }}>Logout</button>
      </nav>
      <main className="min-w-0 flex-1 space-y-4 p-4">
        <h1 className="text-2xl font-bold text-blue-950">{tab}</h1>
        {msg && <p role="status" className="border-l-4 border-blue-950 bg-white p-2">{msg}</p>}
        {body}
      </main>
    </div>
  );
}
