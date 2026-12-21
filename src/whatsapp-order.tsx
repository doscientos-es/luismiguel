import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  Package,
  Plus,
  ScanLine,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import {
  clientName,
  clients,
  date,
  nextId,
  now,
  number,
  orderValue,
  money,
  products,
  sizes,
  time,
  type Message,
} from "./model";
import { recordPath } from "./navigation";
import { useWorkspace } from "./store";
import { Badge, Button, Field, Form, IconButton, str } from "./ui";
import { extractWhatsAppLines, projectWhatsAppLines, type DraftLine } from "./whatsapp-order-model";
import { registerOrder, requireThat } from "./workflows";
import "./whatsapp-order.css";

export function WhatsAppOrder({
  initial,
  back,
  jump,
}: {
  initial?: string;
  back: () => void;
  jump: (path: string) => void;
}) {
  const { state, update } = useWorkspace();
  const messages = state.messages.filter((item) => item.channel === "WhatsApp");
  const [selected, setSelected] = useState(initial || "");
  const [paste, setPaste] = useState(false);
  const message = messages.find((item) => item.id === selected);
  return (
    <section className="wa-workbench" aria-label="Pedido desde WhatsApp">
      <header className="wa-header">
        <Button
          variant="ghost"
          size="sm"
          onPress={paste ? () => setPaste(false) : message ? () => setSelected("") : back}
        >
          <ArrowLeft size={15} /> {paste || message ? "Mensajes" : "Conversación"}
        </Button>
        <h2>
          <MessageCircle size={16} /> Pedido desde WhatsApp
        </h2>
      </header>
      {paste ? (
        <div className="wa-picker">
          <Form
            submit="Preparar propuesta"
            onSubmit={(form) => {
              let id = "";
              if (
                update("", (draft) => {
                  const text = str(form, "message");
                  const client = clients.find((item) => item.id === str(form, "client"));
                  requireThat(
                    client && text && text.length <= 8000,
                    "Selecciona un cliente y revisa el contenido del mensaje.",
                  );
                  const existing = draft.messages.find(
                    (item) =>
                      item.channel === "WhatsApp" &&
                      item.client === client.id &&
                      item.text === text,
                  );
                  if (existing) {
                    id = existing.id;
                    return;
                  }
                  id = nextId("MSG", draft.messages);
                  draft.messages.unshift({
                    id,
                    name: client.contact,
                    client: client.id,
                    channel: "WhatsApp",
                    subject: "Solicitud de pedido",
                    text,
                    date: now(),
                    link: "",
                    action: "Pedido",
                    ref: "",
                    qty: 0,
                    read: true,
                    replies: [],
                    applied: false,
                  });
                })
              ) {
                setPaste(false);
                setSelected(id);
              }
            }}
          >
            <Field
              label="Cliente"
              name="client"
              options={[
                { value: "", label: "Seleccionar cliente" },
                ...clients.map((item) => ({ value: item.id, label: item.name })),
              ]}
              required
            />
            <Field label="Mensaje de WhatsApp" name="message" type="textarea" required />
          </Form>
        </div>
      ) : message ? (
        <Review key={message.id + ":" + message.text} message={message} jump={jump} />
      ) : (
        <div className="wa-picker">
          <div className="wa-proposal-heading">
            <h3>Selecciona un mensaje</h3>
            <Button variant="outline" size="sm" onPress={() => setPaste(true)}>
              <Plus size={15} /> Pegar mensaje
            </Button>
          </div>
          {messages.length ? (
            messages.map((item) => (
              <button
                type="button"
                className="wa-message-option"
                key={item.id}
                onClick={() => setSelected(item.id)}
              >
                <span className="wa-avatar">
                  {item.name
                    .split(" ")
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join("")}
                </span>
                <span>
                  <span>
                    {item.name} · {clientName(item.client)}
                  </span>
                  <small>
                    {item.subject} · {date(item.date)}
                  </small>
                </span>
                {item.applied ? <Badge tone="green">Convertido</Badge> : <ArrowRight size={16} />}
              </button>
            ))
          ) : (
            <p>No hay mensajes de WhatsApp en tu bandeja.</p>
          )}
        </div>
      )}
    </section>
  );
}

