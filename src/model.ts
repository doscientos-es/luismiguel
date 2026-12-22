export const roles = {
  direccion: "Dirección",
  comercial: "Comercial",
  produccion: "Producción y compras",
  almacen: "Almacén",
  administracion: "Administración",
} as const;
export type Role = keyof typeof roles;
export const people: Record<Role, string> = {
  direccion: "Marta Vidal",
  comercial: "Lucía Torres",
  produccion: "Nuria Ferrer",
  almacen: "Hugo Martín",
  administracion: "Clara Ríos",
};
export const phases = [
  "Por iniciar",
  "Material pendiente",
  "Pendiente de corte",
  "En corte",
  "Pendiente de confección",
  "En confección",
  "Proceso externo",
  "Por recibir",
  "En calidad",
  "Finalizada",
] as const;
export type Phase = (typeof phases)[number];
export const decisions = {
  pending: "Pendiente de decisión",
  send: "Enviar mercancía acoplada",
  complete: "Esperar pedido completo",
  group: "Agrupar expedición",
  lines: "Enviar líneas seleccionadas",
  review: "Revisar en otra fecha",
} as const;
export type Decision = keyof typeof decisions;
export const billing = {
  shipped: "Facturar lo enviado",
  full: "Facturar todo el pedido",
  slip: "Solo albarán",
  wait: "Facturar al completar",
  paid: "Facturado anteriormente",
  wallet: "Imputar a bolsa",
} as const;
export type Billing = keyof typeof billing;
export const methods = [
  "Recuento completo",
  "Lectura de códigos",
  "Recuento por bultos",
  "Muestreo",
  "Validación manual",
];
export const orderKinds = ["Nueva venta", "Reposición", "Cambio", "Prefacturado"] as const;
export type OrderKind = (typeof orderKinds)[number];
export const products = [
  {
    id: "POL-210",
    name: "Polo técnico Atlas",
    price: 24,
    family: "Polos",
    color: "Marino",
    shade: "#34445b",
    materials: [
      ["TEJ-01", 0.65],
      ["BOT-01", 3],
      ["ETQ-01", 1],
    ] as const,
  },
  {
    id: "CHA-180",
    name: "Chaqueta Boreal",
    price: 60,
    family: "Abrigo",
    color: "Grafito",
    shade: "#625c56",
    materials: [
      ["TEJ-02", 1.4],
      ["CRE-01", 1],
      ["ETQ-01", 1],
    ] as const,
  },
  {
    id: "PAN-340",
    name: "Pantalón Delta",
    price: 38,
    family: "Pantalones",
    color: "Arena",
    shade: "#ae9878",
    materials: [
      ["TEJ-02", 1.15],
      ["BOT-01", 1],
      ["ETQ-01", 1],
    ] as const,
  },
  {
    id: "CAM-125",
    name: "Camiseta Aura",
    price: 16,
    family: "Camisetas",
    color: "Salvia",
    shade: "#7b8b73",
    materials: [
      ["TEJ-01", 0.5],
      ["ETQ-01", 1],
    ] as const,
  },
  {
    id: "SUD-290",
    name: "Sudadera Terra",
    price: 32,
    family: "Sudaderas",
    color: "Piedra",
    shade: "#a9988b",
    materials: [
      ["TEJ-01", 0.85],
      ["CRE-01", 1],
      ["ETQ-01", 1],
    ] as const,
  },
];
export const materials: Record<string, { name: string; unit: string }> = {
  "TEJ-01": { name: "Piqué de algodón", unit: "m" },
  "TEJ-02": { name: "Sarga elástica", unit: "m" },
  "BOT-01": { name: "Botón reciclado", unit: "ud" },
  "ETQ-01": { name: "Etiqueta tejida", unit: "ud" },
  "CRE-01": { name: "Cremallera 18 cm", unit: "ud" },
};
export const clients = [
  {
    id: "c1",
    name: "Nordic Workwear",
    city: "Barcelona",
    initials: "NW",
    color: "moss",
    contact: "Eva Soler",
    threshold: 0,
  },
  {
    id: "c2",
    name: "Grupo Altamar",
    city: "Valencia",
    initials: "GA",
    color: "blue",
    contact: "Manuel Roca",
    threshold: 75,
  },
  {
    id: "c3",
    name: "Hostelería Llevant",
    city: "Palma",
    initials: "HL",
    color: "amber",
    contact: "Julia Pons",
    threshold: 0,
  },
  {
    id: "c4",
    name: "Vértice Uniformes",
    city: "Madrid",
    initials: "VU",
    color: "violet",
    contact: "Pablo Gil",
    threshold: 0,
  },
  {
    id: "c5",
    name: "Mare Trading",
    city: "Girona",
    initials: "MT",
    color: "rose",
    contact: "Alba Grau",
    threshold: 0,
  },
];
export const workshops = ["Corte Vilar", "Confecciones Ribera", "Taller Mirall", "Acabados Segre"];
export const suppliers = ["Tejidos Montseny", "Fornituras Beltrán", ...workshops];
export const sizes = ["XS", "S", "M", "L", "XL", "XXL"];
export type Line = {
  id: string;
  ref: string;
  size: string;
  color: string;
  qty: number;
  price: number;
  allocated: number;
  shipped: number;
  eta: string;
};
export type Order = {
  id: string;
  client: string;
  date: string;
  office: string;
  seller: string;
  kind: OrderKind;
  priority: boolean;
  lines: Line[];
  decision: Decision;
  bill: Billing;
  review: string;
  note: string;
  wallet: string;
  reserve: number;
  group: string;
  selection: Record<string, number>;
  cancelled?: boolean;
  alerted?: boolean;
};
export type Wallet = {
  id: string;
  client: string;
  initial: number;
  source: string;
  date: string;
  office: string;
  collected: boolean;
  adjustments: { amount: number; reason: string; date: string }[];
};
export type Prospect = {
  id: string;
  client: string;
  kind: "Presupuesto" | "Prepedido web";
  ref: string;
  qty: number;
  date: string;
  order?: string;
};
export type Batch = {
  id: string;
  ref: string;
  color: string;
  mix: Record<string, number>;
  phase: Phase;
  cut: string;
  sew: string;
  outside: string;
  start: string;
  eta: string;
  priority: string;
  done: number;
  notes: string;
  consumed: boolean;
  movements: { ref: string; qty: number; kind: string; date: string }[];
};
export type Purchase = {
  id: string;
  supplier: string;
  ref: string;
  qty: number;
  received: number;
  price: number;
  date: string;
  batch?: string;
  phase?: string;
  status: "Programado" | "Emitido" | "Recibido";
};
export type Receipt = {
  id: string;
  doc: string;
  file: string;
  original?: string;
  purchase: string;
  date: string;
  declared: number;
  counted: number | null;
  accepted: number | null;
  status: "Por contar" | "En calidad" | "Por confirmar" | "Confirmada";
  method: string;
  checks: Record<string, boolean>;
  note: string;
  inspector: string;
  qualityDate?: string;
  photo?: string;
};
export type Picking = {
  id: string;
  group: string;
  client: string;
  items: { order: string; line: string; qty: number }[];
  status: "Por preparar" | "En preparación" | "Preparado" | "Expedido";
  counted: Record<string, number>;
  operator: string;
  station: string;
  start: string;
  end: string;
};
export type Shipment = {
  id: string;
  pick: string;
  client: string;
  order: string;
  date: string;
  amount: number;
  walletUsed: number;
  due: number;
  bill: Billing;
  invoice: string;
  review: string;
  lines: { line: string; qty: number }[];
};
export type Invoice = {
  id: string;
  number: string;
  type: "Proveedor" | "Cliente";
  party: string;
  date: string;
  due: string;
  base: number;
  vat: number;
  status: "En revisión" | "Con diferencias" | "Validada" | "Contabilizada" | "Emitida";
  docs: string[];
  file: string;
  original?: string;
  note: string;
  paid: boolean;
};
export type Movement = {
  id: string;
  date: string;
  description: string;
  amount: number;
  invoice: string;
  matched: boolean;
};
export type Message = {
  id: string;
  name: string;
  channel: "WhatsApp" | "Teams" | "Correo" | "Texto pegado";
  subject: string;
  text: string;
  date: string;
  client: string;
  link: string;
  action: "Pedido" | "Retraso" | "Reclamación" | "Factura" | "";
  ref: string;
  qty: number;
  read: boolean;
  replies: string[];
  applied: boolean;
};
export type Task = {
  id: string;
  label: string;
  role: Role;
  target: string;
  date: string;
  done: boolean;
};
export type Issue = {
  id: string;
  title: string;
  client: string;
  target: string;
  role: Role;
  date: string;
  status: "Abierta" | "En revisión" | "Resuelta";
  note: string;
  resolution: string;
};
export type Event = {
  id: string;
  title: string;
  target: string;
  actor: string;
  date: string;
  area: Role;
};
export type State = {
  version: 1;
  role: Role;
  threshold: number;
  thresholds: Partial<Record<OrderKind, number>>;
  clientThresholds: Record<string, number>;
  protocols: Record<string, { required: boolean; sample: number; checks: string[] }>;
  stock: Record<string, number>;
  orders: Order[];
  wallets: Wallet[];
  prospects: Prospect[];
  batches: Batch[];
  purchases: Purchase[];
  receipts: Receipt[];
  picks: Picking[];
  shipments: Shipment[];
  invoices: Invoice[];
  movements: Movement[];
  messages: Message[];
  tasks: Task[];
  issues: Issue[];
  events: Event[];
};

