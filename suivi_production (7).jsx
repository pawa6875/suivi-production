import { useState, useEffect, useMemo } from "react";

const MACHINES = [
  "MP1D","MP2D 1","MP2D 2","MP2L","MP5M 1","MP5M 2",
  "AUTOMA 1","AUTOMA 2","ASB 1","ASB 2",
  "MILACRON 1","MILACRON 2","MILACRON 3","MILACRON 4",
  "VICTOR 30-1","VICTOR 30-2","VICTOR 30-3",
  "VICTOR 50S-1","VICTOR 50S-2",
  "VICTOR 1700","VICTOR 2000",
  "NEGRI BOSSI 150","NEGRI BOSSI 210",
  "QUEEN'S","ASSEMBLAGE",
  "TDB6","TDB7","TDB9","TDB10","TDB11","SY-605","MONTAGE"
];

const CHEFS = [
  "NONO TCHOUPO ARNAUD","EKEME SONNE CHARLES","DJIEPMUО MERLIN","NGANGEP HERVE",
  "TOUA MARTIN","KONGUEP FLAUBERT","NYANG SALOMON","ONANA ALEXANDRE",
  "NGUEFACK DONALD","GOOH TIAKAM","CHIYOU IDRISS","BANNEM LAZARE",
  "MAINTENANCE","MEDOU SERGE","DIMAN","DEFO PAUL","WAFO","TCHAMI","BODO",
  "NDEBI","NZEUTCHIEU","YONKEU","LONZE","KONGУEP FLAUBERT","DJIEPMUO MERLIN"
];

const QUARTS = ["06H00-14H00","14H00-22H00","22H00-06H00","07H30-16H30","07H00-15H00"];

const COLORS = {
  bg: "#0f1117",
  card: "#1a1d26",
  border: "#2a2d3a",
  accent: "#4f8ef7",
  accentDim: "#1e3a6e",
  text: "#e8eaf0",
  muted: "#8b8fa8",
  success: "#3ecf8e",
  successDim: "#0d3d27",
  warning: "#f59e0b",
  warningDim: "#3d2a06",
  danger: "#f87171",
  dangerDim: "#3d1515",
};

const STORAGE_KEY = "prod_entries_v1";

const emptyForm = {
  date: new Date().toISOString().slice(0, 10),
  machine: "",
  quart: "",
  chef: "",
  article: "",
  numero_of: "",
  qte_commandee: "",
  cadence: "",
  qte_produite: "",
  mp_init: "",
  mp_fin: "",
  colorant_init: "",
  colorant_fin: "",
  poids_purges: "",
  poids_broyes: "",
  observations: "",
};

function formatNum(n) {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return Number(n).toLocaleString("fr-FR");
}

function pct(n) {
  return (n * 100).toFixed(1) + "%";
}

