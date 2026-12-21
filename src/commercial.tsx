import {
  ArrowDownToLine,
  Building2,
  CircleCheck,
  ClipboardList,
  Package,
  Plus,
  WalletCards,
} from "lucide-react";
import { useState } from "react";
import {
  activeOrder,
  authorized,
  availableUnits,
  billing,
  clientName,
  clients,
  date,
  day,
  daysAgo,
  decisions,
  invoiceValue,
  money,
  nextId,
  orderKinds,
  orderPercent,
  orderStatus,
  orderUnits,
  orderValue,
  pendingUnits,
  productName,
  products,
  record,
  shippedUnits,
  sizes,
  stockOf,
  thresholdFor,
  walletStats,
  type Billing,
  type Decision,
  type Line,
  type Order,
  type OrderKind,
  type Prospect,
  type Wallet,
} from "./model";
import { canAct, canOpen, recordPath } from "./navigation";
import { newLine } from "./seed";
import { useWorkspace } from "./store";
import {
  allOption,
  Badge,
  Button,
  Callout,
  Check,
  download,
  Empty,
  Field,
  Filter,
  Form,
  Go,
  Grid,
  Header,
  matches,
  Meta,
  Modal,
  NavLink,
  num,
  Panel,
  Progress,
  RowLink,
  SearchBox,
  Stat,
  str,
  Tabs,
  Timeline,
  useFilters,
  useGo,
} from "./ui";
import {
  addIssue,
  allocate,
  cancelOrder,
  hasOpenPicking,
  releasePick,
  requireThat,
  saveDecision,
} from "./workflows";

const clientOptions = clients.map((item) => ({ value: item.id, label: item.name }));
const productOptions = products.map((item) => ({
  value: item.id,
  label: item.id + " · " + item.name,
}));
const enumOptions = (items: Record<string, string>) =>
  Object.entries(items).map(([value, label]) => ({ value, label }));
const ordersBack = { path: "/pedidos", label: "Pedidos" };

export function Commercial({ section, id = "" }: { section: string; id?: string }) {
  const { state } = useWorkspace();
  if (section === "clientes") return id ? <ClientDetail id={id} /> : <Clients />;
  if (section === "bolsas") return id ? <WalletDetail id={id} /> : <Wallets />;
  if (id === "nuevo" && canAct(state.role, "comercial", "administracion")) return <NewOrder />;
  const prospect = state.prospects.find((item) => item.id === id);
  if (prospect && canAct(state.role, "comercial", "administracion"))
    return <NewOrder prospect={prospect} />;
  const order = state.orders.find((item) => item.id === id);
  return id ? (
    order ? (
      <OrderDetail key={id} order={order} />
    ) : (
      <Empty title="Pedido no encontrado" action={<Go path="/pedidos" label="Ver pedidos" />} />
    )
  ) : (
    <Orders />
  );
}

function Orders() {
  const { state } = useWorkspace();
  const filter = useFilters();
  const view = filter.view ?? "open";
  const canCreate = canAct(state.role, "comercial", "administracion");
  const open = state.orders.filter(activeOrder);
  const attention = open.filter(
    (item) => item.decision === "pending" && orderPercent(item) >= thresholdFor(state, item),
  );
  const records = (
    view === "open"
      ? open
      : view === "attention"
        ? attention
        : view === "closed"
          ? state.orders.filter((item) => !activeOrder(item))
          : state.orders
  ).filter(
    (item) =>
      matches(
        filter.q,
        item.id,
        clientName(item.client),
        item.seller,
        ...item.lines.map((line) => line.ref + " " + productName(line.ref)),
      ) &&
      (!filter.status || orderStatus(item) === filter.status),
  );
  const prospects = state.prospects.filter((item) =>
    matches(filter.q, item.id, clientName(item.client), productName(item.ref)),
  );
  return (
    <>
      <Header
        title="Pedidos"
        description="Disponibilidad, autorizaciones y seguimiento de entregas."
        actions={
          canCreate && (
            <NavLink path="/pedidos/nuevo" className="primary-link">
              <Plus size={16} /> Nuevo pedido
            </NavLink>
          )
        }
      />
      <Panel>
        <Tabs
          value={view}
          onChange={(value) => filter.set("view", value)}
          items={[
            { id: "open", label: "Abiertos", count: open.length },
            { id: "attention", label: "Por autorizar", count: attention.length },
            { id: "clients", label: "Por cliente" },
            ...(canCreate
              ? [
                  {
                    id: "prospects",
                    label: "Presupuestos y prepedidos",
                    count: state.prospects.filter((item) => !item.order).length,
                  },
                ]
              : []),
            { id: "closed", label: "Cerrados", count: state.orders.length - open.length },
          ]}
        />
        {view === "prospects" && canCreate ? (
          <Grid
            rows={prospects}
            label="Presupuestos y prepedidos"
            toolbar={
              <SearchBox
                value={filter.q ?? ""}
                onChange={(value) => filter.set("q", value)}
                placeholder="Buscar solicitudes…"
              />
            }
            columns={[
              {
                id: "id",
                label: "Referencia",
                cell: (item) => (
                  <RowLink
                    path={recordPath(item.order || item.id)}
                    title={item.id}
                    sub={clientName(item.client)}
                  />
                ),
              },
              { id: "kind", label: "Origen", cell: (item) => item.kind },
              { id: "ref", label: "Artículo", cell: (item) => productName(item.ref) },
              { id: "qty", label: "Unidades", cell: (item) => item.qty, num: true },
              { id: "date", label: "Fecha", cell: (item) => date(item.date) },
              {
                id: "status",
                label: "Estado",
                cell: (item) => <Badge>{item.order ? "Convertido" : "Pendiente"}</Badge>,
              },
            ]}
          />
        ) : view === "clients" ? (
          <div className="customer-groups">
            {clients
              .filter((client) =>
                records.some((item) => item.client === client.id && activeOrder(item)),
              )
              .map((client) => (
                <section key={client.id}>
                  <div className="panel-heading">
                    <h2>
                      <span className={"avatar " + client.color}>{client.initials}</span>{" "}
                      {client.name}
                    </h2>
                    {canOpen(state.role, "clientes") && (
                      <Go path={"/clientes/" + client.id} label="Ficha de cliente" />
                    )}
                  </div>
                  <OrderGrid
                    rows={records.filter((item) => item.client === client.id && activeOrder(item))}
                  />
                </section>
              ))}
            {!records.some(activeOrder) && <Empty />}
          </div>
        ) : (
          <OrderGrid rows={records} controls configurable />
        )}
      </Panel>
    </>
  );
}

