import { apiClient } from "../../../shared/utils/apiClient";

export const EMPTY_BUSINESS = {
  nombre: "", nit: "", direccion: "", telefono: "", correo: "", titulo: "", pie: "",
};

export const DEFAULT_TITLE = "Factura de venta";

export const invoiceService = {
  getBusiness: async () => {
    try {
      const res = await apiClient.get("/api/Configuracion/negocio");
      return { ...EMPTY_BUSINESS, ...(res.data || {}) };
    } catch {
      return { ...EMPTY_BUSINESS };
    }
  },

  saveBusiness: async (data) => {
    const res = await apiClient.put("/api/Configuracion/negocio", data);
    return { ...EMPTY_BUSINESS, ...(res.data || {}) };
  },

  updateClient: async (saleId, { nombre, documento, telefono }) => {
    const res = await apiClient.patch(`/api/Venta/${saleId}/cliente`, {
      clienteNombre: nombre,
      clienteDocumento: documento || null,
      clienteTelefono: telefono || null,
    });
    window.dispatchEvent(new Event("sales:changed"));
    return res.data;
  },
};
