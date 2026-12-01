import { nowColombia } from "/src/shared/utils/dateUtils";
import { useCurrentUser } from "/src/shared/context/UserContext";
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  Calendar,
  List,
  Plus,
  Search,
  Eye,
  Edit,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
  Phone,
  FileText,
  CheckCircle,
  Clock as ClockIcon,
  XCircle,
  AlertCircle,
  X,
  Settings,
  DollarSign,
  Trash2,
  Wallet,
} from "lucide-react";
import { ToastNotification } from "../../shared/ui/ToastNotification";
import { ConfirmDialog } from "../../shared/ui/ConfirmDialog";

const todayStr = () => {
  const d = nowColombia();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
import { appointmentService } from "../services/appointments/services/appointmentService";
import { availabilityService } from "../services/appointments/services/availabilityService";
import AppointmentFormModal from "../services/appointments/components/AppointmentFormModal";
import AppointmentDetailModal from "../services/appointments/components/AppointmentDetailModal";
import { EmployeeAvailabilityConfigPage } from "./services/appointments/EmployeeAvailabilityConfigPage";
import EmployeeDoctorsPage from "./services/doctors/EmployeeDoctorsPage";
import { OfficeCashPanel } from "../services/appointments/finance/OfficeCashPanel";

export const EmployeeAppointmentsPage = () => {
  const { currentUser } = useCurrentUser();
  const userRole = (currentUser.rol || "").toLowerCase().trim();
  const userPerms = (currentUser.permisos || []).map((perm) => String(perm || "").toLowerCase().trim());
  const isAdmin = userRole === "administrador";
  const hasPerm = (perm) => isAdmin || userPerms.includes(perm);
  const canCreate = hasPerm("appointments.create");
  const canCalendar = hasPerm("appointments.calendar");
  const canList = hasPerm("appointments.list");
  const canStatus = hasPerm("appointments.status");

  const [activeTab, setActiveTab] = useState("calendario");
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [currentDate, setCurrentDate] = useState(nowColombia());
  const [searchTerm, setSearchTerm] = useState("");
  const [filterFecha, setFilterFecha] = useState(todayStr());
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);

  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [statusMenuFor, setStatusMenuFor] = useState(null);
  const [statuses, setStatuses] = useState([]);
  const [appointmentToDelete, setAppointmentToDelete] = useState(null);
  const [toast, setToast] = useState(null);
  const isMountedRef = useRef(false);
  const isLoadingRef = useRef(false);

  const loadData = useCallback(async () => {
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;
    try {
      const appts = await appointmentService.getAppointments();
      const docs = await appointmentService.getDoctors();
      if (!isMountedRef.current) return;
      setAppointments(appts);
      setDoctors(docs);
    } catch (error) {
      console.error("❌ Error cargando datos:", error);
    } finally {
      if (isMountedRef.current) {
        isLoadingRef.current = false;
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadData();

    window.addEventListener("appointments:changed", loadData);

    return () => {
      isMountedRef.current = false;
      isLoadingRef.current = false;
      window.removeEventListener("appointments:changed", loadData);
    };
  }, [loadData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterFecha]);

  useEffect(() => {
    if (activeTab === "calendario" && !canCalendar && canList) setActiveTab("citas");
    if (activeTab === "citas" && !canList && canCalendar) setActiveTab("calendario");
  }, [activeTab, canCalendar, canList]);

  useEffect(() => {
    if (!canStatus) return;
    // "Pagada" la asigna el sistema al cobrar la cita.
    appointmentService.getStatuses()
      .then((list) => setStatuses(list.filter((s) => s.nombre.toLowerCase() !== "pagada")))
      .catch(() => setStatuses([]));
  }, [canStatus]);

  const handleStatusChange = async (appointment, status) => {
    setStatusMenuFor(null);
    try {
      await appointmentService.updateAppointmentStatus(appointment.id, status.id);
      setToast({ message: "Estado actualizado correctamente", type: "success" });
    } catch (err) {
      setToast({ message: err?.response?.data?.message || "No se pudo actualizar el estado", type: "error" });
    }
  };

  const confirmDelete = async () => {
    const appointment = appointmentToDelete;
    setAppointmentToDelete(null);
    try {
      await appointmentService.deleteAppointment(appointment.id);
      setToast({ message: "Cita eliminada correctamente", type: "success" });
    } catch (err) {
      setToast({ message: err?.response?.data?.message || "No se pudo eliminar la cita", type: "error" });
    }
  };

  const ingresosCitasHoy = useMemo(() => {
    const now = nowColombia();
    const hoy = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return appointments
      .filter(a => (a.estadoNombre || "").toLowerCase() === "pagada" && (a.fecha || "").slice(0, 10) === hoy)
      .reduce((s, a) => s + (Number(a.precio) || 0), 0);
  }, [appointments]);

  const getStatusColor = (status) => {
    switch (status) {
      case "Confirmada":
        return "bg-emerald-100 text-emerald-700";
      case "Pendiente":
        return "bg-yellow-100 text-yellow-700";
      case "Cancelada":
        return "bg-red-100 text-red-700";
      case "Completada":
        return "bg-employee-100 text-employee-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "Confirmada":
        return <CheckCircle size={14} className="inline" />;
      case "Pendiente":
        return <AlertCircle size={14} className="inline" />;
      case "Cancelada":
        return <XCircle size={14} className="inline" />;
      case "Completada":
        return <CheckCircle size={14} className="inline" />;
      default:
        return null;
    }
  };

  const getDaysInMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const parseLocalDate = (dateStr) => {
    if (!dateStr) return null;
    return new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  };

  const getFirstDayOfMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const navigateMonth = (offset) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentDate(newDate);
  };

  const renderCalendar = () => {
    const daysInMonth = getDaysInMonth(currentDate);
    const firstDay = getFirstDayOfMonth(currentDate);
    const days = [];

    for (let i = 0; i < firstDay; i++) {
      days.push({
        date: null,
        isCurrentMonth: false,
        isToday: false,
        isUnavailable: false,
        appointments: [],
      });
    }

    for (let date = 1; date <= daysInMonth; date++) {
      const dayDate = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth(),
        date,
      );
      const isToday =
        dayDate.toDateString() === nowColombia().toDateString();
        const dayAppointments = appointments.filter((apt) => {
          const d = parseLocalDate(apt.fecha);
          return d && d.toDateString() === dayDate.toDateString();
        });

      days.push({
        date: dayDate,
        isCurrentMonth: true,
        isToday,
        isUnavailable: false,
        appointments: dayAppointments,
      });
    }

    return (
      <div className="space-y-2">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-3">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-bold text-gray-800">
              {currentDate.toLocaleDateString("es-ES", {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => navigateMonth(-1)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                onClick={() => navigateMonth(1)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((day) => (
              <div
                key={day}
                className="p-1 text-center text-xs font-semibold text-gray-600"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {days.map((day, index) => (
              <div
                key={index}
                onClick={() => day.isCurrentMonth && handleDateClick(day.date)}
                className={`
                  min-h-[60px] p-1 border rounded-lg cursor-pointer transition-colors
                  ${day.isCurrentMonth ? "bg-white" : "bg-gray-50 text-gray-400"}
                  ${day.isToday ? "ring-2 ring-employee-500" : ""}
                  ${day.isUnavailable ? "bg-red-50 cursor-not-allowed opacity-50" : "hover:bg-employee-50"}
                  ${day.appointments.length > 0 ? "bg-employee-50 border-employee-200" : ""}
                `}
              >
                <div className="text-xs font-medium mb-0.5">
                  {day.date?.getDate()}
                </div>
                {day.appointments.length > 0 && (
                  <div className="text-xs text-employee-700 font-medium">
                    {day.appointments.length} cita
                    {day.appointments.length !== 1 ? "s" : ""}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {selectedDate && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-800">
                  Citas del{" "}
                  {selectedDate.toLocaleDateString("es-ES", {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </h3>
                <button
                  onClick={() => setSelectedDate(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-3">
                {getAppointmentsForDate(selectedDate).length === 0 ? (
                  <p className="text-gray-500 text-center py-8">
                    No hay citas programadas para este día
                  </p>
                ) : (
                  getAppointmentsForDate(selectedDate).map((appointment) => (
                    <div
                      key={appointment.id}
                      className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
                      onClick={() => {
                        setSelectedAppointment(appointment);
                        setIsDetailModalOpen(true);
                      }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-semibold text-gray-800">
                          {appointment.paciente}
                        </h3>
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(appointment.estado)}`}
                        >
                          {getStatusIcon(appointment.estado)}
                          <span className="ml-1">{appointment.estado}</span>
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm text-gray-600">
                        <div className="flex items-center gap-2">
                          <Clock size={14} />
                          {appointment.hora}
                        </div>
                        <div className="flex items-center gap-2">
                          <User size={14} />
                          {doctors.find((d) => d.id === appointment.doctorId)
                            ?.nombre || "N/A"}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const handleDateClick = (date) => {
    setSelectedDate(date);
  };

  const getAppointmentsForDate = (date) => {
    return appointments.filter((apt) => {
      const d = parseLocalDate(apt.fecha);
      return d && d.toDateString() === date.toDateString();
    });
  };

  const renderAppointmentsList = () => {
    const filteredAppointments = appointments.filter((apt) => {
      const matchSearch =
        (apt.paciente && apt.paciente.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (apt.telefono && apt.telefono.includes(searchTerm)) ||
        (apt.email && apt.email.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchFecha = !filterFecha || (apt.fecha && apt.fecha.substring(0, 10) === filterFecha);
      return matchSearch && matchFecha;
    });

    const sorted = filteredAppointments.sort((a, b) => {
      const dateA = new Date(`${a.fecha}T${a.hora || "00:00"}`);
      const dateB = new Date(`${b.fecha}T${b.hora || "00:00"}`);
      return dateB - dateA;
    });

    const totalPages = Math.max(1, Math.ceil(sorted.length / itemsPerPage));
    const indexOfLast = currentPage * itemsPerPage;
    const indexOfFirst = indexOfLast - itemsPerPage;
    const currentItems = sorted.slice(indexOfFirst, indexOfLast);

    const nextPage = () => setCurrentPage((p) => Math.min(totalPages, p + 1));
    const prevPage = () => setCurrentPage((p) => Math.max(1, p - 1));

    return (
      <div className="space-y-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-3 text-gray-400"
            />
            <input
              type="text"
              placeholder="Buscar por nombre, teléfono o email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-300"
            />
          </div>
          <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2 py-1">
            <Calendar size={13} className="text-gray-400 flex-shrink-0" />
            <input type="date" value={filterFecha}
              onChange={(e) => setFilterFecha(e.target.value)}
              className="text-xs font-medium text-gray-700 outline-none bg-transparent" />
            {filterFecha && (
              <button onClick={() => setFilterFecha("")}
                title="Ver todas las fechas"
                className="text-[10px] font-semibold text-employee-600 hover:text-employee-700 px-1.5 border-l border-gray-200">
                Ver todas
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <table className="w-full">
            <thead className="bg-employee-600 text-white">
              <tr>
                <th className="px-4 py-2.5 text-left text-sm font-semibold">
                  Paciente
                </th>
                <th className="px-4 py-2.5 text-left text-sm font-semibold">
                  Fecha
                </th>
                <th className="px-4 py-2.5 text-left text-sm font-semibold">
                  Hora
                </th>
                <th className="px-4 py-2.5 text-left text-sm font-semibold">
                  Médico
                </th>
                <th className="px-4 py-2.5 text-left text-sm font-semibold">
                  Estado
                </th>
                <th className="px-4 py-2.5 text-left text-sm font-semibold">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {currentItems.map((appointment) => (
                <tr
                  key={appointment.id}
                  className="border-t border-gray-100 hover:bg-gray-50"
                >
                  <td className="px-4 py-2.5 text-sm text-gray-800">
                    {appointment.paciente}
                  </td>
                  <td className="px-4 py-2.5 text-sm text-gray-600">
                    {parseLocalDate(appointment.fecha).toLocaleDateString("es-ES")}
                  </td>
                  <td className="px-4 py-2.5 text-sm text-gray-600">
                    {appointment.hora}
                  </td>
                  <td className="px-4 py-2.5 text-sm text-gray-600">
                    {doctors.find((d) => d.id === appointment.doctorId)
                      ?.nombre || "N/A"}
                  </td>
                  <td className="px-4 py-2.5 text-sm">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1 ${getStatusColor(appointment.estado)}`}
                    >
                      {getStatusIcon(appointment.estado)}
                      {appointment.estado}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-sm">
                    <div className="flex gap-1 items-center">
                      <button
                        onClick={() => {
                          setSelectedAppointment(appointment);
                          setIsDetailModalOpen(true);
                        }}
                        className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50 transition-colors"
                        title="Ver detalle"
                      >
                        <Eye size={16} />
                      </button>

                      {canStatus && (
                        <div className="relative">
                          <button
                            onClick={() => setStatusMenuFor(statusMenuFor === appointment.id ? null : appointment.id)}
                            className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-50 transition-colors"
                            title="Cambiar estado"
                          >
                            <CheckCircle size={16} />
                          </button>
                          {statusMenuFor === appointment.id && (
                            <div className="absolute right-0 top-full mt-2 w-44 bg-white border border-gray-100 rounded-xl shadow-xl z-20 py-2">
                              <p className="text-[9px] font-bold uppercase text-gray-400 px-3 pb-1.5 border-b border-gray-50 tracking-wide">Cambiar estado</p>
                              {statuses.map((status) => (
                                <button
                                  key={status.id}
                                  onClick={() => handleStatusChange(appointment, status)}
                                  className={`w-full text-left px-3 py-2 text-xs font-semibold hover:bg-gray-50 transition-colors ${
                                    appointment.estado === status.nombre ? "text-blue-600 bg-blue-50/30" : "text-gray-600"
                                  }`}
                                >
                                  {status.nombre}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {canCreate && (
                        <button
                          onClick={() => {
                            setEditingAppointment(appointment);
                            setIsAppointmentModalOpen(true);
                          }}
                          className="p-1.5 rounded-md text-yellow-600 hover:bg-yellow-50 transition-colors"
                          title="Editar"
                        >
                          <Edit size={16} />
                        </button>
                      )}

                      {canStatus && (
                        <button
                          onClick={() => setAppointmentToDelete(appointment)}
                          className="p-1.5 rounded-md text-red-600 hover:bg-red-50 transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-gray-50 px-4 py-3 flex items-center justify-between border-t border-gray-100">
          <span className="text-xs text-gray-500">
            Página {currentPage} de {totalPages} ({sorted.length} total)
          </span>
          <div className="flex gap-2">
            <button
              onClick={prevPage}
              disabled={currentPage === 1}
              className="p-1.5 text-gray-600 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
              title="Anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={nextPage}
              disabled={currentPage === totalPages}
              className="p-1.5 text-gray-600 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
              title="Siguiente"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex gap-2">
          {canCalendar && (
            <button
              onClick={() => setActiveTab("calendario")}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === "calendario"
                  ? "text-employee-600 border-employee-600"
                  : "text-gray-600 border-transparent hover:text-gray-800"
              }`}
            >
              <Calendar size={16} />
              Calendario
            </button>
          )}
          {canList && (
            <button
              onClick={() => setActiveTab("citas")}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === "citas"
                  ? "text-employee-600 border-employee-600"
                  : "text-gray-600 border-transparent hover:text-gray-800"
              }`}
            >
              <List size={16} />
              Lista de Citas
            </button>
          )}
          {hasPerm("appointments.availability") && (
            <button
              onClick={() => setActiveTab("disponibilidad")}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === "disponibilidad"
                  ? "text-employee-600 border-employee-600"
                  : "text-gray-600 border-transparent hover:text-gray-800"
              }`}
            >
              <Settings size={16} />
              Disponibilidad
            </button>
          )}
          {hasPerm("appointments.doctors.view") && (
            <button
              onClick={() => setActiveTab("medicos")}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === "medicos"
                  ? "text-employee-600 border-employee-600"
                  : "text-gray-600 border-transparent hover:text-gray-800"
              }`}
            >
              <User size={16} />
              Médicos
            </button>
          )}
          {hasPerm("appointments.finance") && (
            <button
              onClick={() => setActiveTab("caja")}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === "caja"
                  ? "text-employee-600 border-employee-600"
                  : "text-gray-600 border-transparent hover:text-gray-800"
              }`}
            >
              <Wallet size={16} />
              Caja del consultorio
            </button>
          )}
        </div>

        {(activeTab === "calendario" || activeTab === "citas") && canCreate && (
          <button
            onClick={() => {
              setEditingAppointment(null);
              setIsAppointmentModalOpen(true);
            }}
            className="bg-employee-600 hover:bg-employee-700 text-white px-4 py-2 rounded-lg font-bold shadow-sm flex items-center gap-2 h-fit"
          >
            <Plus size={16} />
            Nueva Cita
          </button>
        )}
      </div>

      {(activeTab === "calendario" || activeTab === "citas") && (
        <div className="px-6 pt-4">
          <div className="bg-white p-4 rounded-xl border border-employee-200 shadow-sm flex items-center gap-3 max-w-xs">
            <div className="bg-employee-50 text-employee-600 p-2.5 rounded-xl">
              <DollarSign size={20} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase text-gray-400 tracking-wider">Ingresos por Citas Hoy</p>
              <p className="text-xl font-black text-gray-900">
                {new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(ingresosCitasHoy)}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {activeTab === "calendario" && canCalendar && renderCalendar()}
        {activeTab === "citas" && canList && renderAppointmentsList()}
        {activeTab === "disponibilidad" && hasPerm("appointments.availability") && <EmployeeAvailabilityConfigPage />}
        {activeTab === "medicos" && hasPerm("appointments.doctors.view") && <EmployeeDoctorsPage />}
        {activeTab === "caja" && hasPerm("appointments.finance") && (
          <div className="p-6"><OfficeCashPanel appointments={appointments} doctors={doctors} accentColor="blue" /></div>
        )}
      </div>

      {isAppointmentModalOpen && (
        <AppointmentFormModal
          isOpen={isAppointmentModalOpen}
          onClose={() => {
            setIsAppointmentModalOpen(false);
            setEditingAppointment(null);
          }}
          onSave={() => {
            loadData();
            setIsAppointmentModalOpen(false);
            setEditingAppointment(null);
          }}
          appointment={editingAppointment}
          doctors={doctors}
          availabilityService={availabilityService}
        />
      )}

      {isDetailModalOpen && selectedAppointment && (
        <AppointmentDetailModal
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedAppointment(null);
          }}
          appointment={selectedAppointment}
          doctors={doctors}
          accentColor="blue"
          onMarkCompleted={() => {
            appointmentService.updateAppointment(selectedAppointment.id, {
              ...selectedAppointment,
              estado: "Completada",
            });
            loadData();
            setIsDetailModalOpen(false);
          }}
        />
      )}

      <ConfirmDialog
        open={!!appointmentToDelete}
        title="Eliminar cita"
        message={appointmentToDelete ? `¿Estás seguro de eliminar la cita de "${appointmentToDelete.paciente}"?` : ""}
        subMessage="Esta acción borrará la cita permanentemente."
        confirmText="Eliminar"
        danger
        onCancel={() => setAppointmentToDelete(null)}
        onConfirm={confirmDelete}
      />

      {toast && <ToastNotification message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default EmployeeAppointmentsPage;
