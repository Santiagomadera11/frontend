import { nowColombia } from "/src/shared/utils/dateUtils";
import { useCurrentUser } from "/src/shared/context/UserContext";
import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Search, Plus, Eye, ChevronLeft, ChevronRight,
  ShoppingCart, DollarSign, Clock, TrendingDown, Receipt,
  RotateCcw, FileDown, FileText, Calendar as CalendarIcon, X, Printer
} from "lucide-react";
import { turnService } from "../sales/services/turnService";
import { salesService } from "../sales/services/salesService";
import { buildSalesReport, getSalesStats } from "../sales/utils/salesReport";
import { formatISO } from "/src/shared/reports/reportShared";
import { exportExcelReport } from "/src/shared/reports/excelReport";
import { exportPdfReport } from "/src/shared/reports/pdfReport";
import { expensesService } from "../sales/services/expensesService";
import { SaleOriginBadge } from "../sales/components/SaleOriginBadge";
import { serviciosMontoDe } from "/src/shared/utils/ventaCalculations";
import { SaleDetailModal } from "../sales/components/SaleDetailModal";
import { InvoiceModal } from "../sales/invoice/InvoiceModal";
import { OpenShiftModal } from "../sales/components/OpenShiftModal";
import { CloseShiftModal } from "../sales/components/CloseShiftModal";
import ExpenseFormModal from "../services/appointments/components/ExpenseFormModal";
import { ToastNotification } from "../../shared/ui/ToastNotification";
import { ConfirmDialog } from "../../shared/ui/ConfirmDialog";

const fmt = (v) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v || 0);

