import { Camera, Check, ClipboardList, Package, Play, Truck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  activeOrder,
  authorized,
  billing,
  clientName,
  date,
  day,
  daysAgo,
  money,
  now,
  orderPercent,
  productName,
  record,
  stockKey,
  time,
  type Picking,
  type Shipment,
} from "./model";
import { canAct, canOpen, recordPath } from "./navigation";
import { useWorkspace } from "./store";
import {
  allOption,
  Badge,
  Button,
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
  Panel,
  Progress,
  RowLink,
  SearchBox,
  Stat,
  str,
  Tabs,
  useFilters,
  useGo,
} from "./ui";
import {
  addIssue,
  dispatch,
  hasOpenPicking,
  pickKey,
  readyToBill,
  releasePick,
  requireThat,
} from "./workflows";

const back = { path: "/almacen", label: "Almacén y picking" };
const dispatchBack = { path: "/expediciones", label: "Expediciones" };
const operators = ["Agente 121 · Hugo Martín", "Agente 126 · Sara Bel", "Agente 133 · Iván Sala"];
const stations = ["Mesa 01", "Mesa 02", "Mesa 03"];
const camera = (station: string) => "CAM-" + (station.slice(-2) || "02");

export function Warehouse({ section, id = "" }: { section: string; id?: string }) {
  const { state } = useWorkspace();
  if (section === "expediciones") {
    const item = state.shipments.find((row) => row.id === id);
    return id ? (
      item ? (
        <ShipmentDetail key={id} shipment={item} />
      ) : (
        <Empty title="Albarán no encontrado" />
      )
    ) : (
      <Shipments />
    );
  }
  const item = state.picks.find((row) => row.id === id);
  return id ? (
    item ? (
      <PickingDetail key={id} pick={item} />
    ) : (
      <Empty title="Picking no encontrado" />
    )
  ) : (
    <PickingList />
  );
}