function OrderGrid({
  rows,
  controls,
  configurable,
}: {
  rows: Order[];
  controls?: boolean;
  configurable?: boolean;
}) {
  const { state } = useWorkspace();
  const filter = useFilters();
  const finance = state.role !== "almacen";
  return (
    <Grid
      rows={rows}
      label="Pedidos de clientes"
      configurable={configurable}
      toolbar={
        controls && (
          <>
            <SearchBox
              value={filter.q ?? ""}
              onChange={(value) => filter.set("q", value)}
              placeholder="Buscar pedido, cliente o referencia…"
            />
            <Filter
              value={filter.status ?? ""}
              onChange={(value) => filter.set("status", value)}
              options={[
                allOption(),
                "Por revisar",
                "Autorizado",
                "En espera",
                "Entrega parcial",
                "Expedido",
                "Anulado",
              ]}
            />
            {finance && (
              <Button
                variant="outline"
                size="sm"
                className="toolbar-end"
                onPress={() =>
                  download(
                    "pedidos.csv",
                    [
                      "Pedido;Cliente;Estado;Acoplamiento;Importe",
                      ...rows.map((item) =>
                        [
                          item.id,
                          clientName(item.client),
                          orderStatus(item),
                          orderPercent(item),
                          orderValue(item),
                        ].join(";"),
                      ),
                    ].join("\n"),
                  )
                }
              >
                <ArrowDownToLine size={15} /> Exportar
              </Button>
            )}
          </>
        )
      }
      columns={[
        {
          id: "id",
          label: "Pedido",
          sort: (item) => item.id,
          cell: (item) => (
            <RowLink path={recordPath(item.id)} title={item.id} sub={date(item.date)} />
          ),
        },
        {
          id: "client",
          label: "Cliente",
          sort: (item) => clientName(item.client),
          cell: (item) => <strong className="regular">{clientName(item.client)}</strong>,
        },
        {
          id: "availability",
          label: "Acoplamiento",
          sort: orderPercent,
          cell: (item) => (
            <Progress value={orderPercent(item)} threshold={thresholdFor(state, item)} />
          ),
        },
        { id: "status", label: "Estado", cell: (item) => <Badge>{orderStatus(item)}</Badge> },
        {
          id: "eta",
          label: "Disponibilidad",
          optional: true,
          cell: (item) =>
            date(
              item.lines
                .filter((line) => line.qty > line.shipped + line.allocated)
                .map((line) => line.eta)
                .sort()
                .at(-1) ?? "",
            ),
        },
        {
          id: "office",
          label: "Oficina",
          optional: true,
          cell: (item) => (
            <span className="ref">
              {item.office} / {item.seller}
            </span>
          ),
        },
        ...(finance
          ? [
              {
                id: "amount",
                label: "Importe",
                num: true,
                optional: true,
                sort: orderValue,
                cell: (item: Order) => money(orderValue(item)),
              },
            ]
          : []),
      ]}
    />
  );
}

