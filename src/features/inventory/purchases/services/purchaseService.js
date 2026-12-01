import { apiClient } from "../../../../shared/utils/apiClient";

const ENDPOINT = "Compra";

const notifyChange = () => {
  window.dispatchEvent(new CustomEvent("purchases:changed"));
};

export const purchaseService = {
  getAll: async () => {
    const res = await apiClient.get(ENDPOINT);
    return res.data;
  },

  getById: async (id) => {
    const res = await apiClient.get(`${ENDPOINT}/${id}`);
    return res.data;
  },

  getEstados: async () => {
    const res = await apiClient.get(`${ENDPOINT}/estados`);
    return res.data;
  },

  create: async (purchase) => {
    const payload = {
      proveedorId: purchase.proveedorId,
      usuarioId: purchase.usuarioId,
      porcentajeIva: purchase.porcentajeIva ?? 19,
      notas: purchase.notas || null,
      observaciones: purchase.observaciones || null,
      fechaEntrega: purchase.fechaEntrega || null,
      numeroFactura: purchase.numeroFactura || null,
      fechaVencimientoFactura: purchase.fechaVencimientoFactura || null,
      fechaPago: purchase.fechaPago || null,
      detalles: (purchase.detalles || purchase.productos || []).map(p => ({
        productoId: p.productoId || p.id,
        cantidad: p.cantidad,
        precioUnitario: p.precioUnitario || p.precio,
        lote: p.lote || null,
        fechaVencimiento: p.fechaVencimiento || null,
        porcentajeGanancia: p.porcentajeGanancia ?? null,
      })),
    };
    const res = await apiClient.post(ENDPOINT, payload);
    notifyChange();
    return res.data;
  },

  update: async (purchase) => {
    const payload = {
      id: purchase.id,
      proveedorId: purchase.proveedorId,
      estadoId: purchase.estadoId,
      porcentajeIva: purchase.porcentajeIva ?? null,
      notas: purchase.notas || null,
      observaciones: purchase.observaciones || null,
      fechaEntrega: purchase.fechaEntrega || null,
      numeroFactura: purchase.numeroFactura || null,
      fechaVencimientoFactura: purchase.fechaVencimientoFactura || null,
      fechaPago: purchase.fechaPago || null,
      detalles: (purchase.detalles || []).map(p => ({
        productoId: p.productoId || p.id,
        cantidad: p.cantidad,
        precioUnitario: p.precioUnitario || p.precio,
        lote: p.lote || null,
        fechaVencimiento: p.fechaVencimiento || null,
        porcentajeGanancia: p.porcentajeGanancia ?? null,
      })),
    };
    const res = await apiClient.put(ENDPOINT, payload);
    notifyChange();
    return res.data;
  },

  changeStatus: async (id, estadoId) => {
    const res = await apiClient.patch(`${ENDPOINT}/${id}/estado`, estadoId);
    notifyChange();
    return res.data;
  },

  updateInvoice: async (id, factura) => {
    const res = await apiClient.patch(`${ENDPOINT}/${id}/factura`, factura);
    notifyChange();
    return res.data;
  },

  delete: async (id) => {
    try {
      const res = await apiClient.delete(`${ENDPOINT}/${id}`);
      return res.data || { success: true };
    } catch (error) {
      console.error("Error en delete:", error);
      throw error;
    }
  },
};