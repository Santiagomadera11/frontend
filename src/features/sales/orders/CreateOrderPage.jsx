import { nowColombia } from "/src/shared/utils/dateUtils";
import { useCurrentUser } from "/src/shared/context/UserContext";
import React, { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, AlertCircle, Search, Package, Stethoscope, CheckCircle2, Printer } from "lucide-react";
import { InvoiceModal } from "../invoice/InvoiceModal";
import { ProductsSearchView } from "../components/ProductsSearchView";
import { ServicesSearchView } from "../components/ServicesSearchView";
import { UnifiedCart } from "../components/UnifiedCart";
import { IntegratedCart } from "../components/IntegratedCart";
import { salesService } from "../services/salesService";
import { turnService } from "../services/turnService";
import { authService } from "../../auth/authService";
import { fetchPaymentMethods, getPaymentMethods } from "../../settings/services/parameterService";
import { ToastNotification } from "../../../shared/ui/ToastNotification";
import { apiClient } from "../../../shared/utils/apiClient";

const API_URL = "/api";

export const CreateOrderPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const isEmployeePath = location.pathname.startsWith("/employee");
  const { currentUser } = useCurrentUser();
  const user = currentUser || {};
  const isEmployeeRole = (user.rol || "").toLowerCase().trim() !== "administrador";
  const canInvoice = !isEmployeeRole ||
    (user.permisos || []).map((p) => String(p || "").toLowerCase().trim()).includes("sales.invoice");
  const [completedSale, setCompletedSale] = useState(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  const primary = isEmployeeRole ? "#2563eb" : "#059669";
  const primaryLight = isEmployeeRole ? "#eff6ff" : "#ecfdf5";
  const primaryBorder = isEmployeeRole ? "#93c5fd" : "#6ee7b7";

  const [activeTab, setActiveTab] = useState("productos");
  const [productCart, setProductCart] = useState([]);
  const [serviceCart, setServiceCart] = useState([]);
  const [clientInfo, setClientInfo] = useState({
    documento: "", nombre: "", telefono: "", correo: "", metodoPagoId: "",
  });
  const [montoRecibido, setMontoRecibido] = useState("");
  const [referenciaPago, setReferenciaPago] = useState("");

  useEffect(() => {
    setMontoRecibido("");
    setReferenciaPago("");
  }, [clientInfo.metodoPagoId]);

  const [porcentajeIva, setPorcentajeIva] = useState(0);

  const [usuarios, setUsuarios] = useState([]);

  const [paymentMethods, setPaymentMethods] = useState([]);
  const [turnoActivo, setTurnoActivo] = useState(null);
  const [turnoLoading, setTurnoLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    fetchPaymentMethods()
      .then((methods) => {
        setPaymentMethods(methods);
        if (methods.length > 0)
          setClientInfo((p) => ({ ...p, metodoPagoId: String(methods[0].id) }));
      })
      .catch(() => {
        const local = getPaymentMethods();
        setPaymentMethods(local);
        if (local.length > 0)
          setClientInfo((p) => ({ ...p, metodoPagoId: String(local[0].id) }));
      });

    const loadActiveTurn = async () => {
      try {
        const userId = currentUser?.id;
        if (!userId) return;
        const turno = await turnService.getActiveTurn(userId);
        if (turno && (turno.id || turno.turnoId)) {
          const idReal = turno.id || turno.turnoId;
          setTurnoActivo({ ...turno, id: idReal });
        } else {
          setTurnoActivo(null);
        }
      } catch {
        setTurnoActivo(null);
      } finally {
        setTurnoLoading(false);
      }
    };

    loadActiveTurn();

    const cargarUsuarios = async () => {
      try {
        const response = await apiClient.get(`${API_URL}/Usuario`);
        setUsuarios(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        console.error("Error cargando usuarios:", err);
      }
    };
    cargarUsuarios();
  }, [currentUser?.id]);

  const handleSearchClient = () => {
    if (!clientInfo.documento || clientInfo.documento.length < 3) {
      setNotification({ message: "Ingrese al menos 3 caracteres del documento", type: "warning" });
      return;
    }

    const usuarioEncontrado = usuarios.find(u =>
      (u.documento || u.numeroDocumento || u.identificacion || "") === clientInfo.documento ||
      (u.documento || "").includes(clientInfo.documento)
    );

    if (usuarioEncontrado) {
      setClientInfo(prev => ({
        ...prev,
        nombre: usuarioEncontrado.nombre || usuarioEncontrado.name || usuarioEncontrado.nombres || prev.nombre,
        telefono: usuarioEncontrado.telefono || usuarioEncontrado.phone || usuarioEncontrado.celular || prev.telefono,
        correo: usuarioEncontrado.correo || usuarioEncontrado.email || prev.correo,
      }));
      setNotification({ message: "Cliente cargado exitosamente", type: "success" });
    } else {
      setNotification({ message: "No se encontró usuario con ese documento", type: "warning" });
    }
  };

  const calcularTotales = useCallback(() => {
    const subtotalProds = productCart.reduce((sum, p) => sum + p.cantidad * p.precio, 0);
    const subtotalServs = serviceCart.reduce((sum, s) => sum + s.precio, 0);
    const subtotal = subtotalProds + subtotalServs;
    const iva = subtotal * (porcentajeIva / 100);
    const total = subtotal + iva;
    return { subtotal, iva, total };
  }, [productCart, serviceCart, porcentajeIva]);

  const isSameCartLine = (p, id, loteId, formaVentaId) =>
    p.id === id && p.loteId === loteId && (p.formaVentaId ?? null) === (formaVentaId ?? null);

  const handleAddProduct = useCallback((product, cantidad) => {
    setProductCart((prev) => {
      const existing = prev.find((p) => isSameCartLine(p, product.id, product.loteId, product.formaVentaId));
      if (existing)
        return prev.map((p) => isSameCartLine(p, product.id, product.loteId, product.formaVentaId) ? { ...p, cantidad: p.cantidad + cantidad } : p);
      return [...prev, { ...product, cantidad }];
    });
  }, []);

  const handleRemoveProduct = useCallback((id, loteId, formaVentaId) => {
    setProductCart((prev) => prev.filter((p) => !isSameCartLine(p, id, loteId, formaVentaId)));
  }, []);

  const handleUpdateQty = useCallback((id, loteId, formaVentaId, newQty) => {
    if (newQty <= 0) {
      handleRemoveProduct(id, loteId, formaVentaId);
    } else {
      setProductCart((prev) =>
        prev.map((p) => {
          if (!isSameCartLine(p, id, loteId, formaVentaId)) return p;
          let maxUnidades = p.stock ?? Infinity;
          if (p.loteId) {
            const lote = p.lotes?.find(l => l.id === p.loteId);
            if (lote) maxUnidades = lote.cantidad;
          }
          const factor = p.factorUnidades || 1;
          const maxCantidadForma = Math.floor(maxUnidades / factor);
          const cappedQty = Math.min(newQty, maxCantidadForma);
          return { ...p, cantidad: cappedQty };
        })
      );
    }
  }, [handleRemoveProduct]);

  const handleAddService = useCallback((service) => {
    setServiceCart((prev) => [...prev, service]);
    if (service.paciente || service.documento) {
      setClientInfo((prevClient) => ({
        ...prevClient,
        nombre: service.paciente || prevClient.nombre,
        documento: service.documento || prevClient.documento,
        telefono: service.telefono || prevClient.telefono || "",
        correo: service.email || prevClient.correo || "",
      }));
    }
  }, []);

  const handleRemoveService = useCallback((id) => {
    setServiceCart((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const goToSales = () =>
    navigate(isEmployeePath ? "/employee/ventas" : "/admin/ventas", {
      state: { notification: { message: "Transacción exitosa", type: "success" } },
    });

  const handleConfirmOrder = async () => {
    if (productCart.length === 0 && serviceCart.length === 0) {
      setNotification({ message: "El carrito está vacío. Agrega productos o servicios.", type: "error" });
      return;
    }
    if (!clientInfo.nombre || !clientInfo.nombre.trim()) {
      setNotification({ message: "El nombre del cliente es obligatorio", type: "error" });
      return;
    }
    if (clientInfo.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientInfo.correo)) {
      setNotification({ message: "El correo electrónico ingresado no es válido", type: "error" });
      return;
    }

    setLoading(true);
    try {
      const user = authService.getCurrentUser();
      const userId = user?.id || currentUser?.id;

      const currentTurnoId = turnoActivo?.id;

      if (isEmployeeRole && (!currentTurnoId || currentTurnoId === 0)) {
        throw new Error("No se puede procesar: No tienes una caja abierta.");
      }

      const { subtotal, iva, total } = calcularTotales();

      const ventaPayload = {
        turnoId: Number(currentTurnoId),
        usuarioId: Number(userId),
        clienteNombre: clientInfo.nombre,
        clienteDocumento: clientInfo.documento || "",
        clienteTelefono: clientInfo.telefono || "",
        metodoPagoId: Number(clientInfo.metodoPagoId),
        referenciasPago: referenciaPago || null,
        porcentajeIva: porcentajeIva,
        subtotal: subtotal,
        iva: iva,
        total: total,
        notas: [
          clientInfo.correo ? `Email: ${clientInfo.correo}` : "",
          ...serviceCart.map((s) => s.notas).filter(Boolean)
        ].filter(Boolean).join(" | ") || null,
        detalles: productCart.map((p) => ({
          productoId: Number(p.id),
          cantidad: Number(p.cantidad),
          precioUnitario: Number(p.precio),
          descuento: 0,
          subtotal: Number(p.cantidad * p.precio),
          loteId: p.loteId ? Number(p.loteId) : null,
          formaVentaId: p.formaVentaId ?? null,
        })),
        servicios: serviceCart.map((s) => ({
          servicioId: Number(s.servicioId),
          cantidad: 1,
          precioUnitario: Number(s.precio),
          descuento: 0,
          subtotal: Number(s.precio),
          citaId: s.appointmentId || null,
        })),
      };

      const venta = await salesService.create(ventaPayload);

      window.dispatchEvent(new Event("syspharma_products_updated"));
      window.dispatchEvent(new Event("sales:changed"));

      if (canInvoice && venta?.id) {
        setCompletedSale(venta);
        return;
      }
      goToSales();
      return;

    } catch (err) {
      console.error("❌ Error API completo:", JSON.stringify(err.response?.data, null, 2));
      setNotification({
        message: err.response?.data?.message || err.message || "Error al procesar",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  if (turnoLoading)
    return <div className="h-full flex items-center justify-center">Cargando caja...</div>;

  if (isEmployeeRole && !turnoActivo) {
    return (
      <div className="h-full flex items-center justify-center p-6 bg-gray-50">
        <div className="bg-white p-8 rounded-3xl shadow-xl text-center border border-red-100">
          <AlertCircle size={48} className="text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Caja Cerrada</h2>
          <p className="text-gray-500 mb-6 text-sm">Debes tener un turno activo para realizar esta operación.</p>
          <button onClick={() => navigate(-1)} className="px-6 py-2 bg-gray-900 text-white rounded-xl">Volver</button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col font-sans bg-[#f8fafc]">
      <div className="bg-white border-b border-gray-200 px-4 py-2 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100" style={{ color: primary }}>
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-xs font-black uppercase tracking-widest" style={{ color: primary }}>
              Realizar Venta
            </h1>
            <p className="text-[9px] text-gray-400 font-bold uppercase">{nowColombia().toLocaleDateString()}</p>
          </div>
        </div>

        <div className="flex bg-gray-100 p-0.5 rounded-lg">
          <button onClick={() => setActiveTab("productos")} className={`flex items-center gap-1 px-4 py-1.5 rounded-md text-[10px] font-black transition-all ${activeTab === "productos" ? "bg-white shadow text-blue-600" : "text-gray-500"}`}><Package size={12} /> PRODUCTOS</button>
          <button onClick={() => setActiveTab("servicios")} className={`flex items-center gap-1 px-4 py-1.5 rounded-md text-[10px] font-black transition-all ${activeTab === "servicios" ? "bg-white shadow text-blue-600" : "text-gray-500"}`}><Stethoscope size={12} /> SERVICIOS</button>
        </div>

        <div className="text-right">
          <p className="text-[11px] font-black text-gray-900">{user.nombre}</p>
          {turnoActivo && <span className="text-[9px] font-black bg-blue-600 text-white px-1.5 py-0.5 rounded">CAJA #{turnoActivo.id}</span>}
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex p-3 gap-3">
        <div className="w-[300px] flex-shrink-0 h-full">
          {activeTab === "productos" ? (
            <ProductsSearchView onAddProduct={handleAddProduct} primary={primary} primaryLight={primaryLight} primaryBorder={primaryBorder} />
          ) : (
            <ServicesSearchView onAddService={handleAddService} primary={primary} primaryLight={primaryLight} />
          )}
        </div>

        <div className="flex-1 min-w-0 h-full">
          <UnifiedCart
            products={productCart}
            services={serviceCart}
            onUpdateQty={handleUpdateQty}
            onRemoveProduct={handleRemoveProduct}
            onRemoveService={handleRemoveService}
            primary={primary}
            primaryLight={primaryLight}
          />
        </div>

        <div className="w-[280px] flex-shrink-0 h-full flex flex-col gap-3 overflow-y-auto no-scrollbar">
          <div className="bg-white rounded-xl border border-gray-200 p-3 shadow-sm flex-shrink-0">
            <div className="space-y-2">
              <div className="flex flex-col gap-0.5">
                <label className="text-[9px] font-bold text-gray-400 uppercase tracking-tight">Documento</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={clientInfo.documento}
                    onChange={e => setClientInfo(p => ({ ...p, documento: e.target.value }))}
                    className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs outline-none"
                  />
                  <button
                    onClick={handleSearchClient}
                    className="px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center"
                  >
                    <Search size={12} />
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-0.5">
                <label className="text-[9px] font-bold text-gray-400 uppercase tracking-tight">Nombre completo *</label>
                <input
                  type="text"
                  value={clientInfo.nombre}
                  onChange={e => setClientInfo(p => ({ ...p, nombre: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <div className="flex flex-col gap-0.5">
                  <label className="text-[9px] font-bold text-gray-400 uppercase tracking-tight">Teléfono</label>
                  <input
                    type="tel"
                    value={clientInfo.telefono}
                    onChange={e => setClientInfo(p => ({ ...p, telefono: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs outline-none"
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className="text-[9px] font-bold text-gray-400 uppercase tracking-tight">Método de pago</label>
                  <select
                    value={clientInfo.metodoPagoId}
                    onChange={e => setClientInfo(p => ({ ...p, metodoPagoId: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold outline-none"
                  >
                    {paymentMethods.map(m => <option key={m.id} value={m.id}>{m.value}</option>)}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-0.5">
                <label htmlFor="porcentajeIva" className="text-[9px] font-bold text-gray-400 uppercase tracking-tight">IVA % (opcional)</label>
                <div className="flex gap-1.5">
                  <input
                    id="porcentajeIva"
                    type="text"
                    inputMode="numeric"
                    value={porcentajeIva}
                    onChange={e => setPorcentajeIva(Math.min(100, Number(e.target.value.replace(/[^0-9]/g, ""))))}
                    onFocus={e => e.target.select()}
                    className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs outline-none"
                  />
                  {[[0, "Sin IVA"], [19, "19%"]].map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={porcentajeIva === value} onClick={() => setPorcentajeIva(value)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold whitespace-nowrap transition-colors ${porcentajeIva === value ? "text-white border-transparent" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"}`}
                      style={porcentajeIva === value ? { background: primary } : undefined}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <button onClick={() => setClientInfo({ documento: "222222222", nombre: "Consumidor Final", telefono: "", correo: "", metodoPagoId: paymentMethods[0]?.id?.toString() || "" })} className="w-full py-1.5 text-[9px] font-black text-blue-600 border border-blue-100 bg-blue-50 rounded-lg uppercase mt-0.5">Cargar Genérico</button>
            </div>
          </div>

          <div className="flex-shrink-0">
            <IntegratedCart
              products={productCart}
              services={serviceCart}
              onConfirm={handleConfirmOrder}
              isLoading={loading}
              primary={primary}
              disabled={!clientInfo.nombre || (isEmployeeRole && !turnoActivo)}
              porcentajeIva={porcentajeIva}
              metodoPagoId={clientInfo.metodoPagoId}
              paymentMethods={paymentMethods}
              montoRecibido={montoRecibido}
              setMontoRecibido={setMontoRecibido}
              referenciaPago={referenciaPago}
              setReferenciaPago={setReferenciaPago}
            />
          </div>
        </div>
      </div>

      {notification && <ToastNotification message={notification.message} type={notification.type} onClose={() => setNotification(null)} />}

      {completedSale && !invoiceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center">
            <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center mb-3" style={{ backgroundColor: primaryLight, color: primary }}>
              <CheckCircle2 size={30} />
            </div>
            <h2 className="text-lg font-bold text-gray-900">Venta registrada</h2>
            <p className="text-sm text-gray-500 mt-1">{completedSale.numeroVenta}</p>
            <p className="text-2xl font-bold mt-2" style={{ color: primary }}>{new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(completedSale.total || 0)}</p>
            <p className="text-xs text-gray-500 mt-3">¿El cliente quiere factura?</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={goToSales}
                className="px-4 py-2.5 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                No, listo
              </button>
              <button onClick={() => setInvoiceOpen(true)} style={{ backgroundColor: primary }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white rounded-lg hover:opacity-90 transition-opacity">
                <Printer size={16} /> Factura
              </button>
            </div>
          </div>
        </div>
      )}
      <InvoiceModal isOpen={invoiceOpen} onClose={goToSales} sale={completedSale}
        accentColor={isEmployeeRole ? "blue" : "emerald"} onSaleUpdated={setCompletedSale} />
    </div>
  );
};

export default CreateOrderPage;