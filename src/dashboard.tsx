import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Factory,
  Inbox,
  Package,
  Plus,
  ReceiptText,
  Truck,
} from "lucide-react";
import { useState } from "react";
import {
  activeOrder,
  clientName,
  date,
  day,
  money,
  orderPercent,
  orderStatus,
  orderValue,
  people,
  roles,
  thresholdFor,
} from "./model";
import { canOpen, recordPath, visibleRecord } from "./navigation";
import { useWorkspace } from "./store";
import { Badge, Empty, Go, Header, NavLink, Panel, Progress, Stat, Timeline } from "./ui";

export function Dashboard() {
  const { state } = useWorkspace();
  const [range, setRange] = useState(30);
  const [focus, setFocus] = useState("");
  const isDirector = state.role === "direccion";
  const open = state.orders.filter(activeOrder);
  const alerts = open.filter(
    (order) => order.decision === "pending" && orderPercent(order) >= thresholdFor(state, order),
  );
  const inProduction = state.batches.filter((item) => item.phase !== "Finalizada");
  const late = inProduction.filter((item) => item.eta < day());
  const due = state.shipments.filter((item) => item.due > 0 && !item.invoice);
  const pendingReceipts = state.receipts.filter((item) => item.status !== "Confirmada");
  const pendingInvoices = state.invoices.filter(
    (item) => item.type === "Proveedor" && item.status !== "Contabilizada",
  );
  const tasks = state.tasks.filter(
    (item) => !item.done && (isDirector || item.role === state.role),
  );
  const relevantEvents = state.events
    .filter((event) => isDirector || event.area === state.role)
    .slice(0, 5);
  const pipeline = [
    {
      label: "Decisión comercial",
      count: alerts.length,
      path: "/pedidos",
      icon: ClipboardCheck,
      tone: "amber",
      sub: "Pedidos al umbral de acoplamiento",
    },
    {
      label: "Fabricación en curso",
      count: inProduction.length,
      path: "/produccion",
      icon: Factory,
      tone: "moss",
      sub: late.length + " con retraso",
    },
    {
      label: "Recepción pendiente",
      count: pendingReceipts.length,
      path: "/compras",
      icon: ArrowDownToLine,
      tone: "blue",
      sub: "Recuento y control de calidad",
    },
    {
      label: "Albaranes por facturar",
      count: due.length,
      path: "/expediciones",
      icon: ReceiptText,
      tone: "violet",
      sub: money(due.reduce((sum, item) => sum + item.due, 0)) + " pendientes",
    },
  ];
  const points = Array.from({ length: 7 }, (_, index) => {
    const width = Math.ceil(range / 7);
    const end = day(-(6 - index) * width);
    const start = day(-(7 - index) * width);
    const entries = state.orders.filter(
      (item) => !item.cancelled && item.date > start && item.date <= end,
    );
    const shipped = state.shipments.filter((item) => item.date > start && item.date <= end);
    return {
      day: end,
      orders: entries.reduce((sum, row) => sum + orderValue(row), 0),
      shipped: shipped.reduce((sum, row) => sum + row.amount, 0),
    };
  });
  const peak = Math.max(1000, ...points.flatMap((item) => [item.orders, item.shipped]));
  const focusPoint = points.find((item) => item.day === focus);
  const showSales = isDirector || state.role === "comercial" || state.role === "administracion";
  const localToday = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
  const context = isDirector
    ? "Estado de la operación, prioridades y actividad por departamento."
    : "Pendientes y actividad reciente de " + roles[state.role].toLowerCase() + ".";
  return (
    <>
      <Header
        title="Resumen operativo"
        description={context}
        actions={
          <>
            <span className="date-control">
              <CalendarDays size={15} />
              <span>{localToday}</span>
            </span>
            {canOpen(state.role, "pedidos") &&
              ["direccion", "comercial", "administracion"].includes(state.role) && (
                <NavLink path="/pedidos/nuevo" className="primary-link">
                  <Plus size={16} /> Nuevo pedido
                </NavLink>
              )}
          </>
        }
      />
      <div className="stats-grid">
        {canOpen(state.role, "pedidos") && (
          <Stat
            label="Pedidos abiertos"
            value={open.length}
            note={
              showSales
                ? money(open.reduce((sum, item) => sum + orderValue(item), 0)) + " en cartera"
                : "Pendientes de servir"
            }
            icon={<Package size={18} />}
            path="/pedidos"
          />
        )}
        {canOpen(state.role, "produccion") && (
          <Stat
            label="Órdenes en producción"
            value={inProduction.length}
            note={
              <>
                <i className="mini-dot amber" />
                {late.length} con retraso
              </>
            }
            icon={<Factory size={18} />}
            tone="blue"
            path="/produccion"
          />
        )}
        {canOpen(state.role, "expediciones") && (
          <Stat
            label="Albaranes pendientes"
            value={due.length}
            note={
              showSales
                ? money(due.reduce((sum, item) => sum + item.due, 0)) + " por facturar"
                : "Pendientes de facturar"
            }
            icon={<Truck size={18} />}
            tone="amber"
            path="/expediciones"
          />
        )}
        {state.role === "almacen" && (
          <Stat
            label="Recepciones abiertas"
            value={pendingReceipts.length}
            note="Recuento y calidad"
            icon={<ArrowDownToLine size={18} />}
            tone="blue"
            path="/compras"
          />
        )}
        {state.role === "administracion" && (
          <Stat
            label="Facturas de proveedor"
            value={pendingInvoices.length}
            note="Pendientes de contabilizar"
            icon={<ReceiptText size={18} />}
            tone="blue"
            path="/administracion"
          />
        )}
        <Stat
          label="Tareas pendientes"
          value={tasks.length}
          note="En la bandeja de trabajo"
          icon={<Inbox size={18} />}
          tone="violet"
          path="/bandeja/tareas"
        />
      </div>
      <div className="dashboard-grid">
        {showSales ? (
          <Panel
            title="Flujo de pedidos"
            description="Valor de pedidos registrados y mercancía expedida."
            className="chart-panel"
            action={
              <select
                className="filter"
                aria-label="Periodo"
                value={range}
                onChange={(event) => {
                  setRange(Number(event.target.value));
                  setFocus("");
                }}
              >
                <option value={30}>Últimos 30 días</option>
                <option value={14}>Últimos 14 días</option>
                <option value={60}>Últimos 60 días</option>
              </select>
            }
          >
            <div className="chart-summary">
              <strong>{money(points.reduce((sum, item) => sum + item.orders, 0))}</strong>
              <span>en pedidos del periodo</span>
            </div>
            <div className="chart" aria-label="Importes por periodo">
              <div className="chart-axis" aria-hidden="true">
                {[1, 0.75, 0.5, 0.25, 0].map((mark) => (
                  <span key={mark}>{Math.round((peak * mark) / 1000)}k</span>
                ))}
              </div>
              <div className="chart-main">
                <div className="chart-lines" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((mark) => (
                    <div key={mark} />
                  ))}
                </div>
                <div className="chart-bars">
                  {points.map((point) => (
                    <button
                      key={point.day}
                      type="button"
                      className="chart-point"
                      onClick={() => setFocus(point.day === focus ? "" : point.day)}
                      aria-pressed={point.day === focus}
                      aria-label={
                        date(point.day) +
                        ", pedidos " +
                        money(point.orders) +
                        ", expedido " +
                        money(point.shipped)
                      }
                    >
                      <span className="bar-pair">
                        <i style={{ height: Math.max(2, (point.orders / peak) * 100) + "%" }} />
                        <i style={{ height: Math.max(2, (point.shipped / peak) * 100) + "%" }} />
                      </span>
                      <small>{date(point.day)}</small>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="chart-legend">
              {focusPoint ? (
                <span>
                  {date(focusPoint.day)} · {money(focusPoint.orders)} pedidos ·{" "}
                  {money(focusPoint.shipped)} expedido
                </span>
              ) : (
                <>
                  <span>
                    <i />
                    Pedidos
                  </span>
                  <span>
                    <i />
                    Expedido
                  </span>
                </>
              )}
            </div>
          </Panel>
        ) : (
          <Panel
            title={"Bandeja de " + roles[state.role].toLowerCase()}
            description={"Trabajo asignado a " + people[state.role] + "."}
            action={<Go path="/bandeja/tareas" label="Ver tareas" />}
          >
            {tasks.length ? (
              <div className="priority-list">
                {tasks.map((item) => (
                  <NavLink
                    key={item.id}
                    path={
                      visibleRecord(state, item.target)
                        ? recordPath(item.target)
                        : recordPath(item.id)
                    }
                    className="priority-row"
                  >
                    <span className="metric-icon moss">
                      <ClipboardCheck size={17} />
                    </span>
                    <span>
                      <strong>{item.label}</strong>
                      <small>
                        {item.target} · {date(item.date)}
                      </small>
                    </span>
                    <ArrowRight size={15} />
                  </NavLink>
                ))}
              </div>
            ) : (
              <Empty title="Todo al día" description="No tienes tareas pendientes asignadas." />
            )}
          </Panel>
        )}
        <Panel
          title="Requiere atención"
          description="Acciones pendientes por departamento."
          className="priority-panel"
        >
          <div className="priority-list">
            {pipeline
              .filter((item) => canOpen(state.role, item.path.slice(1)))
              .map((item) => (
                <NavLink key={item.label} path={item.path} className="priority-row">
                  <span className={"metric-icon " + item.tone}>
                    <item.icon size={17} />
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.sub}</small>
                  </span>
                  <b>{item.count}</b>
                  <ArrowRight size={14} />
                </NavLink>
              ))}
          </div>
          <div className="priority-footer">
            <NavLink path="/bandeja/tareas">
              <Activity size={15} /> Abrir bandeja de trabajo <ArrowRight size={14} />
            </NavLink>
          </div>
        </Panel>
      </div>
      <div className="dashboard-grid bottom-grid">
        {canOpen(state.role, "pedidos") ? (
          <Panel
            title="Pedidos en seguimiento"
            description="Pedidos recientes con mercancía pendiente de servir."
            action={<Go path="/pedidos" label="Ver pedidos" />}
          >
            <div className="order-preview">
              <div className="preview-head">
                <span>Pedido / Cliente</span>
                <span>Acoplamiento</span>
                <span>Estado</span>
                <span />
              </div>
              {open.slice(0, 4).map((item) => (
                <NavLink key={item.id} path={recordPath(item.id)} className="preview-row">
                  <span>
                    <strong>{item.id}</strong>
                    <small>{clientName(item.client)}</small>
                  </span>
                  <Progress value={orderPercent(item)} threshold={thresholdFor(state, item)} />
                  <Badge>{orderStatus(item)}</Badge>
                  <ArrowRight size={15} />
                </NavLink>
              ))}
            </div>
          </Panel>
        ) : (
          <Panel title="Órdenes en curso" action={<Go path="/produccion" label="Ver planner" />}>
            <div className="priority-list">
              {inProduction.map((item) => (
                <NavLink path={recordPath(item.id)} key={item.id} className="priority-row">
                  <span className="metric-icon blue">
                    <Factory size={16} />
                  </span>
                  <span>
                    <strong>{item.id}</strong>
                    <small>{item.phase}</small>
                  </span>
                  <span>{date(item.eta)}</span>
                  <ArrowRight size={15} />
                </NavLink>
              ))}
            </div>
          </Panel>
        )}
        <Panel
          title="Actividad reciente"
          action={<Go path="/bandeja/actividad" label="Ver historial" />}
        >
          <Timeline
            events={relevantEvents}
            paths={(id) => (visibleRecord(state, id) ? recordPath(id) : "/bandeja/actividad")}
          />
        </Panel>
      </div>
    </>
  );
}