function Review({ message, jump }: { message: Message; jump: (path: string) => void }) {
  const { state, update } = useWorkspace();
  const [extraction] = useState(() => extractWhatsAppLines(message));
  const [rows, setRows] = useState(extraction.lines);
  const [client, setClient] = useState(message.client);
  const [reviewed, setReviewed] = useState(false);
  const [reserve, setReserve] = useState(true);
  const [evidence, setEvidence] = useState("");
  const created = message.applied ? message.link : "";
  const projected = projectWhatsAppLines(state, rows);
  const qty = projected.reduce((sum, item) => sum + (item.line?.qty ?? 0), 0);
  const immediate = projected.reduce((sum, item) => sum + item.immediate, 0);
  const amount = projected.reduce(
    (sum, item) => sum + (item.line ? item.line.qty * item.line.price : 0),
    0,
  );
  function edit(row: DraftLine, value: Partial<DraftLine>) {
    setRows((previous) =>
      previous.map((item) => (item.id === row.id ? { ...item, ...value } : item)),
    );
  }
  function submit() {
    update("Pedido registrado y enlazado al WhatsApp", (draft) => {
      const current = draft.messages.find((item) => item.id === message.id);
      requireThat(
        current?.channel === "WhatsApp" && current.text === message.text,
        "El mensaje ha cambiado. Vuelve a abrir la propuesta.",
      );
      const latest = projectWhatsAppLines(draft, rows);
      requireThat(
        latest.length && latest.every((item) => item.line),
        "Completa el artículo, talla y cantidad de cada línea.",
      );
      registerOrder(
        draft,
        {
          client,
          office: "01",
          kind: "Nueva venta",
          priority: false,
          lines: latest.map((item) => item.line!),
          note: "Solicitud recibida por WhatsApp · " + current.id,
        },
        { source: current.id, allocate: reserve },
      );
    });
  }
  const saved = state.orders.find((item) => item.id === created);
  return (
    <div className="wa-review">
      <aside className="wa-original" aria-label="Mensaje original">
        <div className="wa-contact">
          <span className="wa-avatar">
            <MessageCircle size={17} />
          </span>
          <div>
            <span>{message.name}</span>
            <small>WhatsApp · {date(message.date)}</small>
          </div>
        </div>
        <div className="wa-bubble">
          <p>
            {message.text.split(/[\n;]/).map((line, index) => (
              <span key={index} data-match={evidence === line.trim() || undefined}>
                {line}
                {"\n"}
              </span>
            ))}
          </p>
          <small>{time(message.date)}</small>
        </div>
      </aside>
      {created ? (
        <section className="wa-success" aria-live="polite">
          <CheckCircle2 size={37} strokeWidth={1.45} />
          <h3>{created} · Pedido registrado</h3>
          {saved && (
            <p>
              {clientName(saved.client)} · {saved.lines.length} líneas ·{" "}
              {number(saved.lines.reduce((sum, row) => sum + row.qty, 0))} uds ·{" "}
              {money(orderValue(saved))}
            </p>
          )}
          <p>El mensaje y el pedido han quedado vinculados.</p>
          <div>
            <Button onPress={() => jump(recordPath(created))}>
              Ver pedido <ArrowRight size={15} />
            </Button>
            <Button variant="outline" onPress={() => jump("/pedidos")}>
              Ir a Pedidos
            </Button>
          </div>
        </section>
      ) : (
        <div className="wa-proposal">
          <div className="wa-proposal-heading">
            <h3>
              <ScanLine size={17} /> Propuesta de pedido
            </h3>
            <Badge tone="amber">Pendiente de confirmar</Badge>
          </div>
          <label className="field wa-client">
            <span>Cliente</span>
            <select value={client} onChange={(event) => setClient(event.target.value)}>
              <option value="">Selecciona un cliente</option>
              {clients.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <div className="wa-summary" aria-label="Cobertura del pedido">
            <div>
              <span>Unidades</span>
              <span>{number(qty)}</span>
            </div>
            <div>
              <span>Con stock</span>
              <span>{number(immediate)}</span>
            </div>
            <div>
              <span>Por aprovisionar</span>
              <span>{number(qty - immediate)}</span>
            </div>
            <div>
              <span>Base del pedido</span>
              <span>{money(amount)}</span>
            </div>
          </div>
          {qty > 0 && (
            <div
              className="wa-meter"
              role="meter"
              aria-label="Unidades con stock"
              aria-valuemin={0}
              aria-valuemax={qty}
              aria-valuenow={immediate}
            >
              <span style={{ width: (immediate / qty) * 100 + "%" }} />
            </div>
          )}
          <div className="wa-lines">
            {projected.map((item, index) => (
              <div className="wa-line" key={item.id}>
                <label>
                  <span>Artículo</span>
                  <select
                    aria-label={"Artículo línea " + (index + 1)}
                    value={item.ref}
                    onChange={(event) => edit(item, { ref: event.target.value })}
                  >
                    <option value="">Seleccionar</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Talla</span>
                  <select
                    aria-label={"Talla línea " + (index + 1)}
                    value={item.size}
                    onChange={(event) => edit(item, { size: event.target.value })}
                  >
                    <option value="">—</option>
                    {sizes.map((size) => (
                      <option key={size}>{size}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Uds.</span>
                  <input
                    aria-label={"Cantidad línea " + (index + 1)}
                    type="number"
                    min={1}
                    value={item.qty || ""}
                    onChange={(event) => edit(item, { qty: Number(event.target.value) })}
                  />
                </label>
                <IconButton
                  label={"Quitar línea " + (index + 1)}
                  variant="ghost"
                  size="sm"
                  onPress={() =>
                    setRows((previous) => previous.filter((row) => row.id !== item.id))
                  }
                >
                  <Trash2 size={15} />
                </IconButton>
                {item.line && (
                  <div className="wa-line-coverage">
                    <Package size={13} />
                    {item.line.color} · {number(item.immediate)} en stock
                    {item.immediate < item.qty &&
                      (item.eta
                        ? " · Entrada prevista " + date(item.eta)
                        : " · Sin entrada confirmada")}
                    {item.evidence && (
                      <button
                        className="wa-evidence"
                        type="button"
                        aria-pressed={evidence === item.evidence}
                        onClick={() =>
                          setEvidence((previous) =>
                            previous === item.evidence ? "" : item.evidence,
                          )
                        }
                      >
                        Ver en mensaje
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onPress={() =>
              setRows((previous) => [
                ...previous,
                { id: nextId("L", previous), ref: "", size: "", qty: 0, evidence: "" },
              ])
            }
          >
            <Plus size={15} /> Añadir línea
          </Button>
          {extraction.unresolved.length > 0 && (
            <div className="wa-review-warning">
              <p>Revisa estos fragmentos antes de confirmar:</p>
              <ul>
                {extraction.unresolved.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
              <label>
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(event) => setReviewed(event.target.checked)}
                />{" "}
                Fragmentos revisados
              </label>
            </div>
          )}
          <div className="wa-confirm">
            <label>
              <input
                type="checkbox"
                checked={reserve}
                onChange={(event) => setReserve(event.target.checked)}
              />{" "}
              Acoplar el stock disponible
            </label>
            <Button
              isDisabled={
                !client ||
                !rows.length ||
                projected.some((item) => !item.line) ||
                (extraction.unresolved.length > 0 && !reviewed)
              }
              onPress={submit}
            >
              Confirmar pedido <ArrowRight size={15} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
