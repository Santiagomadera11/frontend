import React, { useState } from "react";
import { Save, TrendingDown, X } from "lucide-react";
import { todayISO } from "/src/shared/utils/dateUtils";
import { DOCTOR_PAYMENT, EXPENSE_CATEGORIES } from "./officeCash";
import { getErrorMessage, officeExpenseService } from "./officeExpenseService";

const INPUT = "w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white outline-none focus:border-red-500";

const toForm = (expense) => ({
  fecha: (expense?.fecha || todayISO()).slice(0, 10),
  concepto: expense?.concepto || "",
  categoria: expense?.categoria || "",
  monto: expense ? String(expense.monto) : "",
  medicoId: expense?.medicoId ? String(expense.medicoId) : "",
  observaciones: expense?.observaciones || "",
});

const validate = (form) => {
  if (!form.categoria) return "Selecciona la categoría del egreso.";
  if (form.categoria === DOCTOR_PAYMENT && !form.medicoId) return "Selecciona a qué médico se le pagó.";
  if (!form.concepto.trim()) return "Escribe el concepto del egreso.";
  if (!(Number(form.monto) > 0)) return "El monto debe ser mayor que cero.";
  if (!form.fecha) return "Selecciona la fecha del egreso.";
  if (form.fecha > todayISO()) return "La fecha del egreso no puede ser futura.";
  return "";
};

const Field = ({ id, label, className = "", children }) => (
  <div className={className}>
    <label htmlFor={id} className="block text-xs font-semibold text-gray-700 mb-1">{label}</label>
    {children}
  </div>
);

export const OfficeExpenseModal = ({ expense, doctors, onClose, onSaved }) => {
  const [form, setForm] = useState(() => toForm(expense));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (field) => (e) => {
    setError("");
    setForm((f) => ({ ...f, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = validate(form);
    setError(problem);
    if (problem || saving) return;

    const payload = {
      fecha: form.fecha,
      concepto: form.concepto.trim(),
      categoria: form.categoria,
      monto: Number(form.monto),
      medicoId: form.categoria === DOCTOR_PAYMENT ? Number(form.medicoId) : null,
      observaciones: form.observaciones.trim() || null,
    };
    setSaving(true);
    try {
      if (expense) await officeExpenseService.update(expense.id, payload);
      else await officeExpenseService.create(payload);
      onSaved(expense ? "Egreso actualizado" : "Egreso registrado");
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo guardar el egreso."));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <form onSubmit={handleSubmit} noValidate className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-full overflow-y-auto">
        <div className="bg-red-50 px-5 py-3 border-b border-red-100 flex justify-between items-center">
          <h3 className="font-bold text-red-800 text-sm flex items-center gap-2">
            <TrendingDown size={16} className="text-red-600" /> {expense ? "Editar egreso" : "Registrar egreso del consultorio"}
          </h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-red-500 transition-colors"><X size={18} /></button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id="expenseCategory" label="Categoría">
            <select id="expenseCategory" value={form.categoria} onChange={set("categoria")} className={INPUT}>
              <option value="">Seleccionar...</option>
              {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field id="expenseDate" label="Fecha">
            <input id="expenseDate" type="date" max={todayISO()} value={form.fecha} onChange={set("fecha")} className={INPUT} />
          </Field>
          {form.categoria === DOCTOR_PAYMENT && (
            <Field id="expenseDoctor" label="Médico" className="sm:col-span-2">
              <select id="expenseDoctor" value={form.medicoId} onChange={set("medicoId")} className={INPUT}>
                <option value="">Seleccionar...</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
              </select>
            </Field>
          )}
          <Field id="expenseConcept" label="Concepto" className="sm:col-span-2">
            <input id="expenseConcept" type="text" maxLength={150} placeholder="Ej: Compra de guantes y jeringas" value={form.concepto} onChange={set("concepto")} className={INPUT} />
          </Field>
          <Field id="expenseAmount" label="Monto ($)" className="sm:col-span-2">
            <input id="expenseAmount" type="number" min="0" step="any" placeholder="0" value={form.monto} onChange={set("monto")} className={`${INPUT} font-bold text-red-800`} />
          </Field>
          <Field id="expenseNotes" label="Observaciones (opcional)" className="sm:col-span-2">
            <textarea id="expenseNotes" maxLength={500} value={form.observaciones} onChange={set("observaciones")} className={`${INPUT} h-16 resize-none`} />
          </Field>
          {error && <p role="alert" className="sm:col-span-2 text-xs text-red-600">{error}</p>}
        </div>

        <div className="bg-gray-50 px-5 py-3 border-t border-gray-200 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-200 rounded-md transition-colors">Cancelar</button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-md flex items-center gap-1 transition-colors disabled:opacity-50">
            <Save size={14} /> {saving ? "Guardando..." : "Guardar egreso"}
          </button>
        </div>
      </form>
    </div>
  );
};