const moneyFormat = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
});
const numberFormat = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });
export const money = (value: number) => moneyFormat.format(value);
export const number = (value: number) => numberFormat.format(value);
export const rounded = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export const date = (value: string) =>
  value ? dateFormat.format(new Date(value.length === 10 ? value + "T12:00" : value)) : "—";
export const time = (value: string) =>
  value ? new Date(value).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : "—";
export function day(offset = 0) {
  const value = new Date();
  value.setDate(value.getDate() + offset);
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("-");
}
export const now = () => new Date().toISOString();
export const daysAgo = (value: string) =>
  Math.max(0, Math.round((Date.parse(day()) - Date.parse(value.slice(0, 10))) / 86400000));
export const clientName = (id: string) => clients.find((client) => client.id === id)?.name ?? "—";
export const productName = (id: string) =>
  products.find((product) => product.id === id)?.name ?? materials[id]?.name ?? id;
export const stockKey = (ref: string, size: string, color: string) => [ref, color, size].join("|");
export const stockOf = (state: State, line: Pick<Line, "ref" | "size" | "color">) =>
  state.stock[stockKey(line.ref, line.size, line.color)] ?? 0;
export const orderValue = (order: Order) =>
  rounded(order.lines.reduce((sum, line) => sum + line.qty * line.price, 0));
