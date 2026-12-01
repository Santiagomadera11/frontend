import { gananciaDe } from "/src/shared/utils/ventaCalculations";

const VENTA_ANULADA = 3;
const DEVOLUCION_APROBADA = 2;

// Movimientos que cambian la ganancia: las ventas suman y las devoluciones aprobadas restan lo que
// se había ganado. Si el producto no reingresa al inventario, también se pierde su costo.
const getProfitMovements = ({ ventas, devoluciones }) => {
  const lines = new Map(ventas.flatMap((v) => (v.detalles || []).map((d) => [d.id, d])));

  const sales = ventas
    .filter((v) => v.estadoId !== VENTA_ANULADA)
    .map((v) => {
      const { ganancia, sinCosto } = gananciaDe(v);
      return { fecha: v.fechaVenta || v.fechaCreacion, ganancia, sinCosto };
    });

  const returns = devoluciones
    .filter((dv) => dv.estadoId === DEVOLUCION_APROBADA)
    .map((dv) => ({
      fecha: dv.fechaGestion || dv.fechaDevolucion,
      sinCosto: 0,
      ganancia: -(dv.detalles || []).reduce((sum, d) => {
        const line = lines.get(d.detalleVentaId);
        if (!(line?.costoUnitario > 0)) return sum;
        const costo = (d.cantidadDevuelta || 0) * (line.factorUnidades || 1) * line.costoUnitario;
        return sum + (d.subtotalDevuelto || 0) - (d.reingresa ? costo : 0);
      }, 0),
    }));

  return [...sales, ...returns]
    .filter((m) => m.fecha)
    .map((m) => ({ ...m, fecha: m.fecha.slice(0, 10) }));
};

export const getProfitInRange = (data, start, end) =>
  getProfitMovements(data)
    .filter((m) => (!start || m.fecha >= start) && (!end || m.fecha <= end))
    .reduce(
      (acc, m) => ({ ganancia: acc.ganancia + m.ganancia, sinCosto: acc.sinCosto + m.sinCosto }),
      { ganancia: 0, sinCosto: 0 }
    );

// Todos los días del mes de `today`; los que aún no llegan quedan sin valor.
export const getMonthProfit = (data, today) => {
  const month = today.slice(0, 7);
  const [year, monthNumber] = month.split("-").map(Number);
  const byDay = new Map();
  getProfitMovements(data)
    .filter((m) => m.fecha.startsWith(month))
    .forEach((m) => byDay.set(m.fecha, (byDay.get(m.fecha) || 0) + m.ganancia));

  let acumulado = 0;
  return Array.from({ length: new Date(year, monthNumber, 0).getDate() }, (_, i) => {
    const fecha = `${month}-${String(i + 1).padStart(2, "0")}`;
    if (fecha > today) return { dia: i + 1, fecha, ganancia: null, acumulado: null };
    const ganancia = byDay.get(fecha) || 0;
    acumulado += ganancia;
    return { dia: i + 1, fecha, ganancia, acumulado };
  });
};
