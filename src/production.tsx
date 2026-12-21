import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Factory,
  Layers3,
  Package,
  Plus,
  Scissors,
} from "lucide-react";
import { useState } from "react";
import {
  activeOrder,
  batchQty,
  date,
  day,
  materials,
  money,
  nextId,
  number,
  phases,
  productName,
  products,
  record,
  rounded,
  sizes,
  stockKey,
  workshops,
  type Batch,
  type Phase,
} from "./model";
import { recordPath } from "./navigation";
import { useWorkspace } from "./store";
import {
  allOption,
  Badge,
  Button,
  Callout,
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
  changePhase,
  consumeMaterials,
  generatePurchases,
  materialPlan,
  requireThat,
  setEta,
} from "./workflows";

const back = { path: "/produccion", label: "Producción" };
const productOptions = products.map((item) => ({
  value: item.id,
  label: item.id + " · " + item.name,
}));
const board = [
  { title: "Planificación", phases: ["Por iniciar", "Material pendiente", "Pendiente de corte"] },
  { title: "Corte", phases: ["En corte", "Pendiente de confección"] },
  { title: "Confección", phases: ["En confección", "Proceso externo"] },
  { title: "Recepción y calidad", phases: ["Por recibir", "En calidad"] },
  { title: "Finalizadas", phases: ["Finalizada"] },
];

export function Production({ id = "", ref }: { id?: string; ref?: string }) {
  const { state } = useWorkspace();
  if (id === "nuevo") return <NewBatch initialRef={ref} />;
  if (id === "necesidades") return <Needs />;
  if (id === "talleres") return <Workshops />;
  const batch = state.batches.find((item) => item.id === id);
  return id ? (
    batch ? (
      <BatchDetail batch={batch} key={batch.id} />
    ) : (
      <Empty title="Orden no encontrada" />
    )
  ) : (
    <Planner />
  );
}

function Planner() {
  const { state } = useWorkspace();
  const filter = useFilters();
  const view = filter.view ?? "board";
  const rows = state.batches.filter(
    (item) =>
      matches(filter.q, item.id, productName(item.ref), item.cut, item.sew) &&
      (!filter.status || item.phase === filter.status),
  );
  const active = state.batches.filter((item) => item.phase !== "Finalizada");
  return (
    <>
      <Header
        title="Producción"
        description="Planificación de órdenes, materiales y entregas de taller."
        actions={
          <>
            <NavLink path="/produccion/necesidades" className="secondary-link">
              Necesidades
            </NavLink>
            <NavLink path="/produccion/nuevo" className="primary-link">
              <Plus size={16} /> Nueva orden
            </NavLink>
          </>
        }
      />
      <div className="stats-grid">
        <Stat label="Órdenes activas" value={active.length} icon={<Factory size={17} />} />
        <Stat
          label="Unidades por fabricar"
          value={number(active.reduce((sum, item) => sum + batchQty(item) - item.done, 0))}
          icon={<Package size={17} />}
          tone="blue"
        />
        <Stat
          label="Con retraso"
          value={active.filter((item) => item.eta < day()).length}
          icon={<AlertTriangle size={17} />}
          tone="amber"
        />
        <Stat
          label="Talleres con carga"
          value={
            new Set(active.flatMap((item) => [item.cut, item.sew, item.outside]).filter(Boolean))
              .size
          }
          icon={<Scissors size={17} />}
          tone="violet"
          path="/produccion/talleres"
        />
      </div>
      <Panel>
        <Tabs
          value={view}
          onChange={(value) => filter.set("view", value)}
          items={[
            { id: "board", label: "Planner" },
            { id: "list", label: "Todas las órdenes", count: state.batches.length },
          ]}
        />
        <div className="toolbar">
          <SearchBox
            value={filter.q ?? ""}
            onChange={(value) => filter.set("q", value)}
            placeholder="Buscar orden, artículo o taller…"
          />
          <Filter
            value={filter.status ?? ""}
            options={[allOption("Todas las fases"), ...phases]}
            onChange={(value) => filter.set("status", value)}
            label="Fase"
          />
          <div className="toolbar-end">
            <Go path="/produccion/talleres" label="Carga de talleres" />
          </div>
        </div>
        {view === "list" ? (
          <BatchGrid rows={rows} />
        ) : rows.length ? (
          <div className="board">
            {board.map((column) => {
              const cards = rows.filter((item) => column.phases.includes(item.phase));
              return (
                <section className="board-column" key={column.title}>
                  <h2>
                    {column.title}
                    <span>{cards.length}</span>
                  </h2>
                  {cards.map((item) => (
                    <NavLink key={item.id} path={recordPath(item.id)} className="board-card">
                      <span className="kanban-ref">
                        {item.id}
                        <ArrowRight size={14} />
                      </span>
                      <strong>{productName(item.ref)}</strong>
                      <small>
                        {batchQty(item)} ud · {item.phase === "En corte" ? item.cut : item.sew}
                      </small>
                      <div className="board-card-tail">
                        <Badge>
                          {item.eta < day() && item.phase !== "Finalizada"
                            ? "Con retraso"
                            : item.phase}
                        </Badge>
                        <span>
                          <CalendarDays size={13} />
                          {date(item.eta)}
                        </span>
                      </div>
                    </NavLink>
                  ))}
                  {!cards.length && <p className="muted board-empty">Sin órdenes</p>}
                </section>
              );
            })}
          </div>
        ) : (
          <Empty />
        )}
      </Panel>
    </>
  );
}

