import { ArrowDownToLine, Check, FileCheck, Landmark, ReceiptText, ScanLine } from "lucide-react";
import { useState } from "react";
import { readSheet } from "read-excel-file/browser";
import {
  billing,
  clientName,
  clients,
  date,
  day,
  daysAgo,
  invoiceValue,
  money,
  nextId,
  record,
  rounded,
  suppliers,
  type Invoice,
  type Movement,
  type Shipment,
} from "./model";
import { recordPath } from "./navigation";
import { useWorkspace } from "./store";
import {
  allOption,
  Badge,
  Button,
  Callout,
  Check as Checkbox,
  download,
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
  billShipments,
  expectedBase,
  postInvoices,
  readyToBill,
  reconcile,
  requireThat,
  suggestInvoice,
  validateInvoice,
} from "./workflows";

const back = { path: "/administracion", label: "Facturación y cobros" };
const views = [
  { id: "proveedores", label: "Facturas de proveedor" },
  { id: "clientes", label: "Facturación de clientes" },
  { id: "banco", label: "Conciliación bancaria" },
];

export function Finance({ id = "" }: { id?: string }) {
  const { state } = useWorkspace();
  const invoice = state.invoices.find((item) => item.id === id);
  const movement = state.movements.find((item) => item.id === id);
  if (invoice) return <InvoiceDetail key={id} invoice={invoice} />;
  if (movement) return <BankDetail key={id} movement={movement} />;
  if (id && !views.some((row) => row.id === id)) return <Empty title="Documento no encontrado" />;
  return <FinanceHome view={id || "proveedores"} />;
}

