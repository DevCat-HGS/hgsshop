import { downloadCsv } from "@/demos/kit/csv";
import { CONDITION_LABEL, STATUS_LABEL, type Device } from "./data";

/** Exporta equipos a CSV con los mismos encabezados que acepta la importación. El costo solo sale si el rol lo ve. */
export function exportDevices(devices: Device[], withCost: boolean) {
  downloadCsv(
    "imeon-equipos",
    ["IMEI", "Serie", "Código", "Modelo", "Almacenamiento", "Color", "Condición", "Batería (%)", ...(withCost ? ["Costo (COP)"] : []), "Precio (COP)", "Estado", "Sucursal"],
    devices.map((d) => [d.imei, d.serial, d.code, d.model, d.storage, d.color, CONDITION_LABEL[d.condition], d.battery, ...(withCost ? [d.cost || ""] : []), d.price, STATUS_LABEL[d.status], d.branch]),
  );
}