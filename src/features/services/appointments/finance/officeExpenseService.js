import { apiClient } from "/src/shared/utils/apiClient";

const ENDPOINT = "EgresoConsultorio";

export const officeExpenseService = {
  getAll: async () => {
    const res = await apiClient.get(ENDPOINT);
    return Array.isArray(res.data) ? res.data : [];
  },
  create: async (expense) => (await apiClient.post(ENDPOINT, expense)).data,
  update: async (id, expense) => (await apiClient.put(`${ENDPOINT}/${id}`, expense)).data,
  cancel: async (id, motivo) => (await apiClient.patch(`${ENDPOINT}/${id}/anular`, { motivo })).data,
};

// El backend responde { message } o, si falla la validación, { errors: { Campo: [mensajes] } }.
export const getErrorMessage = (err, fallback) => {
  const data = err?.response?.data;
  return data?.message || Object.values(data?.errors || {}).flat()[0] || fallback;
};
