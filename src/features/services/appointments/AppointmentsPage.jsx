import { nowColombia } from "/src/shared/utils/dateUtils";
import { useCurrentUser } from "/src/shared/context/UserContext";
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Calendar as CalendarIcon, List, Settings, Plus, Search, Eye, Edit, Trash2,
  ChevronLeft, ChevronRight, Clock, Users, Filter, DollarSign, X, CheckCircle,
  Download, FileText, Wallet
} from "lucide-react";
import { apiClient } from "../../../shared/utils/apiClient";
import AppointmentFormModal from "./components/AppointmentFormModal";
import AppointmentDetailModal from "./components/AppointmentDetailModal";
import { StatusNotification } from "../../../shared/ui/StatusNotification";
import { ConfirmDialog } from "../../../shared/ui/ConfirmDialog";
import { Pagination } from "../../../shared/ui/Pagination";
import { AvailabilityConfigPage } from "./AvailabilityConfigPage";
import DoctorsPage from "../doctors/DoctorsPage";
import { OfficeCashPanel } from "./finance/OfficeCashPanel";
import { appointmentService } from "./services/appointmentService";
import { ALL_DATES, buildAppointmentsReport } from "./utils/appointmentsReport";
import { exportExcelReport } from "/src/shared/reports/excelReport";
import { exportPdfReport } from "/src/shared/reports/pdfReport";

const API_URL = "/api/Cita";
const getAuthHeaders = () => ({
  headers: { Authorization: `Bearer ${sessionStorage.getItem("syspharma_token")}` },
});

