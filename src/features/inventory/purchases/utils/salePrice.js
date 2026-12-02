const ROUND_TO = 100;

// Igual que el servidor (PrecioVentaCalculator): a la centena más cercana, 12.550 → 12.600 y 12.540 → 12.500.
// Un precio mayor que cero nunca queda en $0.
export const roundSalePrice = (value) => {
  const amount = Math.round(Number(value) * 100) / 100;
  if (!(amount > 0)) return 0;
  return Math.max(ROUND_TO, Math.round(amount / ROUND_TO) * ROUND_TO);
};

// Precio de venta: costo / (1 - ganancia).
export const calculateSalePrice = (cost, marginPercent) => {
  if (marginPercent === "" || marginPercent === null || marginPercent === undefined) return null;
  const costValue = Number(cost);
  const margin = Number(marginPercent);
  if (!(costValue > 0) || !(margin >= 0 && margin < 100)) return null;
  return roundSalePrice(costValue / (1 - margin / 100));
};