function BatchGrid({ rows }: { rows: Batch[] }) {
  return (
    <Grid
      rows={rows}
      label="Órdenes de fabricación"
      columns={[
        {
          id: "id",
          label: "Orden",
          cell: (item) => (
            <RowLink path={recordPath(item.id)} title={item.id} sub={productName(item.ref)} />
          ),
        },
        { id: "phase", label: "Fase", cell: (item) => <Badge>{item.phase}</Badge> },
        {
          id: "workshop",
          label: "Taller",
          cell: (item) => (item.phase === "En corte" ? item.cut : item.sew),
        },
        {
          id: "qty",
          label: "Finalizadas / Total",
          num: true,
          cell: (item) => item.done + " / " + batchQty(item),
        },
        { id: "eta", label: "Previsión", sort: (item) => item.eta, cell: (item) => date(item.eta) },
        {
          id: "priority",
          label: "Prioridad",
          cell: (item) => (
            <Badge>
              {item.eta < day() && item.phase !== "Finalizada" ? "Con retraso" : item.priority}
            </Badge>
          ),
        },
      ]}
    />
  );
}

function Needs() {
  const { state } = useWorkspace();
  const [ref, setRef] = useState(products[0].id);
  const product = products.find((item) => item.id === ref)!;
  const lines = state.orders
    .filter(activeOrder)
    .flatMap((item) => item.lines)
    .filter((line) => line.ref === ref);
  const prospects = state.prospects.filter((item) => item.ref === ref && !item.order);
  const orders = state.batches.filter((item) => item.ref === ref && item.phase !== "Finalizada");
  const purchases = state.purchases.filter(
    (item) => item.ref === ref && !item.batch && item.status !== "Recibido",
  );
  const qty = lines.reduce((sum, item) => sum + item.qty - item.shipped - item.allocated, 0);
  const available = sizes.reduce(
    (sum, size) => sum + (state.stock[stockKey(ref, size, product.color)] || 0),
    0,
  );
  const scheduled =
    orders.reduce((sum, item) => sum + batchQty(item) - item.done, 0) +
    purchases.reduce((sum, item) => sum + item.qty - item.received, 0);
  const rows = sizes.map((size) => {
    const stock = state.stock[stockKey(ref, size, product.color)] || 0;
    const linked = lines.filter((item) => item.size === size);
    const allocated = linked.reduce((sum, item) => sum + item.allocated, 0);
    const pending = linked.reduce((sum, item) => sum + item.qty - item.shipped, 0);
    const incoming = orders.reduce((sum, item) => {
      const previous = Object.entries(item.mix)
        .slice(0, Object.keys(item.mix).indexOf(size))
        .reduce((count, [, qty]) => count + qty, 0);
      return sum + Math.max(0, (item.mix[size] ?? 0) - Math.max(0, item.done - previous));
    }, 0);
    return {
      id: size,
      stock,
      allocated,
      pending,
      incoming,
      need: Math.max(0, pending - allocated - stock - incoming),
    };
  });
  return (
    <>
      <Header
        title="Necesidades de fabricación"
        description="Demanda confirmada, cobertura y oportunidades por variante."
        back={back}
        actions={
          <NavLink path={"/produccion/nuevo/" + ref} className="primary-link">
            <Plus size={16} /> Crear orden
          </NavLink>
        }
      />
      <div className="toolbar standalone">
        <Filter label="Artículo" value={ref} options={productOptions} onChange={setRef} />
        <span className="muted">
          {product.family} · {product.color}
        </span>
      </div>
      <div className="stats-grid">
        <Stat
          label="Demanda sin acoplar"
          value={number(qty) + " ud"}
          icon={<Package size={17} />}
        />
        <Stat
          label="Stock disponible"
          value={available + " ud"}
          icon={<Layers3 size={17} />}
          tone="blue"
        />
        <Stat
          label="Entradas previstas"
          value={scheduled + " ud"}
          icon={<Factory size={17} />}
          tone="amber"
        />
        <Stat
          label="Demanda potencial"
          value={prospects.reduce((sum, item) => sum + item.qty, 0) + " ud"}
          icon={<CalendarDays size={17} />}
          tone="violet"
        />
      </div>
      <Panel
        title={product.name}
        description={"Cobertura de pedidos confirmados · " + product.color}
      >
        <Grid
          rows={rows}
          label="Cobertura por talla"
          columns={[
            { id: "size", label: "Talla", cell: (item) => <strong>{item.id}</strong> },
            {
              id: "physical",
              label: "Stock físico",
              num: true,
              cell: (item) => item.stock + item.allocated,
            },
            { id: "stock", label: "Disponible", num: true, cell: (item) => item.stock },
            { id: "allocated", label: "Acoplado", num: true, cell: (item) => item.allocated },
            { id: "pending", label: "Por servir", num: true, cell: (item) => item.pending },
            { id: "incoming", label: "En fabricación", num: true, cell: (item) => item.incoming },
            {
              id: "need",
              label: "Necesidad neta",
              num: true,
              cell: (item) => <strong>{item.need}</strong>,
            },
          ]}
        />
      </Panel>
      <div className="dashboard-grid">
        <Panel title="Demanda potencial">
          <div className="record-list">
            {prospects.length ? (
              prospects.map((item) => (
                <div key={item.id} className="cell-stack">
                  <strong>
                    {item.id} · {item.kind}
                  </strong>
                  <small>
                    {item.qty} unidades · {date(item.date)}
                  </small>
                </div>
              ))
            ) : (
              <Empty title="Sin propuestas abiertas" />
            )}
          </div>
        </Panel>
        <Panel title="Entradas y previsiones">
          <div className="record-list">
            {orders.map((item) => (
              <RowLink
                key={item.id}
                path={recordPath(item.id)}
                title={item.id + " · " + item.phase}
                sub={date(item.eta) + " · " + (batchQty(item) - item.done) + " ud pendientes"}
              />
            ))}
            {purchases.map((item) => (
              <RowLink
                key={item.id}
                path={recordPath(item.id)}
                title={item.id + " · " + item.supplier}
                sub={date(item.date) + " · " + (item.qty - item.received) + " ud"}
              />
            ))}
            {!orders.length && !purchases.length && <Empty title="Sin entradas programadas" />}
          </div>
        </Panel>
      </div>
    </>
  );
}