const todayStr = () => {
  const d = nowColombia();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const ITEMS_PER_PAGE = 10;

const startOfToday = () => {
  const d = nowColombia();
  d.setHours(0, 0, 0, 0);
  return d;
};

export const AppointmentsPage = () => {
  const { currentUser } = useCurrentUser();
  const currentUserRole = (currentUser.rol || "Empleado").toLowerCase();
  const isEmployeePanel = currentUserRole === "empleado";
  
  const theme = isEmployeePanel
    ? { main: "bg-blue-600", hover: "hover:bg-blue-700", ring: "ring-blue-500", border: "border-blue-200", badge: "bg-blue-600" }
    : { main: "bg-emerald-600", hover: "hover:bg-emerald-700", ring: "ring-emerald-500", border: "border-emerald-200", badge: "bg-emerald-600" };

  const [activeTab, setActiveTab] = useState("calendario");
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [estados, setEstados] = useState([]);
  const formatHora = (hora) => {
  if (!hora) return "";
  const [h, m] = hora.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
};
  const [notification, setNotification] = useState(null);
  const isMountedRef = useRef(false);
  const isLoadingRef = useRef(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [range, setRange] = useState({ start: todayStr(), end: todayStr() });
  const [listPage, setListPage] = useState(1);
  const [exporting, setExporting] = useState(null);
  const [currentDate, setCurrentDate] = useState(nowColombia());

  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isDaySummaryModalOpen, setIsDaySummaryModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);

  const [activeStatusPopover, setActiveStatusPopover] = useState(null);

  const loadData = useCallback(async () => {
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;

    try {
      const [citasRes, estadosRes, doctorsData] = await Promise.all([
        apiClient.get(API_URL, getAuthHeaders()),
        apiClient.get(`${API_URL}/estados`, getAuthHeaders()),
        appointmentService.getDoctors(),
      ]);
      if (!isMountedRef.current) return;
      setAppointments(Array.isArray(citasRes.data) ? citasRes.data : []);
      setEstados(Array.isArray(estadosRes.data) ? estadosRes.data : []);
      setDoctors(Array.isArray(doctorsData) ? doctorsData : []);
    } catch (err) {
      console.error("Error cargando citas:", err);
    } finally {
      isLoadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadData();
    return () => {
      isMountedRef.current = false;
      isLoadingRef.current = false;
    };
  }, [loadData]);

  useEffect(() => {
    const refresh = () => loadData();
    window.addEventListener("doctors:changed", refresh);
    window.addEventListener("appointments:changed", refresh);
    return () => {
      window.removeEventListener("doctors:changed", refresh);
      window.removeEventListener("appointments:changed", refresh);
    };
  }, [loadData]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter(apt => {
      const cleanAptFecha = apt.fecha ? apt.fecha.substring(0, 10) : "";
      const matchRange = cleanAptFecha >= range.start && cleanAptFecha <= range.end;
      
      const matchSearch = (apt.pacienteNombre || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (apt.servicioNombre || "").toLowerCase().includes(searchTerm.toLowerCase());
      return matchRange && matchSearch;
    }).sort((a, b) => {
      const cleanFechaA = a.fecha ? a.fecha.substring(0, 10) : "";
      const cleanFechaB = b.fecha ? b.fecha.substring(0, 10) : "";
      
      const timeA = a.hora || "00:00:00";
      const timeB = b.hora || "00:00:00";

      const dateTimeA = new Date(`${cleanFechaA}T${timeA}`);
      const dateTimeB = new Date(`${cleanFechaB}T${timeB}`);

      return dateTimeB - dateTimeA;
    });
  }, [appointments, range, searchTerm]);

  useEffect(() => {
    setListPage(1);
  }, [searchTerm, range]);

  const totalListPages = Math.ceil(filteredAppointments.length / ITEMS_PER_PAGE);
  const currentListPage = Math.min(listPage, Math.max(totalListPages, 1));
  const pageAppointments = filteredAppointments.slice((currentListPage - 1) * ITEMS_PER_PAGE, currentListPage * ITEMS_PER_PAGE);

  const handleExport = async (type) => {
    setExporting(type);
    try {
      const exportReport = type === "pdf" ? exportPdfReport : exportExcelReport;
      await exportReport(buildAppointmentsReport({ appointments: filteredAppointments, range, searchTerm }));
    } catch (err) {
      console.error("Error exportando citas:", err);
      setNotification({ message: `No se pudo generar el ${type === "pdf" ? "PDF" : "Excel"}`, type: "error" });
    } finally {
      setExporting(null);
    }
  };

  const financialSummary = useMemo(() => {
    const ingresos = filteredAppointments
      .filter(a => (a.estadoNombre || "").toLowerCase() === "pagada")
      .reduce((s, a) => s + (Number(a.precio) || 0), 0);
    return { ingresos, totalCitas: filteredAppointments.length };
  }, [filteredAppointments]);

  const ingresosCitasHoy = useMemo(() => {
    const now = nowColombia();
    const hoy = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return appointments
      .filter(a => (a.estadoNombre || "").toLowerCase() === "pagada" && (a.fecha || "").slice(0, 10) === hoy)
      .reduce((s, a) => s + (Number(a.precio) || 0), 0);
  }, [appointments]);

  const getAppointmentsForDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const dateStr = `${year}-${month}-${day}`;
    
    return appointments.filter(apt => apt.fecha && apt.fecha.startsWith(dateStr));
  };

  const handleStatusChange = async (appointmentId, estadoNombre) => {
    const estado = estados.find(e => e.nombre.toLowerCase() === estadoNombre.toLowerCase());
    if (!estado) return;
    try {
      await apiClient.patch(`${API_URL}/${appointmentId}/estado`, estado.id, {
        ...getAuthHeaders(),
        headers: { ...getAuthHeaders().headers, "Content-Type": "application/json" }
      });
      setNotification({ message: "Estado actualizado correctamente", type: "success" });
      loadData();
    } catch {
      setNotification({ message: "Error al actualizar", type: "error" });
    }
  };

  const confirmDelete = async () => {
    if (!showDeleteConfirm) return;
    try {
      await apiClient.delete(`${API_URL}/${showDeleteConfirm.id}`, getAuthHeaders());
      setNotification({ message: "Cita eliminada correctamente", type: "success" });
      loadData();
    } catch (err) {
      console.error("Error al eliminar cita:", err);
      setNotification({ message: "Error al eliminar la cita", type: "error" });
    } finally {
      setShowDeleteConfirm(null);
    }
  };

  const getStatusPillStyle = (estadoNombre) => {
    const est = (estadoNombre || "").toLowerCase();
    if (est.includes("completada")) {
      return "bg-blue-50 text-blue-700 border-blue-100";
    }
    if (est.includes("cancelada")) {
      return "bg-red-50 text-red-700 border-red-100";
    }
    if (est.includes("pendiente") || est.includes("asistencia")) {
      return "bg-amber-50 text-amber-700 border-amber-100";
    }
    return "bg-blue-50 text-blue-700 border-blue-100";
  };

  const renderList = () => (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-visible">
      <div className="p-3 border-b border-gray-50 bg-gray-50/30">
        <input type="text" placeholder="Buscar paciente o servicio..."
          className="w-full p-2 bg-white border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 font-medium"
          value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
      </div>
      <table className="w-full text-left">
        <thead className="bg-gray-50 text-gray-400">
          <tr>
            <th className="p-2.5 text-[10px] font-bold uppercase rounded-tl-xl">Paciente</th>
            <th className="p-2.5 text-[10px] font-bold uppercase">Fecha / Hora</th>
            <th className="p-2.5 text-[10px] font-bold uppercase">Servicio</th>
            <th className="p-2.5 text-[10px] font-bold uppercase">Precio</th>
            <th className="p-2.5 text-[10px] font-bold uppercase">Estado</th>
            <th className="p-2.5 text-center text-[10px] font-bold uppercase rounded-tr-xl">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {filteredAppointments.length === 0 ? (
            <tr><td colSpan="6" className="p-8 text-center text-gray-400 italic text-sm">No hay citas registradas en este periodo.</td></tr>
          ) : (
            pageAppointments.map(apt => (
              <tr key={apt.id} className="hover:bg-gray-50 transition-colors">
                <td className="p-2.5">
                  <p className="font-semibold text-xs text-gray-900">{apt.pacienteNombre}</p>
                  <p className="text-[10px] text-gray-400 font-medium uppercase">{apt.medicoNombre}</p>
                </td>
                <td className="p-2.5">
                  <p className="text-xs font-semibold text-gray-700">{apt.fecha ? apt.fecha.substring(0, 10) : ""}</p>
                  <p className="text-[10px] text-gray-400 font-medium">{formatHora(apt.hora)}</p>
                </td>
                <td className="p-2.5 text-xs font-medium text-gray-600">{apt.servicioNombre}</td>
                <td className="p-2.5 text-xs font-bold text-blue-600">${Number(apt.precio || 0).toLocaleString()}</td>

                <td className="p-2.5">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${getStatusPillStyle(apt.estadoNombre)}`}>
                    {apt.estadoNombre}
                  </span>
                </td>

                <td className="p-2.5">
                  <div className="flex justify-center gap-1 items-center">
                    <button
                      onClick={() => { setSelectedAppointment(apt); setIsDetailModalOpen(true); }}
                      className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                      title="Ver detalle"
                    >
                      <Eye size={15} />
                    </button>

                    <div className="relative">
                      <button
                        onClick={() => setActiveStatusPopover(activeStatusPopover === apt.id ? null : apt.id)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                        title="Cambiar estado"
                      >
                        <CheckCircle size={15} />
                      </button>

                      {activeStatusPopover === apt.id && (
                        <div className="absolute right-0 mt-2 w-44 bg-white border border-gray-100 rounded-xl shadow-xl z-20 py-2 animate-in fade-in slide-in-from-top-2 duration-150">
                          <p className="text-[9px] font-bold uppercase text-gray-400 px-3 pb-1.5 border-b border-gray-50 tracking-wide">Cambiar Estado</p>
                          {estados.filter(est => est.nombre.toLowerCase() !== "pagada").map(est => (
                            <button
                              key={est.id}
                              onClick={() => {
                                handleStatusChange(apt.id, est.nombre);
                                setActiveStatusPopover(null);
                              }}
                              className={`w-full text-left px-3 py-2 text-xs font-semibold transition-colors hover:bg-gray-50 flex items-center gap-2 ${
                                apt.estadoNombre === est.nombre ? "text-blue-600 bg-blue-50/30" : "text-gray-600"
                              }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${
                                est.nombre.toLowerCase().includes("completada") ? "bg-blue-500" :
                                est.nombre.toLowerCase().includes("cancelada") ? "bg-red-500" :
                                est.nombre.toLowerCase().includes("pendiente") || est.nombre.toLowerCase().includes("asistencia") ? "bg-amber-500" : "bg-blue-500"
                              }`} />
                              {est.nombre}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => { setEditingAppointment(apt); setIsAppointmentModalOpen(true); }}
                      className="p-1.5 text-yellow-600 hover:bg-yellow-50 rounded-lg transition-all"
                      title="Editar cita"
                    >
                      <Edit size={15} />
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(apt)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-all"
                      title="Eliminar cita"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <Pagination
        currentPage={currentListPage}
        totalPages={totalListPages}
        onPageChange={(page) => { setListPage(page); setActiveStatusPopover(null); }}
        totalItems={filteredAppointments.length}
        itemsPerPage={ITEMS_PER_PAGE}
        accentColor={isEmployeePanel ? "blue" : "emerald"}
        className="rounded-b-xl"
      />
    </div>
  );

  const renderCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());
    const endDate = new Date(lastDay);
    endDate.setDate(endDate.getDate() + (6 - lastDay.getDay()));

    const days = [];
    let day = new Date(startDate);
    while (day <= endDate) {
      days.push({
        date: new Date(day),
        isCurrentMonth: day.getMonth() === month,
        isToday: day.toDateString() === nowColombia().toDateString(),
        appts: getAppointmentsForDate(day)
      });
      day.setDate(day.getDate() + 1);
    }

    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-3">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-800 capitalize">
            {currentDate.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}
          </h2>
          <div className="flex gap-1">
            <button onClick={() => setCurrentDate(new Date(year, month - 1))} className="p-1.5 hover:bg-gray-100 rounded-lg"><ChevronLeft size={16} /></button>
            <button onClick={() => setCurrentDate(new Date(year, month + 1))} className="p-1.5 hover:bg-gray-100 rounded-lg"><ChevronRight size={16} /></button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map(d => (
            <div key={d} className="text-center text-[9px] font-bold text-gray-400 uppercase pb-1">{d}</div>
          ))}
          {days.map((d, i) => (
            <div key={i} onClick={() => { setSelectedDate(d.date); setIsDaySummaryModalOpen(true); }}
              className={`min-h-[56px] p-1 border rounded-lg cursor-pointer transition-all ${d.isCurrentMonth ? "bg-white" : "bg-gray-50/50 text-gray-300 border-transparent"} ${d.isToday ? `ring-2 ${theme.ring}` : `hover:${theme.border}`}`}>
              <span className="text-[10px] font-bold">{d.date.getDate()}</span>
              {d.appts.length > 0 && (
                <div className={`mt-0.5 ${theme.badge} text-white text-[8px] font-bold uppercase py-0.5 rounded text-center`}>{d.appts.length} Citas</div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4 font-sans p-4 min-h-screen bg-[#f8fafc]">

      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Gestión de Citas</h1>
          <p className="text-xs text-gray-500">Agenda y administración médica</p>
        </div>
        <button onClick={() => { setEditingAppointment(null); setIsAppointmentModalOpen(true); }}
          className={`${theme.main} ${theme.hover} text-white px-3 py-1.5 rounded-lg font-medium shadow-sm flex items-center gap-1.5 text-xs transition-colors`}>
          <Plus size={16} /> Nueva Cita
        </button>
      </div>

      <div className="flex gap-4 border-b border-gray-200 overflow-x-auto">
        {[
          { id: "calendario", icon: CalendarIcon, label: "Calendario" },
          { id: "citas", icon: List, label: "Lista de Citas" },
          { id: "disponibilidad", icon: Settings, label: "Disponibilidad", adminOnly: true },
          { id: "medicos", icon: Users, label: "Médicos", adminOnly: true },
          { id: "caja", icon: Wallet, label: "Caja del consultorio", adminOnly: true },
        ].map(tab => {
          if (tab.adminOnly && currentUserRole !== "administrador") return null;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`pb-2 text-xs font-semibold uppercase tracking-wide border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap ${activeTab === tab.id ? isEmployeePanel ? "text-blue-600 border-blue-600" : "text-emerald-600 border-emerald-600" : "text-gray-400 border-transparent hover:text-gray-600"}`}>
              <tab.icon size={14} /> {tab.label}
            </button>
          );
        })}
      </div>

      {(activeTab === "calendario" || activeTab === "citas") && (
        <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className={`${isEmployeePanel ? "bg-blue-50 text-blue-600" : "bg-emerald-50 text-emerald-600"} p-2 rounded-lg`}><Filter size={16} /></div>
            <span className="font-bold text-gray-800 text-[10px] uppercase">Rango de datos</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-lg border">
              <input type="date" value={range.start} onChange={(e) => setRange(p => ({ ...p, start: e.target.value }))} className="bg-transparent text-xs font-medium outline-none p-1" />
              <div className="h-4 w-[1px] bg-gray-300"></div>
              <input type="date" value={range.end} onChange={(e) => setRange(p => ({ ...p, end: e.target.value }))} className="bg-transparent text-xs font-medium outline-none p-1" />
            </div>
            <button onClick={() => setRange({ start: todayStr(), end: todayStr() })}
              className="text-[10px] font-semibold text-gray-500 hover:text-gray-700 px-2 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
              Hoy
            </button>
            <button onClick={() => setRange(ALL_DATES)}
              className={`text-[10px] font-semibold ${isEmployeePanel ? "text-blue-600 hover:text-blue-700" : "text-emerald-600 hover:text-emerald-700"} px-2 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors`}>
              Ver todas
            </button>
          </div>
        </div>
      )}

      {(activeTab === "calendario" || activeTab === "citas") && (
        <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className={`${isEmployeePanel ? "bg-blue-50 text-blue-600" : "bg-emerald-50 text-emerald-600"} p-2 rounded-lg`}><Download size={16} /></div>
            <div>
              <p className="font-bold text-gray-800 text-[10px] uppercase">Reporte de citas</p>
              <p className="text-[11px] text-gray-500">
                {filteredAppointments.length === 0
                  ? "No hay citas en el rango seleccionado"
                  : `Se ${filteredAppointments.length === 1 ? "descargará 1 cita" : `descargarán ${filteredAppointments.length} citas`} del rango seleccionado${searchTerm.trim() ? ` · búsqueda: "${searchTerm.trim()}"` : ""}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => handleExport("excel")} disabled={!!exporting || filteredAppointments.length === 0}
              className={`${theme.main} ${theme.hover} text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}>
              <Download size={14} /> {exporting === "excel" ? "Generando..." : "Exportar Excel"}
            </button>
            <button onClick={() => handleExport("pdf")} disabled={!!exporting || filteredAppointments.length === 0}
              className={`bg-white px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${isEmployeePanel ? "text-blue-700 border-blue-600 hover:bg-blue-50" : "text-emerald-700 border-emerald-600 hover:bg-emerald-50"}`}>
              <FileText size={14} /> {exporting === "pdf" ? "Generando..." : "Exportar PDF"}
            </button>
          </div>
        </div>
      )}

      {(activeTab === "calendario" || activeTab === "citas") && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className={`bg-white p-3 rounded-xl border ${theme.border} shadow-sm flex items-center gap-2.5`}>
            <div className={`${isEmployeePanel ? "bg-blue-50 text-blue-600" : "bg-emerald-50 text-emerald-600"} p-2 rounded-lg`}>
              <DollarSign size={16} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-gray-400 tracking-wide">Ingresos por Citas Hoy</p>
              <p className="text-base font-bold text-gray-900">
                {new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(ingresosCitasHoy)}
              </p>
            </div>
          </div>
          <div className={`bg-white p-3 rounded-xl border ${theme.border} shadow-sm flex items-center gap-2.5`}>
            <div className={`${isEmployeePanel ? "bg-blue-50 text-blue-600" : "bg-emerald-50 text-emerald-600"} p-2 rounded-lg`}>
              <DollarSign size={16} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-gray-400 tracking-wide">Ingresos por Citas (rango)</p>
              <p className="text-base font-bold text-gray-900">
                {new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(financialSummary.ingresos)}
              </p>
            </div>
          </div>
          <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm flex items-center gap-2.5">
            <div className="bg-gray-100 text-gray-600 p-2 rounded-lg">
              <CalendarIcon size={16} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-gray-400 tracking-wide">Citas en el rango</p>
              <p className="text-base font-bold text-gray-900">{financialSummary.totalCitas}</p>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1">
        {activeTab === "calendario" && renderCalendar()}
        {activeTab === "citas" && renderList()}
        {activeTab === "disponibilidad" && <AvailabilityConfigPage />}
        {activeTab === "medicos" && <DoctorsPage />}
        {activeTab === "caja" && <OfficeCashPanel appointments={appointments} doctors={doctors} />}
      </div>

      {isAppointmentModalOpen && (
        <AppointmentFormModal isOpen={isAppointmentModalOpen} onClose={() => setIsAppointmentModalOpen(false)} onSave={() => loadData()} appointment={editingAppointment} doctors={doctors} />
      )}
      {isDetailModalOpen && selectedAppointment && (
        <AppointmentDetailModal isOpen={isDetailModalOpen} onClose={() => setIsDetailModalOpen(false)} appointment={selectedAppointment} accentColor={isEmployeePanel ? "blue" : "emerald"} />
      )}

      <ConfirmDialog
        open={!!showDeleteConfirm}
        title="Eliminar Registro"
        message={showDeleteConfirm ? `¿Estás seguro de eliminar a "${showDeleteConfirm.pacienteNombre}"?` : ""}
        subMessage="Esta acción borrará la cita permanentemente de la base de datos."
        confirmText="Eliminar ahora"
        danger
        onCancel={() => setShowDeleteConfirm(null)}
        onConfirm={confirmDelete}
      />

{isDaySummaryModalOpen && selectedDate && (
  <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    onClick={() => setIsDaySummaryModalOpen(false)}>
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
      onClick={(e) => e.stopPropagation()}>
      
      <div className={`${theme.main} px-5 py-4 flex items-center justify-between`}>
        <div>
          <h3 className="text-white font-black text-sm uppercase tracking-wide">
            {selectedDate.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}
          </h3>
          <p className={`${isEmployeePanel ? "text-blue-100" : "text-emerald-100"} text-xs mt-0.5`}>
            {getAppointmentsForDate(selectedDate).length} {selectedDate < startOfToday() ? "cita(s)" : "cita(s) programada(s)"}
          </p>
        </div>
        <button onClick={() => setIsDaySummaryModalOpen(false)}
          className="p-1 hover:bg-white/20 rounded-lg text-white transition-colors">
          <X size={18} />
        </button>
      </div>

      <div className="max-h-[60vh] overflow-y-auto divide-y divide-gray-50">
        {getAppointmentsForDate(selectedDate).length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-8">No hay citas para este día</p>
        ) : (
          getAppointmentsForDate(selectedDate)
            .sort((a, b) => (a.hora || "").localeCompare(b.hora || ""))
            .map((apt) => (
              <div key={apt.id} className="px-5 py-3 hover:bg-gray-50 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`${isEmployeePanel ? "bg-blue-50 text-blue-700" : "bg-emerald-50 text-emerald-700"} font-black text-xs px-2 py-1 rounded-lg min-w-[48px] text-center`}>
                      {apt.hora ? formatHora(apt.hora) : "--"}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-gray-900">{apt.pacienteNombre}</p>
                      <p className="text-[11px] text-gray-400 font-medium">{apt.medicoNombre} · {apt.servicioNombre}</p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-black uppercase px-2 py-1 rounded-full border shrink-0 ${getStatusPillStyle(apt.estadoNombre)}`}>
                    {apt.estadoNombre}
                  </span>
                </div>
              </div>
            ))
        )}
      </div>

      <div className="bg-gray-50 px-5 py-3 border-t flex justify-between items-center">
        {selectedDate < startOfToday() ? (
          <span className="text-xs text-gray-400">Este día ya pasó</span>
        ) : (
          <button
            onClick={() => {
              setIsDaySummaryModalOpen(false);
              setEditingAppointment(null);
              setIsAppointmentModalOpen(true);
            }}
            className={`text-xs font-black flex items-center gap-1 ${isEmployeePanel ? "text-blue-600 hover:text-blue-700" : "text-emerald-600 hover:text-emerald-700"}`}>
            + Nueva cita este día
          </button>
        )}
        <button onClick={() => setIsDaySummaryModalOpen(false)}
          className="px-3 py-1.5 text-xs font-bold text-gray-500 hover:bg-gray-200 rounded-lg transition-colors">
          Cerrar
        </button>
      </div>
    </div>
  </div>
)}

      {notification && <StatusNotification message={notification.message} type={notification.type} onClose={() => setNotification(null)} />}
    </div>
  );
};

export default AppointmentsPage;