export function NewOrder({
  prospect,
  initialClient,
  initialRef,
  initialQty,
  initialKind,
  source,
  onCreated,
}: {
  prospect?: Prospect;
  initialClient?: string;
  initialRef?: string;
  initialQty?: number;
  initialKind?: OrderKind;
  source?: string;
  onCreated?: (id: string) => void;
}) {
  const { state, update } = useWorkspace();
  const go = useGo();
  const [lines, setLines] = useState<Line[]>(() => [
    newLine(
      prospect?.ref || initialRef || products[0].id,
      "M",
      prospect?.qty || initialQty || 40,
      day(7),
    ),
  ]);
  const [kind, setKind] = useState<OrderKind>(initialKind ?? "Nueva venta");
  const [client, setClient] = useState(prospect?.client || initialClient || clients[0].id);
  const suggestedOffice = kind === "Nueva venta" ? "01" : "03";
  const total = lines.reduce((sum, line) => sum + line.qty * line.price, 0);
  function setLine(id: string, field: "ref" | "size" | "qty" | "eta", value: string) {
    setLines((previous) =>
      previous.map((line) =>
        line.id !== id
          ? line
          : field === "ref"
            ? newLine(value, line.size, line.qty, line.eta, 0, 0, line.id)
            : { ...line, [field]: field === "qty" ? Number(value) : value },
      ),
    );
  }
  function create(form: FormData) {
    let id = "";
    const saved = update("Pedido registrado", (draft) => {
      requireThat(
        lines.length &&
          lines.every((line) => Number.isInteger(line.qty) && line.qty > 0 && line.eta),
        "Revisa cantidades y fechas de las líneas.",
      );
      requireThat(
        !prospect || !draft.prospects.find((item) => item.id === prospect.id)?.order,
        "Esta solicitud ya se convirtió en pedido.",
      );
      const message = draft.messages.find((item) => item.id === source);
      requireThat(!message?.applied, "La solicitud ya tiene un pedido asociado.");
      id = nextId("PV", draft.orders);
      const office = str(form, "office");
      const candidate: Order = {
        id,
        client,
        date: day(),
        office,
        seller: office === "01" ? "CM-014" : "CM-027",
        kind,
        priority: Boolean(form.get("priority")),
        lines,
        decision: "pending",
        bill: kind === "Prefacturado" || kind === "Reposición" ? "paid" : "shipped",
        review: "",
        note: str(form, "note"),
        wallet: "",
        reserve: 0,
        group: "",
        selection: {},
      };
      draft.orders.unshift(candidate);
      if (prospect) draft.prospects.find((item) => item.id === prospect.id)!.order = id;
      if (message) {
        message.link = id;
        message.applied = true;
        message.read = true;
      }
      record(draft, "Pedido confirmado · oficina " + candidate.office, id, "comercial");
      if (form.get("allocate")) allocate(draft, candidate);
    });
    if (saved) {
      if (onCreated) onCreated(id);
      void go(recordPath(id));
    }
  }
  return (
    <>
      <Header
        title={prospect ? "Convertir " + prospect.id : "Nuevo pedido"}
        description={
          source
            ? "Revisa la propuesta antes de confirmar el pedido."
            : "Registra el pedido y revisa la disponibilidad de cada variante."
        }
        back={ordersBack}
      />
      {prospect?.order ? (
        <Panel>
          <Empty
            title="Solicitud convertida"
            description="El pedido ya está registrado."
            action={<Go path={recordPath(prospect.order)} label={prospect.order} />}
          />
        </Panel>
      ) : (
        <div className="detail-grid">
          <Panel title="Datos del pedido">
            <div className="panel-body">
              <Form submit="Confirmar pedido" onSubmit={create}>
                <div className="fields">
                  <Field
                    label="Cliente"
                    name="client"
                    value={client}
                    options={clientOptions}
                    onChange={setClient}
                  />
                  <Field
                    label="Tipo de pedido"
                    name="kind"
                    options={[...orderKinds]}
                    value={kind}
                    onChange={(value) => setKind(value as OrderKind)}
                  />
                  <Field
                    key={suggestedOffice}
                    label="Oficina comercial"
                    name="office"
                    options={[
                      { value: "01", label: "01 · Venta directa / CM-014" },
                      { value: "03", label: "03 · Reposición / CM-027" },
                    ]}
                    value={suggestedOffice}
                  />
                </div>
                <div className="line-form-title">
                  <h3>Líneas de pedido</h3>
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onPress={() =>
                      setLines((previous) => [
                        ...previous,
                        newLine(products[1].id, "M", 20, day(7), 0, 0, nextId("L", previous)),
                      ])
                    }
                  >
                    <Plus size={15} /> Añadir línea
                  </Button>
                </div>
                {lines.map((line) => (
                  <div key={line.id} className="line-form">
                    <Field
                      label="Artículo"
                      name={"ref-" + line.id}
                      options={productOptions}
                      value={line.ref}
                      onChange={(value) => setLine(line.id, "ref", value)}
                    />
                    <Field
                      label="Talla"
                      name={"size-" + line.id}
                      options={sizes}
                      value={line.size}
                      onChange={(value) => setLine(line.id, "size", value)}
                    />
                    <Field
                      label="Unidades"
                      type="number"
                      min={1}
                      required
                      name={"qty-" + line.id}
                      value={line.qty}
                      onChange={(value) => setLine(line.id, "qty", value)}
                    />
                    <Field
                      label="Previsión"
                      name={"eta-" + line.id}
                      type="date"
                      value={line.eta}
                      required
                      onChange={(value) => setLine(line.id, "eta", value)}
                    />
                    {lines.length > 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        type="button"
                        onPress={() =>
                          setLines((previous) => previous.filter((item) => item.id !== line.id))
                        }
                      >
                        Quitar
                      </Button>
                    )}
                  </div>
                ))}
                <Field label="Observaciones" name="note" type="textarea" />
                <div className="check-list">
                  <Check
                    label="Acoplar existencias disponibles al confirmar"
                    name="allocate"
                    checked
                  />
                  <Check label="Prioridad alta" name="priority" />
                </div>
              </Form>
            </div>
          </Panel>
          <Panel title="Resumen del pedido">
            <Meta
              items={[
                ["Cliente", clientName(client)],
                ["Unidades", lines.reduce((sum, row) => sum + row.qty, 0)],
                [
                  "Disponibilidad inmediata",
                  lines.reduce((sum, line, index) => {
                    const remaining =
                      stockOf(state, line) -
                      lines
                        .slice(0, index)
                        .filter(
                          (row) =>
                            row.ref === line.ref &&
                            row.size === line.size &&
                            row.color === line.color,
                        )
                        .reduce((sum, row) => sum + row.qty, 0);
                    return sum + Math.min(Math.max(0, remaining), line.qty);
                  }, 0) + " ud",
                ],
                ["Base imponible", money(total)],
                ["Total con IVA", money(total * 1.21)],
              ]}
            />
          </Panel>
        </div>
      )}
    </>
  );
}

