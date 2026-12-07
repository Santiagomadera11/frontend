import { useEffect, useState } from "react";
import { fetchAdminRoutes } from "./parameterService";

/** Nombres de las vías de administración configuradas en Parámetros. */
export const useAdminRoutes = () => {
  const [routes, setRoutes] = useState([]);
  useEffect(() => {
    const load = () => fetchAdminRoutes().then((list) => setRoutes(list.map((r) => r.value)));
    load();
    window.addEventListener("syspharma_parameters_updated", load);
    return () => window.removeEventListener("syspharma_parameters_updated", load);
  }, []);
  return routes;
};

/** Agrega el valor guardado del producto si ya no está en la lista, para no perderlo al editar. */
export const routeOptions = (routes, current) =>
  current && !routes.includes(current) ? [...routes, current] : routes;
