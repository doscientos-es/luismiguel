import { ClipboardCheck, FileText, Plus, ScanLine, Truck } from "lucide-react";
import { useState } from "react";
import {
  date,
  day,
  materials,
  methods,
  money,
  nextId,
  number,
  people,
  productName,
  products,
  record,
  roles,
  suppliers,
  type Purchase,
  type Receipt,
} from "./model";
import { canAct, recordPath } from "./navigation";
import { useWorkspace } from "./store";
import {
  allOption,
  Badge,
  Button,
  Callout,
  Check,
  Empty,
  Field,
  Filter,
  Form,
  Grid,
  Header,
  matches,
  Meta,
  Modal,
  NavLink,
  num,
  OriginalDocument,
  Panel,
  readOriginals,
  SearchBox,
  Stat,
  str,
  Tabs,
  Timeline,
  useFilters,
  useGo,
} from "./ui";
import { addIssue, protocolFor, registerReceipt, requireThat } from "./workflows";

const back = { path: "/compras", label: "Compras y calidad" };

export function Procurement({ id = "" }: { id?: string }) {
  const { state } = useWorkspace();
  const receipt = state.receipts.find((row) => row.id === id);
  const purchase = state.purchases.find((row) => row.id === id);
  if (receipt) return <ReceiptDetail key={id} receipt={receipt} />;
  if (purchase) return <PurchaseDetail key={id} purchase={purchase} />;
  return id ? <Empty title="Documento de compra no encontrado" /> : <Purchases />;
}