function OrderDetail({ order }: { order: Order }) {
  const { state, update } = useWorkspace();
  const go = useGo();
  const filters = useFilters();
  const [dialog, setDialog] = useState("");
  const view = filters.view || "lines";
  const status = orderStatus(order);
  const finance = state.role !== "almacen";
  const related = state.orders.filter(
    (item) => item.client === order.client && item.id !== order.id && activeOrder(item),
  );
  const shipments = state.shipments.filter((item) => item.order === order.id);
  const active = activeOrder(order);
  const hasPicking = hasOpenPicking(state, order.id);
  const sales = canAct(state.role, "comercial");
  const warehouse = canAct(state.role, "almacen");
  const locked = shipments.length > 0;
  const orderPath = (draft: typeof state) => draft.orders.find((row) => row.id === order.id)!;
  function submit(msg: string, change: (draft: typeof state, item: Order) => void) {
    if (update(msg, (draft) => change(draft, orderPath(draft)))) setDialog("");
  }
  function pick() {
    let id = "";
    if (
      update("Picking liberado para almacén", (draft) => {
        id = releasePick(draft, orderPath(draft));
      })
    )
      void go(recordPath(id));
  }
  return (
    <>
      <Header
        title={order.id}
        description={clientName(order.client) + " · " + order.kind + " · " + date(order.date)}
        badge={<Badge>{status}</Badge>}
        back={ordersBack}
        actions={
          <>
            {active && warehouse && (
              <Button variant="outline" onPress={() => setDialog("allocate")}>
                Acoplar stock
              </Button>
            )}
            {active && warehouse && authorized(order) && !hasPicking && (
              <Button onPress={pick}>
                <Package size={16} /> Liberar picking
              </Button>
            )}
            {active && sales && !hasPicking && (
              <Button onPress={() => setDialog("decision")}>
                <CircleCheck size={16} /> Decisión comercial
              </Button>
            )}
          </>
        }
      />
      <div className="stats-grid compact-stats">
        <Stat
          label="Acoplamiento"
          value={orderPercent(order) + "%"}
          note={availableUnits(order) + " de " + pendingUnits(order) + " ud pendientes"}
          icon={<Package size={17} />}
        />
        {finance && (
          <Stat
            label="Importe del pedido"
            value={money(orderValue(order))}
            note={
              money(order.lines.reduce((sum, row) => sum + row.allocated * row.price, 0)) +
              " acoplados"
            }
            icon={<WalletCards size={17} />}
            tone="blue"
          />
        )}
        <Stat
          label="Expedido"
          value={shippedUnits(order) + " ud"}
          note={"de " + orderUnits(order) + " solicitadas"}
          icon={<ClipboardList size={17} />}
          tone="amber"
        />
        {finance && (
          <Stat
            label="Pendiente de facturar"
            value={money(shipments.reduce((sum, item) => sum + (item.invoice ? 0 : item.due), 0))}
            note={billing[order.bill]}
            icon={<Building2 size={17} />}
            tone="violet"
          />
        )}
      </div>
      <div className="detail-grid">
        <Panel>
          <Tabs
            value={view}
            onChange={(value) => filters.set("view", value)}
            items={[
              { id: "lines", label: "Líneas", count: order.lines.length },
              { id: "ops", label: "Expedición y trazabilidad", count: shipments.length },
              { id: "history", label: "Actividad" },
            ]}
          />
          {view === "history" ? (
            <Timeline events={state.events.filter((event) => event.target === order.id)} />
          ) : view === "ops" ? (
            <div className="record-list">
              {[
                ...state.picks
                  .filter((item) => item.items.some((row) => row.order === order.id))
                  .filter(() => canOpen(state.role, "almacen"))
                  .map((item) => ({
                    id: item.id,
                    title: item.status,
                    sub: item.station || "Picking",
                  })),
                ...shipments.map((item) => ({
                  id: item.id,
                  title: "Albarán de salida",
                  sub: date(item.date) + (item.invoice ? " · " + item.invoice : ""),
                })),
              ].map((item) => (
                <RowLink
                  key={item.id}
                  path={recordPath(item.id)}
                  title={item.id + " · " + item.title}
                  sub={item.sub}
                />
              ))}
              {!shipments.length && !hasPicking && (
                <Empty
                  title="Sin expediciones"
                  description="El picking se libera al autorizar mercancía disponible."
                />
              )}
              {canAct(state.role, "comercial", "almacen", "administracion") && (
                <Button variant="outline" onPress={() => setDialog("issue")}>
                  Registrar reclamación
                </Button>
              )}
            </div>
          ) : (
            <Grid
              label="Líneas del pedido"
              rows={order.lines}
              columns={[
                {
                  id: "ref",
                  label: "Artículo",
                  cell: (row) => (
                    <span className="cell-stack">
                      <strong>{productName(row.ref)}</strong>
                      <small>
                        {row.ref} · {row.color} · {row.size}
                      </small>
                    </span>
                  ),
                },
                { id: "qty", label: "Pedido", num: true, cell: (row) => row.qty },
                { id: "allocated", label: "Acoplado", num: true, cell: (row) => row.allocated },
                {
                  id: "missing",
                  label: "Por acoplar",
                  num: true,
                  cell: (row) => row.qty - row.allocated - row.shipped,
                },
                { id: "shipped", label: "Enviado", num: true, cell: (row) => row.shipped },
                {
                  id: "eta",
                  label: "Previsión",
                  cell: (row) => (row.qty > row.shipped + row.allocated ? date(row.eta) : "—"),
                },
              ]}
            />
          )}
        </Panel>
        <div className="stack">
          <Panel
            title="Decisión y circuito"
            action={
              active &&
              sales &&
              !locked &&
              !hasPicking && (
                <Button size="sm" variant="outline" onPress={() => setDialog("circuit")}>
                  Editar circuito
                </Button>
              )
            }
          >
            <Meta
              items={[
                ["Expedición", decisions[order.decision]],
                ...(finance ? [["Facturación", billing[order.bill]] as [string, string]] : []),
                [
                  "Oficina comercial",
                  order.office +
                    " · " +
                    (order.office === "01" ? "Venta directa" : "Circuito alternativo"),
                ],
                ["Comercial", order.seller + " · Lucía Torres"],
                ["Revisar el", date(order.review)],
                ...(order.wallet && finance
                  ? [
                      [
                        "Bolsa",
                        <NavLink path={recordPath(order.wallet)}>
                          {order.wallet} · {money(order.reserve)} reservados
                        </NavLink>,
                      ] as [string, React.ReactNode],
                    ]
                  : []),
                ...(order.note ? [["Observaciones", order.note] as [string, string]] : []),
              ]}
            />
            {active && sales && !locked && !hasPicking && (
              <div className="panel-actions">
                <Button size="sm" variant="ghost" onPress={() => setDialog("cancel")}>
                  Anular pedido
                </Button>
              </div>
            )}
          </Panel>
          <Panel
            title="Otros pedidos abiertos"
            action={
              canOpen(state.role, "clientes") && (
                <Go path={"/clientes/" + order.client} label="Ver cliente" />
              )
            }
          >
            <div className="record-list">
              {related.length ? (
                related.map((item) => (
                  <RowLink
                    key={item.id}
                    path={recordPath(item.id)}
                    title={item.id}
                    sub={orderPercent(item) + "% acoplado · " + orderStatus(item)}
                  />
                ))
              ) : (
                <p className="muted">Sin otros pedidos abiertos.</p>
              )}
            </div>
          </Panel>
        </div>
      </div>
      {dialog === "decision" && (
        <DecisionDialog order={order} related={related} onClose={() => setDialog("")} />
      )}
      <Modal
        title="Acoplar existencias"
        description="Las unidades acopladas quedan reservadas para este pedido."
        open={dialog === "allocate"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Confirmar acoplamiento"
          cancel={() => setDialog("")}
          onSubmit={(form) =>
            submit("Acoplamiento actualizado", (draft, item) => {
              const allocated = allocate(
                draft,
                item,
                Object.fromEntries(item.lines.map((line) => [line.id, num(form, line.id)])),
              );
              requireThat(allocated, "No hay unidades para acoplar.");
            })
          }
        >
          {order.lines.map((line) => {
            const max = Math.min(stockOf(state, line), line.qty - line.allocated - line.shipped);
            return (
              <Field
                key={line.id}
                label={productName(line.ref) + " · " + line.size}
                name={line.id}
                type="number"
                value={max}
                min={0}
                max={max}
                help={max + " unidades disponibles para acoplar"}
              />
            );
          })}
        </Form>
      </Modal>
      <Modal
        title="Oficina y código comercial"
        description="El circuito quedará registrado en el historial del pedido."
        open={dialog === "circuit"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Guardar circuito"
          onSubmit={(form) =>
            submit("Circuito comercial actualizado", (draft, item) => {
              requireThat(
                !draft.shipments.some((row) => row.order === item.id) &&
                  !hasOpenPicking(draft, item.id),
                "Ya hay documentos vinculados a este pedido.",
              );
              item.office = str(form, "office");
              item.seller = str(form, "seller");
              item.kind = str(form, "kind") as OrderKind;
              record(draft, "Circuito actualizado · " + item.office + " / " + item.seller, item.id);
            })
          }
        >
          <Field label="Oficina" name="office" options={["01", "03"]} value={order.office} />
          <Field
            label="Código comercial"
            name="seller"
            options={["CM-014", "CM-027"]}
            value={order.seller}
          />
          <Field label="Tipo" name="kind" options={[...orderKinds]} value={order.kind} />
        </Form>
      </Modal>
      <Modal
        title={"Anular " + order.id}
        description="Se liberarán las unidades acopladas y la reserva de bolsa."
        open={dialog === "cancel"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Anular pedido"
          cancel={() => setDialog("")}
          onSubmit={() => submit("Pedido anulado", cancelOrder)}
        />
      </Modal>
      <Modal title="Registrar reclamación" open={dialog === "issue"} onClose={() => setDialog("")}>
        <Form
          submit="Crear incidencia"
          onSubmit={(form) =>
            submit("Reclamación registrada", (draft) => {
              addIssue(
                draft,
                str(form, "title"),
                order.client,
                order.id,
                "almacen",
                str(form, "note"),
              );
            })
          }
        >
          <Field label="Asunto" name="title" required />
          <Field label="Descripción" name="note" type="textarea" required />
        </Form>
      </Modal>
    </>
  );
}

function DecisionDialog({
  order,
  related,
  onClose,
}: {
  order: Order;
  related: Order[];
  onClose: () => void;
}) {
  const { state, update } = useWorkspace();
  const [decision, setDecision] = useState(order.decision);
  const [bill, setBill] = useState(order.bill);
  const wallets = state.wallets.filter((item) => item.client === order.client);
  const [selected, setSelected] = useState(order.wallet || wallets[0]?.id || "");
  const wallet = wallets.find((item) => item.id === selected);
  const saldo = wallet
    ? walletStats(state, wallet).available + (order.wallet === wallet.id ? order.reserve : 0)
    : 0;
  const openAmount = order.lines.reduce((sum, row) => sum + (row.qty - row.shipped) * row.price, 0);
  const [reservation, setReservation] = useState(order.reserve || Math.min(saldo, openAmount));
  return (
    <Modal
      title={"Decisión comercial · " + order.id}
      description={availableUnits(order) + " unidades disponibles para preparar."}
      open
      onClose={onClose}
      wide
    >
      <Form
        submit="Guardar decisión"
        cancel={onClose}
        onSubmit={(form) => {
          if (
            update("Decisión trasladada a almacén y administración", (draft) =>
              saveDecision(
                draft,
                draft.orders.find((item) => item.id === order.id)!,
                {
                  decision,
                  bill,
                  note: str(form, "note"),
                  review: str(form, "review"),
                  wallet: selected,
                  reserve: bill === "wallet" ? num(form, "reserve") : 0,
                  group: "",
                  selection: Object.fromEntries(
                    order.lines.map((line) => [line.id, num(form, line.id)]),
                  ),
                },
                form.getAll("group").map(String),
              ),
            )
          )
            onClose();
        }}
      >
        <div className="fields">
          <Field
            label="Autorizar expedición"
            name="decision"
            value={decision}
            options={enumOptions(decisions)}
            onChange={(value) => setDecision(value as Decision)}
          />
          <Field
            label="Tratamiento de facturación"
            name="bill"
            value={bill}
            options={enumOptions(billing)}
            onChange={(value) => setBill(value as Billing)}
          />
        </div>
        {decision === "lines" && (
          <div className="fields">
            {order.lines.map((line) => (
              <Field
                label={productName(line.ref) + " · " + line.size}
                name={line.id}
                value={order.selection[line.id] ?? line.allocated}
                min={0}
                max={line.allocated}
                type="number"
                key={line.id}
              />
            ))}
          </div>
        )}
        {decision === "group" && (
          <div className="check-list">
            {related
              .filter((item) => !hasOpenPicking(state, item.id))
              .map((item) => (
                <Check
                  key={item.id}
                  name="group"
                  value={item.id}
                  checked={item.group === order.id}
                  label={
                    item.id + " · " + availableUnits(item) + " ud acopladas · " + billing[item.bill]
                  }
                />
              ))}
            {!related.length && <Callout>Este cliente no tiene otros pedidos abiertos.</Callout>}
          </div>
        )}
        {bill === "wallet" &&
          (wallet ? (
            <>
              <div className="fields">
                <Field
                  label="Bolsa económica"
                  name="wallet"
                  options={wallets.map((item) => ({ value: item.id, label: item.id }))}
                  value={selected}
                  onChange={(value) => {
                    setSelected(value);
                    const next = wallets.find((item) => item.id === value)!;
                    setReservation(
                      Math.min(
                        openAmount,
                        walletStats(state, next).available +
                          (next.id === order.wallet ? order.reserve : 0),
                      ),
                    );
                  }}
                />
                <Field
                  key={selected}
                  label="Importe a reservar"
                  name="reserve"
                  type="number"
                  min={0}
                  max={Math.min(saldo, openAmount)}
                  step={0.01}
                  value={reservation}
                  onChange={(value) => setReservation(Number(value))}
                  required
                />
              </div>
              <Meta
                items={[
                  ["Saldo para este pedido", money(saldo)],
                  ["Nueva venta fuera de bolsa", money(Math.max(0, openAmount - reservation))],
                ]}
              />
            </>
          ) : (
            <Callout>Este cliente no dispone de una bolsa económica.</Callout>
          ))}
        <Field
          label="Fecha de revisión"
          name="review"
          type="date"
          value={order.review}
          required={decision === "review"}
        />
        <Field label="Observaciones" name="note" type="textarea" value={order.note} />
      </Form>
    </Modal>
  );
}

function Clients() {
  const { state } = useWorkspace();
  const filter = useFilters();
  return (
    <>
      <Header
        title="Clientes"
        description="Pedidos, comunicaciones y posición comercial en una sola ficha."
      />
      <Panel>
        <Grid
          rows={clients.filter((item) => matches(filter.q, item.name, item.city, item.contact))}
          label="Clientes"
          toolbar={
            <SearchBox
              value={filter.q ?? ""}
              onChange={(value) => filter.set("q", value)}
              placeholder="Buscar cliente o contacto…"
            />
          }
          columns={[
            {
              id: "name",
              label: "Cliente",
              sort: (item) => item.name,
              cell: (item) => (
                <div className="identity">
                  <span className={"avatar " + item.color}>{item.initials}</span>
                  <RowLink path={"/clientes/" + item.id} title={item.name} sub={item.city} />
                </div>
              ),
            },
            { id: "contact", label: "Contacto", cell: (item) => item.contact },
            {
              id: "orders",
              label: "Pedidos abiertos",
              num: true,
              cell: (item) =>
                state.orders.filter((row) => row.client === item.id && activeOrder(row)).length,
            },
            {
              id: "value",
              label: "Cartera abierta",
              num: true,
              cell: (item) =>
                money(
                  state.orders
                    .filter((row) => row.client === item.id && activeOrder(row))
                    .reduce((sum, row) => sum + orderValue(row), 0),
                ),
            },
            {
              id: "wallet",
              label: "Saldo en bolsas",
              num: true,
              cell: (item) => {
                const wallets = state.wallets.filter((row) => row.client === item.id);
                return wallets.length
                  ? money(wallets.reduce((sum, row) => sum + walletStats(state, row).available, 0))
                  : "—";
              },
            },
          ]}
        />
      </Panel>
    </>
  );
}

function ClientDetail({ id }: { id: string }) {
  const { state } = useWorkspace();
  const filter = useFilters();
  const client = clients.find((item) => item.id === id);
  if (!client) return <Empty title="Cliente no encontrado" />;
  const orders = state.orders.filter((item) => item.client === id);
  const shipments = state.shipments.filter(
    (item) => item.client === id && !item.invoice && item.due > 0,
  );
  const wallets = state.wallets.filter((item) => item.client === id);
  const messages = state.messages.filter((item) => item.client === id);
  const quotes = state.prospects.filter((item) => item.client === id && !item.order);
  const incidents = state.issues.filter((item) => item.client === id);
  const invoices = state.invoices.filter((item) => item.type === "Cliente" && item.party === id);
  const admin = canOpen(state.role, "administracion");
  const view = filter.view ?? "orders";
  return (
    <>
      <Header
        title={client.name}
        description={client.contact + " · " + client.city}
        back={{ path: "/clientes", label: "Clientes" }}
        actions={
          <NavLink className="primary-link" path={"/pedidos/nuevo/" + id}>
            <Plus size={16} /> Nuevo pedido
          </NavLink>
        }
      />
      <div className="stats-grid">
        <Stat
          label="Pedidos abiertos"
          value={orders.filter(activeOrder).length}
          icon={<Package size={17} />}
        />
        <Stat
          label="Enviado sin facturar"
          value={money(shipments.reduce((sum, item) => sum + item.due, 0))}
          icon={<ClipboardList size={17} />}
          tone="amber"
        />
        <Stat
          label="Saldo disponible"
          value={money(wallets.reduce((sum, item) => sum + walletStats(state, item).available, 0))}
          icon={<WalletCards size={17} />}
          tone="blue"
        />
        <Stat
          label={admin ? "Cobros pendientes" : "Incidencias abiertas"}
          value={
            admin
              ? money(
                  invoices
                    .filter((item) => !item.paid)
                    .reduce((sum, item) => sum + invoiceValue(item), 0),
                )
              : incidents.filter((item) => item.status !== "Resuelta").length
          }
          icon={<Building2 size={17} />}
          tone="violet"
        />
      </div>
      <Panel>
        <Tabs
          value={view}
          onChange={(value) => filter.set("view", value)}
          items={[
            { id: "orders", label: "Pedidos", count: orders.length },
            { id: "sales", label: "Presupuestos y web", count: quotes.length },
            { id: "billing", label: "Facturación y bolsas" },
            { id: "messages", label: "Comunicaciones", count: messages.length },
            { id: "issues", label: "Incidencias", count: incidents.length },
          ]}
        />
        {view === "orders" ? (
          <OrderGrid rows={orders} />
        ) : view === "sales" ? (
          <div className="record-list">
            {quotes.length ? (
              quotes.map((item) => (
                <RowLink
                  key={item.id}
                  path={recordPath(item.id)}
                  title={item.id + " · " + item.kind}
                  sub={item.qty + " ud · " + productName(item.ref)}
                />
              ))
            ) : (
              <Empty title="Sin propuestas abiertas" />
            )}
          </div>
        ) : view === "billing" ? (
          <div className="record-list">
            {wallets.map((item) => (
              <RowLink
                key={item.id}
                path={recordPath(item.id)}
                title={item.id + " · Bolsa económica"}
                sub={money(walletStats(state, item).available) + " disponible"}
              />
            ))}
            {shipments.map((item) => (
              <RowLink
                key={item.id}
                path={recordPath(item.id)}
                title={item.id + " · Pendiente de facturar"}
                sub={money(item.due) + " · " + daysAgo(item.date) + " días desde la salida"}
              />
            ))}
            {admin &&
              invoices.map((item) => (
                <RowLink
                  key={item.id}
                  path={recordPath(item.id)}
                  title={item.id + " · Factura emitida"}
                  sub={
                    money(invoiceValue(item)) +
                    " · " +
                    (item.paid ? "Cobrada" : "Vence " + date(item.due))
                  }
                />
              ))}
            {orders
              .filter(
                (item) => (item.bill === "paid" || item.bill === "wallet") && activeOrder(item),
              )
              .map((item) => (
                <RowLink
                  key={item.id}
                  path={recordPath(item.id)}
                  title={item.id + " · Facturado pendiente de entregar"}
                  sub={pendingUnits(item) + " ud pendientes"}
                />
              ))}
            {!wallets.length && !shipments.length && !invoices.length && (
              <Empty title="Sin documentos financieros" />
            )}
          </div>
        ) : view === "messages" ? (
          <div className="record-list">
            {messages.length ? (
              messages.map((item) => (
                <RowLink
                  key={item.id}
                  path={recordPath(item.id)}
                  title={item.subject}
                  sub={item.channel + " · " + date(item.date)}
                />
              ))
            ) : (
              <Empty title="Sin conversaciones vinculadas" />
            )}
          </div>
        ) : (
          <div className="record-list">
            {incidents.length ? (
              incidents.map((item) => (
                <RowLink
                  key={item.id}
                  path={recordPath(item.id)}
                  title={item.title}
                  sub={item.id + " · " + item.status}
                />
              ))
            ) : (
              <Empty title="Sin incidencias registradas" />
            )}
          </div>
        )}
      </Panel>
    </>
  );
}

function Wallets() {
  const { state, update } = useWorkspace();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Header
        title="Bolsas económicas"
        description="Anticipos facturados, reservas de pedidos y consumos por entrega."
        actions={
          canAct(state.role, "administracion") && (
            <Button onPress={() => setOpen(true)}>
              <Plus size={16} /> Nueva bolsa
            </Button>
          )
        }
      />
      <Panel>
        <Grid
          label="Bolsas económicas"
          rows={state.wallets}
          columns={[
            {
              id: "id",
              label: "Bolsa",
              cell: (item) => (
                <RowLink path={recordPath(item.id)} title={item.id} sub={clientName(item.client)} />
              ),
            },
            { id: "source", label: "Factura de origen", cell: (item) => item.source },
            {
              id: "total",
              label: "Dotación",
              num: true,
              cell: (item) => money(walletStats(state, item).total),
            },
            {
              id: "reserved",
              label: "Reservado",
              num: true,
              cell: (item) => money(walletStats(state, item).reserved),
            },
            {
              id: "used",
              label: "Consumido",
              num: true,
              cell: (item) => money(walletStats(state, item).consumed),
            },
            {
              id: "balance",
              label: "Disponible",
              num: true,
              cell: (item) => <strong>{money(walletStats(state, item).available)}</strong>,
            },
            {
              id: "status",
              label: "Cobro",
              cell: (item) => (
                <Badge tone={item.collected ? "green" : "amber"}>
                  {item.collected ? "Cobrado" : "Pendiente"}
                </Badge>
              ),
            },
          ]}
        />
      </Panel>
      <Modal title="Nueva bolsa económica" open={open} onClose={() => setOpen(false)}>
        <Form
          submit="Crear bolsa"
          onSubmit={(form) => {
            if (
              update("Bolsa creada", (draft) => {
                const id = nextId("BOL", draft.wallets);
                const invoice = draft.invoices.find(
                  (item) =>
                    item.id === str(form, "source") &&
                    item.type === "Cliente" &&
                    item.status === "Emitida",
                );
                requireThat(
                  invoice && !draft.wallets.some((item) => item.source === invoice.id),
                  "Selecciona una factura emitida que no esté vinculada a otra bolsa.",
                );
                const initial = num(form, "amount");
                requireThat(
                  initial > 0 && initial <= invoice.base,
                  "La dotación debe estar dentro de la base de la factura.",
                );
                draft.wallets.unshift({
                  id,
                  client: invoice.party,
                  initial,
                  source: invoice.id,
                  date: day(),
                  office: str(form, "office"),
                  collected: invoice.paid,
                  adjustments: [],
                });
                invoice.docs.push(id);
                record(draft, "Bolsa creada desde factura emitida", id, "administracion");
              })
            )
              setOpen(false);
          }}
        >
          <Field
            label="Factura de origen"
            name="source"
            required
            options={[
              allOption("Seleccionar factura"),
              ...state.invoices
                .filter(
                  (item) =>
                    item.type === "Cliente" &&
                    !state.wallets.some((wallet) => wallet.source === item.id),
                )
                .map((item) => ({
                  value: item.id,
                  label: item.id + " · " + clientName(item.party),
                })),
            ]}
          />
          <Field
            label="Dotación inicial"
            name="amount"
            type="number"
            min={0.01}
            step={0.01}
            required
          />
          <Field label="Oficina" name="office" options={["03", "01"]} />
        </Form>
      </Modal>
    </>
  );
}

function WalletDetail({ id }: { id: string }) {
  const { state, update } = useWorkspace();
  const [open, setOpen] = useState(false);
  const wallet = state.wallets.find((item) => item.id === id);
  if (!wallet) return <Empty title="Bolsa no encontrada" />;
  const stats = walletStats(state, wallet);
  return (
    <>
      <Header
        title={id}
        description={
          clientName(wallet.client) + " · Oficina " + wallet.office + " · " + date(wallet.date)
        }
        back={{ path: "/bolsas", label: "Bolsas económicas" }}
        actions={
          canAct(state.role, "administracion") && (
            <Button onPress={() => setOpen(true)}>Regularizar saldo</Button>
          )
        }
      />
      <div className="stats-grid">
        {[
          ["Dotación", stats.total],
          ["Reservado", stats.reserved],
          ["Consumido", stats.consumed],
          ["Disponible", stats.available],
        ].map(([label, amount], index) => (
          <Stat
            key={label}
            label={String(label)}
            value={money(Number(amount))}
            icon={<WalletCards size={17} />}
            tone={["moss", "blue", "amber", "violet"][index]}
          />
        ))}
      </div>
      <div className="detail-grid">
        <Panel title="Pedidos vinculados">
          <OrderGrid rows={stats.orders} />
        </Panel>
        <div className="stack">
          <Panel title="Origen y cobro">
            <Meta
              items={[
                [
                  "Factura",
                  canOpen(state.role, "administracion") ? (
                    <NavLink path={recordPath(wallet.source)}>{wallet.source}</NavLink>
                  ) : (
                    wallet.source
                  ),
                ],
                ["Dotación inicial", money(wallet.initial)],
                [
                  "Cobro",
                  <Badge tone={wallet.collected ? "green" : "amber"}>
                    {wallet.collected ? "Cobrado" : "Pendiente"}
                  </Badge>,
                ],
              ]}
            />
          </Panel>
          <Panel title="Regularizaciones">
            <div className="record-list">
              {wallet.adjustments.length ? (
                wallet.adjustments.map((item, index) => (
                  <div key={index} className="cell-stack">
                    <strong>
                      {money(item.amount)} · {item.reason}
                    </strong>
                    <small>{date(item.date)}</small>
                  </div>
                ))
              ) : (
                <p className="muted">Sin movimientos de regularización.</p>
              )}
            </div>
          </Panel>
        </div>
      </div>
      <Modal title="Regularizar una bolsa" open={open} onClose={() => setOpen(false)}>
        <Form
          submit="Aplicar ajuste"
          onSubmit={(form) => {
            if (
              update("Saldo regularizado", (draft) => {
                const target = draft.wallets.find((item) => item.id === id) as Wallet;
                const amount = num(form, "amount");
                requireThat(
                  Number.isFinite(amount) &&
                    amount !== 0 &&
                    walletStats(draft, target).available + amount >= 0,
                  "El ajuste no puede dejar la bolsa por debajo de lo consumido y reservado.",
                );
                target.adjustments.push({ amount, reason: str(form, "reason"), date: day() });
                record(draft, "Regularización de saldo · " + money(amount), id, "administracion");
              })
            )
              setOpen(false);
          }}
        >
          <Field
            label="Importe del ajuste"
            name="amount"
            type="number"
            step={0.01}
            required
            help="Usa un importe negativo para reducir el saldo."
          />
          <Field label="Motivo" name="reason" required />
        </Form>
      </Modal>
    </>
  );
}