function PickingList() {
  const { state, update } = useWorkspace();
  const filter = useFilters();
  const go = useGo();
  const view = filter.view ?? "queue";
  const approved = state.orders.filter(
    (item) => authorized(item) && !hasOpenPicking(state, item.id),
  );
  const active = state.picks.filter((item) => item.status !== "Expedido");
  const picks = (
    view === "history" ? state.picks.filter((item) => item.status === "Expedido") : active
  ).filter(
    (item) =>
      matches(filter.q, item.id, clientName(item.client), item.operator, item.group) &&
      (!filter.status || item.status === filter.status),
  );
  function release(id: string) {
    let ref = "";
    if (
      update("Orden de picking liberada", (draft) => {
        ref = releasePick(
          draft,
          draft.orders.find((row) => row.id === id)!,
        );
      })
    )
      void go(recordPath(ref));
  }
  const stock = Object.entries(state.stock)
    .filter(([key]) => key.includes("|"))
    .map(([id, free]) => {
      const [ref, color, size] = id.split("|");
      const reserved = state.orders
        .filter(activeOrder)
        .flatMap((item) => item.lines)
        .filter((line) => stockKey(line.ref, line.size, line.color) === id)
        .reduce((sum, line) => sum + line.allocated, 0);
      return { id, ref, color, size, free, reserved };
    });
  return (
    <>
      <Header
        title="Almacén y picking"
        description="Acoplamiento, preparación y trazabilidad por puesto de trabajo."
        actions={
          <NavLink className="secondary-link" path="/expediciones">
            Ver expediciones
          </NavLink>
        }
      />
      <div className="stats-grid compact-stats">
        <Stat label="Listos para liberar" value={approved.length} icon={<Package size={17} />} />
        <Stat
          label="Órdenes de picking"
          value={active.length}
          icon={<ClipboardList size={17} />}
          tone="blue"
        />
        <Stat
          label="Preparados"
          value={active.filter((item) => item.status === "Preparado").length}
          icon={<Check size={17} />}
          tone="amber"
        />
        <Stat
          label="Albaranes expedidos"
          value={state.shipments.length}
          icon={<Truck size={17} />}
          tone="violet"
        />
      </div>
      <Panel>
        <Tabs
          value={view}
          onChange={(value) => filter.set("view", value)}
          items={[
            { id: "queue", label: "Por liberar", count: approved.length },
            { id: "picks", label: "En preparación", count: active.length },
            { id: "allocation", label: "Por acoplar" },
            { id: "stock", label: "Inventario" },
            { id: "history", label: "Histórico" },
          ]}
        />
        {view === "queue" || view === "allocation" ? (
          <Grid
            rows={(view === "queue"
              ? approved
              : state.orders.filter((item) => activeOrder(item) && orderPercent(item) < 100)
            ).filter((item) => matches(filter.q, item.id, clientName(item.client)))}
            label="Pedidos de almacén"
            toolbar={
              <SearchBox
                value={filter.q ?? ""}
                onChange={(value) => filter.set("q", value)}
                placeholder="Buscar pedido o cliente…"
              />
            }
            columns={[
              {
                id: "id",
                label: "Pedido",
                cell: (item) => (
                  <RowLink
                    path={recordPath(item.id)}
                    title={item.id}
                    sub={clientName(item.client)}
                  />
                ),
              },
              {
                id: "progress",
                label: "Acoplamiento",
                cell: (item) => <Progress value={orderPercent(item)} />,
              },
              {
                id: "decision",
                label: "Decisión",
                cell: (item) => <Badge>{authorized(item) ? "Autorizado" : "Pendiente"}</Badge>,
              },
              {
                id: "priority",
                label: "Prioridad",
                cell: (item) => <Badge>{item.priority ? "Alta" : "Normal"}</Badge>,
              },
              {
                id: "action",
                label: "Acción",
                cell: (item) =>
                  view === "queue" ? (
                    <Button variant="outline" size="sm" onPress={() => release(item.id)}>
                      Liberar picking
                    </Button>
                  ) : (
                    <Go path={recordPath(item.id)} label="Ver stock" />
                  ),
              },
            ]}
          />
        ) : view === "stock" ? (
          <Grid
            rows={stock.filter((item) =>
              matches(filter.q, item.ref, productName(item.ref), item.color, item.size),
            )}
            label="Existencias por variante"
            toolbar={
              <SearchBox
                value={filter.q ?? ""}
                onChange={(value) => filter.set("q", value)}
                placeholder="Buscar artículo, color o talla…"
              />
            }
            columns={[
              {
                id: "ref",
                label: "Artículo",
                sort: (item) => item.ref,
                cell: (item) => (
                  <span className="cell-stack">
                    <strong>{productName(item.ref)}</strong>
                    <small>{item.ref}</small>
                  </span>
                ),
              },
              { id: "variant", label: "Variante", cell: (item) => item.color + " / " + item.size },
              {
                id: "stock",
                label: "Stock físico",
                num: true,
                cell: (item) => item.free + item.reserved,
              },
              {
                id: "free",
                label: "Disponible",
                num: true,
                sort: (item) => item.free,
                cell: (item) => item.free,
              },
              { id: "reserved", label: "Acoplado", num: true, cell: (item) => item.reserved },
            ]}
          />
        ) : (
          <Grid
            rows={picks}
            label="Órdenes de picking"
            toolbar={
              <>
                <SearchBox
                  value={filter.q ?? ""}
                  onChange={(value) => filter.set("q", value)}
                  placeholder="Buscar picking, operario o pedido…"
                />
                <Filter
                  value={filter.status ?? ""}
                  options={[allOption(), "Por preparar", "En preparación", "Preparado", "Expedido"]}
                  onChange={(value) => filter.set("status", value)}
                />
              </>
            }
            columns={[
              {
                id: "id",
                label: "Picking",
                cell: (item) => (
                  <RowLink
                    path={recordPath(item.id)}
                    title={item.id}
                    sub={clientName(item.client)}
                  />
                ),
              },
              { id: "group", label: "Pedido / grupo", cell: (item) => item.group },
              {
                id: "qty",
                label: "Unidades",
                num: true,
                cell: (item) => item.items.reduce((sum, row) => sum + row.qty, 0),
              },
              {
                id: "station",
                label: "Puesto / Operario",
                cell: (item) =>
                  item.station ? (
                    <span className="cell-stack">
                      <strong>{item.station}</strong>
                      <small>{item.operator}</small>
                    </span>
                  ) : (
                    "—"
                  ),
              },
              { id: "status", label: "Estado", cell: (item) => <Badge>{item.status}</Badge> },
            ]}
          />
        )}
      </Panel>
    </>
  );
}

