import {
  Boxes,
  Building2,
  ClipboardList,
  Factory,
  Inbox,
  LayoutGrid,
  PackageCheck,
  ReceiptText,
  Settings2,
  ShieldAlert,
  Truck,
  WalletCards,
} from "lucide-react";
import { type Role, type State } from "./model";

export const sections = [
  {
    id: "inicio",
    path: "/",
    label: "Resumen",
    short: "Resumen",
    icon: LayoutGrid,
    group: "Inicio",
  },
  {
    id: "bandeja",
    path: "/bandeja",
    label: "Bandeja de entrada",
    short: "Bandeja",
    icon: Inbox,
    group: "Inicio",
  },
  {
    id: "pedidos",
    path: "/pedidos",
    label: "Pedidos",
    short: "Pedidos",
    icon: ClipboardList,
    group: "Comercial",
  },
  {
    id: "clientes",
    path: "/clientes",
    label: "Clientes",
    short: "Clientes",
    icon: Building2,
    group: "Comercial",
  },
  {
    id: "bolsas",
    path: "/bolsas",
    label: "Bolsas económicas",
    short: "Bolsas",
    icon: WalletCards,
    group: "Comercial",
  },
  {
    id: "produccion",
    path: "/produccion",
    label: "Producción",
    short: "Producción",
    icon: Factory,
    group: "Operaciones",
  },
  {
    id: "compras",
    path: "/compras",
    label: "Compras y calidad",
    short: "Recepción",
    icon: PackageCheck,
    group: "Operaciones",
  },
  {
    id: "almacen",
    path: "/almacen",
    label: "Almacén y picking",
    short: "Almacén",
    icon: Boxes,
    group: "Operaciones",
  },
  {
    id: "expediciones",
    path: "/expediciones",
    label: "Expediciones",
    short: "Envíos",
    icon: Truck,
    group: "Operaciones",
  },
  {
    id: "administracion",
    path: "/administracion",
    label: "Facturación y cobros",
    short: "Facturas",
    icon: ReceiptText,
    group: "Gestión",
  },
  {
    id: "incidencias",
    path: "/incidencias",
    label: "Incidencias",
    short: "Incidencias",
    icon: ShieldAlert,
    group: "Gestión",
  },
  {
    id: "ajustes",
    path: "/ajustes",
    label: "Configuración",
    short: "Ajustes",
    icon: Settings2,
    group: "Gestión",
  },
] as const;
const access: Record<Role, string[]> = {
  direccion: sections.map((item) => item.id),
  comercial: ["inicio", "bandeja", "pedidos", "clientes", "bolsas", "expediciones", "incidencias"],
  produccion: ["inicio", "bandeja", "produccion", "compras", "incidencias"],
  almacen: ["inicio", "bandeja", "pedidos", "compras", "almacen", "expediciones", "incidencias"],
  administracion: [
    "inicio",
    "bandeja",
    "pedidos",
    "clientes",
    "bolsas",
    "compras",
    "expediciones",
    "administracion",
    "incidencias",
  ],
};
export const canOpen = (role: Role, section: string) => access[role].includes(section);
export const canAct = (role: Role, ...allowed: Role[]) =>
  role === "direccion" || allowed.includes(role);
export function recordPath(id: string) {
  const prefix = id.split("-")[0];
  if (["PV", "PRE", "WEB"].includes(prefix)) return "/pedidos/" + id;
  if (prefix === "BOL") return "/bolsas/" + id;
  if (prefix === "OF") return "/produccion/" + id;
  if (["PC", "RC"].includes(prefix)) return "/compras/" + id;
  if (prefix === "PK") return "/almacen/" + id;
  if (prefix === "AL") return "/expediciones/" + id;
  if (["FC", "FP", "MB"].includes(prefix)) return "/administracion/" + id;
  if (prefix === "IN") return "/incidencias/" + id;
  if (["MSG", "TA"].includes(prefix)) return "/bandeja/" + id;
  return "/";
}
export function visibleRecord(state: State, id: string) {
  return canOpen(state.role, recordPath(id).split("/")[1] || "inicio");
}
