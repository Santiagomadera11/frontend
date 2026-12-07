import { nowColombia } from "/src/shared/utils/dateUtils";
import React, { useState, useEffect } from "react";
import { AlertCircle, CheckCircle2, DollarSign, Banknote, Smartphone, X } from "lucide-react";
import { turnService } from "../services/turnService";
import { balanceFromTurn } from "../utils/shiftBalance";

const fmtNum = (v) => Math.round(Number(v || 0)).toLocaleString("es-CO");

const parseAmount = (v) => (v === "" ? null : Number(v));

const DiffCard = ({ label, esperado, contado }) => {
  if (contado === null || Number.isNaN(contado)) return null;
  const diferencia = Math.round(contado - esperado);
  const cuadra = diferencia === 0;
  const falta = diferencia < 0;
  const tone = cuadra ? "emerald" : falta ? "red" : "amber";
  const styles = {
    emerald: "bg-emerald-50 border-emerald-200 text-emerald-800",
    red: "bg-red-50 border-red-200 text-red-800",
    amber: "bg-amber-50 border-amber-200 text-amber-800",
  }[tone];
  const Icon = cuadra ? CheckCircle2 : AlertCircle;
  return (
    <div className={`px-3 py-2 rounded-lg border flex items-start gap-2 ${styles}`}>
      <Icon size={16} className="flex-shrink-0 mt-0.5" />
      <div className="min-w-0">
        <p className="text-xs font-bold">
          {label}: {cuadra ? "cuadra" : `${falta ? "faltan" : "sobran"} $${fmtNum(Math.abs(diferencia))}`}
        </p>
        <p className="text-[11px] opacity-80">Debe haber ${fmtNum(esperado)} · Contado ${fmtNum(contado)}</p>
      </div>
    </div>
  );
};