function Purchases() {
  const { state, update } = useWorkspace();
  const filter = useFilters();
  const [dialog, setDialog] = useState("");
  const go = useGo();
  const view = filter.view ?? "receipts";
  const canReceive = canAct(state.role, "almacen", "produccion");
  const active = state.purchases.filter((item) => item.status !== "Recibido");
  const receipts = state.receipts.filter((item) => {
    const purchase = state.purchases.find((row) => row.id === item.purchase)!;
    return (
      matches(filter.q, item.id, item.doc, purchase.supplier, purchase.ref) &&
      (!filter.status || item.status === filter.status)
    );
  });
  return (
    <>
      <Header
        title="Compras y calidad"
        description="Pedidos de proveedor, recepción física y validación de mercancía."
        actions={
          <>
            {canAct(state.role, "produccion") && (
              <Button variant="outline" onPress={() => setDialog("purchase")}>
                <Plus size={16} /> Pedido de compra
              </Button>
            )}
            {canReceive && (
              <Button onPress={() => setDialog("scan")}>
                <ScanLine size={16} /> Digitalizar albarán
              </Button>
            )}
          </>
        }
      />
      <div className="stats-grid compact-stats">
        <Stat label="Pedidos abiertos" value={active.length} icon={<Truck size={17} />} />
        <Stat
          label="Pendientes de recuento"
          value={state.receipts.filter((item) => item.status === "Por contar").length}
          icon={<ScanLine size={17} />}
          tone="blue"
        />
        <Stat
          label="En control de calidad"
          value={state.receipts.filter((item) => item.status === "En calidad").length}
          icon={<ClipboardCheck size={17} />}
          tone="amber"
        />
        <Stat
          label="Albaranes confirmados"
          value={state.receipts.filter((item) => item.status === "Confirmada").length}
          icon={<FileText size={17} />}
          tone="violet"
        />
      </div>
      <Panel>
        <Tabs
          value={view}
          onChange={(value) => filter.set("view", value)}
          items={[
            { id: "receipts", label: "Recepciones", count: state.receipts.length },
            { id: "purchases", label: "Pedidos de proveedor", count: state.purchases.length },
            { id: "quality", label: "Protocolos de calidad" },
            { id: "suppliers", label: "Proveedores" },
          ]}
        />
        {view === "quality" ? (
          <div className="record-list">
            {Object.entries(state.protocols).map(([key, protocol]) => (
              <div className="between" key={key}>
                <span className="cell-stack">
                  <strong>
                    {key === "prendas"
                      ? "Prendas confeccionadas"
                      : key === "materiales"
                        ? "Tejidos y fornituras"
                        : productName(key)}
                  </strong>
                  <small>
                    {protocol.required ? "Obligatorio" : "Opcional"} · {protocol.sample}% de
                    muestreo · {protocol.checks.length} comprobaciones
                  </small>
                </span>
                {canAct(state.role, "produccion", "almacen") && (
                  <Button size="sm" variant="outline" onPress={() => setDialog("protocol:" + key)}>
                    Editar
                  </Button>
                )}
              </div>
            ))}
            {canAct(state.role, "produccion", "almacen") && (
              <Button variant="outline" onPress={() => setDialog("protocol:new")}>
                Añadir protocolo de artículo
              </Button>
            )}
          </div>
        ) : view === "suppliers" ? (
          <div className="record-list">
            {suppliers.map((supplier) => (
              <div key={supplier} className="supplier-block">
                <h3>{supplier}</h3>
                <div className="inline-links">
                  {state.purchases
                    .filter((item) => item.supplier === supplier)
                    .map((item) => (
                      <NavLink key={item.id} path={recordPath(item.id)}>
                        {item.id} · {item.status}
                      </NavLink>
                    ))}
                </div>
                {state.messages
                  .filter((item) => item.name === supplier)
                  .map((item) => (
                    <NavLink key={item.id} path={recordPath(item.id)} className="more-link">
                      {item.channel} · {item.subject}
                    </NavLink>
                  ))}
              </div>
            ))}
          </div>
        ) : view === "purchases" ? (
          <Grid
            rows={state.purchases.filter(
              (row) =>
                matches(filter.q, row.id, row.supplier, row.ref, productName(row.ref)) &&
                (!filter.status || row.status === filter.status),
            )}
            label="Pedidos de proveedor"
            toolbar={
              <>
                <SearchBox
                  value={filter.q ?? ""}
                  onChange={(value) => filter.set("q", value)}
                  placeholder="Buscar pedido, taller o referencia…"
                />
                <Filter
                  value={filter.status ?? ""}
                  options={[allOption(), "Emitido", "Programado", "Recibido"]}
                  onChange={(value) => filter.set("status", value)}
                />
              </>
            }
            columns={[
              {
                id: "id",
                label: "Pedido",
                cell: (item) => (
                  <NavLink path={recordPath(item.id)} className="row-link">
                    <strong>{item.id}</strong>
                    <small>{item.supplier}</small>
                  </NavLink>
                ),
              },
              {
                id: "ref",
                label: "Artículo / fase",
                cell: (item) => productName(item.ref) + (item.phase ? " · " + item.phase : ""),
              },
              {
                id: "qty",
                label: "Recibido / Pedido",
                num: true,
                cell: (item) => item.received + " / " + item.qty,
              },
              {
                id: "date",
                label: "Entrega prevista",
                sort: (item) => item.date,
                cell: (item) => date(item.date),
              },
              { id: "status", label: "Estado", cell: (item) => <Badge>{item.status}</Badge> },
            ]}
          />
        ) : (
          <Grid
            rows={receipts}
            label="Recepciones"
            toolbar={
              <>
                <SearchBox
                  value={filter.q ?? ""}
                  onChange={(value) => filter.set("q", value)}
                  placeholder="Buscar albarán o proveedor…"
                />
                <Filter
                  value={filter.status ?? ""}
                  options={[allOption(), "Por contar", "En calidad", "Por confirmar", "Confirmada"]}
                  onChange={(value) => filter.set("status", value)}
                />
              </>
            }
            columns={[
              {
                id: "id",
                label: "Recepción",
                cell: (item) => (
                  <NavLink path={recordPath(item.id)} className="row-link">
                    <strong>{item.id}</strong>
                    <small>{item.doc}</small>
                  </NavLink>
                ),
              },
              {
                id: "supplier",
                label: "Proveedor",
                cell: (item) => state.purchases.find((row) => row.id === item.purchase)?.supplier,
              },
              {
                id: "purchase",
                label: "Pedido asociado",
                cell: (item) => (
                  <NavLink path={recordPath(item.purchase)} className="ref">
                    {item.purchase}
                  </NavLink>
                ),
              },
              { id: "count", label: "Declarado", num: true, cell: (item) => item.declared },
              {
                id: "accepted",
                label: "Aceptado",
                num: true,
                cell: (item) => item.accepted ?? "—",
              },
              { id: "status", label: "Estado", cell: (item) => <Badge>{item.status}</Badge> },
              { id: "date", label: "Fecha", cell: (item) => date(item.date) },
            ]}
          />
        )}
      </Panel>
      {dialog === "scan" && <ScanReceipt close={() => setDialog("")} />}
      <Modal
        title="Nuevo pedido de proveedor"
        open={dialog === "purchase"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Emitir pedido"
          onSubmit={(form) => {
            let id = "";
            if (
              update("Pedido de proveedor emitido", (draft) => {
                id = nextId("PC", draft.purchases);
                draft.purchases.unshift({
                  id,
                  supplier: str(form, "supplier"),
                  ref: str(form, "ref"),
                  qty: num(form, "qty"),
                  received: 0,
                  date: str(form, "eta"),
                  price: num(form, "price"),
                  status: "Emitido",
                });
                record(draft, "Pedido de proveedor emitido", id, "produccion");
              })
            ) {
              setDialog("");
              void go(recordPath(id));
            }
          }}
        >
          <Field label="Proveedor" name="supplier" options={suppliers} />
          <Field
            label="Referencia"
            name="ref"
            options={[
              ...products.map((item) => ({ value: item.id, label: item.name })),
              ...Object.keys(materials).map((item) => ({ value: item, label: productName(item) })),
            ]}
          />
          <div className="fields">
            <Field label="Cantidad" name="qty" type="number" min={1} required />
            <Field
              label="Precio unitario"
              name="price"
              type="number"
              min={0}
              step={0.01}
              required
            />
            <Field label="Fecha prevista" name="eta" type="date" value={day(5)} required />
          </div>
        </Form>
      </Modal>
      {dialog.startsWith("protocol:") && (
        <ProtocolEdit code={dialog.split(":")[1]} close={() => setDialog("")} />
      )}
    </>
  );
}

function ProtocolEdit({ code, close }: { code: string; close: () => void }) {
  const { state, update } = useWorkspace();
  const protocol = state.protocols[code] ?? state.protocols.prendas;
  return (
    <Modal title="Protocolo de calidad" open onClose={close}>
      <Form
        submit="Guardar protocolo"
        onSubmit={(form) => {
          if (
            update("Protocolo de calidad actualizado", (draft) => {
              const key = code === "new" ? str(form, "ref") : code;
              const checks = str(form, "checks")
                .split("\n")
                .map((item) => item.trim())
                .filter(Boolean);
              requireThat(
                checks.length && new Set(checks).size === checks.length,
                "Añade comprobaciones distintas, una por línea.",
              );
              draft.protocols[key] = {
                required: Boolean(form.get("required")),
                sample: num(form, "sample"),
                checks,
              };
            })
          )
            close();
        }}
      >
        {code === "new" && (
          <Field
            label="Artículo"
            name="ref"
            options={products.map((item) => ({ value: item.id, label: item.name }))}
          />
        )}
        <Check
          label="Control obligatorio antes de dar entrada al stock"
          name="required"
          checked={protocol.required}
        />
        <Field
          label="Muestreo (%)"
          name="sample"
          type="number"
          min={1}
          max={100}
          value={protocol.sample}
          required
        />
        <Field
          label="Comprobaciones"
          name="checks"
          type="textarea"
          value={protocol.checks.join("\n")}
          required
          help="Una comprobación por línea."
        />
      </Form>
    </Modal>
  );
}

function ScanReceipt({ close, initial }: { close: () => void; initial?: string }) {
  const { state, update } = useWorkspace();
  const go = useGo();
  const candidates = state.purchases.filter((item) => item.status === "Emitido");
  const [purchaseId, setPurchase] = useState(initial ?? candidates[0]?.id ?? "");
  const [original, setOriginal] = useState<{ name: string; data: string }>();
  const [fileError, setFileError] = useState("");
  const file = original?.name ?? "";
  const [phase, setPhase] = useState(1);
  const [doc, setDoc] = useState("");
  const purchase = candidates.find((item) => item.id === purchaseId);
  return (
    <Modal
      title="Digitalizar albarán de proveedor"
      description={
        phase === 1
          ? "Selecciona el documento y revisa el pedido sugerido."
          : "Comprueba los campos extraídos antes de enviar a recuento."
      }
      open
      onClose={close}
      wide
    >
      <div className="step-strip">
        <span data-active={phase === 1}>1. Documento</span>
        <span data-active={phase === 2}>2. Revisar lectura</span>
        <span>3. Recuento físico</span>
      </div>
      {!candidates.length ? (
        <Empty
          title="Sin pedidos abiertos"
          description="Emite un pedido de proveedor antes de registrar la recepción."
        />
      ) : phase === 1 ? (
        <Form
          submit="Revisar lectura"
          cancel={close}
          onSubmit={() => {
            if (!fileError) setPhase(2);
          }}
        >
          <label className="upload-field">
            <ScanLine size={22} />
            <strong>{file || "Seleccionar PDF o imagen"}</strong>
            <span>o prepara la recepción desde el pedido seleccionado</span>
            <input
              type="file"
              aria-label="Albarán original"
              accept=".pdf,image/*"
              onChange={async (event) => {
                const files = Array.from(event.target.files ?? []);
                setFileError("Leyendo documento…");
                try {
                  const [item] = await readOriginals(files);
                  setOriginal(item);
                  const name = item?.name ?? "";
                  const match = candidates.find((candidate) =>
                    name.toUpperCase().includes(candidate.id),
                  );
                  if (match) setPurchase(match.id);
                  setDoc(
                    name
                      .replace(/\.[^.]+$/, "")
                      .replaceAll("_", "-")
                      .toUpperCase(),
                  );
                  setFileError("");
                } catch (error) {
                  setFileError(
                    error instanceof Error ? error.message : "No se pudo leer el documento.",
                  );
                }
              }}
            />
          </label>
          {fileError && <p role="status">{fileError}</p>}
          <Field
            key={purchaseId}
            label="Pedido de proveedor"
            name="purchase"
            options={candidates.map((item) => ({
              value: item.id,
              label: item.id + " · " + item.supplier,
            }))}
            value={purchaseId}
            onChange={setPurchase}
          />
        </Form>
      ) : (
        <Form
          submit="Crear propuesta de recepción"
          cancel={() => setPhase(1)}
          onSubmit={(form) => {
            let id = "";
            if (
              update("Propuesta de recepción enviada a almacén", (draft) => {
                const selected = draft.purchases.find(
                  (item) => item.id === purchaseId && item.status === "Emitido",
                );
                requireThat(selected, "El pedido de proveedor ya no está disponible.");
                const reference = str(form, "doc").toUpperCase();
                requireThat(
                  !draft.receipts.some(
                    (item) =>
                      item.doc === reference &&
                      draft.purchases.find((row) => row.id === item.purchase)?.supplier ===
                        selected.supplier,
                  ),
                  "Ya existe un albarán con esta referencia para el proveedor.",
                );
                id = nextId("RC", draft.receipts);
                draft.receipts.unshift({
                  id,
                  doc: reference,
                  file,
                  original: original?.data,
                  purchase: selected.id,
                  date: str(form, "date"),
                  declared: num(form, "declared"),
                  counted: null,
                  accepted: null,
                  status: "Por contar",
                  method: str(form, "method"),
                  checks: {},
                  note: "",
                  inspector: "",
                });
                record(draft, "Albarán asociado a compra · pendiente de recuento", id, "almacen");
              })
            ) {
              close();
              void go(recordPath(id));
            }
          }}
        >
          <Meta
            items={[
              ["Proveedor", purchase?.supplier],
              ["Pedido", purchaseId],
              ["Artículo", productName(purchase?.ref ?? "")],
              ["Pendiente en pedido", (purchase?.qty ?? 0) - (purchase?.received ?? 0)],
            ]}
          />
          <div className="fields">
            <Field
              label="Número de albarán"
              name="doc"
              value={doc || "ALB-" + purchaseId + "-" + (state.receipts.length + 1)}
              required
            />
            <Field label="Fecha" name="date" type="date" value={day()} required />
            <Field
              label="Cantidad declarada"
              name="declared"
              type="number"
              min={1}
              value={(purchase?.qty ?? 1) - (purchase?.received ?? 0)}
              required
            />
          </div>
          <Field label="Método de comprobación" name="method" options={methods} />
          <Callout tone="blue">
            El recuento físico y la confirmación del albarán se realizan en almacén.
          </Callout>
        </Form>
      )}
    </Modal>
  );
}

function PurchaseDetail({ purchase }: { purchase: Purchase }) {
  const { state, update } = useWorkspace();
  const [dialog, setDialog] = useState("");
  const rows = state.receipts.filter((item) => item.purchase === purchase.id);
  const editing = canAct(state.role, "produccion") && purchase.status !== "Recibido";
  return (
    <>
      <Header
        title={purchase.id}
        description={purchase.supplier + " · " + productName(purchase.ref)}
        back={back}
        badge={<Badge>{purchase.status}</Badge>}
        actions={
          <>
            {editing && (
              <Button variant="outline" onPress={() => setDialog("edit")}>
                Editar pedido
              </Button>
            )}
            {canAct(state.role, "produccion", "almacen") && purchase.status === "Emitido" && (
              <Button onPress={() => setDialog("scan")}>
                <ScanLine size={16} /> Digitalizar albarán
              </Button>
            )}
          </>
        }
      />
      <div className="detail-grid">
        <Panel title="Recepciones vinculadas">
          <div className="record-list">
            {rows.length ? (
              rows.map((item) => (
                <div key={item.id} className="between">
                  <NavLink path={recordPath(item.id)} className="row-link">
                    <strong>
                      {item.id} · {item.doc}
                    </strong>
                    <small>
                      {date(item.date)} · {item.declared} declaradas
                    </small>
                  </NavLink>
                  <Badge>{item.status}</Badge>
                </div>
              ))
            ) : (
              <Empty
                title="Pendiente de recepción"
                description="Cuando llegue la mercancía, incorpora su albarán."
              />
            )}
          </div>
        </Panel>
        <Panel title="Datos del pedido">
          <Meta
            items={[
              ["Artículo", productName(purchase.ref)],
              ["Cantidad pedida", purchase.qty],
              ["Cantidad recibida", purchase.received],
              ["Fecha prevista", date(purchase.date)],
              ...(state.role !== "almacen"
                ? [["Precio unitario", money(purchase.price)] as [string, string]]
                : []),
              ...(purchase.batch
                ? [
                    [
                      "Orden",
                      <NavLink path={recordPath(purchase.batch)}>
                        {purchase.batch} · {purchase.phase}
                      </NavLink>,
                    ] as [string, React.ReactNode],
                  ]
                : []),
            ]}
          />
        </Panel>
      </div>
      {dialog === "scan" && <ScanReceipt initial={purchase.id} close={() => setDialog("")} />}
      <Modal
        title="Editar pedido de proveedor"
        open={dialog === "edit"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Guardar pedido"
          onSubmit={(form) => {
            if (
              update("Pedido de proveedor actualizado", (draft) => {
                const item = draft.purchases.find((row) => row.id === purchase.id)!;
                requireThat(item.status !== "Recibido", "La recepción ya está completa.");
                item.supplier = str(form, "supplier");
                item.date = str(form, "date");
                item.price = num(form, "price");
                if (form.get("issue")) item.status = "Emitido";
                record(draft, "Proveedor, precio o plazo revisado", item.id, "produccion");
              })
            )
              setDialog("");
          }}
        >
          <Field label="Proveedor" name="supplier" options={suppliers} value={purchase.supplier} />
          <div className="fields">
            <Field
              label="Entrega prevista"
              name="date"
              type="date"
              value={purchase.date}
              required
            />
            <Field
              label="Precio unitario"
              name="price"
              type="number"
              step={0.01}
              min={0}
              value={purchase.price}
              required
            />
          </div>
          {purchase.status === "Programado" && <Check label="Emitir ahora" name="issue" />}
        </Form>
      </Modal>
    </>
  );
}

function ReceiptDetail({ receipt }: { receipt: Receipt }) {
  const { state, update } = useWorkspace();
  const [dialog, setDialog] = useState("");
  const [count, setCount] = useState(receipt.counted ?? 0);
  const [photo, setPhoto] = useState(receipt.photo ?? "");
  const purchase = state.purchases.find((item) => item.id === receipt.purchase)!;
  const protocol = protocolFor(state, purchase.ref);
  const warehouse = canAct(state.role, "almacen", "produccion");
  const discrepancy = receipt.counted !== null && receipt.counted !== receipt.declared;
  const blocked = receipt.accepted === null ? 0 : (receipt.counted ?? 0) - receipt.accepted;
  function save(message: string, change: (draft: typeof state, item: Receipt) => void) {
    if (
      update(message, (draft) =>
        change(
          draft,
          draft.receipts.find((item) => item.id === receipt.id)!,
        ),
      )
    )
      setDialog("");
  }
  const steps = ["Por contar", "En calidad", "Por confirmar", "Confirmada"];
  return (
    <>
      <Header
        title={receipt.id + " · " + receipt.doc}
        description={purchase.supplier + " · " + productName(purchase.ref)}
        badge={<Badge>{receipt.status}</Badge>}
        back={back}
        actions={
          warehouse &&
          receipt.status !== "Confirmada" && (
            <Button onPress={() => setDialog(receipt.status)}>
              {receipt.status === "Por contar"
                ? "Registrar recuento"
                : receipt.status === "En calidad"
                  ? "Pasar control de calidad"
                  : "Confirmar recepción"}
            </Button>
          )
        }
      />
      <div className="step-strip">
        {steps.map((step, index) => (
          <span
            key={step}
            data-active={step === receipt.status}
            data-done={index < steps.indexOf(receipt.status)}
          >
            {index + 1}. {step}
          </span>
        ))}
      </div>
      {discrepancy && (
        <Callout>
          Hay una diferencia de {number(Math.abs((receipt.counted ?? 0) - receipt.declared))}{" "}
          unidades entre el albarán y el recuento físico.
        </Callout>
      )}
      <div className="detail-grid">
        <div className="stack">
          <Panel title="Comparación de cantidades">
            <Meta
              items={[
                ["Solicitado al proveedor", purchase.qty],
                ["Declarado en albarán", receipt.declared],
                ["Recuento físico", receipt.counted ?? "—"],
                ["Aceptado para stock", receipt.accepted ?? "—"],
                ["Rechazado / bloqueado", receipt.accepted === null ? "—" : blocked],
                ["Método", receipt.method],
              ]}
            />
          </Panel>
          <Panel
            title="Control de calidad"
            action={
              warehouse &&
              receipt.status === "Por confirmar" &&
              !protocol.required &&
              !receipt.qualityDate && (
                <Button size="sm" variant="outline" onPress={() => setDialog("En calidad")}>
                  Inspección opcional
                </Button>
              )
            }
          >
            <Meta
              items={[
                ["Protocolo", protocol.required ? "Obligatorio" : "Opcional"],
                [
                  "Muestra",
                  Math.ceil(((receipt.counted ?? receipt.declared) * protocol.sample) / 100) +
                    " unidades (" +
                    protocol.sample +
                    "%)",
                ],
                ["Responsable", receipt.inspector || "Pendiente"],
                ["Fecha de control", date(receipt.qualityDate || "")],
                ...(receipt.note ? [["Observaciones", receipt.note] as [string, string]] : []),
              ]}
            />
            <ul className="quality-results">
              {protocol.checks.map((check) => (
                <li key={check}>
                  <span>{check}</span>
                  <Badge tone={receipt.checks[check] ? "green" : "neutral"}>
                    {receipt.qualityDate
                      ? receipt.checks[check]
                        ? "Conforme"
                        : "Observación"
                      : "Pendiente"}
                  </Badge>
                </li>
              ))}
            </ul>
            {receipt.photo && (
              <div className="panel-body">
                <img
                  className="receipt-photo"
                  src={receipt.photo}
                  alt="Fotografía adjunta al control de calidad"
                />
              </div>
            )}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Documentos vinculados">
            <Meta
              items={[
                [
                  "Pedido de proveedor",
                  <NavLink path={recordPath(purchase.id)}>{purchase.id}</NavLink>,
                ],
                [
                  "Documento original",
                  <OriginalDocument name={receipt.file || receipt.doc} data={receipt.original} />,
                ],
                ["Fecha", date(receipt.date)],
                ...(purchase.batch
                  ? [
                      [
                        "Producción",
                        <NavLink path={recordPath(purchase.batch)}>{purchase.batch}</NavLink>,
                      ] as [string, React.ReactNode],
                    ]
                  : []),
              ]}
            />
          </Panel>
          <Panel title="Actividad">
            <Timeline events={state.events.filter((item) => item.target === receipt.id)} />
          </Panel>
        </div>
      </div>
      <Modal
        title="Registrar recuento físico"
        open={dialog === "Por contar"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Guardar recuento"
          onSubmit={(form) =>
            save("Recuento físico registrado", (draft, item) => {
              requireThat(item.status === "Por contar", "El recuento ya está registrado.");
              item.counted = num(form, "count");
              item.note = str(form, "note");
              requireThat(
                item.counted === item.declared || item.note,
                "Describe la diferencia detectada.",
              );
              item.method = str(form, "method");
              item.inspector = people[draft.role];
              item.status = protocol.required ? "En calidad" : "Por confirmar";
              item.accepted = protocol.required ? null : item.counted;
              const batch = draft.batches.find((row) => row.id === purchase.batch);
              if (batch && protocol.required && purchase.phase !== "Corte")
                batch.phase = "En calidad";
              record(draft, "Recuento físico · " + item.counted + " unidades", item.id, "almacen");
            })
          }
        >
          <Field label="Método" name="method" options={methods} value={receipt.method} />
          <div className="counter">
            <Button
              type="button"
              variant="outline"
              onPress={() => setCount(Math.max(0, count - 1))}
            >
              −
            </Button>
            <label className="field">
              <span>Unidades contadas</span>
              <input
                type="number"
                name="count"
                value={count}
                min={0}
                required
                onChange={(event) => setCount(Number(event.target.value))}
              />
            </label>
            <Button type="button" variant="outline" onPress={() => setCount(count + 1)}>
              +
            </Button>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onPress={() => setCount(receipt.declared)}
          >
            Coincide con el albarán ({receipt.declared})
          </Button>
          <Field
            label="Diferencias y observaciones"
            name="note"
            type="textarea"
            value={receipt.note}
          />
        </Form>
      </Modal>
      <Modal
        title="Control de calidad"
        description={
          "Muestra prevista: " +
          Math.ceil(((receipt.counted ?? 0) * protocol.sample) / 100) +
          " unidades."
        }
        open={dialog === "En calidad"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Registrar resultado"
          onSubmit={(form) =>
            save("Control de calidad registrado", (draft, item) => {
              requireThat(
                item.counted !== null &&
                  (item.status === "En calidad" ||
                    (item.status === "Por confirmar" && !protocol.required)),
                "El recuento todavía no está disponible.",
              );
              const accepted = num(form, "accepted");
              const note = str(form, "note");
              const checks = Object.fromEntries(
                protocol.checks.map((check) => [check, form.getAll("check").includes(check)]),
              );
              requireThat(
                accepted >= 0 && accepted <= item.counted,
                "Revisa las unidades aceptadas.",
              );
              requireThat(
                (accepted === item.counted && Object.values(checks).every(Boolean)) || note,
                "Registra la incidencia o la observación de calidad.",
              );
              requireThat(
                !Object.values(checks).some((value) => !value) ||
                  accepted < item.counted ||
                  item.counted === 0,
                "Bloquea las unidades afectadas por los controles no conformes.",
              );
              item.accepted = accepted;
              item.checks = checks;
              item.note = note;
              item.photo = photo;
              item.inspector = people[draft.role];
              item.qualityDate = day();
              item.status = "Por confirmar";
              if (accepted < item.counted)
                addIssue(
                  draft,
                  "Mercancía bloqueada en " + item.id,
                  "",
                  item.id,
                  "produccion",
                  note,
                );
              record(
                draft,
                "Calidad · " +
                  accepted +
                  " aceptadas · " +
                  (item.counted - accepted) +
                  " bloqueadas",
                item.id,
                "almacen",
              );
            })
          }
        >
          <div className="check-list">
            {protocol.checks.map((item) => (
              <Check name="check" value={item} label={item} key={item} />
            ))}
          </div>
          <Field
            label="Unidades aceptadas"
            name="accepted"
            type="number"
            value={receipt.counted ?? 0}
            min={0}
            max={receipt.counted ?? 0}
            required
          />
          <Field
            label="Observaciones de calidad"
            name="note"
            type="textarea"
            value={receipt.note}
          />
          <label className="field">
            <span>Fotografía de la discrepancia</span>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (file.size > 750_000) {
                  event.target.setCustomValidity("Selecciona una imagen de hasta 750 KB.");
                  return;
                }
                event.target.setCustomValidity("");
                const reader = new FileReader();
                reader.onload = () => setPhoto(String(reader.result));
                reader.readAsDataURL(file);
              }}
            />
          </label>
        </Form>
      </Modal>
      <Modal
        title="Confirmar entrada de mercancía"
        description="El albarán definitivo reflejará las unidades aceptadas. Esta acción actualiza las existencias y el pedido de proveedor."
        open={dialog === "Por confirmar"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Confirmar albarán"
          cancel={() => setDialog("")}
          onSubmit={() => save("Albarán confirmado y stock actualizado", registerReceipt)}
        >
          <Meta
            items={[
              ["Unidades aceptadas", receipt.accepted ?? 0],
              ["Bloqueadas", blocked],
              ["Responsable", receipt.inspector || roles[state.role]],
            ]}
          />
        </Form>
      </Modal>
    </>
  );
}
