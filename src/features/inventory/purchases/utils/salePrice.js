const ROUND_TO = 50;

// Misma fórmula que el servidor (PrecioVentaCalculator): costo / (1 - ganancia), a los $50 hacia arriba.
export const calculateSalePrice = (cost, marginPercent) => {
  if (marginPercent === "" || marginPercent === null || marginPercent === undefined) return null;
  const costValue = Number(cost);
  const margin = Number(marginPercent);
  if (!(costValue > 0) || !(margin >= 0 && margin < 100)) return null;
  const exact = Math.round((costValue / (1 - margin / 100)) * 100) / 100;
  return Math.ceil(exact / ROUND_TO) * ROUND_TO;
};