function TauxBar({ value }) {
  const color = value >= 0.6 ? COLORS.success : value >= 0.3 ? COLORS.warning : COLORS.danger;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, height: 6, background: COLORS.border, borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: pct(Math.min(value, 1)), height: "100%", background: color, borderRadius: 3, transition: "width 0.4s" }} />
      </div>
      <span style={{ fontSize: 12, color, minWidth: 44, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{pct(value)}</span>
    </div>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "14px 18px" }}>
      <div style={{ fontSize: 11, color: COLORS.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 600, color: color || COLORS.text, lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function downloadCSV(filename, rows) {
  const escape = v => {
    const s = String(v ?? "").replace(/"/g, '""');
    return /[,;\n"]/.test(s) ? `"${s}"` : s;
  };
  const content = rows.map(r => r.map(escape).join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [view, setView] = useState("dashboard");
  const [entries, setEntries] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [saved, setSaved] = useState(false);
  const [filterMachine, setFilterMachine] = useState("Toutes");
  const [filterPeriod, setFilterPeriod] = useState(30);
  const [loading, setLoading] = useState(true);
  const [csvText, setCsvText] = useState("");
  const [csvType, setCsvType] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get(STORAGE_KEY);
        if (r) setEntries(JSON.parse(r.value));
      } catch (_) {}
      setLoading(false);
    })();
  }, []);

  async function saveEntries(list) {
    setEntries(list);
    try { await window.storage.set(STORAGE_KEY, JSON.stringify(list)); } catch (_) {}
  }

  function handleChange(e) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function handleSubmit() {
    if (!form.machine || !form.date || !form.quart) return;
    const entry = { ...form, id: Date.now() };
    await saveEntries([entry, ...entries]);
    setForm(emptyForm);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const cutoff = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - filterPeriod);
    return d.toISOString().slice(0, 10);
  }, [filterPeriod]);

  const filteredEntries = useMemo(() =>
    entries.filter(e => {
      const okDate = e.date >= cutoff;
      const okMachine = filterMachine === "Toutes" || e.machine === filterMachine;
      return okDate && okMachine;
    }),
    [entries, cutoff, filterMachine]
  );

  const machineStats = useMemo(() => {
    const periodDays = filterPeriod;
    const byMachine = {};
    MACHINES.forEach(m => { byMachine[m] = { jours: new Set(), qte: 0, shifts: 0 }; });
    filteredEntries.forEach(e => {
      if (!byMachine[e.machine]) byMachine[e.machine] = { jours: new Set(), qte: 0, shifts: 0 };
      byMachine[e.machine].jours.add(e.date);
      byMachine[e.machine].qte += Number(e.qte_produite) || 0;
      byMachine[e.machine].shifts += 1;
    });
    return MACHINES.map(m => ({
      machine: m,
      joursActifs: byMachine[m].jours.size,
      taux: byMachine[m].jours.size / periodDays,
      qte: byMachine[m].qte,
      shifts: byMachine[m].shifts,
    })).filter(m => m.joursActifs > 0 || filterMachine === "Toutes")
      .sort((a, b) => b.taux - a.taux);
  }, [filteredEntries, filterPeriod, filterMachine]);

  const totalQte = useMemo(() => filteredEntries.reduce((s, e) => s + (Number(e.qte_produite) || 0), 0), [filteredEntries]);
  const activeMachines = useMemo(() => machineStats.filter(m => m.joursActifs > 0).length, [machineStats]);
  const avgTaux = useMemo(() => machineStats.filter(m=>m.joursActifs>0).reduce((s,m)=>s+m.taux,0)/(activeMachines||1), [machineStats, activeMachines]);

  const monthlyStats = useMemo(() => {
    const map = {};
    entries.forEach(e => {
      const month = e.date ? e.date.slice(0, 7) : '?';
      const key = month + '||' + e.machine;
      if (!map[key]) map[key] = { month, machine: e.machine, jours: new Set(), qte: 0, mpConso: 0, shifts: 0 };
      map[key].jours.add(e.date);
      map[key].qte += Number(e.qte_produite) || 0;
      map[key].mpConso += (Number(e.mp_init) || 0) - (Number(e.mp_fin) || 0);
      map[key].shifts += 1;
    });
    return Object.values(map).sort((a, b) => b.month.localeCompare(a.month) || a.machine.localeCompare(b.machine));
  }, [entries]);

  function buildCSV(rows) {
    const esc = v => { const s = String(v ?? "").replace(/"/g, "''"); return s.includes(";") ? '"' + s + '"' : s; };
    return rows.map(r => r.map(esc).join(";")).join("\n");
  }

  function showDetailCSV() {
    const hdrs = ["Date","Machine","Quart","Chef equipe","Article","N OF","Qte commandee","Cadence","Qte produite","MP init kg","MP fin kg","MP conso kg","Colorant init","Colorant fin","Purges kg","Broyes kg","Observations"];
    const rows = [hdrs, ...filteredEntries.map(e => [
      e.date, e.machine, e.quart, e.chef, e.article, e.numero_of, e.qte_commandee, e.cadence, e.qte_produite,
      e.mp_init, e.mp_fin, ((Number(e.mp_init)||0)-(Number(e.mp_fin)||0)).toFixed(2),
      e.colorant_init, e.colorant_fin, e.poids_purges, e.poids_broyes, e.observations
    ])];
    setCsvText(buildCSV(rows));
    setCsvType("detail");
  }

  function showMonthlyCSV() {
    const hdrs = ["Mois","Machine","Jours actifs","Taux util %","Quarts saisis","Qte produite","MP conso kg"];
    const rows = [hdrs, ...monthlyStats.map(m => [
      m.month, m.machine, m.jours.size, ((m.jours.size / 30) * 100).toFixed(1), m.shifts, m.qte, m.mpConso.toFixed(2)
    ])];
    setCsvText(buildCSV(rows));
    setCsvType("mensuel");
  }

  function copyCSV() {
    navigator.clipboard.writeText(csvText).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }


  const inputStyle = {
    width: "100%", background: COLORS.bg, border: `1px solid ${COLORS.border}`,
    borderRadius: 7, padding: "9px 12px", color: COLORS.text, fontSize: 14,
    outline: "none", boxSizing: "border-box"
  };
  const labelStyle = { fontSize: 12, color: COLORS.muted, marginBottom: 4, display: "block" };
  const navBtn = (id, label, icon) => (
    <button onClick={() => setView(id)} style={{
      background: view === id ? COLORS.accentDim : "transparent",
      border: `1px solid ${view === id ? COLORS.accent : "transparent"}`,
      color: view === id ? COLORS.accent : COLORS.muted,
      borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 13,
      display: "flex", alignItems: "center", gap: 6, fontWeight: view === id ? 500 : 400
    }}>
      <i className={`ti ti-${icon}`} aria-hidden="true" />
      {label}
    </button>
  );

  if (loading) return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.muted, fontSize: 14 }}>
      Chargement…
    </div>
  );

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", color: COLORS.text, fontFamily: "'IBM Plex Mono', 'Courier New', monospace" }}>
      <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{ borderBottom: `1px solid ${COLORS.border}`, padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: COLORS.success }} />
          <span style={{ fontWeight: 600, fontSize: 15, letterSpacing: "0.04em" }}>SUIVI PRODUCTION UP</span>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {navBtn("dashboard", "Tableau de bord", "chart-bar")}
          {navBtn("saisie", "Saisie", "plus")}
          {navBtn("historique", "Historique", "list")}
          {navBtn("export", "Exporter", "download")}
        </div>
      </div>

      <div style={{ padding: "24px" }}>

        {/* DASHBOARD */}
        {view === "dashboard" && (
          <div>
            <div style={{ display: "flex", gap: 12, marginBottom: 20, alignItems: "center", flexWrap: "wrap" }}>
              <div>
                <label style={labelStyle}>Période</label>
                <select value={filterPeriod} onChange={e => setFilterPeriod(Number(e.target.value))}
                  style={{ ...inputStyle, width: 160 }}>
                  <option value={7}>7 derniers jours</option>
                  <option value={30}>30 derniers jours</option>
                  <option value={90}>90 derniers jours</option>
                  <option value={365}>12 derniers mois</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Machine</label>
                <select value={filterMachine} onChange={e => setFilterMachine(e.target.value)}
                  style={{ ...inputStyle, width: 180 }}>
                  <option>Toutes</option>
                  {MACHINES.map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px,1fr))", gap: 12, marginBottom: 24 }}>
              <StatCard label="Machines actives" value={activeMachines} sub={`sur ${MACHINES.length} machines`} color={COLORS.accent} />
              <StatCard label="Pièces produites" value={formatNum(totalQte)} sub={`sur ${filterPeriod} jours`} />
              <StatCard label="Taux moyen" value={pct(avgTaux)} sub="utilisation machines" color={avgTaux >= 0.5 ? COLORS.success : COLORS.warning} />
              <StatCard label="Enregistrements" value={filteredEntries.length} sub="quarts saisis" />
            </div>

            {/* Machine utilization table */}
            <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
              <div style={{ padding: "14px 18px", borderBottom: `1px solid ${COLORS.border}`, fontSize: 13, fontWeight: 500, color: COLORS.muted, textTransform: "uppercase", letterSpacing: "0.07em" }}>
                Taux d'utilisation par machine
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                      {["Machine","Jours actifs","Taux","Pièces produites","Quarts saisis"].map(h =>
                        <th key={h} style={{ padding: "10px 16px", textAlign: "left", color: COLORS.muted, fontWeight: 400, whiteSpace: "nowrap" }}>{h}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {machineStats.filter(m => m.joursActifs > 0).length === 0 ? (
                      <tr><td colSpan={5} style={{ padding: 32, textAlign: "center", color: COLORS.muted }}>
                        Aucune donnée pour cette période — commencez par saisir des enregistrements.
                      </td></tr>
                    ) : machineStats.filter(m => m.joursActifs > 0).map(m => (
                      <tr key={m.machine} style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                        <td style={{ padding: "10px 16px", fontWeight: 500, color: COLORS.text }}>{m.machine}</td>
                        <td style={{ padding: "10px 16px", color: COLORS.muted }}>{m.joursActifs} j</td>
                        <td style={{ padding: "10px 16px", minWidth: 160 }}><TauxBar value={m.taux} /></td>
                        <td style={{ padding: "10px 16px", color: COLORS.text, fontVariantNumeric: "tabular-nums" }}>{formatNum(m.qte)}</td>
                        <td style={{ padding: "10px 16px", color: COLORS.muted }}>{m.shifts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SAISIE */}
        {view === "saisie" && (
          <div style={{ maxWidth: 720 }}>
            <div style={{ marginBottom: 20, fontSize: 13, color: COLORS.muted }}>
              Un enregistrement = un quart de production sur une machine
            </div>

            {saved && (
              <div style={{ background: COLORS.successDim, border: `1px solid ${COLORS.success}`, borderRadius: 8, padding: "10px 16px", marginBottom: 16, color: COLORS.success, fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
                <i className="ti ti-check" /> Enregistrement sauvegardé avec succès
              </div>
            )}

            <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 24 }}>
              <div style={{ fontWeight: 500, fontSize: 13, color: COLORS.muted, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 20 }}>
                Identification du quart
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 20 }}>
                <div>
                  <label style={labelStyle}>Date *</label>
                  <input type="date" name="date" value={form.date} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Machine *</label>
                  <select name="machine" value={form.machine} onChange={handleChange} style={inputStyle}>
                    <option value="">— Choisir —</option>
                    {MACHINES.map(m => <option key={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Quart *</label>
                  <select name="quart" value={form.quart} onChange={handleChange} style={inputStyle}>
                    <option value="">— Choisir —</option>
                    {QUARTS.map(q => <option key={q}>{q}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
                <div>
                  <label style={labelStyle}>Chef d'équipe</label>
                  <select name="chef" value={form.chef} onChange={handleChange} style={inputStyle}>
                    <option value="">— Choisir —</option>
                    {CHEFS.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Article en cours</label>
                  <input name="article" value={form.article} onChange={handleChange} placeholder="Libellé article" style={inputStyle} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
                <div>
                  <label style={labelStyle}>N° OF</label>
                  <input name="numero_of" value={form.numero_of} onChange={handleChange} placeholder="ex: 69" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Qté commandée</label>
                  <input name="qte_commandee" type="number" value={form.qte_commandee} onChange={handleChange} placeholder="pièces" style={inputStyle} />
                </div>
              </div>

              <div style={{ borderTop: `1px solid ${COLORS.border}`, paddingTop: 20, marginBottom: 20, fontWeight: 500, fontSize: 13, color: COLORS.muted, textTransform: "uppercase", letterSpacing: "0.07em" }}>
                Production du quart
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
                <div>
                  <label style={labelStyle}>Cadence (pièces/h)</label>
                  <input name="cadence" type="number" value={form.cadence} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Quantité produite</label>
                  <input name="qte_produite" type="number" value={form.qte_produite} onChange={handleChange} placeholder="pièces" style={inputStyle} />
                </div>
              </div>

              <div style={{ borderTop: `1px solid ${COLORS.border}`, paddingTop: 20, marginBottom: 20, fontWeight: 500, fontSize: 13, color: COLORS.muted, textTransform: "uppercase", letterSpacing: "0.07em" }}>
                Matières premières
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 16, marginBottom: 20 }}>
                <div>
                  <label style={labelStyle}>MP initiale (kg)</label>
                  <input name="mp_init" type="number" value={form.mp_init} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>MP finale (kg)</label>
                  <input name="mp_fin" type="number" value={form.mp_fin} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Colorant init. (kg)</label>
                  <input name="colorant_init" type="number" value={form.colorant_init} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Colorant fin (kg)</label>
                  <input name="colorant_fin" type="number" value={form.colorant_fin} onChange={handleChange} style={inputStyle} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
                <div>
                  <label style={labelStyle}>Poids purgés (kg)</label>
                  <input name="poids_purges" type="number" value={form.poids_purges} onChange={handleChange} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Poids broyés (kg)</label>
                  <input name="poids_broyes" type="number" value={form.poids_broyes} onChange={handleChange} style={inputStyle} />
                </div>
              </div>

              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Observations</label>
                <textarea name="observations" value={form.observations} onChange={handleChange} rows={2}
                  placeholder="RAS, défaut de couteau, mise en production…"
                  style={{ ...inputStyle, resize: "vertical" }} />
              </div>

              <button onClick={handleSubmit}
                disabled={!form.machine || !form.date || !form.quart}
                style={{
                  background: (!form.machine || !form.date || !form.quart) ? COLORS.border : COLORS.accent,
                  color: (!form.machine || !form.date || !form.quart) ? COLORS.muted : "#fff",
                  border: "none", borderRadius: 8, padding: "10px 24px", cursor: (!form.machine || !form.date || !form.quart) ? "not-allowed" : "pointer",
                  fontSize: 14, fontWeight: 500, fontFamily: "inherit"
                }}>
                <i className="ti ti-device-floppy" aria-hidden="true" style={{ marginRight: 6 }} />
                Enregistrer le quart
              </button>
            </div>
          </div>
        )}

        {/* EXPORT */}
        {view === 'export' && (
          <div style={{ maxWidth: 760 }}>
            <div style={{ fontSize: 13, color: COLORS.muted, marginBottom: 20 }}>
              Cliquez sur un bouton pour afficher les données, puis copiez-les dans Excel ou un fichier texte renommé en .csv
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div style={{ background: COLORS.card, border: '1px solid ' + COLORS.border, borderRadius: 12, padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <i className="ti ti-table" aria-hidden="true" style={{ fontSize: 18, color: COLORS.accent }} />
                  <span style={{ fontWeight: 500, fontSize: 14 }}>Détail des quarts</span>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <select value={filterPeriod} onChange={e => setFilterPeriod(Number(e.target.value))}
                    style={{ width: '100%', background: COLORS.bg, border: '1px solid ' + COLORS.border, borderRadius: 7, padding: '8px 10px', color: COLORS.text, fontSize: 12, outline: 'none' }}>
                    <option value={7}>7 derniers jours</option>
                    <option value={30}>30 derniers jours</option>
                    <option value={90}>90 derniers jours</option>
                    <option value={365}>12 derniers mois</option>
                  </select>
                </div>
                <div style={{ fontSize: 11, color: COLORS.muted, marginBottom: 12 }}>
                  {filteredEntries.length} lignes · {filteredEntries.reduce((s,e)=>s+(Number(e.qte_produite)||0),0).toLocaleString('fr-FR')} pièces
                </div>
                <button onClick={showDetailCSV} style={{
                  width: '100%', background: csvType === 'detail' ? COLORS.accentDim : 'transparent',
                  color: COLORS.accent, border: '1px solid ' + COLORS.accent,
                  borderRadius: 8, padding: '9px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 500, fontFamily: 'inherit',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                }}>
                  <i className="ti ti-eye" aria-hidden="true" />
                  Afficher données détail
                </button>
              </div>

              <div style={{ background: COLORS.card, border: '1px solid ' + COLORS.border, borderRadius: 12, padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <i className="ti ti-calendar-stats" aria-hidden="true" style={{ fontSize: 18, color: COLORS.success }} />
                  <span style={{ fontWeight: 500, fontSize: 14 }}>Résumé mensuel</span>
                </div>
                <p style={{ fontSize: 12, color: COLORS.muted, marginBottom: 12, lineHeight: 1.5 }}>
                  Synthèse par mois et machine. Couvre toute la base.
                </p>
                <div style={{ fontSize: 11, color: COLORS.muted, marginBottom: 24 }}>
                  {monthlyStats.length} lignes · {[...new Set(monthlyStats.map(m=>m.month))].length} mois
                </div>
                <button onClick={showMonthlyCSV} style={{
                  width: '100%', background: csvType === 'mensuel' ? COLORS.successDim : 'transparent',
                  color: COLORS.success, border: '1px solid ' + COLORS.success,
                  borderRadius: 8, padding: '9px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 500, fontFamily: 'inherit',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                }}>
                  <i className="ti ti-eye" aria-hidden="true" />
                  Afficher résumé mensuel
                </button>
              </div>
            </div>

            {csvText && (
              <div style={{ background: COLORS.card, border: '1px solid ' + COLORS.border, borderRadius: 12, overflow: 'hidden' }}>
                <div style={{ padding: '12px 16px', borderBottom: '1px solid ' + COLORS.border, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, color: COLORS.muted }}>
                    {csvType === 'detail' ? 'Données détail' : 'Résumé mensuel'} — séparateur point-virgule
                  </span>
                  <button onClick={copyCSV} style={{
                    background: copied ? COLORS.successDim : COLORS.accentDim,
                    color: copied ? COLORS.success : COLORS.accent,
                    border: 'none', borderRadius: 7, padding: '6px 14px', cursor: 'pointer',
                    fontSize: 12, fontWeight: 500, fontFamily: 'inherit',
                    display: 'flex', alignItems: 'center', gap: 6
                  }}>
                    <i className={copied ? "ti ti-check" : "ti ti-copy"} aria-hidden="true" />
                    {copied ? 'Copié !' : 'Tout copier (Ctrl+C)'}
                  </button>
                </div>
                <textarea readOnly value={csvText}
                  onClick={e => e.target.select()}
                  style={{
                    width: '100%', height: 280, background: COLORS.bg, color: COLORS.text,
                    border: 'none', padding: '12px 16px', fontSize: 11, fontFamily: 'monospace',
                    resize: 'vertical', outline: 'none', boxSizing: 'border-box', lineHeight: 1.6
                  }} />
                <div style={{ padding: '10px 16px', borderTop: '1px solid ' + COLORS.border, fontSize: 12, color: COLORS.muted }}>
                  <strong style={{ color: COLORS.text }}>Dans Excel :</strong> Données → À partir du texte/CSV → choisir point-virgule comme délimiteur → Charger
                </div>
              </div>
            )}
          </div>
        )}

        {/* HISTORIQUE */}

        {/* HISTORIQUE */}
        {view === "historique" && (
          <div>
            <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap", alignItems: "flex-end" }}>
              <div>
                <label style={labelStyle}>Période</label>
                <select value={filterPeriod} onChange={e => setFilterPeriod(Number(e.target.value))} style={{ ...inputStyle, width: 160 }}>
                  <option value={7}>7 derniers jours</option>
                  <option value={30}>30 derniers jours</option>
                  <option value={90}>90 derniers jours</option>
                  <option value={365}>12 derniers mois</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Machine</label>
                <select value={filterMachine} onChange={e => setFilterMachine(e.target.value)} style={{ ...inputStyle, width: 180 }}>
                  <option>Toutes</option>
                  {MACHINES.map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div style={{ color: COLORS.muted, fontSize: 13, paddingBottom: 10 }}>
                {filteredEntries.length} enregistrement{filteredEntries.length !== 1 ? "s" : ""}
              </div>
            </div>

            <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                      {["Date","Machine","Quart","Chef d'équipe","Article","N° OF","Qté produite","MP consommée","Observations"].map(h =>
                        <th key={h} style={{ padding: "10px 14px", textAlign: "left", color: COLORS.muted, fontWeight: 400, whiteSpace: "nowrap" }}>{h}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEntries.length === 0 ? (
                      <tr><td colSpan={9} style={{ padding: 32, textAlign: "center", color: COLORS.muted }}>
                        Aucun enregistrement. Allez dans «&nbsp;Saisie&nbsp;» pour commencer.
                      </td></tr>
                    ) : filteredEntries.map(e => {
                      const mpConso = (Number(e.mp_init) || 0) - (Number(e.mp_fin) || 0);
                      return (
                        <tr key={e.id} style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                          <td style={{ padding: "9px 14px", whiteSpace: "nowrap", color: COLORS.muted }}>{e.date}</td>
                          <td style={{ padding: "9px 14px", fontWeight: 500 }}>{e.machine}</td>
                          <td style={{ padding: "9px 14px", color: COLORS.muted, whiteSpace: "nowrap" }}>{e.quart}</td>
                          <td style={{ padding: "9px 14px" }}>{e.chef}</td>
                          <td style={{ padding: "9px 14px", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.article}</td>
                          <td style={{ padding: "9px 14px", color: COLORS.muted }}>{e.numero_of || "—"}</td>
                          <td style={{ padding: "9px 14px", fontVariantNumeric: "tabular-nums" }}>{formatNum(e.qte_produite)}</td>
                          <td style={{ padding: "9px 14px", color: mpConso > 0 ? COLORS.text : COLORS.muted, fontVariantNumeric: "tabular-nums" }}>
                            {mpConso > 0 ? `${mpConso.toFixed(1)} kg` : "—"}
                          </td>
                          <td style={{ padding: "9px 14px", color: COLORS.muted, maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.observations || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