export const orderUnits = (order: Order) => order.lines.reduce((sum, line) => sum + line.qty, 0);
export const availableUnits = (order: Order) =>
  order.lines.reduce((sum, line) => sum + line.allocated, 0);
export const shippedUnits = (order: Order) =>
  order.lines.reduce((sum, line) => sum + line.shipped, 0);
export const pendingUnits = (order: Order) => orderUnits(order) - shippedUnits(order);
export const orderPercent = (order: Order) =>
  Math.floor((100 * availableUnits(order)) / (pendingUnits(order) || 1));
export const thresholdFor = (state: State, order: Order) =>
  (state.clientThresholds[order.client] ??
    clients.find((client) => client.id === order.client)?.threshold) ||
  state.thresholds[order.kind] ||
  state.threshold;
export const batchQty = (batch: Batch) =>
  Object.values(batch.mix).reduce((sum, qty) => sum + qty, 0);
export const activeOrder = (order: Order) => !order.cancelled && pendingUnits(order) > 0;
export const authorized = (order: Order) =>
  activeOrder(order) &&
  (["send", "group", "lines"].includes(order.decision) ||
    (order.decision === "complete" && orderPercent(order) === 100));
export const invoiceValue = (invoice: Invoice) => rounded(invoice.base * (1 + invoice.vat / 100));
export function orderStatus(order: Order) {
  if (order.cancelled) return "Anulado";
  if (!pendingUnits(order)) return "Expedido";
  if (authorized(order)) return "Autorizado";
  if (shippedUnits(order)) return "Entrega parcial";
  if (order.decision !== "pending") return "En espera";
  return "Por revisar";
}
export function walletStats(state: State, wallet: Wallet) {
  const total = rounded(
    wallet.initial + wallet.adjustments.reduce((sum, row) => sum + row.amount, 0),
  );
  const orders = state.orders.filter((order) => order.wallet === wallet.id);
  const reserved = rounded(orders.reduce((sum, order) => sum + order.reserve, 0));
  const consumed = rounded(
    state.shipments
      .filter((row) => orders.some((order) => order.id === row.order))
      .reduce((sum, row) => sum + row.walletUsed, 0),
  );
  return { total, reserved, consumed, available: rounded(total - reserved - consumed), orders };
}
export function nextId(prefix: string, rows: { id: string }[]) {
  const series = prefix + "-";
  const latest = rows.reduce((id, row) => {
    return row.id.startsWith(series) ? Math.max(id, Number(row.id.slice(series.length)) || 0) : id;
  }, 1000);
  return series + (latest + 1);
}
export function record(
  state: State,
  title: string,
  target: string,
  area: Role = state.role,
  actor = people[state.role],
) {
  state.events.unshift({ id: nextId("EV", state.events), title, target, area, actor, date: now() });
}
