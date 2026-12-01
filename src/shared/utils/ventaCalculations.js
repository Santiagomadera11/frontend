export const serviciosMontoDe = (venta) =>
  (venta?.servicios || []).reduce((a, s) => a + (s.subtotal || 0), 0);

export const productosMontoDe = (venta) =>
  (venta?.total || 0) - serviciosMontoDe(venta);

// Ganancia de los productos vendidos: lo cobrado sin IVA menos su costo. El costo del detalle es por
// unidad, por eso en blíster o caja se multiplica por sus unidades. Sin costo no se puede calcular.
export const gananciaDe = (venta) =>
  (venta?.detalles || []).reduce((acc, d) => {
    if (!(d.costoUnitario > 0)) return { ...acc, sinCosto: acc.sinCosto + 1 };
    const costo = (d.cantidad || 0) * (d.factorUnidades || 1) * d.costoUnitario;
    return { ...acc, ganancia: acc.ganancia + (d.subtotal || 0) - costo };
  }, { ganancia: 0, sinCosto: 0 });