function NewBatch({ initialRef }: { initialRef?: string }) {
  const { state, update } = useWorkspace();
  const go = useGo();
  const [ref, setRef] = useState(
    products.some((item) => item.id === initialRef) ? initialRef! : products[0].id,
  );
  const [mix, setMix] = useState<Record<string, number>>({ M: 100, L: 100 });
  const product = products.find((item) => item.id === ref)!;
  const qty = Object.values(mix).reduce((sum, value) => sum + value, 0);
  const costs = product.materials.map(([id, multiplier]) => ({
    id,
    qty: rounded(qty * multiplier),
    available: state.stock[id] ?? 0,
  }));
  return (
    <>
      <Header
        title="Nueva orden de fabricación"
        description="Define lotes, escandallo y talleres antes de publicar la orden."
        back={back}
      />
      <div className="detail-grid">
        <Panel title="Plan de fabricación">
          <div className="panel-body">
            <Form
              submit="Crear orden y planificar compras"
              onSubmit={(form) => {
                let id = "";
                if (
                  update("Orden creada con sus pedidos a talleres", (draft) => {
                    requireThat(
                      qty > 0 &&
                        Object.values(mix).every((value) => Number.isInteger(value) && value >= 0),
                      "Indica al menos una unidad por fabricar.",
                    );
                    const start = str(form, "start"),
                      eta = str(form, "eta");
                    requireThat(
                      start && eta >= start,
                      "La fecha prevista debe ser posterior al inicio.",
                    );
                    id = nextId("OF", draft.batches);
                    const batch: Batch = {
                      id,
                      ref,
                      color: product.color,
                      mix: Object.fromEntries(Object.entries(mix).filter(([, value]) => value > 0)),
                      phase: costs.some((item) => item.qty > item.available)
                        ? "Material pendiente"
                        : "Pendiente de corte",
                      cut: str(form, "cut"),
                      sew: str(form, "sew"),
                      outside: str(form, "outside"),
                      start,
                      eta,
                      priority: str(form, "priority"),
                      done: 0,
                      notes: str(form, "note"),
                      consumed: false,
                      movements: [],
                    };
                    draft.batches.unshift(batch);
                    generatePurchases(draft, batch);
                    setEta(draft, batch, eta);
                    record(
                      draft,
                      "Orden creada · pedido interno de consumo pendiente",
                      id,
                      "produccion",
                    );
                  })
                )
                  void go(recordPath(id));
              }}
            >
              <div className="fields">
                <Field
                  label="Artículo"
                  name="ref"
                  value={ref}
                  options={productOptions}
                  onChange={setRef}
                />
                <Field
                  key={ref}
                  label="Color"
                  name="color"
                  value={product.color}
                  options={[product.color]}
                />
                <Field label="Prioridad" name="priority" options={["Normal", "Alta", "Urgente"]} />
              </div>
              <h3>Unidades por talla</h3>
              <div className="size-fields">
                {sizes.map((size) => (
                  <Field
                    key={size}
                    label={size}
                    name={size}
                    type="number"
                    min={0}
                    value={mix[size] || 0}
                    onChange={(value) =>
                      setMix((previous) => ({ ...previous, [size]: Number(value) }))
                    }
                  />
                ))}
              </div>
              <div className="fields">
                <Field label="Inicio" name="start" type="date" value={day()} required />
                <Field
                  label="Finalización prevista"
                  name="eta"
                  type="date"
                  value={day(8)}
                  required
                />
              </div>
              <div className="fields">
                <Field label="Taller de corte" name="cut" options={workshops} />
                <Field
                  label="Taller de confección"
                  name="sew"
                  options={workshops}
                  value={workshops[1]}
                />
                <Field
                  label="Acabados externos"
                  name="outside"
                  options={[allOption("Sin acabados"), ...workshops]}
                />
              </div>
              <Field label="Instrucciones" name="note" type="textarea" />
            </Form>
          </div>
        </Panel>
        <Panel title="Escandallo previsto" description={qty + " unidades · " + product.color}>
          <div className="record-list">
            {costs.map((item) => (
              <div className="between" key={item.id}>
                <span className="cell-stack">
                  <strong>{productName(item.id)}</strong>
                  <small>
                    {number(item.available)} {materials[item.id].unit} disponibles
                  </small>
                </span>
                <span className={item.qty > item.available ? "text-danger" : "ref"}>
                  {number(item.qty)} {materials[item.id].unit}
                </span>
              </div>
            ))}
          </div>
          {costs.some((item) => item.qty > item.available) && (
            <div className="panel-body">
              <Callout>Hay materiales por aprovisionar para completar la orden.</Callout>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

function BatchDetail({ batch }: { batch: Batch }) {
  const { state, update } = useWorkspace();
  const filter = useFilters();
  const [model, setModel] = useState("");
  const view = filter.view ?? "materials";
  const qty = batchQty(batch);
  const costs = materialPlan(batch);
  const purchases = state.purchases.filter((item) => item.batch === batch.id);
  const left = qty - batch.done;
  const related = state.orders.filter(
    (item) =>
      activeOrder(item) &&
      item.lines.some((line) => line.ref === batch.ref && line.shipped + line.allocated < line.qty),
  );
  function save(message: string, change: (draft: typeof state, order: Batch) => void) {
    if (
      update(message, (draft) =>
        change(
          draft,
          draft.batches.find((item) => item.id === batch.id)!,
        ),
      )
    )
      setModel("");
  }
  return (
    <>
      <Header
        title={batch.id + " · " + productName(batch.ref)}
        description={batch.ref + " · " + batch.color + " · " + qty + " unidades"}
        back={back}
        badge={<Badge>{batch.phase}</Badge>}
        actions={
          <>
            <Button variant="outline" onPress={() => setModel("plan")}>
              Editar planificación
            </Button>
            {batch.phase !== "Finalizada" && (
              <Button onPress={() => setModel("phase")}>Actualizar fase</Button>
            )}
          </>
        }
      />
      {batch.eta < day() && batch.phase !== "Finalizada" && (
        <Callout tone="red">
          Previsión vencida desde el {date(batch.eta)}. Hay {related.length} pedidos con demanda de
          esta referencia.
        </Callout>
      )}
      <div className="stats-grid compact-stats">
        <Stat label="Total planificado" value={qty + " ud"} icon={<Factory size={17} />} />
        <Stat
          label="Terminadas"
          value={batch.done + " ud"}
          note={left + " pendientes"}
          icon={<Package size={17} />}
          tone="blue"
        />
        <Stat
          label="Fecha prevista"
          value={date(batch.eta)}
          icon={<CalendarDays size={17} />}
          tone="amber"
        />
        <Stat
          label="Prioridad"
          value={batch.priority}
          icon={<AlertTriangle size={17} />}
          tone="violet"
        />
      </div>
      <div className="detail-grid">
        <Panel>
          <Tabs
            value={view}
            onChange={(value) => filter.set("view", value)}
            items={[
              { id: "materials", label: "Escandallo y consumos" },
              { id: "workshops", label: "Compras a talleres", count: purchases.length },
              { id: "orders", label: "Demanda vinculada", count: related.length },
              { id: "activity", label: "Actividad" },
            ]}
          />
          {view === "materials" ? (
            <>
              <div className="panel-heading">
                <div>
                  <h2>Pedido interno {batch.id.replace("OF-", "PI-")}</h2>
                  <p>
                    {batch.consumed
                      ? "Albarán interno confirmado"
                      : "Consumo pendiente de confirmar"}
                  </p>
                </div>
                <Button size="sm" onPress={() => setModel(batch.consumed ? "movement" : "consume")}>
                  {batch.consumed ? "Registrar movimiento" : "Confirmar consumo"}
                </Button>
              </div>
              <Grid
                rows={costs.map((item) => ({ ...item, id: item.ref }))}
                label="Escandallo de materiales"
                columns={[
                  {
                    id: "ref",
                    label: "Material",
                    cell: (item) => (
                      <span className="cell-stack">
                        <strong>{productName(item.ref)}</strong>
                        <small>{item.ref}</small>
                      </span>
                    ),
                  },
                  {
                    id: "qty",
                    label: "Pedido en negativo",
                    num: true,
                    cell: (item) => "−" + number(item.qty) + " " + materials[item.ref].unit,
                  },
                  {
                    id: "stock",
                    label: "Stock libre",
                    num: true,
                    cell: (item) => number(state.stock[item.ref] || 0),
                  },
                  {
                    id: "status",
                    label: "Estado",
                    cell: (item) => (
                      <Badge>
                        {batch.consumed
                          ? "Confirmada"
                          : (state.stock[item.ref] || 0) >= item.qty
                            ? "Disponible"
                            : "Pendiente de material"}
                      </Badge>
                    ),
                  },
                ]}
              />
              {!!batch.movements.length && (
                <div className="record-list">
                  {batch.movements.map((item, index) => (
                    <div className="between" key={index}>
                      <span>
                        {item.kind} · {productName(item.ref)}
                      </span>
                      <strong>
                        {number(item.qty)} {materials[item.ref].unit}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : view === "workshops" ? (
            <>
              {!purchases.length && (
                <div className="panel-body">
                  <Button onPress={() => save("Pedidos a talleres generados", generatePurchases)}>
                    Generar pedidos a talleres
                  </Button>
                </div>
              )}
              <Grid
                rows={purchases}
                label="Pedidos de taller"
                columns={[
                  {
                    id: "id",
                    label: "Pedido",
                    cell: (item) => (
                      <RowLink path={recordPath(item.id)} title={item.id} sub={item.supplier} />
                    ),
                  },
                  { id: "phase", label: "Fase", cell: (item) => item.phase },
                  { id: "status", label: "Estado", cell: (item) => <Badge>{item.status}</Badge> },
                  {
                    id: "amount",
                    label: "Base prevista",
                    num: true,
                    cell: (item) => money(item.qty * item.price),
                  },
                  { id: "date", label: "Entrega", cell: (item) => date(item.date) },
                ]}
              />
            </>
          ) : view === "orders" ? (
            <div className="record-list">
              {related.length ? (
                related.map((item) => (
                  <div className="cell-stack" key={item.id}>
                    <strong>{item.id}</strong>
                    <small>
                      {item.lines
                        .filter((line) => line.ref === batch.ref)
                        .map(
                          (line) =>
                            line.size +
                            " · " +
                            (line.qty - line.allocated - line.shipped) +
                            " pendientes · " +
                            date(line.eta),
                        )
                        .join(" / ")}
                    </small>
                  </div>
                ))
              ) : (
                <Empty title="Sin demanda pendiente" />
              )}
            </div>
          ) : (
            <Timeline events={state.events.filter((item) => item.target === batch.id)} />
          )}
        </Panel>
        <Panel title="Planificación de taller">
          <Meta
            items={[
              ["Inicio", date(batch.start)],
              ["Corte", batch.cut],
              ["Confección", batch.sew],
              ["Acabados", batch.outside || "—"],
              [
                "Tallas",
                Object.entries(batch.mix)
                  .map(([size, value]) => size + " " + value)
                  .join(" · "),
              ],
              ["Instrucciones", batch.notes || "—"],
            ]}
          />
        </Panel>
      </div>
      <Modal
        title="Actualizar fase de fabricación"
        open={model === "phase"}
        onClose={() => setModel("")}
      >
        <Form
          submit="Guardar fase"
          onSubmit={(form) =>
            save("Fase actualizada", (draft, order) =>
              changePhase(draft, order, str(form, "phase") as Phase),
            )
          }
        >
          <Field label="Fase" name="phase" options={[...phases]} value={batch.phase} />
        </Form>
      </Modal>
      <Modal title="Editar planificación" open={model === "plan"} onClose={() => setModel("")}>
        <Form
          submit="Guardar planificación"
          onSubmit={(form) =>
            save("Planificación y previsiones actualizadas", (draft, order) => {
              order.priority = str(form, "priority");
              order.notes = str(form, "note");
              order.cut = str(form, "cut");
              order.sew = str(form, "sew");
              for (const purchase of draft.purchases.filter(
                (item) => item.batch === order.id && item.status !== "Recibido",
              )) {
                if (purchase.phase === "Corte") purchase.supplier = order.cut;
                if (purchase.phase === "Confección") purchase.supplier = order.sew;
              }
              setEta(draft, order, str(form, "eta"));
            })
          }
        >
          <div className="fields">
            <Field label="Fecha de entrega" name="eta" type="date" value={batch.eta} required />
            <Field
              label="Prioridad"
              name="priority"
              options={["Normal", "Alta", "Urgente"]}
              value={batch.priority}
            />
            <Field label="Taller de corte" name="cut" options={workshops} value={batch.cut} />
            <Field label="Taller de confección" name="sew" options={workshops} value={batch.sew} />
          </div>
          <Field
            label="Instrucciones e incidencias"
            name="note"
            type="textarea"
            value={batch.notes}
          />
        </Form>
      </Modal>
      <Modal
        title="Confirmar consumo de materiales"
        description="Confirma las cantidades reales para descontarlas de existencias."
        open={model === "consume"}
        onClose={() => setModel("")}
      >
        <Form
          submit="Confirmar albarán interno"
          onSubmit={(form) =>
            save("Materiales descontados", (draft, order) =>
              consumeMaterials(
                draft,
                order,
                Object.fromEntries(costs.map((item) => [item.ref, num(form, item.ref)])),
              ),
            )
          }
        >
          {costs.map((item) => (
            <Field
              key={item.ref}
              label={productName(item.ref) + " · " + materials[item.ref].unit}
              name={item.ref}
              type="number"
              min={0}
              step={0.01}
              value={item.qty}
              required
              help={number(state.stock[item.ref] || 0) + " libres en almacén"}
            />
          ))}
        </Form>
      </Modal>
      <Modal
        title="Movimiento de materiales"
        open={model === "movement"}
        onClose={() => setModel("")}
      >
        <Form
          submit="Registrar movimiento"
          onSubmit={(form) =>
            save("Movimiento registrado", (draft, order) => {
              const ref = str(form, "ref"),
                kind = str(form, "kind"),
                qty = num(form, "qty");
              requireThat(qty > 0 && Number.isFinite(qty), "Indica una cantidad válida.");
              const returned = kind === "Devolución";
              const used = order.movements
                .filter((item) => item.ref === ref)
                .reduce((sum, item) => sum + item.qty, 0);
              requireThat(
                returned ? qty <= used : qty <= (draft.stock[ref] ?? 0),
                "La cantidad supera el consumo registrado o el stock.",
              );
              draft.stock[ref] = rounded((draft.stock[ref] || 0) + (returned ? qty : -qty));
              order.movements.push({ ref, kind, qty: returned ? -qty : qty, date: day() });
              record(draft, kind + " · " + productName(ref), order.id, "produccion");
            })
          }
        >
          <Field
            label="Material"
            name="ref"
            options={costs.map((item) => ({ value: item.ref, label: productName(item.ref) }))}
          />
          <Field label="Tipo" name="kind" options={["Consumo adicional", "Merma", "Devolución"]} />
          <Field label="Cantidad" name="qty" type="number" min={0.01} step={0.01} required />
        </Form>
      </Modal>
    </>
  );
}

function Workshops() {
  const { state } = useWorkspace();
  const [selected, setSelected] = useState(workshops[0]);
  const active = state.batches.filter(
    (item) => item.phase !== "Finalizada" && [item.cut, item.sew, item.outside].includes(selected),
  );
  return (
    <>
      <Header
        title="Carga de talleres"
        description="Órdenes asignadas, existencias en tránsito y entregas previstas."
        back={back}
      />
      <div className="stats-grid">
        {workshops.map((name) => (
          <button
            key={name}
            type="button"
            className="stat workshop-stat"
            aria-pressed={name === selected}
            onClick={() => setSelected(name)}
          >
            <span className="metric-icon moss">
              <Scissors size={17} />
            </span>
            <span className="stat-label">{name}</span>
            <strong>
              {
                state.batches.filter(
                  (item) =>
                    item.phase !== "Finalizada" &&
                    [item.cut, item.sew, item.outside].includes(name),
                ).length
              }
            </strong>
            <small>órdenes asignadas</small>
          </button>
        ))}
      </div>
      <Panel
        title={selected}
        description={
          number(active.reduce((sum, item) => sum + batchQty(item) - item.done, 0)) +
          " unidades pendientes"
        }
      >
        <BatchGrid rows={active} />
      </Panel>
      <Panel title="Material y prendas en taller">
        <Grid
          rows={active.filter(
            (item) =>
              item.consumed &&
              ((item.phase === "En corte" && item.cut === selected) ||
                (["En confección", "Por recibir", "En calidad"].includes(item.phase) &&
                  item.sew === selected) ||
                (item.phase === "Proceso externo" && item.outside === selected)),
          )}
          label="Material en taller"
          columns={[
            {
              id: "id",
              label: "Orden",
              cell: (item) => (
                <RowLink path={recordPath(item.id)} title={item.id} sub={productName(item.ref)} />
              ),
            },
            {
              id: "materials",
              label: "Materiales de la orden",
              cell: (item) =>
                materialPlan(item)
                  .map(
                    (row) =>
                      number(row.qty) + " " + materials[row.ref].unit + " " + productName(row.ref),
                  )
                  .join(" · "),
            },
            {
              id: "wip",
              label: "En proceso",
              num: true,
              cell: (item) => batchQty(item) - item.done,
            },
            { id: "done", label: "Terminadas", num: true, cell: (item) => item.done },
          ]}
        />
      </Panel>
    </>
  );
}
