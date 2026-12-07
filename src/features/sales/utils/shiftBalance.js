// Cuadre de caja de un turno: el efectivo y las transferencias se revisan por separado.
export const balanceFromTurn = (t) => {
  if (!t) return { montoBase: 0, totalVentas: 0, totalGastos: 0, ventasEfectivo: 0, ventasTransferencias: 0, efectivoEsperado: 0, ventasPorMetodo: [] };
  const montoBase = t.montoBase || 0;
  const totalVentas = t.totalVentas || 0;
  const totalGastos = t.totalGastos || 0;
  const ventasTransferencias = t.ventasTransferencias || 0;
  const ventasEfectivo = t.ventasEfectivo ?? totalVentas - ventasTransferencias;
  return {
    montoBase, totalVentas, totalGastos, ventasEfectivo, ventasTransferencias,
    efectivoEsperado: t.efectivoEsperado ?? montoBase + ventasEfectivo - totalGastos,
    ventasPorMetodo: t.ventasPorMetodo || [],
  };
};