const toLocalDateStr = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const ESTADOS_NO_ANULABLES = ["anulada", "devolucion"];
const normalizeEstado = (estado) => (estado || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

const todayStr = () => toLocalDateStr(nowColombia());

export const EmployeeSalesPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const { currentUser } = useCurrentUser();
  const user = currentUser || {};

  const isAdmin = (user.rol || "").toLowerCase().trim() === "administrador";
  const hasPerm = (perm) =>
    isAdmin || (user.permisos || []).map((p) => String(p || "").toLowerCase().trim()).includes(perm);

  const canViewSales    = hasPerm("sales.view");
  const canCreateSale   = hasPerm("sales.create");
  const canReturnSale   = hasPerm("sales.return");
  const canExportSales  = hasPerm("sales.export");
  const canCancelSale   = hasPerm("sales.cancel");
  const canInvoice = hasPerm("sales.invoice");
  const [invoiceSale, setInvoiceSale] = useState(null);

  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentTurn, setCurrentTurn] = useState(null);
  const [turnoLoading, setTurnoLoading] = useState(true);
  const [showOpenShiftModal, setShowOpenShiftModal] = useState(false);
  const [showCloseShiftModal, setShowCloseShiftModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [exporting, setExporting] = useState(null);
  const [saleToCancel, setSaleToCancel] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterEstado, setFilterEstado] = useState("todos");
  const [filterFecha, setFilterFecha] = useState(todayStr());
  const [currentPage, setCurrentPage] = useState(0);
  const [isSaleDetailOpen, setIsSaleDetailOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [todayExpenses, setTodayExpenses] = useState([]);
  const itemsPerPage = 10;

  const loadSales = useCallback(async () => {
    if (!canViewSales) { setSales([]); setLoading(false); return; }
    try {
      const data = await salesService.getAll();
      setSales(Array.isArray(data) ? data : []);
    } catch {
      setSales([]);
    } finally {
      setLoading(false);
    }
  }, [canViewSales]);

  const loadTurno = useCallback(async () => {
    if (!user?.id) return;
    try {
      const turno = await turnService.getActiveTurn(user?.id);
      setCurrentTurn(turno);
    } catch {
      setCurrentTurn(null);
    } finally {
      setTurnoLoading(false);
    }
  }, [user?.id]);

  const loadTodayExpenses = useCallback(async () => {
    if (!user?.id) return;
    try {
      const data = await expensesService.getTodayExpenses(user.id);
      setTodayExpenses(Array.isArray(data) ? data : []);
    } catch {
      setTodayExpenses([]);
    }
  }, [user.id]);

  useEffect(() => {
    if (location.state?.notification) {
      setToast(location.state.notification);
      navigate(location.pathname, { replace: true, state: {} });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadSales();
    loadTurno();
    loadTodayExpenses();
    const handleSync = () => loadSales();
    window.addEventListener("sales:changed", handleSync);
    window.addEventListener("focus", handleSync);
    return () => {
      window.removeEventListener("sales:changed", handleSync);
      window.removeEventListener("focus", handleSync);
    };
  }, [loadSales, loadTurno, loadTodayExpenses]);

  const handleNewSale = () => {
    if (!canCreateSale) return;
    if (!currentTurn) { setShowOpenShiftModal(true); return; }
    navigate("/employee/ventas/nueva");
  };

  const handleReturn = () => {
    if (!canReturnSale) return;
    navigate("/employee/ventas/devoluciones");
  };

  const handleExport = async (type) => {
    if (!canExportSales) return;
    setExporting(type);
    try {
      const filtros = [
        filterFecha ? `Ventas del ${formatISO(filterFecha)}` : "Todas las fechas",
        filterEstado !== "todos" && `Estado: ${filterEstado}`,
        searchTerm.trim() && `Búsqueda: "${searchTerm.trim()}"`,
      ].filter(Boolean);
      const report = buildSalesReport({ sales: filteredSales, stats: getSalesStats(filteredSales), period: filtros.join("  ·  ") });
      await (type === "pdf" ? exportPdfReport : exportExcelReport)(report);
      setToast({ message: "Reporte exportado correctamente", type: "success" });
    } catch (err) {
      console.error("Error al exportar:", err);
      setToast({ message: "Error al exportar el reporte", type: "error" });
    } finally {
      setExporting(null);
    }
  };

  const confirmCancelSale = async () => {
    const sale = saleToCancel;
    setSaleToCancel(null);
    try {
      await salesService.anular(sale.id);
      setToast({ message: "Venta anulada correctamente", type: "success" });
      loadSales();
      loadTurno();
    } catch (err) {
      setToast({ message: err?.response?.data?.message || "No se pudo anular la venta", type: "error" });
    }
  };

  const handleShiftOpened = (newTurn) => {
    setCurrentTurn(newTurn);
    setShowOpenShiftModal(false);
    setToast({ message: `Turno abierto con ${fmt(newTurn.montoBase)}`, type: "success" });
  };

  const handleShiftClosed = () => {
    setCurrentTurn(null);
    setShowCloseShiftModal(false);
    setToast({ message: "Turno cerrado correctamente", type: "success" });
    setTimeout(() => navigate("/login"), 2000);
  };

  const handleSaveExpense = () => {
    setToast({ message: "Gasto registrado exitosamente", type: "success" });
    loadTodayExpenses();
  };

  const ventasHoy = useMemo(() => {
    const today = nowColombia().toLocaleDateString("es-CO");
    return sales.filter(s =>
      s.estadoId !== 3 && (s.fechaVenta ? new Date(s.fechaVenta).toLocaleDateString("es-CO") === today : false)
    );
  }, [sales]);

  const totalVentasHoy = useMemo(() =>
    ventasHoy.reduce((s, v) => s + (v.total || 0), 0), [ventasHoy]);

  const totalGastosHoy = todayExpenses.reduce((sum, g) => sum + (g.monto || g.Monto || 0), 0);

  const filteredSales = useMemo(() => sales.filter(s => {
    const term = searchTerm.toLowerCase();
    const matchSearch =
      (s.clienteNombre || "").toLowerCase().includes(term) ||
      (s.numeroVenta || "").toLowerCase().includes(term) ||
      (s.metodoPagoNombre || "").toLowerCase().includes(term);
    const matchEstado = filterEstado === "todos" || (s.estadoNombre || "").toLowerCase() === filterEstado;
    const matchFecha = !filterFecha || toLocalDateStr(s.fechaVenta) === filterFecha;
    return matchSearch && matchEstado && matchFecha;
  }), [sales, searchTerm, filterEstado, filterFecha]);

  const totalPages = Math.ceil(filteredSales.length / itemsPerPage);
  const displayedSales = filteredSales.slice(currentPage * itemsPerPage, (currentPage + 1) * itemsPerPage);

  const getEstadoBadge = (estadoNombre) => {
    const lower = (estadoNombre || "").toLowerCase();
    if (lower === "completada") return "bg-emerald-100 text-emerald-700";
    if (lower === "devolucion") return "bg-orange-100 text-orange-700";
    if (lower === "anulada") return "bg-red-100 text-red-700";
    return "bg-employee-100 text-employee-700";
  };

  if (!canViewSales && !isAdmin) {
    return (
      <div className="h-full flex items-center justify-center text-center text-gray-400">
        <div>
          <ShoppingCart size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-bold text-lg">Sin acceso a Ventas</p>
          <p className="text-sm mt-1">No tienes permiso para ver este módulo.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full flex flex-col gap-4 font-sans">

      <div className="flex items-center justify-between flex-shrink-0 flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Mis Ventas</h1>
          <p className="text-gray-500 text-xs mt-0.5">Panel de ventas — {user.nombre}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">

          <button
            onClick={() => setIsExpenseModalOpen(true)}
            className="px-4 py-2 rounded-lg font-bold shadow-sm text-xs flex items-center gap-1.5 transition-all bg-red-600 hover:bg-red-700 text-white"
          >
            <TrendingDown size={16} /> Registrar Gasto
          </button>

          {canReturnSale && (
            <button
              onClick={handleReturn}
              className="px-4 py-2 rounded-lg font-bold shadow-sm text-xs flex items-center gap-1.5 transition-all bg-employee-600 hover:bg-employee-700 text-white"
            >
              <RotateCcw size={16} /> Devoluciones
            </button>
          )}

          {canExportSales && (
            [["excel", "Excel", FileDown], ["pdf", "PDF", FileText]].map(([type, label, Icon]) => (
              <button
                key={type}
                onClick={() => handleExport(type)}
                disabled={!!exporting || filteredSales.length === 0}
                title={`Descargar en ${label} las ventas de la lista`}
                className="px-4 py-2 rounded-lg font-bold shadow-sm text-xs flex items-center gap-1.5 transition-all bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Icon size={16} /> {exporting === type ? "Generando..." : `Reporte ${label}`}
              </button>
            ))
          )}

          <button
            onClick={() => setShowCloseShiftModal(true)}
            disabled={!currentTurn}
            className={`px-4 py-2 rounded-lg font-bold shadow-sm text-xs flex items-center gap-1.5 transition-all ${
              currentTurn
                ? "bg-purple-600 hover:bg-purple-700 text-white"
                : "bg-gray-300 text-gray-500 cursor-not-allowed"
            }`}
          >
            <DollarSign size={16} /> Cerrar Turno
          </button>

          <div className="flex items-center gap-2 bg-employee-50 px-4 py-2 rounded-lg border border-employee-200">
            <Clock size={16} className="text-employee-600" />
            <div>
              <p className="text-xs text-gray-600">Estado Turno</p>
              <p className="text-sm font-bold text-employee-600">
                {turnoLoading ? "..." : currentTurn ? `✓ Activo #${currentTurn.id}` : "✗ Cerrado"}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 flex-shrink-0">
        <div className="bg-gradient-to-br from-employee-50 to-cyan-50 rounded-xl p-4 border border-cyan-200 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <ShoppingCart className="text-cyan-600" size={18} />
            <h3 className="text-sm font-bold text-gray-800">Ventas de hoy</h3>
          </div>
          <div className="text-2xl font-bold text-cyan-600">{fmt(totalVentasHoy)}</div>
          <div className="text-xs text-gray-500 mt-1">{ventasHoy.length} ventas</div>
        </div>

        <div className="bg-gradient-to-br from-employee-50 to-cyan-50 rounded-xl p-4 border border-employee-200 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Receipt className="text-employee-600" size={18} />
            <h3 className="text-sm font-bold text-gray-800">Total registros</h3>
          </div>
          <div className="text-2xl font-bold text-employee-600">{sales.length}</div>
          <div className="text-xs text-gray-500 mt-1">{ventasHoy.length} hoy</div>
        </div>

        <div className="bg-gradient-to-br from-red-50 to-rose-50 rounded-xl p-4 border border-red-200 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <TrendingDown className="text-red-600" size={18} />
            <h3 className="text-sm font-bold text-gray-800">Gastos hoy</h3>
          </div>
          <div className="text-2xl font-bold text-red-600">{fmt(totalGastosHoy)}</div>
          <div className="text-xs text-gray-500 mt-1">{todayExpenses.length} gastos</div>
        </div>
      </div>

      <div className="flex gap-2 flex-shrink-0 items-center">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Buscar cliente, número de venta o método de pago..."
            className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-employee-300 text-xs bg-white"
            value={searchTerm}
            onChange={e => { setSearchTerm(e.target.value); setCurrentPage(0); }}
          />
        </div>
        <select
          value={filterEstado}
          onChange={e => { setFilterEstado(e.target.value); setCurrentPage(0); }}
          className="px-3 py-2 border border-gray-200 rounded-lg focus:outline-none text-xs bg-white"
        >
          <option value="todos">Todos los estados</option>
          <option value="completada">Completadas</option>
          <option value="devolucion">Devoluciones</option>
          <option value="anulada">Anuladas</option>
        </select>

        <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2 py-1">
          <CalendarIcon size={13} className="text-gray-400 flex-shrink-0" />
          <input type="date" value={filterFecha}
            onChange={(e) => { setFilterFecha(e.target.value); setCurrentPage(0); }}
            className="text-xs font-medium text-gray-700 outline-none bg-transparent" />
          {filterFecha && (
            <button onClick={() => { setFilterFecha(""); setCurrentPage(0); }}
              title="Ver todas las fechas"
              className="text-[10px] font-semibold text-employee-600 hover:text-employee-700 px-1.5 border-l border-gray-200">
              Ver todas
            </button>
          )}
        </div>

        {canCreateSale && (
          <button
            onClick={handleNewSale}
            className="bg-employee-600 hover:bg-employee-700 text-white px-4 py-2 rounded-lg font-bold shadow-sm text-xs flex items-center gap-1.5 transition-all"
          >
            <Plus size={16} /> Nueva venta
          </button>
        )}
      </div>

      <div className="flex-1 flex-shrink-0 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col justify-between">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse text-xs 2xl:text-sm">
            <thead className="bg-employee-600 text-white uppercase">
              <tr>
                {["#", "Fecha", "Origen", "Cliente", "Items", "Pago", "Total", "Estado", "Acciones"].map(h => (
                  <th key={h} className={`px-2 2xl:px-3 py-3 text-[10px] 2xl:text-[11px] font-semibold tracking-wider ${h === "Total" ? "text-right" : ["Items", "Estado", "Acciones"].includes(h) ? "text-center" : ""}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-gray-400">Cargando ventas...</td></tr>
              ) : displayedSales.length === 0 ? (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-gray-400">No hay ventas registradas</td></tr>
              ) : (
                displayedSales.map((sale, idx) => {
                  const totalItems = (sale.detalles?.length || 0) + (sale.servicios?.length || 0);
                  const serviciosMonto = serviciosMontoDe(sale);
                  const cliente = sale.clienteNombre || "Consumidor Final";
                  return (
                    <tr key={sale?.id ?? idx} className="hover:bg-gray-50 transition-colors">
                      <td className="px-2 2xl:px-3 py-3 font-medium text-gray-500 whitespace-nowrap">{sale.numeroVenta}</td>
                      <td className="px-2 2xl:px-3 py-3 text-gray-500 whitespace-nowrap">
                        {sale.fechaVenta ? new Date(sale.fechaVenta).toLocaleDateString("es-CO") : "-"}
                      </td>
                      <td className="px-2 2xl:px-3 py-3"><SaleOriginBadge sale={sale} /></td>
                      <td className="px-2 2xl:px-3 py-3">
                        <span title={cliente} className="font-medium text-gray-700 truncate block max-w-[150px] 2xl:max-w-[240px]">{cliente}</span>
                      </td>
                      <td className="px-2 2xl:px-3 py-3 text-center whitespace-nowrap">
                        <span className="bg-employee-50 text-employee-700 text-[11px] font-semibold px-1.5 py-0.5 rounded">{totalItems} {totalItems === 1 ? "item" : "items"}</span>
                      </td>
                      <td className="px-2 2xl:px-3 py-3 text-gray-500">
                        <span title={sale.metodoPagoNombre} className="block truncate max-w-[120px] 2xl:max-w-none">{sale.metodoPagoNombre || "-"}</span>
                      </td>
                      <td className="px-2 2xl:px-3 py-3 font-bold text-employee-600 text-right whitespace-nowrap">
                        {fmt(sale.total)}
                        {serviciosMonto > 0 && (
                          <div className="text-[10px] font-normal text-gray-400">incluye {fmt(serviciosMonto)} de cita</div>
                        )}
                      </td>
                      <td className="px-2 2xl:px-3 py-3 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getEstadoBadge(sale.estadoNombre)}`}>
                          {sale.estadoNombre}
                        </span>
                      </td>
                      <td className="px-2 2xl:px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => { setSelectedSale(sale); setIsSaleDetailOpen(true); }}
                            title="Ver detalle"
                            className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <Eye size={16} />
                          </button>
                          {canInvoice && sale.estadoNombre?.toLowerCase() !== "anulada" && (
                            <button onClick={() => setInvoiceSale(sale)}
                              className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-50 transition-colors"
                              title="Factura">
                              <Printer size={16} />
                            </button>
                          )}
                          {canCancelSale && !ESTADOS_NO_ANULABLES.includes(normalizeEstado(sale.estadoNombre)) && (
                            <button
                              onClick={() => setSaleToCancel(sale)}
                              title="Anular venta"
                              className="p-1.5 rounded-md text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <X size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredSales.length > 0 && (
          <div className="border-t border-gray-100 p-3 bg-gray-50 flex items-center justify-between flex-shrink-0">
            <span className="text-xs font-medium text-gray-500">Página {currentPage + 1} de {totalPages}</span>
            <div className="flex gap-2">
              <button onClick={() => setCurrentPage(p => Math.max(0, p - 1))} disabled={currentPage === 0}
                className="p-1 rounded bg-white border border-gray-200 disabled:opacity-50"><ChevronLeft size={14} /></button>
              <button onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))} disabled={currentPage >= totalPages - 1}
                className="p-1 rounded bg-white border border-gray-200 disabled:opacity-50"><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </div>

      <OpenShiftModal isOpen={showOpenShiftModal} onShiftOpened={handleShiftOpened} user={user}
        canClose={isAdmin} onCancel={() => setShowOpenShiftModal(false)} />
      <CloseShiftModal isOpen={showCloseShiftModal} onShiftClosed={handleShiftClosed}
        onCancel={() => setShowCloseShiftModal(false)} user={user} />
      <InvoiceModal isOpen={!!invoiceSale} onClose={() => setInvoiceSale(null)} sale={invoiceSale} accentColor="blue" />
      <SaleDetailModal isOpen={isSaleDetailOpen} canInvoice={canInvoice}
        onClose={() => { setIsSaleDetailOpen(false); setSelectedSale(null); }} sale={selectedSale} accentColor="blue" />
      <ExpenseFormModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        onSave={handleSaveExpense}
      />
      <ConfirmDialog
        open={!!saleToCancel}
        title={saleToCancel ? `Anular venta "${saleToCancel.numeroVenta}"` : ""}
        message={saleToCancel ? `¿Estás seguro? Se devolverá el stock y se descontará ${fmt(saleToCancel.total)}.` : ""}
        subMessage="Esta acción no se puede deshacer."
        confirmText="Anular"
        danger
        onCancel={() => setSaleToCancel(null)}
        onConfirm={confirmCancelSale}
      />

      {toast && <ToastNotification message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default EmployeeSalesPage;