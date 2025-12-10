'use client';
import { useState } from 'react';

export default function Home() {
  const [loading, setLoading] = useState(false);

  // Helper helper to get today in Caracas
  const getToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' });

  // Estado para el formulario de registro
  const [form, setForm] = useState({
    telefono: '',
    monto: '',
    fecha: getToday(), // Pone la fecha de hoy automático
    referencia: ''
  });

  // Estado para búsqueda
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);
  // Estado para reportes
  const [period, setPeriod] = useState('daily');
  const [reportDate, setReportDate] = useState(getToday());
  const [reporting, setReporting] = useState(false);
  const [reportRows, setReportRows] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ telefono: '', monto: '', fecha: '', referencia: '' });

  function formatPeriodoLabel(period, periodo) {
    try {
      if (!periodo && periodo !== 0) return periodo;

      // Normalize periodo if it's a Date object
      if (periodo instanceof Date) {
        periodo = periodo.toISOString();
      }

      const s = String(periodo);

      if (period === 'daily') {
        // Accept formats: YYYY-MM-DD, YYYY-MM-DD HH:MM:SS, ISO
        // Prefer parsing YYYY-MM-DD as local date to avoid timezone shifts
        const isoDateMatch = /^\s*(\d{4})-(\d{2})-(\d{2})\s*$/.exec(s);
        if (isoDateMatch) {
          const y = Number(isoDateMatch[1]);
          const m = Number(isoDateMatch[2]);
          const day = Number(isoDateMatch[3]);
          const local = new Date(y, m - 1, day);
          if (!isNaN(local)) return local.toLocaleDateString();
        }

        // fallback: try full ISO or datetime parsing
        let d = new Date(s);
        if (isNaN(d)) {
          if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:?\d*$/.test(s)) {
            d = new Date(s.replace(' ', 'T'));
          }
        }
        if (!isNaN(d)) return d.toLocaleDateString();
        return s;
      }

      if (period === 'monthly') {
        // periodo like YYYY-MM
        const mMatch = /^\s*(\d{4})-(\d{1,2})\s*$/.exec(s);
        if (mMatch) {
          const y = Number(mMatch[1]);
          const m = Number(mMatch[2]);
          const start = new Date(y, m - 1, 1);
          const end = new Date(y, m, 0);
          return `${start.toLocaleDateString()} — ${end.toLocaleDateString()}`;
        }
        return s;
      }

      if (period === 'weekly') {
        // periodo like YYYY-WW or YYYY-ww (from SQL it's YEAR-WEEK)
        const parts = s.split('-');
        if (parts.length >= 2) {
          const year = Number(parts[0]);
          const week = Number(parts[1].replace(/^0+/, '')) || 0;
          if (!isNaN(year) && week > 0) {
            // compute approximate week start (ISO-like: Monday)
            const simple = new Date(Date.UTC(year, 0, 1 + (week - 1) * 7));
            const day = simple.getUTCDay();
            const isoMonday = new Date(simple);
            isoMonday.setUTCDate(simple.getUTCDate() - ((day + 6) % 7));
            const isoSunday = new Date(isoMonday);
            isoSunday.setUTCDate(isoMonday.getUTCDate() + 6);
            return `${isoMonday.toLocaleDateString()} — ${isoSunday.toLocaleDateString()}`;
          }
        }
        return s;
      }

      return s;
    } catch (e) {
      return String(periodo);
    }
  }

  function exportReportCsv(rows, period) {
    const header = ['Periodo', 'Cantidad', 'Total (Bs)'];
    const lines = [header.join(',')];
    const nf = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    for (const r of rows) {
      const label = formatPeriodoLabel(period, r.periodo);
      const cantidad = r.cantidad;
      const total = nf.format(Number(r.total));
      // escape commas and quote
      const safeLabel = `"${String(label).replace(/"/g, '""')}"`;
      const safeCantidad = `"${String(cantidad)}"`;
      const safeTotal = `"${String(total)}"`;
      lines.push([safeLabel, safeCantidad, safeTotal].join(','));
    }
    const csv = lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fileName = `reporte-${period}-${reportDate}.csv`;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function fetchDetails() {
    try {
      const url = `/api/reporte/detalles?period=${encodeURIComponent(period)}&date=${encodeURIComponent(reportDate)}`
      const res = await fetch(url)
      const data = await res.json()
      if (res.ok) setReportRows(data.results || [])
      return data.results || []
    } catch (err) {
      // ignore here
      return []
    }
  }

  function startEdit(row) {
    setEditingId(row.id)
    setEditForm({
      telefono: row.telefono || '',
      monto: row.monto || '',
      // fecha comes as 'YYYY-MM-DD HH:MM:SS' so keep date part for input
      fecha: row.fecha ? String(row.fecha).split(' ')[0] : '',
      referencia: row.referencia || ''
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setEditForm({ telefono: '', monto: '', fecha: '', referencia: '' })
  }

  async function saveEdit(id) {
    try {
      const payload = { ...editForm }
      const res = await fetch(`/api/pagos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (!res.ok) {
        alert('Error: ' + (data.message || res.statusText))
        return
      }
      // refresh
      await fetchDetails()
      cancelEdit()
    } catch (err) {
      alert('Error guardando cambios')
    }
  }

  async function deleteRecord(id) {
    if (!confirm('¿Eliminar este registro? Esta acción no se puede deshacer.')) return
    try {
      const res = await fetch(`/api/pagos/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) { alert('Error: ' + (data.message || res.statusText)); return }
      await fetchDetails()
    } catch (err) {
      alert('Error eliminando registro')
    }
  }

  async function exportDetailsCsv(period) {
    try {
      const url = `/api/reporte/detalles?period=${encodeURIComponent(period)}&date=${encodeURIComponent(reportDate)}`
      const res = await fetch(url)
      const data = await res.json()
      if (!res.ok) { alert('Error: ' + (data.message || res.statusText)); return }

      const rows = data.results || []
      const header = ['ID', 'Telefono', 'Monto', 'Fecha', 'Referencia']
      const nf = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      const lines = [header.join(',')]
      for (const r of rows) {
        const id = r.id
        const tel = `"${String(r.telefono).replace(/"/g, '""')}"`
        const monto = `"${nf.format(Number(r.monto))}"`
        const fecha = `"${String(r.fecha).replace(/"/g, '""')}"`
        const ref = `"${String(r.referencia).replace(/"/g, '""')}"`
        lines.push([id, tel, monto, fecha, ref].join(','))
      }
      const csv = lines.join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url2 = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url2
      a.download = `reporte-detalles-${period}-${reportDate}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url2)
    } catch (err) {
      alert('Error generando CSV de detalles')
    }
  }

  async function printReport() {
    try {
      // Ensure we have details
      let rows = reportRows;
      if (!rows || rows.length === 0) {
        rows = await fetchDetails();
      }

      const title = `Reporte - ${formatPeriodoLabel(period, reportDate)}`;

      // Build table HTML directly
      const nf = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      let table = '<table><thead><tr><th>Fecha</th><th>Teléfono</th><th>Referencia</th><th>Monto (Bs)</th></tr></thead><tbody>';
      let total = 0;
      for (const r of (rows || [])) {
        const fecha = r.fecha ? String(r.fecha) : '';
        const tel = r.telefono ? String(r.telefono) : '';
        const ref = r.referencia ? String(r.referencia) : '';
        const montoVal = Number(r.monto) || 0;
        total += montoVal;
        table += `<tr><td>${fecha}</td><td>${tel}</td><td>${ref}</td><td style="text-align:right">${nf.format(montoVal)}</td></tr>`;
      }
      table += `</tbody><tfoot><tr><th colspan="3" style="text-align:right">Total</th><th style="text-align:right">${nf.format(total)}</th></tr></tfoot></table>`;

      // Create printable container
      const temp = document.createElement('div');
      temp.className = 'printable-report';

      // Inject styles for print isolation and table formatting
      // We use @media print to hide everything else and show only our report
      const styles = `
        <style>
          @media print {
            body > * { display: none !important; }
            body > .printable-report { display: block !important; }
            .printable-report { position: absolute; top: 0; left: 0; width: 100%; margin: 0; padding: 0; }
            @page { margin: 1.5cm; }
          }
          .printable-report { 
            font-family: Inter, system-ui, -apple-system, Arial, sans-serif; 
            color: #0f172a; 
            padding: 20px; 
            background: white;
            width: 100%;
          }
          .printable-report h2 { color: #0f172a; margin-bottom: 16px; }
          .printable-report table { width: 100%; border-collapse: collapse; }
          .printable-report th, .printable-report td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px; }
          .printable-report th { background: #f3f4f6; }
        </style>
      `;

      temp.innerHTML = styles + `<h2>${title}</h2>` + table;
      document.body.appendChild(temp);

      // Cleanup function
      const cleanup = () => {
        try {
          if (document.body.contains(temp)) {
            document.body.removeChild(temp);
          }
        } catch (e) { }
        try { window.removeEventListener('afterprint', onAfter); } catch (e) { }
      };

      const onAfter = () => { cleanup(); };
      window.addEventListener('afterprint', onAfter);

      // Trigger print after a short delay to let styles apply
      setTimeout(() => {
        try {
          window.print();
        } catch (e) {
          console.error('Print failed', e);
          cleanup();
        }
        // Safety timeout in case afterprint doesn't fire (e.g. mobile or cancelled quickly)
        setTimeout(cleanup, 2000);
      }, 50);

    } catch (err) {
      console.error('Error al preparar impresión', err);
      alert('Hubo un error al intentar imprimir.');
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate reference (exactly 6 digits)
    if (!/^\d{6}$/.test(form.referencia)) {
      alert('⚠️ La referencia debe tener exactamente 6 dígitos.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/registrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      // ... (rest of handleSubmit) ...
      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-slate-700 ml-1">Referencia</label>
        <input
          type="text"
          required
          maxLength={6}
          className="block w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 transition-all font-mono tracking-wider"
          placeholder="123456"
          value={form.referencia}
          onChange={(e) => {
            const val = e.target.value.replace(/\D/g, '').slice(0, 6);
            setForm({ ...form, referencia: val });
          }}
        />
        <p className="text-[11px] text-slate-400 uppercase tracking-wide font-medium pl-1">Ingrese los últimos 6 dígitos</p>
      </div>
      const data = await res.json();

      if (res.ok) {
        alert('✅ Pago registrado con éxito. Referencia guardada.');
        setForm({ ...form, referencia: '', monto: '' }); // Limpiar campos
      } else {
        alert('❌ Error: ' + data.message);
      }

    } catch (error) {
      alert('Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!search || search.trim().length === 0) return;
    setSearching(true);
    setResults([]);
    try {
      const url = `/api/buscar?q=${encodeURIComponent(search)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok) {
        setResults(data.results || []);
      } else {
        alert('Error: ' + (data.message || res.statusText));
      }
    } catch (err) {
      alert('Error de conexión');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12 font-sans selection:bg-brand-100 selection:text-brand-900">

      {/* Header Mobile/Desktop */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm/50 backdrop-blur-md bg-white/90">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center shadow-lg shadow-brand-600/20">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="font-bold text-lg tracking-tight text-slate-800">PagoMóvil<span className="text-brand-600">App</span></span>
          </div>
          <div className="text-xs font-medium text-slate-500 bg-slate-100 px-3 py-1 rounded-full hidden sm:block">
            v1.2.0
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        {/* Left Column: Form */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden relative group">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-600 to-sky-400"></div>

            <div className="p-6 sm:p-8">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-1 h-6 bg-brand-600 rounded-full inline-block"></span>
                  Registrar Pago
                </h2>
                <p className="text-sm text-slate-500 mt-1 pl-3">Ingresa los datos de la transferencia.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-700 ml-1">Teléfono Origen</label>
                  <div className="relative group/input">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <svg className="h-5 w-5 text-slate-400 group-focus-within/input:text-brand-600 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                    </div>
                    <input
                      type="tel"
                      required
                      className="block w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 transition-all font-medium"
                      placeholder="0414-0000000"
                      value={form.telefono}
                      onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-slate-700 ml-1">Monto</label>
                    <div className="relative group/input">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <span className="text-slate-400 font-bold group-focus-within/input:text-brand-600 transition-colors">Bs</span>
                      </div>
                      <input
                        type="number"
                        step="0.01"
                        required
                        className="block w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 transition-all font-medium"
                        placeholder="0.00"
                        value={form.monto}
                        onChange={(e) => setForm({ ...form, monto: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-slate-700 ml-1">Fecha</label>
                    <input
                      type="date"
                      required
                      className="block w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 transition-all font-medium"
                      value={form.fecha}
                      onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-700 ml-1">Referencia</label>
                  <input
                    type="text"
                    required
                    className="block w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 transition-all font-mono tracking-wider"
                    placeholder="00123456"
                    value={form.referencia}
                    onChange={(e) => setForm({ ...form, referencia: e.target.value })}
                  />
                  <p className="text-[11px] text-slate-400 uppercase tracking-wide font-medium pl-1">Últimos 6 dígitos automáticos</p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full py-3.5 px-6 rounded-xl text-white font-bold text-base shadow-lg shadow-brand-600/30 transition-all active:scale-[0.98] 
                    ${loading ? 'bg-slate-400 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800'}`}
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                      Procesando...
                    </span>
                  ) : 'Registrar Pago'}
                </button>

              </form>
            </div>
          </div>
        </section>

        {/* Right Column: Search & Reports */}
        <section className="lg:col-span-7 space-y-8">

          {/* Search Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
            <div className="p-6">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                Buscar Referencia
              </h3>

              <form onSubmit={handleSearch} className="flex gap-3">
                <input
                  type="text"
                  className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 outline-none transition-all placeholder:text-slate-400"
                  placeholder="Número de referencia..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-slate-800 hover:bg-slate-900 text-slate-100 font-medium rounded-xl transition-colors disabled:opacity-70"
                  disabled={searching}
                >{searching ? '...' : 'Buscar'}</button>
              </form>

              {/* Results List */}
              <div className="mt-6">
                {results.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed border-slate-100 rounded-xl">
                    <p className="text-sm text-slate-400">Sin resultados recientes</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {results.map((r) => (
                      <div key={r.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-brand-200 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-1">
                            <span className="font-mono font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-100 text-sm">#{r.referencia}</span>
                            <span className="text-xs text-slate-400">{r.fecha ? new Date(r.fecha).toLocaleDateString() : 'N/A'}</span>
                          </div>
                          <div className="flex items-center justify-between sm:justify-start sm:gap-6">
                            <div className="text-sm text-slate-600 flex items-center gap-1">
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                              {r.telefono}
                            </div>
                            <div className="font-bold text-slate-900 text-lg">Bs. {r.monto}</div>
                          </div>
                        </div>
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => startEdit(r)} className="px-3 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200/50 transition-colors">Editar</button>
                          <button onClick={() => deleteRecord(r.id)} className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200/50 transition-colors">Borrar</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Reports Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
            <div className="p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  Reportes
                </h3>
                <div className="flex flex-wrap gap-2">
                  <select value={period} onChange={(e) => setPeriod(e.target.value)} className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-500">
                    <option value="daily">Diario</option>
                    <option value="weekly">Semanal</option>
                    <option value="monthly">Mensual</option>
                  </select>
                  <input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-brand-500" />
                  <button onClick={async () => {
                    setReporting(true); setReportRows([]);
                    try {
                      const url = `/api/reporte/detalles?period=${encodeURIComponent(period)}&date=${encodeURIComponent(reportDate)}`
                      const res = await fetch(url)
                      const data = await res.json()
                      if (res.ok) setReportRows(data.results || [])
                      else alert('Error: ' + (data.message || res.statusText))
                    } catch (err) { alert('Error de conexión') }
                    finally { setReporting(false) }
                  }} className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors shadow-sm shadow-brand-500/30">
                    {reporting ? '...' : 'Generar'}
                  </button>

                  {reportRows.length > 0 && (
                    <button onClick={printReport} className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors" title="Imprimir">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/50">
                <div className="overflow-x-auto">
                  {reportRows.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-sm">
                      Genera un reporte para ver los datos
                    </div>
                  ) : (
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-100 text-slate-700 font-semibold uppercase text-xs tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3 whitespace-nowrap">Fecha</th>
                          <th className="px-4 py-3 whitespace-nowrap">Teléfono</th>
                          <th className="px-4 py-3 whitespace-nowrap">Ref</th>
                          <th className="px-4 py-3 whitespace-nowrap text-right">Monto</th>
                          <th className="px-4 py-3 whitespace-nowrap text-center">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {reportRows.map((r, idx) => (
                          <tr key={r.id || idx} className="hover:bg-brand-50/30 transition-colors">
                            <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                              {editingId === r.id ? (
                                <input type="date" value={editForm.fecha} onChange={(e) => setEditForm({ ...editForm, fecha: e.target.value })} className="p-1 border rounded text-xs w-full" />
                              ) : (r.fecha ? new Date(r.fecha).toLocaleDateString() : '')}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-600 font-mono text-xs">
                              {editingId === r.id ? (
                                <input value={editForm.telefono} onChange={(e) => setEditForm({ ...editForm, telefono: e.target.value })} className="p-1 border rounded text-xs w-full" />
                              ) : r.telefono}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-900 font-medium font-mono text-xs">
                              {editingId === r.id ? (
                                <input value={editForm.referencia} onChange={(e) => setEditForm({ ...editForm, referencia: e.target.value })} className="p-1 border rounded text-xs w-full" />
                              ) : r.referencia}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-right font-medium text-emerald-600">
                              {editingId === r.id ? (
                                <input type="number" step="0.01" value={editForm.monto} onChange={(e) => setEditForm({ ...editForm, monto: e.target.value })} className="p-1 border rounded text-xs w-20 text-right" />
                              ) : Number(r.monto).toFixed(2)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-center">
                              {editingId === r.id ? (
                                <div className="flex justify-center gap-1">
                                  <button onClick={() => saveEdit(r.id)} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg></button>
                                  <button onClick={cancelEdit} className="p-1 text-slate-400 hover:bg-slate-100 rounded"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
                                </div>
                              ) : (
                                <div className="flex justify-center gap-1 opacity-60 hover:opacity-100 transition-opacity">
                                  <button onClick={() => startEdit(r)} className="p-1 text-brand-600 hover:bg-brand-50 rounded" title="Editar"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg></button>
                                  <button onClick={() => deleteRecord(r.id)} className="p-1 text-rose-500 hover:bg-rose-50 rounded" title="Borrar"><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

            </div>
          </div>
        </section>
      </main>
    </div>
  );
}