function PickingDetail({ pick }: { pick: Picking }) {
  const { state, update } = useWorkspace();
  const [dialog, setDialog] = useState("");
  const [counts, setCounts] = useState(pick.counted);
  const [code, setCode] = useState("");
  const [scanFeedback, setScanFeedback] = useState("");
  const go = useGo();
  const shipments = state.shipments.filter((item) => item.pick === pick.id);
  const rows = pick.items.map((item) => {
    const line = state.orders
      .find((row) => row.id === item.order)!
      .lines.find((row) => row.id === item.line)!;
    return { ...item, id: pickKey(item), lineData: line, code: line.ref + "-" + line.size };
  });
  const max = rows.reduce((sum, row) => sum + row.qty, 0);
  const checked = rows.reduce((sum, row) => sum + (counts[row.id] ?? 0), 0);
  function save(message: string, change: (draft: typeof state, item: Picking) => void) {
    if (
      update(message, (draft) =>
        change(
          draft,
          draft.picks.find((row) => row.id === pick.id)!,
        ),
      )
    )
      setDialog("");
  }
  function scan(event: React.FormEvent) {
    event.preventDefault();
    const item = rows.find(
      (row) =>
        [row.code, row.lineData.ref].includes(code.trim().toUpperCase()) &&
        (counts[row.id] ?? 0) < row.qty,
    );
    if (item) {
      setCounts((previous) => ({ ...previous, [item.id]: (previous[item.id] ?? 0) + 1 }));
      setCode("");
      setScanFeedback("Registrado · " + item.code);
    } else setScanFeedback("Código no previsto o cantidad ya completa.");
  }
  function setCount(id: string, qty: number) {
    setCounts((previous) => ({ ...previous, [id]: qty }));
  }
  return (
    <>
      <Header
        title={pick.id}
        description={clientName(pick.client) + " · " + pick.group}
        back={back}
        badge={<Badge>{pick.status}</Badge>}
        actions={
          <>
            {pick.status === "Por preparar" && (
              <Button onPress={() => setDialog("start")}>Iniciar preparación</Button>
            )}
            {pick.status === "En preparación" && (
              <Button
                onPress={() =>
                  save("Preparación terminada", (draft, item) => {
                    requireThat(
                      item.status === "En preparación" &&
                        item.items.every((row) => counts[pickKey(row)] === row.qty),
                      "Confirma todas las unidades previstas.",
                    );
                    item.counted = counts;
                    item.status = "Preparado";
                    item.end = now();
                    record(draft, "Preparación terminada · sesión vinculada", item.id, "almacen");
                  })
                }
              >
                Terminar preparación
              </Button>
            )}
            {pick.status === "Preparado" && (
              <Button onPress={() => setDialog("dispatch")}>
                <Truck size={16} /> Confirmar salida
              </Button>
            )}
            {pick.status === "Expedido" && (
              <Go
                path={shipments[0] ? recordPath(shipments[0].id) : "/expediciones"}
                label="Ver albarán"
              />
            )}
          </>
        }
      />
      <div className="detail-grid">
        <Panel
          title="Líneas de preparación"
          description={checked + " de " + max + " unidades comprobadas"}
          action={
            pick.status === "En preparación" && (
              <Button
                size="sm"
                variant="outline"
                onPress={() => setCounts(Object.fromEntries(rows.map((row) => [row.id, row.qty])))}
              >
                Confirmar todas
              </Button>
            )
          }
        >
          {pick.status === "En preparación" && (
            <form className="toolbar scanner" onSubmit={scan}>
              <label className="field">
                <span>Código de variante</span>
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder={rows[0]?.code}
                  aria-label="Código de variante"
                />
              </label>
              <Button type="submit" variant="outline">
                Registrar lectura
              </Button>
              <span role="status" className="muted">
                {scanFeedback}
              </span>
            </form>
          )}
          <Grid
            rows={rows}
            label="Líneas de picking"
            columns={[
              {
                id: "id",
                label: "Artículo",
                cell: (item) => (
                  <span className="cell-stack">
                    <strong>{productName(item.lineData.ref)}</strong>
                    <small>
                      {item.code} · {item.lineData.color}
                    </small>
                  </span>
                ),
              },
              {
                id: "order",
                label: "Pedido",
                cell: (item) => (
                  <NavLink path={recordPath(item.order)} className="ref">
                    {item.order}
                  </NavLink>
                ),
              },
              { id: "qty", label: "Preparar", num: true, cell: (item) => item.qty },
              {
                id: "count",
                label: "Comprobadas",
                num: true,
                cell: (item) =>
                  pick.status === "En preparación" ? (
                    <input
                      className="quantity"
                      type="number"
                      min={0}
                      max={item.qty}
                      aria-label={"Comprobadas " + item.order + " " + item.code}
                      value={counts[item.id] ?? 0}
                      onChange={(event) =>
                        setCount(
                          item.id,
                          Math.min(item.qty, Math.max(0, Number(event.target.value))),
                        )
                      }
                    />
                  ) : (
                    (counts[item.id] ?? 0)
                  ),
              },
            ]}
          />
          {pick.status === "En preparación" && (
            <div className="panel-actions">
              <Button
                size="sm"
                variant="outline"
                onPress={() =>
                  save("Recuento de picking guardado", (draft, item) => {
                    requireThat(
                      item.status === "En preparación" &&
                        item.items.every(
                          (row) =>
                            Number.isInteger(counts[pickKey(row)] ?? 0) &&
                            (counts[pickKey(row)] ?? 0) <= row.qty,
                        ),
                      "Revisa las cantidades preparadas.",
                    );
                    item.counted = counts;
                    record(draft, "Recuento de picking guardado", item.id, "almacen");
                  })
                }
              >
                Guardar recuento
              </Button>
            </div>
          )}
        </Panel>
        <div className="stack">
          <Panel
            title="Sesión de picking"
            action={
              pick.end && (
                <Button size="sm" variant="outline" onPress={() => setDialog("recording")}>
                  <Camera size={15} /> Ver sesión
                </Button>
              )
            }
          >
            <Meta
              items={[
                ["Operario", pick.operator || "Por asignar"],
                ["Puesto", pick.station || "—"],
                ["Cámara", pick.station ? camera(pick.station) : "—"],
                ["Inicio", pick.start ? date(pick.start) + " · " + time(pick.start) : "—"],
                ["Fin", time(pick.end)],
              ]}
            />
            {pick.status === "Por preparar" && (
              <div className="panel-actions">
                <Button variant="ghost" size="sm" onPress={() => setDialog("return")}>
                  Devolver al pedido
                </Button>
              </div>
            )}
          </Panel>
          <Panel title="Albaranes vinculados">
            <div className="record-list">
              {shipments.length ? (
                shipments.map((item) => (
                  <RowLink
                    key={item.id}
                    path={recordPath(item.id)}
                    title={item.id}
                    sub={item.order + " · " + date(item.date)}
                  />
                ))
              ) : (
                <p className="muted">Se generan al confirmar la salida.</p>
              )}
            </div>
          </Panel>
        </div>
      </div>
      <Modal title="Iniciar preparación" open={dialog === "start"} onClose={() => setDialog("")}>
        <Form
          submit="Iniciar picking"
          onSubmit={(form) =>
            save("Sesión de picking iniciada", (draft, item) => {
              requireThat(item.status === "Por preparar", "La sesión ya se ha iniciado.");
              item.operator = str(form, "operator");
              item.station = str(form, "station");
              item.start = now();
              item.status = "En preparación";
              record(draft, "Sesión iniciada · " + item.station, item.id, "almacen");
            })
          }
        >
          <Field label="Operario" name="operator" options={operators} />
          <Field label="Puesto" name="station" options={stations} value="Mesa 02" />
        </Form>
      </Modal>
      <Modal
        title="Confirmar salida de almacén"
        description="Se generará un albarán por pedido y se trasladarán las instrucciones a administración."
        open={dialog === "dispatch"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Expedir mercancía"
          cancel={() => setDialog("")}
          onSubmit={() => save("Expedición confirmada", dispatch)}
        >
          <Meta
            items={[
              ["Cliente", clientName(pick.client)],
              ["Unidades", max],
              ["Puesto", pick.station],
            ]}
          />
        </Form>
      </Modal>
      <Modal
        title="Devolver picking al pedido"
        description="La orden de picking se retirará de la cola y comercial podrá revisar la decisión."
        open={dialog === "return"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Devolver al pedido"
          onSubmit={() => {
            if (
              update("Picking devuelto al pedido", (draft) => {
                requireThat(
                  draft.picks.find((item) => item.id === pick.id)?.status === "Por preparar",
                  "La preparación ya se ha iniciado.",
                );
                draft.picks = draft.picks.filter((item) => item.id !== pick.id);
                record(draft, "Picking devuelto antes de iniciar la sesión", pick.group, "almacen");
              })
            )
              void go(recordPath(pick.group));
          }}
        />
      </Modal>
      {dialog === "recording" && <Recording pick={pick} close={() => setDialog("")} />}
    </>
  );
}

function Shipments() {
  const { state } = useWorkspace();
  const filter = useFilters();
  const view = filter.view ?? "all";
  const finance = state.role !== "almacen";
  const rows = state.shipments.filter(
    (item) =>
      (view === "all" ||
        (view === "pending"
          ? item.due > 0 && !item.invoice
          : item.walletUsed > 0 || item.bill === "paid")) &&
      matches(filter.q, item.id, item.order, clientName(item.client)),
  );
  return (
    <>
      <Header
        title="Expediciones"
        description="Albaranes de salida, sesiones de picking y tratamiento de facturación."
      />
      <Panel>
        <Tabs
          value={view}
          onChange={(value) => filter.set("view", value)}
          items={[
            { id: "all", label: "Albaranes", count: state.shipments.length },
            {
              id: "pending",
              label: "Envíos sin facturar",
              count: state.shipments.filter((item) => item.due > 0 && !item.invoice).length,
            },
            { id: "paid", label: "Prefacturados" },
          ]}
        />
        <Grid
          rows={rows}
          label="Albaranes de expedición"
          toolbar={
            <SearchBox
              value={filter.q ?? ""}
              onChange={(value) => filter.set("q", value)}
              placeholder="Buscar albarán, cliente o pedido…"
            />
          }
          columns={[
            {
              id: "id",
              label: "Albarán",
              cell: (item) => (
                <RowLink path={recordPath(item.id)} title={item.id} sub={clientName(item.client)} />
              ),
            },
            {
              id: "order",
              label: "Pedido",
              cell: (item) => (
                <NavLink className="ref" path={recordPath(item.order)}>
                  {item.order}
                </NavLink>
              ),
            },
            {
              id: "date",
              label: "Salida",
              sort: (item) => item.date,
              cell: (item) => date(item.date),
            },
            {
              id: "bill",
              label: "Tratamiento",
              cell: (item) => (
                <span className="cell-stack">
                  <strong>{billing[item.bill]}</strong>
                  <small>
                    {item.invoice ||
                      (item.due > 0
                        ? daysAgo(item.date) + " días desde la salida"
                        : "Sin cargo adicional")}
                  </small>
                </span>
              ),
            },
            ...(finance
              ? [
                  {
                    id: "due",
                    label: "Pendiente",
                    num: true,
                    cell: (item: Shipment) => money(item.invoice ? 0 : item.due),
                  },
                ]
              : []),
            { id: "review", label: "Revisión", cell: (item) => date(item.review) },
          ]}
        />
      </Panel>
    </>
  );
}

function ShipmentDetail({ shipment }: { shipment: Shipment }) {
  const { state, update } = useWorkspace();
  const [dialog, setDialog] = useState("");
  const order = state.orders.find((item) => item.id === shipment.order);
  const pick = state.picks.find((item) => item.id === shipment.pick);
  const finance = state.role !== "almacen";
  const rec = canAct(state.role, "almacen", "direccion");
  return (
    <>
      <Header
        title={shipment.id}
        description={
          clientName(shipment.client) + " · " + shipment.order + " · " + date(shipment.date)
        }
        back={dispatchBack}
        badge={<Badge>Expedido</Badge>}
        actions={
          <>
            {pick?.end && rec && (
              <Button variant="outline" onPress={() => setDialog("camera")}>
                <Camera size={16} /> Grabación asociada
              </Button>
            )}
            <Button onPress={() => setDialog("issue")}>Registrar reclamación</Button>
          </>
        }
      />
      <div className="detail-grid">
        <Panel title="Mercancía expedida">
          <Grid
            rows={shipment.lines.map((row) => ({ ...row, id: row.line }))}
            label="Líneas expedidas"
            columns={[
              {
                id: "product",
                label: "Artículo",
                cell: (item) => {
                  const line = order?.lines.find((row) => row.id === item.line);
                  return line ? (
                    <span className="cell-stack">
                      <strong>{productName(line.ref)}</strong>
                      <small>
                        {line.ref} · {line.size} · {line.color}
                      </small>
                    </span>
                  ) : (
                    item.line
                  );
                },
              },
              { id: "qty", label: "Unidades", num: true, cell: (row) => row.qty },
            ]}
          />
        </Panel>
        <div className="stack">
          <Panel
            title="Facturación del albarán"
            action={
              finance &&
              canAct(state.role, "administracion") &&
              !shipment.invoice &&
              shipment.due > 0 && (
                <Button variant="outline" size="sm" onPress={() => setDialog("bill")}>
                  Revisar instrucción
                </Button>
              )
            }
          >
            <Meta
              items={[
                ["Tratamiento", billing[shipment.bill]],
                ...(finance
                  ? ([
                      ["Mercancía enviada", money(shipment.amount)],
                      ["Imputado a bolsa", money(shipment.walletUsed)],
                      ["Importe pendiente", money(shipment.invoice ? 0 : shipment.due)],
                    ] as [string, string][])
                  : []),
                ["Revisión", date(shipment.review)],
                ["Comercial", order?.seller ?? "—"],
                [
                  "Factura",
                  shipment.invoice ? (
                    canOpen(state.role, "administracion") ? (
                      <NavLink path={recordPath(shipment.invoice)}>{shipment.invoice}</NavLink>
                    ) : (
                      shipment.invoice
                    )
                  ) : (
                    "—"
                  ),
                ],
              ]}
            />
            {canOpen(state.role, "administracion") && readyToBill(state, shipment) && (
              <div className="panel-actions">
                <Go path="/administracion/clientes" label="Abrir facturación" />
              </div>
            )}
          </Panel>
          <Panel title="Trazabilidad">
            <Meta
              items={[
                [
                  "Pedido",
                  canOpen(state.role, "pedidos") ? (
                    <NavLink path={recordPath(shipment.order)}>{shipment.order}</NavLink>
                  ) : (
                    shipment.order
                  ),
                ],
                [
                  "Picking",
                  pick ? (
                    rec ? (
                      <NavLink path={recordPath(pick.id)}>{pick.id}</NavLink>
                    ) : (
                      pick.id
                    )
                  ) : (
                    "—"
                  ),
                ],
                ["Operario", pick?.operator || "—"],
                ["Puesto", pick?.station || "—"],
              ]}
            />
          </Panel>
        </div>
      </div>
      {dialog === "camera" && pick && <Recording pick={pick} close={() => setDialog("")} />}
      <Modal
        title="Registrar reclamación de entrega"
        open={dialog === "issue"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Crear incidencia"
          onSubmit={(form) => {
            if (
              update("Reclamación creada", (draft) => {
                addIssue(
                  draft,
                  str(form, "title"),
                  shipment.client,
                  shipment.id,
                  "almacen",
                  str(form, "note"),
                );
              })
            )
              setDialog("");
          }}
        >
          <Field label="Asunto" name="title" required />
          <Field label="Detalle" name="note" type="textarea" required />
        </Form>
      </Modal>
      <Modal
        title="Revisar instrucción del albarán"
        open={dialog === "bill"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Guardar instrucción"
          onSubmit={(form) => {
            if (
              update("Instrucción de facturación actualizada", (draft) => {
                const item = draft.shipments.find((row) => row.id === shipment.id)!;
                requireThat(!item.invoice, "El albarán ya está facturado.");
                const selection = str(form, "bill");
                if (selection === "release" && item.bill === "slip") item.bill = "shipped";
                if (selection === "hold" && item.bill === "shipped") item.bill = "slip";
                item.review = str(form, "review");
                record(
                  draft,
                  "Instrucción revisada · " + billing[item.bill],
                  item.id,
                  "administracion",
                );
              })
            )
              setDialog("");
          }}
        >
          <Field
            label="Instrucción"
            name="bill"
            options={[
              { value: "keep", label: "Conservar tratamiento " + billing[shipment.bill] },
              ...(shipment.bill === "slip"
                ? [{ value: "release", label: "Liberar para facturación" }]
                : shipment.bill === "shipped"
                  ? [{ value: "hold", label: "Dejar pendiente con albarán" }]
                  : []),
            ]}
          />
          <Field label="Revisar el" name="review" type="date" value={shipment.review} />
        </Form>
      </Modal>
    </>
  );
}

export function Recording({ pick, close }: { pick: Picking; close: () => void }) {
  const { update } = useWorkspace();
  const [logged, setLogged] = useState(false);
  const [play, setPlay] = useState(false);
  const [position, setPosition] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const seconds = Math.max(1, Math.round((Date.parse(pick.end) - Date.parse(pick.start)) / 1000));
  useEffect(() => {
    if (!play) return;
    const timer = window.setInterval(
      () => setPosition((previous) => Math.min(previous + 1, seconds)),
      120,
    );
    return () => window.clearInterval(timer);
  }, [play, seconds]);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const width = 720,
      height = 380;
    const backdrop = context.createLinearGradient(0, 0, width, height);
    backdrop.addColorStop(0, "#39413e");
    backdrop.addColorStop(1, "#171e1c");
    context.fillStyle = backdrop;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = "#ffffff10";
    context.lineWidth = 1;
    for (let x = -300; x < 1100; x += 65) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x - 250, height);
      context.stroke();
    }
    for (let row = 28; row < height; row += 50) {
      context.beginPath();
      context.moveTo(0, row);
      context.lineTo(width, row);
      context.stroke();
    }
    function box(x: number, y: number, w: number, h: number, color: string) {
      context!.fillStyle = "#10161377";
      context!.fillRect(x + 6, y + 7, w, h);
      context!.fillStyle = color;
      context!.fillRect(x, y, w, h);
      context!.strokeStyle = "#e2e8de30";
      context!.strokeRect(x, y, w, h);
    }
    box(146, 83, 420, 209, "#626c62");
    box(175, 102, 360, 165, "#717c70");
    box(199, 137, 95, 98, "#a3926e");
    box(209, 147, 75, 78, "#514f3f");
    box(412, 137, 99, 98, "#a3926e");
    box(422, 147, 79, 78, "#514f3f");
    const waiting = Math.max(0, 6 - Math.floor((position * 6) / seconds));
    for (let index = 0; index < 6; index++)
      box(index < waiting ? 222 : 436, 165 + (index % 3) * 15, 50, 15, "#738a94");
    const x = 285 + 132 * (0.5 + 0.5 * Math.sin(position / 3));
    context.lineWidth = 13;
    context.lineCap = "round";
    context.strokeStyle = "#9bada3";
    context.beginPath();
    context.moveTo(365, 312);
    context.quadraticCurveTo(340, 255, x, 193);
    context.stroke();
    context.fillStyle = "#d1b798";
    context.beginPath();
    context.arc(x, 193, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#263d39";
    context.beginPath();
    context.ellipse(365, 325, 45, 28, 0, 0, 2 * Math.PI);
    context.fill();
    context.fillStyle = "#b2a497";
    context.beginPath();
    context.arc(363, 310, 18, 0, 2 * Math.PI);
    context.fill();
    context.fillStyle = "#d5ddd6";
    context.font = '13px "Plus Jakarta Sans Variable", system-ui, sans-serif';
    context.fillText(camera(pick.station) + " / " + pick.station.toUpperCase(), 25, 30);
    context.fillText(
      new Date(Date.parse(pick.start) + position * 1000).toLocaleTimeString("es-ES"),
      614,
      30,
    );
    context.fillStyle = "#d5ddd677";
    context.fillText("INTERVALO DE PREPARACIÓN", 25, 353);
  }, [pick.station, pick.start, position, seconds, logged]);
  function openRecording() {
    if (
      update("Consulta de grabación registrada", (draft) =>
        record(draft, "Acceso al intervalo de " + camera(pick.station), pick.id, "almacen"),
      )
    )
      setLogged(true);
  }
  return (
    <Modal
      title={"Trazabilidad audiovisual · " + pick.id}
      description={
        camera(pick.station) +
        " · " +
        pick.station +
        " · " +
        date(pick.start) +
        " · " +
        time(pick.start) +
        "–" +
        time(pick.end)
      }
      open
      onClose={close}
      wide
    >
      <div className="recording">
        {logged ? (
          <>
            <canvas
              width={720}
              height={380}
              ref={canvas}
              aria-label="Reconstrucción visual de la sesión de preparación"
            />
            <div className="play-controls">
              <Button
                size="sm"
                autoFocus
                onPress={() => {
                  if (position === seconds) setPosition(0);
                  setPlay(!play || position === seconds);
                }}
              >
                {play && position < seconds ? "Pausar" : "Reproducir"}
              </Button>
              <input
                type="range"
                min={0}
                max={seconds}
                value={position}
                onChange={(event) => setPosition(Number(event.target.value))}
                aria-label="Posición en la sesión"
              />
              <span className="ref">
                {Math.floor(position / 60)}:{String(position % 60).padStart(2, "0")}
              </span>
            </div>
            <div className="between">
              <span className="muted">Reconstrucción de sesión</span>
              <Button
                variant="outline"
                size="sm"
                onPress={() => {
                  download(
                    pick.id + "-intervalo.json",
                    JSON.stringify(
                      {
                        picking: pick.id,
                        camera: camera(pick.station),
                        station: pick.station,
                        operator: pick.operator,
                        start: pick.start,
                        end: pick.end,
                        access: day(),
                      },
                      null,
                      2,
                    ),
                    "application/json",
                  );
                  update("Referencia de grabación guardada", (draft) =>
                    record(draft, "Referencia audiovisual exportada", pick.id, "almacen"),
                  );
                }}
              >
                Exportar intervalo
              </Button>
            </div>
          </>
        ) : (
          <div className="camera-placeholder">
            <Camera size={32} />
            <strong>Sesión de preparación</strong>
            <Button onPress={openRecording}>
              <Play size={16} /> Abrir intervalo
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
