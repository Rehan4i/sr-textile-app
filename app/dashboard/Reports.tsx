"use client";
import { useState } from "react";

export default function Reports({ rolls, employees }: { rolls: any[]; employees: any[] }) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const [type, setType] = useState("cutting");
  const [period, setPeriod] = useState("day");
  const [date, setDate] = useState(today);
  const [emp, setEmp] = useState("");

  const work = type === "work";
  const key = period === "day" ? date : date.slice(0, 7);
  const name = (id?: string) => employees.find((e) => e.id === id)?.name ?? "";
  const dateOf = (r: any): string => (work ? r.alloc?.allocation_date : r.cutting_date) ?? "";
  const list = rolls
    .filter((r) => dateOf(r).startsWith(key) && (!work || !emp || r.alloc.employee_id === emp))
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || a.roll_number.localeCompare(b.roll_number, undefined, { numeric: true }));
  const rows = list.map((r) => ({
    Date: dateOf(r), "Roll ID": r.roll_number, Color: r.color, Pieces: r.quantity,
    Employee: name(r.alloc?.employee_id), Status: r.status,
    Submitted: r.sub ? new Date(r.sub.submission_date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "",
  }));
  const head = ["Date", "Roll ID", "Color", "Pieces", "Employee", "Status", "Submitted"] as const;
  const total = list.reduce((s, r) => s + r.quantity, 0);
  const done = list.filter((r) => r.sub).reduce((s, r) => s + r.quantity, 0);
  const summary = `${list.length} rolls, ${total} pieces, ${done} submitted, ${total - done} pending`;
  const title = `SR Textile ${work ? "employee work" : "cutting"} report ${key}${work && emp ? ` ${name(emp)}` : ""}`;

  async function excel() {
    const { default: writeExcelFile } = await import("write-excel-file/browser");
    await writeExcelFile([
      { sheet: "Records", data: [[...head], ...rows.map((r) => head.map((h) => r[h]))] },
      { sheet: "Summary", data: [[title], ["Rolls", list.length], ["Pieces", total], ["Submitted", done], ["Pending", total - done]] },
    ]).toFile(`${title}.xlsx`);
  }
  async function pdf() {
    const { jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");
    const doc = new jsPDF();
    doc.text(title, 14, 16);
    doc.setFontSize(10);
    doc.text(summary, 14, 23);
    autoTable(doc, { startY: 28, head: [[...head]], body: rows.map((r) => head.map((h) => r[h])), headStyles: { fillColor: [20, 33, 61] } });
    doc.save(`${title}.pdf`);
  }

  return <>
    <div className="grid gap-2 md:grid-cols-4">
      <select aria-label="Report type" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="cutting">Cutting records</option><option value="work">Employee records</option></select>
      <select aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value)}>
        <option value="day">Daily</option><option value="month">Monthly</option></select>
      <input aria-label={period === "day" ? "Date" : "Month"} type={period === "day" ? "date" : "month"}
        value={key} onChange={(e) => e.target.value && setDate(period === "day" ? e.target.value : `${e.target.value}-01`)} />
      {work && <select aria-label="Employee" value={emp} onChange={(e) => setEmp(e.target.value)}>
        <option value="">All employees</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>}
    </div>
    <p className="font-bold">{summary}</p>
    <div className="flex gap-2">
      <button disabled={!list.length} onClick={excel}>Download Excel</button>
      <button disabled={!list.length} onClick={pdf}>Download PDF</button></div>
    <div className="overflow-x-auto bg-white"><table className="w-full text-sm">
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r["Roll ID"]} className={r.Status === "GREEN" ? "bg-green-100" : "bg-red-100"}>
        {head.map((h) => <td key={h}>{r[h]}</td>)}</tr>)}</tbody></table></div>
  </>;
}