export const CloseShiftModal = ({
  isOpen,
  onShiftClosed,
  onCancel,
  user,
  userData,
  turnData,
  isAdminForcedClose = false,
}) => {
  const [efectivoFisico, setEfectivoFisico] = useState("");
  const [transferencias, setTransferencias] = useState("");
  const [notas, setNotas] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [balance, setBalance] = useState(balanceFromTurn(null));

  useEffect(() => {
    if (!isOpen) return;
    setEfectivoFisico("");
    setTransferencias("");
    setError("");

    if (isAdminForcedClose && turnData) {
      setBalance(balanceFromTurn(turnData));
      setNotas("Cerrado por el Administrador");
    } else {
      turnService.calculateExpectedBalance().then((b) => setBalance(b)).catch(() => {});
      setNotas("");
    }
  }, [isOpen, isAdminForcedClose, turnData]);

  const hayTransferencias = balance.ventasTransferencias > 0;
  const efectivo = parseAmount(efectivoFisico);
  const transf = hayTransferencias ? parseAmount(transferencias) : 0;

  const reset = () => { setEfectivoFisico(""); setTransferencias(""); setNotas(""); setError(""); };

  const handleCloseTurn = async (e) => {
    e.preventDefault();
    setError("");

    if (efectivo === null) { setError("Escribe el efectivo que contaste en la caja"); return; }
    if (Number.isNaN(efectivo) || efectivo < 0) { setError("El efectivo debe ser un monto válido"); return; }
    if (hayTransferencias && transf === null) { setError("Escribe el total que llegó por transferencias"); return; }
    if (Number.isNaN(transf) || transf < 0) { setError("Las transferencias deben ser un monto válido"); return; }

    try {
      setLoading(true);
      let finalNotas = notas || "";
      if (isAdminForcedClose && !finalNotas.includes("Cerrado por el Administrador"))
        finalNotas = "Cerrado por el Administrador";

      const closedTurn = await turnService.closeTurn({
        montoFinal: efectivo,
        montoTransferencias: transf,
        notas: finalNotas,
      });

      reset();
      if (onShiftClosed) onShiftClosed(closedTurn);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Error al cerrar turno");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const totalEsperado = balance.efectivoEsperado + balance.ventasTransferencias;
  const metodosTransf = balance.ventasPorMetodo.filter((m) => !/efectivo/i.test(m.metodo));
  const inputCls = "w-full pl-7 pr-3 py-2.5 bg-gray-50 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-red-400 focus:bg-white text-gray-900 font-semibold";

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-2">
      <div className="bg-white rounded-2xl shadow-2xl p-4 sm:p-5 max-w-lg w-full border border-gray-200 max-h-[92vh] overflow-auto no-scrollbar">

        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`${isAdminForcedClose ? "bg-orange-100" : "bg-red-100"} p-2.5 rounded-lg`}>
              <DollarSign className={isAdminForcedClose ? "text-orange-600" : "text-red-600"} size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{isAdminForcedClose ? "Cierre Forzado" : "Cerrar Turno"}</h2>
              <p className="text-xs text-gray-500">
                {userData?.userName || user?.nombre || "Usuario"} · {nowColombia().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>
          <button onClick={() => { reset(); if (onCancel) onCancel(); }}
            className="text-gray-400 hover:text-gray-600 p-1 hover:bg-gray-100 rounded-lg" aria-label="Cerrar">
            <X size={22} />
          </button>
        </div>

        <div className={`grid gap-3 mb-4 ${hayTransferencias ? "sm:grid-cols-2" : ""}`}>
          <div className="rounded-xl border border-gray-200 p-3">
            <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide flex items-center gap-1.5 mb-2">
              <Banknote size={14} className="text-emerald-600" /> Efectivo
            </p>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between"><span className="text-gray-500">Base</span><span className="font-semibold">${fmtNum(balance.montoBase)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Ventas en efectivo</span><span className="font-semibold text-emerald-600">+${fmtNum(balance.ventasEfectivo)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Gastos</span><span className="font-semibold text-amber-600">-${fmtNum(balance.totalGastos)}</span></div>
            </div>
            <div className="flex justify-between items-baseline mt-2 pt-2 border-t border-gray-100">
              <span className="text-xs font-semibold text-gray-700">Debe haber</span>
              <span className="text-base font-bold text-gray-900">${fmtNum(balance.efectivoEsperado)}</span>
            </div>
          </div>

          {hayTransferencias && (
            <div className="rounded-xl border border-gray-200 p-3">
              <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wide flex items-center gap-1.5 mb-2">
                <Smartphone size={14} className="text-blue-600" /> Transferencias
              </p>
              <div className="space-y-1 text-xs">
                {metodosTransf.map((m) => (
                  <div key={m.metodo} className="flex justify-between gap-2">
                    <span className="text-gray-500 truncate">{m.metodo} <span className="text-gray-400">({m.cantidad})</span></span>
                    <span className="font-semibold">${fmtNum(m.total)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-baseline mt-2 pt-2 border-t border-gray-100">
                <span className="text-xs font-semibold text-gray-700">Debe haber</span>
                <span className="text-base font-bold text-gray-900">${fmtNum(balance.ventasTransferencias)}</span>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleCloseTurn} className="space-y-3">
          <div className={`grid gap-3 ${hayTransferencias ? "sm:grid-cols-2" : ""}`}>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Efectivo contado en caja</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">$</span>
                <input type="number" value={efectivoFisico} onChange={(e) => setEfectivoFisico(e.target.value)}
                  placeholder="0" step="1" min="0" inputMode="numeric" className={inputCls} disabled={loading} />
              </div>
            </div>
            {hayTransferencias && (
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Total recibido en transferencias</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">$</span>
                  <input type="number" value={transferencias} onChange={(e) => setTransferencias(e.target.value)}
                    placeholder="0" step="1" min="0" inputMode="numeric" className={inputCls} disabled={loading} />
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Suma lo que muestran Nequi, Daviplata, el banco y el datáfono.</p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <DiffCard label="Efectivo" esperado={balance.efectivoEsperado} contado={efectivo} />
            {hayTransferencias && <DiffCard label="Transferencias" esperado={balance.ventasTransferencias} contado={transf} />}
          </div>

          {efectivo !== null && (!hayTransferencias || transf !== null) && (
            <div className="flex justify-between items-center px-3 py-2 rounded-lg bg-gray-50 border border-gray-100 text-xs">
              <span className="text-gray-600">Total del turno</span>
              <span className="font-bold text-gray-900">${fmtNum((efectivo || 0) + (transf || 0))} <span className="font-normal text-gray-400">de ${fmtNum(totalEsperado)}</span></span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Notas (opcional)</label>
            <textarea value={notas} onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej: Hubo un cliente con cambio..."
              rows="2"
              className="w-full px-3 py-2 bg-gray-50 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-red-400 text-gray-900 text-sm resize-none"
              disabled={loading} />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex gap-2">
              <AlertCircle className="text-red-600 flex-shrink-0" size={18} />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <button type="submit" disabled={loading}
            className={`w-full py-2.5 rounded-lg font-bold text-white transition-all ${
              loading ? "bg-gray-400 cursor-not-allowed" : "bg-red-600 hover:bg-red-700 active:scale-95"
            }`}>
            {loading ? "Cerrando turno..." : "Cerrar Turno"}
          </button>
        </form>

        <p className="text-[11px] text-gray-400 text-center mt-3">El cierre queda guardado en el historial de turnos.</p>
      </div>
    </div>
  );
};