function FinanceHome({ view }: { view: string }) {
  const { state, update } = useWorkspace();
  const [dialog, setDialog] = useState("");
  const filter = useFilters();
  const go = useGo();
  const invoices = state.invoices.filter((item) => item.type === "Proveedor");
  const valid = invoices.filter((item) => item.status === "Validada");
  const due = state.shipments.filter((item) => item.due > 0 && !item.invoice);
  const open = state.movements.filter((item) => !item.matched);
  const suggestions = open
    .map((item) => ({ item, invoice: suggestInvoice(state, item) }))
    .filter((row) => row.invoice);
  return (
    <>
      <Header
        title="Facturación y cobros"
        description="Cotejo documental, contabilización y conciliación bancaria."
        actions={
          view === "banco" ? (
            <Button onPress={() => setDialog("bank")}>
              <ArrowDownToLine size={16} /> Importar extracto
            </Button>
          ) : view === "clientes" ? (
            <Button onPress={() => setDialog("bill")}>Preparar facturación</Button>
          ) : (
            <>
              <Button
                variant="outline"
                isDisabled={!valid.length}
                onPress={() => setDialog("post")}
              >
                Contabilizar lote
              </Button>
              <Button onPress={() => setDialog("scan")}>
                <ScanLine size={16} /> Digitalizar facturas
              </Button>
            </>
          )
        }
      />
      <div className="stats-grid compact-stats">
        <Stat
          label="Facturas por revisar"
          value={
            invoices.filter((item) => ["Con diferencias", "En revisión"].includes(item.status))
              .length
          }
          icon={<ReceiptText size={17} />}
        />
        <Stat
          label="Preparadas para contabilizar"
          value={valid.length}
          icon={<FileCheck size={17} />}
          tone="blue"
        />
        <Stat
          label="Albaranes por facturar"
          value={money(due.reduce((sum, item) => sum + item.due, 0))}
          icon={<ArrowDownToLine size={17} />}
          tone="amber"
        />
        <Stat
          label="Movimientos sin conciliar"
          value={open.length}
          icon={<Landmark size={17} />}
          tone="violet"
        />
      </div>
      <Panel>
        <Tabs
          value={view}
          items={views}
          onChange={(value) => {
            void go("/administracion/" + value);
          }}
        />
        {view === "proveedores" ? (
          <InvoiceGrid
            rows={invoices.filter(
              (item) =>
                matches(filter.q, item.id, item.number, item.party) &&
                (!filter.status || item.status === filter.status),
            )}
            supplier
            controls
          />
        ) : view === "clientes" ? (
          <>
            <div className="panel-heading">
              <div>
                <h2>Mercancía enviada pendiente de facturar</h2>
                <p>Revisa las instrucciones de cada expedición antes de emitir la factura.</p>
              </div>
            </div>
            <Grid
              rows={due.filter((item) =>
                matches(filter.q, item.id, item.order, clientName(item.client)),
              )}
              label="Facturación pendiente"
              toolbar={
                <SearchBox
                  value={filter.q ?? ""}
                  onChange={(value) => filter.set("q", value)}
                  placeholder="Buscar albarán o cliente…"
                />
              }
              columns={[
                {
                  id: "id",
                  label: "Albarán",
                  cell: (item) => (
                    <RowLink
                      path={recordPath(item.id)}
                      title={item.id}
                      sub={clientName(item.client) + " · " + item.order}
                    />
                  ),
                },
                {
                  id: "date",
                  label: "Expedido",
                  sort: (item) => item.date,
                  cell: (item) => date(item.date) + " · " + daysAgo(item.date) + " d",
                },
                { id: "bill", label: "Instrucción", cell: (item) => billing[item.bill] },
                {
                  id: "pending",
                  label: "Base pendiente",
                  num: true,
                  cell: (item) => money(item.due),
                },
                { id: "review", label: "Revisión", cell: (item) => date(item.review) },
                {
                  id: "status",
                  label: "Estado",
                  cell: (item) => (
                    <Badge tone={readyToBill(state, item) ? "green" : "amber"}>
                      {readyToBill(state, item) ? "Facturable" : "En espera"}
                    </Badge>
                  ),
                },
              ]}
            />
            <div className="panel-heading">
              <h2>Facturas emitidas</h2>
            </div>
            <InvoiceGrid
              rows={state.invoices.filter(
                (item) =>
                  item.type === "Cliente" && matches(filter.q, item.id, clientName(item.party)),
              )}
            />
          </>
        ) : (
          <Grid
            rows={state.movements.filter(
              (item) =>
                matches(filter.q, item.id, item.description) &&
                (!filter.status || (filter.status === "Conciliado") === item.matched),
            )}
            label="Movimientos bancarios"
            toolbar={
              <>
                <SearchBox
                  value={filter.q ?? ""}
                  onChange={(value) => filter.set("q", value)}
                  placeholder="Buscar concepto o movimiento…"
                />
                <Filter
                  value={filter.status ?? ""}
                  onChange={(value) => filter.set("status", value)}
                  options={[allOption(), "Conciliado", "Pendiente"]}
                />
                <Button
                  className="toolbar-end"
                  size="sm"
                  variant="outline"
                  isDisabled={!suggestions.length}
                  onPress={() => setDialog("reconcile")}
                >
                  <Check size={15} /> Revisar coincidencias ({suggestions.length})
                </Button>
              </>
            }
            columns={[
              {
                id: "id",
                label: "Movimiento",
                cell: (item) => (
                  <RowLink path={recordPath(item.id)} title={item.description} sub={item.id} />
                ),
              },
              {
                id: "date",
                label: "Fecha valor",
                sort: (item) => item.date,
                cell: (item) => date(item.date),
              },
              { id: "amount", label: "Importe", num: true, cell: (item) => money(item.amount) },
              {
                id: "invoice",
                label: "Factura",
                cell: (item) =>
                  item.matched ? item.invoice : suggestInvoice(state, item)?.id || "—",
              },
              {
                id: "status",
                label: "Estado",
                cell: (item) => (
                  <Badge>
                    {item.matched
                      ? "Conciliado"
                      : suggestInvoice(state, item)
                        ? "Coincidencia"
                        : "Pendiente"}
                  </Badge>
                ),
              },
            ]}
          />
        )}
      </Panel>
      {dialog === "scan" && <InvoiceScan close={() => setDialog("")} />}
      {dialog === "bank" && <BankImport close={() => setDialog("")} />}
      {dialog === "bill" && (
        <BillModal
          rows={due.filter((item) => readyToBill(state, item))}
          close={() => setDialog("")}
        />
      )}
      <Modal
        title="Contabilizar facturas validadas"
        description="Selecciona las facturas que se contabilizarán en este lote."
        open={dialog === "post"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Contabilizar selección"
          cancel={() => setDialog("")}
          onSubmit={(form) => {
            if (
              update("Lote de facturas contabilizado", (draft) =>
                postInvoices(draft, form.getAll("invoice").map(String)),
              )
            )
              setDialog("");
          }}
        >
          <div className="check-list">
            {valid.map((item) => (
              <Checkbox
                key={item.id}
                name="invoice"
                value={item.id}
                label={item.number + " · " + item.party + " · " + money(invoiceValue(item))}
                checked
              />
            ))}
          </div>
        </Form>
      </Modal>
      <Modal
        title="Confirmar coincidencias bancarias"
        description="Coincidencias por importe, sentido del pago y referencia."
        open={dialog === "reconcile"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Conciliar selección"
          onSubmit={(form) => {
            if (
              update("Movimientos conciliados", (draft) => {
                const ids = form.getAll("movement").map(String);
                requireThat(ids.length, "Selecciona al menos un movimiento.");
                for (const id of ids) {
                  const movement = draft.movements.find((item) => item.id === id)!;
                  const invoice = suggestInvoice(draft, movement);
                  requireThat(invoice, "Una coincidencia cambió. Revisa la selección.");
                  reconcile(draft, movement, invoice);
                }
              })
            )
              setDialog("");
          }}
        >
          <div className="check-list">
            {suggestions.map(({ item, invoice }) => (
              <Checkbox
                key={item.id}
                name="movement"
                value={item.id}
                checked
                label={item.id + " → " + invoice?.id + " · " + money(item.amount)}
              />
            ))}
          </div>
        </Form>
      </Modal>
    </>
  );
}

function InvoiceGrid({
  rows,
  supplier,
  controls,
}: {
  rows: Invoice[];
  supplier?: boolean;
  controls?: boolean;
}) {
  const filter = useFilters();
  return (
    <Grid
      rows={rows}
      label={supplier ? "Facturas de proveedor" : "Facturas de cliente"}
      toolbar={
        controls && (
          <>
            <SearchBox
              value={filter.q ?? ""}
              onChange={(value) => filter.set("q", value)}
              placeholder="Buscar factura o proveedor…"
            />
            <Filter
              value={filter.status ?? ""}
              options={[allOption(), "En revisión", "Con diferencias", "Validada", "Contabilizada"]}
              onChange={(value) => filter.set("status", value)}
            />
          </>
        )
      }
      columns={[
        {
          id: "number",
          label: "Factura",
          cell: (item) => <RowLink path={recordPath(item.id)} title={item.number} sub={item.id} />,
        },
        {
          id: "party",
          label: supplier ? "Proveedor" : "Cliente",
          cell: (item) => (supplier ? item.party : clientName(item.party)),
        },
        {
          id: "date",
          label: "Emisión",
          sort: (item) => item.date,
          cell: (item) => date(item.date),
        },
        {
          id: "due",
          label: "Vencimiento",
          sort: (item) => item.due,
          cell: (item) => date(item.due),
        },
        {
          id: "amount",
          label: "Total",
          num: true,
          sort: invoiceValue,
          cell: (item) => money(invoiceValue(item)),
        },
        {
          id: "status",
          label: "Estado",
          cell: (item) => (
            <Badge tone={item.paid ? "green" : undefined}>
              {item.paid ? "Cobrada" : item.status}
            </Badge>
          ),
        },
      ]}
    />
  );
}

function InvoiceScan({ close }: { close: () => void }) {
  const { state, update } = useWorkspace();
  const go = useGo();
  const [originals, setOriginals] = useState<{ name: string; data: string }[]>([]);
  const [fileError, setFileError] = useState("");
  const files = originals.map((item) => item.name);
  const [party, setParty] = useState(suppliers[0]);
  const [docs, setDocs] = useState<string[]>([]);
  const receipts = state.receipts.filter(
    (item) =>
      item.status === "Confirmada" &&
      state.purchases.find((row) => row.id === item.purchase)?.supplier === party,
  );
  const value = expectedBase(state, { docs } as Invoice);
  return (
    <Modal
      title="Incorporar facturas de proveedor"
      description="Vincula la documentación y comprueba la lectura antes de enviar a revisión."
      open
      onClose={close}
      wide
    >
      <Form
        submit="Guardar en bandeja de revisión"
        onSubmit={(form) => {
          if (fileError) return;
          let first = "";
          if (
            update("Documentos incorporados a facturación", (draft) => {
              const numbers =
                files.length > 1
                  ? files.map((file) => file.replace(/\.[^.]+$/, ""))
                  : [str(form, "number")];
              requireThat(
                numbers.every(Boolean) &&
                  new Set(numbers.map((item) => item.toLowerCase())).size === numbers.length,
                "Revisa la numeración de las facturas.",
              );
              for (const [index, invoiceNumber] of numbers.entries()) {
                requireThat(
                  !draft.invoices.some(
                    (item) =>
                      item.party === party &&
                      item.number.toLowerCase() === invoiceNumber.toLowerCase(),
                  ),
                  "Factura ya registrada: " + invoiceNumber,
                );
                const id = nextId("FP", draft.invoices);
                const base = numbers.length > 1 && index > 0 ? 0 : num(form, "base");
                const linked = index === 0 ? docs : [];
                if (!first) first = id;
                const row: Invoice = {
                  id,
                  number: invoiceNumber,
                  type: "Proveedor",
                  party,
                  date: str(form, "date"),
                  due: str(form, "due"),
                  base,
                  vat: num(form, "vat"),
                  docs: linked,
                  file: files[index] ?? "",
                  original: originals[index]?.data,
                  note: str(form, "note"),
                  status: "En revisión",
                  paid: false,
                };
                if (!linked.length || Math.abs(expectedBase(draft, row) - base) > 0.01)
                  row.status = "Con diferencias";
                draft.invoices.unshift(row);
                record(draft, "Factura incorporada · " + row.status, id, "administracion");
              }
            })
          ) {
            close();
            if (files.length < 2) void go(recordPath(first));
          }
        }}
      >
        <label className="upload-field">
          <ScanLine size={22} />
          <strong>{files.length ? files.join(", ") : "Seleccionar facturas"}</strong>
          <span>PDF o imagen · admite varios archivos</span>
          <input
            aria-label="Archivos de facturas"
            type="file"
            accept=".pdf,image/*"
            multiple
            onChange={async (event) => {
              const picked = Array.from(event.target.files ?? []);
              setFileError("Leyendo documentos…");
              try {
                setOriginals(await readOriginals(picked));
                setFileError("");
              } catch (error) {
                setFileError(
                  error instanceof Error ? error.message : "No se pudieron leer los documentos.",
                );
              }
            }}
          />
        </label>
        {fileError && <p role="status">{fileError}</p>}
        <div className="fields">
          <Field
            label="Proveedor"
            name="party"
            value={party}
            options={suppliers}
            onChange={(value) => {
              setParty(value);
              setDocs([]);
            }}
          />
          <Field
            key={files[0] ?? "none"}
            label="Número de factura"
            name="number"
            value={files[0]?.replace(/\.[^.]+$/, "") || ""}
            required={files.length <= 1}
          />
          <Field label="Fecha de emisión" name="date" type="date" value={day()} required />
          <Field label="Vencimiento" name="due" type="date" value={day(30)} required />
        </div>
        <h3>Albaranes confirmados</h3>
        <div className="check-list">
          {receipts.length ? (
            receipts.map((item) => (
              <Checkbox
                key={item.id}
                label={item.doc + " · " + item.accepted + " aceptadas"}
                checked={docs.includes(item.id)}
                onChange={(checked) =>
                  setDocs((previous) =>
                    checked ? [...previous, item.id] : previous.filter((id) => id !== item.id),
                  )
                }
              />
            ))
          ) : (
            <p className="muted">Sin albaranes confirmados para este proveedor.</p>
          )}
        </div>
        <div className="fields">
          <Field
            key={value}
            label="Base de factura"
            name="base"
            type="number"
            step={0.01}
            value={value}
            required
          />
          <Field
            label="IVA (%)"
            name="vat"
            type="number"
            min={0}
            max={100}
            step={0.01}
            value={21}
            required
          />
        </div>
        <Field label="Descuentos, portes o abonos" name="note" type="textarea" />
        {files.length > 1 && (
          <Callout tone="blue">
            El primer documento conservará los campos revisados. Los demás quedarán en la bandeja
            para completar su cotejo.
          </Callout>
        )}
      </Form>
    </Modal>
  );
}

function InvoiceDetail({ invoice }: { invoice: Invoice }) {
  const { state, update } = useWorkspace();
  const [dialog, setDialog] = useState("");
  const supplier = invoice.type === "Proveedor";
  const editable = supplier && ["En revisión", "Con diferencias"].includes(invoice.status);
  const base = expectedBase(state, invoice);
  const difference = rounded(invoice.base - base);
  const receipts = state.receipts.filter(
    (item) =>
      item.status === "Confirmada" &&
      state.purchases.find((row) => row.id === item.purchase)?.supplier === invoice.party,
  );
  function save(message: string, change: (draft: typeof state, item: Invoice) => void) {
    if (
      update(message, (draft) =>
        change(
          draft,
          draft.invoices.find((item) => item.id === invoice.id)!,
        ),
      )
    )
      setDialog("");
  }
  return (
    <>
      <Header
        title={invoice.number}
        description={
          invoice.type +
          " · " +
          (supplier ? invoice.party : clientName(invoice.party)) +
          " · " +
          date(invoice.date)
        }
        badge={<Badge>{invoice.status}</Badge>}
        back={back}
        actions={
          <>
            {editable && (
              <Button variant="outline" onPress={() => setDialog("edit")}>
                Editar cotejo
              </Button>
            )}
            {editable && (
              <Button onPress={() => setDialog("validate")}>
                <Check size={16} /> Validar factura
              </Button>
            )}
            {invoice.status === "Validada" && (
              <Button onPress={() => setDialog("post")}>Contabilizar</Button>
            )}
          </>
        }
      />
      {editable && (!invoice.docs.length || difference !== 0) && (
        <Callout>
          El documento requiere revisión:{" "}
          {invoice.docs.length
            ? money(difference) + " de diferencia respecto a los albaranes."
            : "no hay un albarán confirmado vinculado."}
        </Callout>
      )}
      <div className="detail-grid">
        <Panel title={supplier ? "Cotejo de pedido, albarán y factura" : "Albaranes facturados"}>
          {supplier && (
            <Meta
              items={[
                ["Base según albaranes", money(base)],
                ["Base de factura", money(invoice.base)],
                ["Diferencia", money(difference)],
              ]}
            />
          )}
          <div className="record-list">
            {invoice.docs.length ? (
              invoice.docs.map((id) => {
                const receipt = state.receipts.find((row) => row.id === id);
                const purchase = state.purchases.find((row) => row.id === receipt?.purchase);
                return (
                  <div key={id} className="between">
                    <RowLink
                      path={recordPath(id)}
                      title={receipt ? receipt.doc + " · " + id : id}
                      sub={
                        purchase
                          ? "Pedido " +
                            purchase.id +
                            " · " +
                            receipt?.accepted +
                            " × " +
                            money(purchase.price)
                          : "Documento vinculado"
                      }
                    />
                    {purchase && (
                      <NavLink className="ref" path={recordPath(purchase.id)}>
                        {purchase.id}
                      </NavLink>
                    )}
                  </div>
                );
              })
            ) : (
              <Empty
                title="Sin albaranes vinculados"
                description="Asocia las recepciones desde el cotejo de la factura."
              />
            )}
          </div>
        </Panel>
        <div className="stack">
          <Panel title="Datos contables">
            <Meta
              items={[
                ["Base imponible", money(invoice.base)],
                ["IVA", invoice.vat + "% · " + money(invoiceValue(invoice) - invoice.base)],
                ["Total", money(invoiceValue(invoice))],
                ["Vencimiento", date(invoice.due)],
                ["Estado de pago", invoice.paid ? "Conciliado" : "Pendiente"],
                ["Original", <OriginalDocument name={invoice.file} data={invoice.original} />],
                ["Observaciones", invoice.note || "—"],
              ]}
            />
          </Panel>
          <Panel title="Actividad">
            <Timeline events={state.events.filter((item) => item.target === invoice.id)} />
          </Panel>
        </div>
      </div>
      <Modal title="Editar cotejo" open={dialog === "edit"} onClose={() => setDialog("")}>
        <Form
          submit="Guardar cotejo"
          onSubmit={(form) =>
            save("Cotejo actualizado", (draft, item) => {
              requireThat(
                ["En revisión", "Con diferencias"].includes(item.status),
                "La factura ya está validada.",
              );
              const number = str(form, "number");
              requireThat(
                !draft.invoices.some(
                  (row) =>
                    row.id !== item.id &&
                    row.party === item.party &&
                    row.number.toLowerCase() === number.toLowerCase(),
                ),
                "El número de factura ya está registrado.",
              );
              item.number = number;
              item.base = num(form, "base");
              item.vat = num(form, "vat");
              item.due = str(form, "due");
              item.note = str(form, "note");
              item.docs = form.getAll("doc").map(String);
              item.status =
                item.docs.length && expectedBase(draft, item) === item.base
                  ? "En revisión"
                  : "Con diferencias";
              record(draft, "Cotejo documental actualizado", item.id, "administracion");
            })
          }
        >
          <div className="fields">
            <Field label="Número de factura" name="number" value={invoice.number} required />
            <Field
              label="Base"
              name="base"
              type="number"
              value={invoice.base}
              step={0.01}
              required
            />
            <Field
              label="IVA (%)"
              name="vat"
              type="number"
              min={0}
              max={100}
              value={invoice.vat}
              required
            />
            <Field label="Vencimiento" name="due" type="date" value={invoice.due} required />
          </div>
          <div className="check-list">
            {receipts.map((item) => (
              <Checkbox
                key={item.id}
                name="doc"
                value={item.id}
                label={item.doc}
                checked={invoice.docs.includes(item.id)}
              />
            ))}
          </div>
          <Field label="Observaciones" name="note" type="textarea" value={invoice.note} />
        </Form>
      </Modal>
      <Modal
        title="Validar factura de proveedor"
        description="La factura pasará a la cola de contabilización."
        open={dialog === "validate"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Confirmar validación"
          onSubmit={(form) =>
            save("Factura validada", (draft, item) =>
              validateInvoice(draft, item, str(form, "reason")),
            )
          }
        >
          <Meta
            items={[
              ["Factura", invoice.number],
              ["Total", money(invoiceValue(invoice))],
              ["Diferencia", money(difference)],
            ]}
          />
          <Field
            label="Motivo u observaciones de revisión"
            name="reason"
            type="textarea"
            required={!invoice.docs.length || difference !== 0}
            value={invoice.note}
          />
        </Form>
      </Modal>
      <Modal
        title="Contabilizar factura"
        description={
          "Se registrará " + invoice.number + " por " + money(invoiceValue(invoice)) + "."
        }
        open={dialog === "post"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Contabilizar factura"
          cancel={() => setDialog("")}
          onSubmit={() =>
            save("Factura contabilizada", (draft, item) => postInvoices(draft, [item.id]))
          }
        />
      </Modal>
    </>
  );
}

function BillModal({ rows, close }: { rows: Shipment[]; close: () => void }) {
  const { update } = useWorkspace();
  const go = useGo();
  const [client, setClient] = useState(rows[0]?.client ?? "");
  return (
    <Modal title="Preparar factura de cliente" open onClose={close}>
      {rows.length ? (
        <Form
          submit="Emitir factura"
          onSubmit={(form) => {
            let id = "";
            if (
              update("Factura de cliente emitida", (draft) => {
                id = billShipments(draft, form.getAll("shipment").map(String));
              })
            ) {
              close();
              void go(recordPath(id));
            }
          }}
        >
          <Field
            label="Cliente"
            name="client"
            options={clients
              .filter((item) => rows.some((row) => row.client === item.id))
              .map((item) => ({ value: item.id, label: item.name }))}
            value={client}
            onChange={setClient}
          />
          <div className="check-list">
            {rows
              .filter((item) => item.client === client)
              .map((item) => (
                <Checkbox
                  key={item.id}
                  name="shipment"
                  value={item.id}
                  label={item.id + " · " + item.order + " · " + money(item.due)}
                  checked
                />
              ))}
          </div>
        </Form>
      ) : (
        <Empty
          title="Sin albaranes facturables"
          description="Revisa las instrucciones de expedición para liberar un albarán."
        />
      )}
    </Modal>
  );
}

type ImportCell = string | number | boolean | Date | null;
function parseDate(value: ImportCell) {
  if (value instanceof Date && Number.isFinite(value.getTime()))
    return value.toISOString().slice(0, 10);
  const text = String(value ?? "").trim();
  const local = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const result = local
    ? local[3] + "-" + local[2].padStart(2, "0") + "-" + local[1].padStart(2, "0")
    : text;
  return /^\d{4}-\d{2}-\d{2}$/.test(result) &&
    !Number.isNaN(Date.parse(result)) &&
    new Date(result).toISOString().slice(0, 10) === result
    ? result
    : "";
}
function parseAmount(value: ImportCell) {
  if (typeof value === "number") return value;
  const text = String(value ?? "").replace(/[^\d.,-]/g, "");
  return text
    ? Number(text.includes(",") ? text.replaceAll(".", "").replace(",", ".") : text)
    : NaN;
}
function csv(text: string) {
  const input = text.replace(/^\uFEFF/, "");
  const first = input.split(/\r?\n/, 1)[0];
  const delimiter = first.includes(";") ? ";" : first.includes("\t") ? "\t" : ",";
  const rows: string[][] = [[]];
  let token = "",
    quoted = false;
  for (let index = 0; index < input.length; index++) {
    const character = input[index];
    if (character === '"') {
      if (quoted && input[index + 1] === '"') {
        token += '"';
        index++;
      } else quoted = !quoted;
    } else if (!quoted && character === delimiter) {
      rows.at(-1)!.push(token);
      token = "";
    } else if (!quoted && character === "\n") {
      rows.at(-1)!.push(token.replace(/\r$/, ""));
      rows.push([]);
      token = "";
    } else token += character;
  }
  rows.at(-1)!.push(token);
  return rows.filter((row) => row.some((value) => value.trim()));
}

function BankImport({ close }: { close: () => void }) {
  const { update } = useWorkspace();
  const [preview, setPreview] = useState<Omit<Movement, "id" | "matched" | "invoice">[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function parse(file?: File) {
    setError("");
    setPreview([]);
    if (!file) return;
    setLoading(true);
    try {
      requireThat(file.size <= 2_000_000, "El extracto debe ocupar menos de 2 MB.");
      const input: ImportCell[][] = file.name.toLowerCase().endsWith(".xlsx")
        ? await readSheet(file)
        : csv(await file.text());
      const headers = input.shift()?.map((value) => String(value).trim().toLowerCase()) ?? [];
      const find = (...names: string[]) => headers.findIndex((value) => names.includes(value));
      const when = find("fecha", "fecha valor", "fecha operación", "date"),
        concept = find("concepto", "descripción", "descripcion", "description"),
        amount = find("importe", "cantidad", "amount");
      requireThat(
        when >= 0 && concept >= 0 && amount >= 0,
        "El archivo debe incluir las columnas Fecha, Concepto e Importe.",
      );
      requireThat(input.length <= 1000, "Importa como máximo 1.000 movimientos por archivo.");
      const rows = input
        .filter((row) => row.some((value) => value !== null && value !== ""))
        .map((row, index) => {
          const date = parseDate(row[when]),
            description = String(row[concept] ?? "").trim(),
            amountValue = parseAmount(row[amount]);
          requireThat(
            date && description && Number.isFinite(amountValue) && amountValue !== 0,
            "Revisa la fecha, el concepto y el importe de la fila " + (index + 2) + ".",
          );
          return { date, description, amount: rounded(amountValue) };
        });
      requireThat(rows.length, "El extracto no contiene movimientos.");
      setPreview(rows);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo leer el extracto.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Modal
      title="Importar extracto bancario"
      description="Carga un archivo Excel (.xlsx) o CSV con fecha, concepto e importe."
      open
      onClose={close}
      wide
    >
      <div className="form">
        <label className="upload-field">
          <ArrowDownToLine size={21} />
          <strong>Seleccionar extracto</strong>
          <input
            type="file"
            accept=".xlsx,.csv,.tsv"
            aria-label="Extracto bancario"
            onChange={(event) => {
              void parse(event.target.files?.[0]);
            }}
          />
        </label>
        <Button
          variant="outline"
          size="sm"
          onPress={() =>
            download(
              "plantilla-extracto.csv",
              "Fecha;Concepto;Importe\n" + day() + ";TRANSFERENCIA GRUPO ALTAMAR FC-4025;21780,00",
            )
          }
        >
          Descargar plantilla CSV
        </Button>
        {loading && <p role="status">Leyendo movimientos…</p>}
        {error && <Callout tone="red">{error}</Callout>}
        {preview.length > 0 && (
          <>
            <div className="record-list">
              {preview.slice(0, 5).map((item, index) => (
                <div key={index} className="between">
                  <span className="cell-stack">
                    <strong>{item.description}</strong>
                    <small>{date(item.date)}</small>
                  </span>
                  <strong>{money(item.amount)}</strong>
                </div>
              ))}
            </div>
            <div className="form-actions">
              <Button
                onPress={() => {
                  if (
                    update("Extracto incorporado. Coincidencias listas para revisar.", (draft) => {
                      let added = 0;
                      for (const row of preview) {
                        if (
                          draft.movements.some(
                            (item) =>
                              item.amount === row.amount &&
                              item.date === row.date &&
                              item.description.toLowerCase() === row.description.toLowerCase(),
                          )
                        )
                          continue;
                        draft.movements.unshift({
                          ...row,
                          id: nextId("MB", draft.movements),
                          matched: false,
                          invoice: "",
                        });
                        added++;
                      }
                      requireThat(
                        added,
                        "Todos los movimientos de este extracto ya estaban registrados.",
                      );
                      record(
                        draft,
                        added + " movimientos importados",
                        draft.movements[0].id,
                        "administracion",
                      );
                    })
                  )
                    close();
                }}
              >
                Importar {preview.length} {preview.length === 1 ? "movimiento" : "movimientos"}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function BankDetail({ movement }: { movement: Movement }) {
  const { state, update } = useWorkspace();
  const [dialog, setDialog] = useState(false);
  const suggested = suggestInvoice(state, movement);
  const candidates = state.invoices.filter(
    (item) =>
      !item.paid &&
      ["Emitida", "Contabilizada"].includes(item.status) &&
      (item.type === "Cliente" ? movement.amount > 0 : movement.amount < 0),
  );
  return (
    <>
      <Header
        title={movement.id}
        description={movement.description}
        badge={<Badge>{movement.matched ? "Conciliado" : "Pendiente"}</Badge>}
        back={{ path: "/administracion/banco", label: "Conciliación bancaria" }}
        actions={
          !movement.matched && <Button onPress={() => setDialog(true)}>Conciliar movimiento</Button>
        }
      />
      <Panel title="Detalle del movimiento">
        <Meta
          items={[
            ["Fecha valor", date(movement.date)],
            ["Importe", money(movement.amount)],
            [
              "Factura",
              movement.invoice ? (
                <NavLink path={recordPath(movement.invoice)}>{movement.invoice}</NavLink>
              ) : suggested ? (
                <NavLink path={recordPath(suggested.id)}>{suggested.id} · coincidencia</NavLink>
              ) : (
                "Sin coincidencia"
              ),
            ],
          ]}
        />
      </Panel>
      <Modal title="Conciliar movimiento" open={dialog} onClose={() => setDialog(false)}>
        <Form
          submit="Confirmar conciliación"
          onSubmit={(form) => {
            if (
              update("Movimiento conciliado", (draft) => {
                const invoice = draft.invoices.find((item) => item.id === str(form, "invoice"));
                requireThat(invoice, "Selecciona una factura.");
                reconcile(
                  draft,
                  draft.movements.find((item) => item.id === movement.id)!,
                  invoice,
                );
              })
            )
              setDialog(false);
          }}
        >
          <Field
            label="Factura"
            name="invoice"
            options={[
              allOption("Seleccionar factura"),
              ...candidates.map((item) => ({
                value: item.id,
                label: item.number + " · " + money(invoiceValue(item)),
              })),
            ]}
            value={suggested?.id ?? ""}
            required
          />
        </Form>
      </Modal>
    </>
  );
}
