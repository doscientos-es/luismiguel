import {
  ArrowRight,
  Check,
  ClipboardList,
  Mail,
  MessageCircle,
  MessagesSquare,
  Plus,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { NewOrder } from "./commercial";
import { OrderIntake } from "./whatsapp-order";
import {
  clientName,
  clients,
  date,
  day,
  nextId,
  productName,
  record,
  roles,
  time,
  type Issue,
  type Message,
  type Role,
} from "./model";
import { canAct, canOpen, recordPath, visibleRecord } from "./navigation";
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
  Panel,
  SearchBox,
  str,
  Tabs,
  Timeline,
  useFilters,
  useGo,
} from "./ui";
import { addIssue, requireThat, setEta, task } from "./workflows";

const icons = {
  WhatsApp: MessageCircle,
  Teams: MessagesSquare,
  Correo: Mail,
  "Texto pegado": ClipboardList,
};
const roleOptions = Object.entries(roles).map(([value, label]) => ({ value, label }));
const clientOptions = [
  allOption("Sin cliente asociado"),
  ...clients.map((item) => ({ value: item.id, label: item.name })),
];

function canRead(role: Role, message: Message) {
  if (role === "direccion") return true;
  if (role === "comercial") return Boolean(message.client) || message.channel === "Teams";
  if (role === "produccion") return message.action === "Retraso" || message.channel === "Teams";
  if (role === "almacen") return message.action === "Reclamación" || message.channel === "Teams";
  return message.channel === "Correo" || message.action === "Pedido";
}

export function Inbox({ id = "", suffix }: { id?: string; suffix?: string }) {
  const { state, update } = useWorkspace();
  const filter = useFilters();
  const go = useGo();
  const [dialog, setDialog] = useState("");
  const messages = state.messages.filter((item) => canRead(state.role, item));
  const selected = id ? messages.find((item) => item.id === id) : undefined;
  const tasks = state.tasks.filter(
    (item) => state.role === "direccion" || state.role === item.role,
  );
  const selectedTask = tasks.find((item) => item.id === id);
  const view =
    id === "tareas" || selectedTask ? "tasks" : id === "actividad" ? "activity" : "messages";
  if (
    selected &&
    suffix === "pedido" &&
    selected.action === "Pedido" &&
    canAct(state.role, "comercial", "administracion")
  ) {
    if (selected.channel === "WhatsApp" || selected.channel === "Texto pegado")
      return (
        <div className="wa-workbench-page">
          <OrderIntake
            initial={selected.id}
            back={() => void go(recordPath(selected.id))}
            jump={(path) => void go(path)}
          />
        </div>
      );
    if (selected.applied) return <Go path={recordPath(selected.link)} label="Ver pedido" />;
    return (
      <NewOrder
        source={selected.id}
        initialClient={selected.client}
        initialRef={selected.ref}
        initialQty={selected.qty}
        initialKind="Reposición"
      />
    );
  }
  const filtered = messages.filter(
    (item) =>
      matches(filter.q, item.name, item.subject, item.text, item.link) &&
      (!filter.status || item.channel === filter.status),
  );
  const active = selected ?? filtered[0];
  return (
    <>
      <Header
        title="Bandeja de entrada"
        actions={
          view === "tasks" ? (
            <Button onPress={() => setDialog("task")}>
              <Plus size={16} /> Nueva tarea
            </Button>
          ) : view === "messages" ? (
            <Button onPress={() => setDialog("message")}>
              <Plus size={16} /> Nueva comunicación
            </Button>
          ) : undefined
        }
      />
      <Panel>
        <Tabs
          value={view}
          items={[
            {
              id: "messages",
              label: "Comunicaciones",
              count: messages.filter((item) => !item.read).length,
            },
            { id: "tasks", label: "Tareas", count: tasks.filter((item) => !item.done).length },
            { id: "activity", label: "Actividad" },
          ]}
          onChange={(value) => {
            void go(
              value === "messages"
                ? "/bandeja"
                : value === "tasks"
                  ? "/bandeja/tareas"
                  : "/bandeja/actividad",
            );
          }}
        />
        {view === "activity" ? (
          <Timeline
            events={state.events.filter(
              (item) => state.role === "direccion" || item.area === state.role,
            )}
            paths={(target) =>
              visibleRecord(state, target) ? recordPath(target) : "/bandeja/actividad"
            }
          />
        ) : view === "tasks" ? (
          <Grid
            rows={
              selectedTask
                ? [selectedTask]
                : tasks.filter(
                    (item) =>
                      matches(filter.q, item.label, item.target) &&
                      (!filter.status || (filter.status === "Completadas") === item.done),
                  )
            }
            label="Tareas de trabajo"
            toolbar={
              <>
                <SearchBox
                  value={filter.q ?? ""}
                  onChange={(value) => filter.set("q", value)}
                  placeholder="Buscar tarea o referencia…"
                />
                <Filter
                  value={filter.status ?? ""}
                  options={[allOption("Todas las tareas"), "Pendientes", "Completadas"]}
                  onChange={(value) => filter.set("status", value)}
                />
              </>
            }
            columns={[
              {
                id: "status",
                label: "Estado",
                cell: (item) => (
                  <Button
                    aria-label={item.done ? "Reabrir " + item.label : "Completar " + item.label}
                    variant="outline"
                    size="sm"
                    onPress={() =>
                      update(item.done ? "Tarea reabierta" : "Tarea completada", (draft) => {
                        const row = draft.tasks.find((row) => row.id === item.id)!;
                        row.done = !row.done;
                        record(
                          draft,
                          row.done ? "Tarea completada" : "Tarea reabierta",
                          row.target || row.id,
                          row.role,
                        );
                      })
                    }
                  >
                    {item.done ? <Check size={15} /> : <span className="task-circle" />}
                  </Button>
                ),
              },
              {
                id: "task",
                label: "Tarea",
                cell: (item) => (
                  <span className="cell-stack">
                    <strong>{item.label}</strong>
                    <small>{roles[item.role]}</small>
                  </span>
                ),
              },
              {
                id: "link",
                label: "Vínculo",
                cell: (item) =>
                  item.target && visibleRecord(state, item.target) ? (
                    <NavLink className="ref" path={recordPath(item.target)}>
                      {item.target}
                    </NavLink>
                  ) : (
                    item.target || "—"
                  ),
              },
              {
                id: "date",
                label: "Revisión",
                sort: (item) => item.date,
                cell: (item) => date(item.date),
              },
            ]}
          />
        ) : (
          <div className="inbox-layout">
            <section className="inbox-list" aria-label="Conversaciones">
              <div className="inbox-filter">
                <SearchBox
                  value={filter.q ?? ""}
                  onChange={(value) => filter.set("q", value)}
                  placeholder="Buscar conversación…"
                />
                <Filter
                  value={filter.status ?? ""}
                  options={[allOption("Todos los canales"), ...Object.keys(icons)]}
                  onChange={(value) => filter.set("status", value)}
                  label="Canal"
                />
              </div>
              {filtered.map((item) => {
                const Icon = icons[item.channel];
                return (
                  <NavLink
                    path={recordPath(item.id)}
                    className={"inbox-row " + (active?.id === item.id ? "selected" : "")}
                    key={item.id}
                  >
                    <span
                      className={
                        "metric-icon " +
                        (item.channel === "WhatsApp"
                          ? "moss"
                          : item.channel === "Teams"
                            ? "violet"
                            : "blue")
                      }
                    >
                      <Icon size={16} />
                    </span>
                    <span className="inbox-identity">
                      <strong>{item.name}</strong>
                      <small>{item.subject}</small>
                    </span>
                    <span className="inbox-time">
                      {date(item.date)}
                      {!item.read && <i />}
                    </span>
                  </NavLink>
                );
              })}
              {!filtered.length && <Empty />}
            </section>
            {active ? (
              <MessageDetail key={active.id} message={active} />
            ) : (
              <Empty
                title="Sin conversaciones"
                description="Las comunicaciones del departamento aparecerán aquí."
              />
            )}
          </div>
        )}
      </Panel>
      <Modal title="Nueva tarea" open={dialog === "task"} onClose={() => setDialog("")}>
        <Form
          submit="Asignar tarea"
          onSubmit={(form) => {
            if (
              update("Tarea asignada", (draft) =>
                task(
                  draft,
                  str(form, "title"),
                  str(form, "role") as Role,
                  str(form, "link"),
                  str(form, "date"),
                ),
              )
            )
              setDialog("");
          }}
        >
          <Field label="Tarea" name="title" required />
          <Field label="Departamento" name="role" options={roleOptions} value={state.role} />
          <Field label="Referencia asociada" name="link" placeholder="PV-1048" />
          <Field label="Fecha de revisión" name="date" type="date" value={day()} required />
        </Form>
      </Modal>
      <Modal
        title="Registrar comunicación"
        description="Incorpora una conversación al historial del cliente o proveedor."
        open={dialog === "message"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Registrar comunicación"
          onSubmit={(form) => {
            let id = "";
            if (
              update("Comunicación registrada", (draft) => {
                id = nextId("MSG", draft.messages);
                draft.messages.unshift({
                  id,
                  name: str(form, "name"),
                  channel: str(form, "channel") as Message["channel"],
                  subject: str(form, "subject"),
                  text: str(form, "text"),
                  date: new Date().toISOString(),
                  client: str(form, "client"),
                  link: str(form, "link"),
                  action: "",
                  ref: "",
                  qty: 0,
                  read: true,
                  replies: [],
                  applied: false,
                });
                record(draft, "Comunicación registrada", id);
              })
            ) {
              setDialog("");
              if (state.role === "direccion") void go(recordPath(id));
            }
          }}
        >
          <div className="fields">
            <Field label="Remitente" name="name" required />
            <Field label="Canal" name="channel" options={Object.keys(icons)} />
            <Field label="Cliente" name="client" options={clientOptions} />
            <Field label="Referencia" name="link" />
          </div>
          <Field label="Asunto" name="subject" required />
          <Field label="Mensaje" name="text" type="textarea" required />
        </Form>
      </Modal>
    </>
  );
}

function MessageDetail({ message }: { message: Message }) {
  const { state, update } = useWorkspace();
  const [dialog, setDialog] = useState("");
  const [reply, setReply] = useState("");
  const Icon = icons[message.channel];
  function save(text: string, change: (draft: typeof state, item: Message) => void) {
    if (
      update(text, (draft) =>
        change(
          draft,
          draft.messages.find((row) => row.id === message.id)!,
        ),
      )
    ) {
      setDialog("");
      return true;
    }
    return false;
  }
  const proposal = {
    Pedido: "Preparar pedido",
    Retraso: "Revisar nueva fecha",
    Reclamación: "Registrar reclamación",
    Factura: "Abrir factura",
    "": "",
  };
  const canPropose =
    message.action === "Pedido"
      ? canAct(state.role, "comercial", "administracion")
      : message.action === "Retraso"
        ? canAct(state.role, "produccion")
        : message.action === "Factura"
          ? canOpen(state.role, "administracion")
          : Boolean(message.action);
  return (
    <section className="message-detail">
      <div className="message-heading">
        <div className="between">
          <span className="channel">
            <Icon size={15} />
            {message.channel}
          </span>
          {!message.read && (
            <Button
              variant="ghost"
              size="sm"
              onPress={() =>
                save("Comunicación leída", (_draft, item) => {
                  item.read = true;
                })
              }
            >
              Marcar leída
            </Button>
          )}
        </div>
        <h2>{message.subject}</h2>
        <p>
          {message.name} · {date(message.date)} · {time(message.date)}
        </p>
      </div>
      <div className="message-body">
        <p className="message-text">{message.text}</p>
        <div className="inline-links">
          {message.client && canOpen(state.role, "clientes") && (
            <NavLink path={"/clientes/" + message.client}>{clientName(message.client)}</NavLink>
          )}
          {message.link && visibleRecord(state, message.link) && (
            <NavLink path={recordPath(message.link)}>{message.link}</NavLink>
          )}
          <button type="button" className="text-button" onClick={() => setDialog("link")}>
            Editar asociación
          </button>
        </div>
        {!message.applied && message.action && canPropose && (
          <div className="proposal">
            <span className="metric-icon moss">
              <Sparkles size={17} />
            </span>
            <span>
              <strong>{proposal[message.action]}</strong>
              <small>
                {message.action === "Pedido"
                  ? message.channel === "WhatsApp"
                    ? "Revisar artículos y cantidades"
                    : message.qty + " ud · " + productName(message.ref)
                  : message.link + " · Revisar antes de confirmar"}
              </small>
            </span>
            {message.action === "Pedido" ? (
              <Go path={recordPath(message.id) + "/pedido"} label="Revisar" />
            ) : message.action === "Factura" ? (
              <Go path={recordPath(message.link)} label="Abrir" />
            ) : (
              <Button size="sm" variant="outline" onPress={() => setDialog("proposal")}>
                Revisar
              </Button>
            )}
          </div>
        )}
        {message.replies.map((item, index) => (
          <div key={index} className="message-reply">
            {item}
          </div>
        ))}
        <div className="message-actions">
          <Button size="sm" variant="outline" onPress={() => setDialog("task")}>
            <ClipboardList size={15} /> Asignar tarea
          </Button>
          <Button
            size="sm"
            variant="outline"
            onPress={() => {
              const order = state.orders.find((row) => row.id === message.link);
              const eta = order?.lines
                .map((line) => line.eta)
                .sort()
                .at(-1);
              setReply(
                eta
                  ? "Hola, " +
                      message.name.split(" ")[0] +
                      ". La disponibilidad prevista para " +
                      order!.id +
                      " es el " +
                      date(eta) +
                      ". Te avisaremos al confirmar la salida."
                  : "Hola, " +
                      message.name.split(" ")[0] +
                      ". Estamos revisando tu solicitud. Te confirmaremos la disponibilidad y el siguiente paso en cuanto quede validada.",
              );
            }}
          >
            <Sparkles size={15} /> Preparar respuesta
          </Button>
        </div>
        <form
          className="reply-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!reply.trim()) return;
            if (
              save("Respuesta registrada en la conversación", (draft, item) => {
                item.replies.push(reply.trim());
                item.read = true;
                record(draft, "Respuesta registrada", item.id);
              })
            )
              setReply("");
          }}
        >
          <textarea
            aria-label="Respuesta"
            rows={3}
            value={reply}
            placeholder={"Escribir una respuesta en " + message.channel + "…"}
            onChange={(event) => setReply(event.target.value)}
          />
          <Button type="submit" isDisabled={!reply.trim()}>
            Registrar respuesta <ArrowRight size={15} />
          </Button>
        </form>
      </div>
      <Modal
        title="Asignar tarea a otro departamento"
        open={dialog === "task"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Asignar tarea"
          onSubmit={(form) =>
            save("Tarea asignada", (draft, item) => {
              task(
                draft,
                str(form, "title"),
                str(form, "role") as Role,
                item.link || item.id,
                str(form, "date"),
              );
              record(draft, "Tarea creada desde " + item.channel, item.id);
            })
          }
        >
          <Field label="Tarea" name="title" value={message.subject} required />
          <Field label="Departamento" name="role" options={roleOptions} value="produccion" />
          <Field label="Revisar el" name="date" type="date" value={day()} required />
        </Form>
      </Modal>
      <Modal title="Editar asociación" open={dialog === "link"} onClose={() => setDialog("")}>
        <Form
          submit="Vincular comunicación"
          onSubmit={(form) =>
            save("Comunicación vinculada", (draft, item) => {
              const link = str(form, "link").toUpperCase();
              requireThat(
                !link ||
                  [
                    draft.orders,
                    draft.purchases,
                    draft.batches,
                    draft.shipments,
                    draft.invoices,
                    draft.issues,
                    draft.receipts,
                    draft.prospects,
                  ].some((rows) => rows.some((row) => row.id === link)),
                "No se encontró la referencia.",
              );
              item.client = str(form, "client");
              item.link = link;
              record(draft, "Asociación revisada", item.id);
            })
          }
        >
          <Field label="Cliente" name="client" value={message.client} options={clientOptions} />
          <Field label="Referencia asociada" name="link" value={message.link} />
        </Form>
      </Modal>
      <Modal
        title={proposal[message.action]}
        open={dialog === "proposal"}
        onClose={() => setDialog("")}
      >
        <Form
          submit="Confirmar propuesta"
          onSubmit={(form) =>
            save("Propuesta aplicada", (draft, item) => {
              requireThat(!item.applied, "La propuesta ya se aplicó.");
              if (item.action === "Retraso") {
                const batch = draft.batches.find((row) => row.id === item.link);
                requireThat(batch, "La orden de fabricación no está vinculada.");
                setEta(draft, batch, str(form, "eta"));
              } else if (item.action === "Reclamación") {
                const existing = draft.issues.find(
                  (row) => row.target === item.link && row.status !== "Resuelta",
                );
                item.link =
                  existing?.id ??
                  addIssue(draft, item.subject, item.client, item.link, "almacen", item.text);
              }
              item.applied = true;
              item.read = true;
            })
          }
        >
          {message.action === "Retraso" ? (
            <Field label="Nueva fecha prevista" name="eta" type="date" value={day(3)} required />
          ) : (
            <Callout tone="blue">Se vinculará el caso al albarán y se asignará a almacén.</Callout>
          )}
        </Form>
      </Modal>
    </section>
  );
}

export function Incidents({ id = "" }: { id?: string }) {
  const { state, update } = useWorkspace();
  const go = useGo();
  const filter = useFilters();
  const [dialog, setDialog] = useState(false);
  const issues = state.issues.filter(
    (item) =>
      ["direccion", "comercial", "administracion"].includes(state.role) || item.role === state.role,
  );
  const issue = issues.find((item) => item.id === id);
  if (issue) return <IssueDetail key={id} issue={issue} />;
  return (
    <>
      <Header
        title="Incidencias"
        actions={
          <Button onPress={() => setDialog(true)}>
            <Plus size={16} /> Nueva incidencia
          </Button>
        }
      />
      <Panel>
        <Grid
          rows={issues.filter(
            (item) =>
              matches(filter.q, item.id, item.title, clientName(item.client), item.target) &&
              (!filter.status || item.status === filter.status),
          )}
          label="Incidencias"
          toolbar={
            <>
              <SearchBox
                value={filter.q ?? ""}
                onChange={(value) => filter.set("q", value)}
                placeholder="Buscar incidencia o documento…"
              />
              <Filter
                value={filter.status ?? ""}
                onChange={(value) => filter.set("status", value)}
                options={[allOption(), "Abierta", "En revisión", "Resuelta"]}
              />
            </>
          }
          columns={[
            {
              id: "id",
              label: "Incidencia",
              cell: (item) => (
                <NavLink path={recordPath(item.id)} className="row-link">
                  <strong>{item.title}</strong>
                  <small>
                    {item.id} · {item.client ? clientName(item.client) : "Interna"}
                  </small>
                </NavLink>
              ),
            },
            { id: "target", label: "Documento", cell: (item) => item.target || "—" },
            { id: "role", label: "Asignada a", cell: (item) => roles[item.role] },
            {
              id: "date",
              label: "Fecha",
              sort: (item) => item.date,
              cell: (item) => date(item.date),
            },
            { id: "status", label: "Estado", cell: (item) => <Badge>{item.status}</Badge> },
          ]}
        />
      </Panel>
      <Modal open={dialog} onClose={() => setDialog(false)} title="Nueva incidencia">
        <Form
          submit="Registrar incidencia"
          onSubmit={(form) => {
            let id = "";
            if (
              update("Incidencia registrada", (draft) => {
                id = addIssue(
                  draft,
                  str(form, "title"),
                  str(form, "client"),
                  str(form, "target").toUpperCase(),
                  str(form, "role") as Role,
                  str(form, "note"),
                );
              })
            ) {
              setDialog(false);
              void go(recordPath(id));
            }
          }}
        >
          <Field label="Asunto" name="title" required />
          <div className="fields">
            <Field label="Cliente" name="client" options={clientOptions} />
            <Field label="Documento" name="target" placeholder="AL-6091" />
            <Field label="Departamento" name="role" options={roleOptions} value="almacen" />
          </div>
          <Field label="Descripción" name="note" type="textarea" required />
        </Form>
      </Modal>
    </>
  );
}

function IssueDetail({ issue }: { issue: Issue }) {
  const { state, update } = useWorkspace();
  const [dialog, setDialog] = useState(false);
  const shipment = state.shipments.find((item) => item.id === issue.target);
  const order = state.orders.find((item) => item.id === (shipment?.order || issue.target));
  const messages = state.messages.filter(
    (item) =>
      (item.link === issue.target ||
        item.link === issue.id ||
        (issue.client && item.client === issue.client)) &&
      canRead(state.role, item),
  );
  return (
    <>
      <Header
        title={issue.title}
        subtitle={
          issue.id + " · " + (issue.client ? clientName(issue.client) : "Operativa interna")
        }
        badge={<Badge>{issue.status}</Badge>}
        back={{ path: "/incidencias", label: "Incidencias" }}
        actions={<Button onPress={() => setDialog(true)}>Actualizar incidencia</Button>}
      />
      <div className="detail-grid">
        <div className="stack">
          <Panel title="Descripción y resolución">
            <Meta
              items={[
                ["Descripción", issue.note],
                ["Resolución", issue.resolution || "Pendiente"],
                ["Asignada a", roles[issue.role]],
                ["Registrada", date(issue.date)],
              ]}
            />
          </Panel>
          <Panel title="Comunicaciones relacionadas">
            <div className="record-list">
              {messages.length ? (
                messages.map((item) => (
                  <NavLink key={item.id} className="row-link" path={recordPath(item.id)}>
                    <strong>{item.subject}</strong>
                    <small>
                      {item.channel} · {date(item.date)}
                    </small>
                  </NavLink>
                ))
              ) : (
                <Empty title="Sin comunicaciones vinculadas" />
              )}
            </div>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Trazabilidad">
            <Meta
              items={[
                [
                  "Documento",
                  issue.target ? (
                    visibleRecord(state, issue.target) ? (
                      <NavLink path={recordPath(issue.target)}>{issue.target}</NavLink>
                    ) : (
                      issue.target
                    )
                  ) : (
                    "—"
                  ),
                ],
                [
                  "Pedido",
                  order ? (
                    visibleRecord(state, order.id) ? (
                      <NavLink path={recordPath(order.id)}>{order.id}</NavLink>
                    ) : (
                      order.id
                    )
                  ) : (
                    "—"
                  ),
                ],
                [
                  "Picking",
                  shipment?.pick ? (
                    visibleRecord(state, shipment.pick) ? (
                      <NavLink path={recordPath(shipment.pick)}>
                        {shipment.pick} · ver sesión
                      </NavLink>
                    ) : (
                      shipment.pick
                    )
                  ) : (
                    "—"
                  ),
                ],
              ]}
            />
          </Panel>
          <Panel title="Actividad">
            <Timeline events={state.events.filter((item) => item.target === issue.id)} />
          </Panel>
        </div>
      </div>
      <Modal open={dialog} onClose={() => setDialog(false)} title="Actualizar incidencia">
        <Form
          submit="Guardar incidencia"
          onSubmit={(form) => {
            if (
              update("Incidencia actualizada", (draft) => {
                const item = draft.issues.find((row) => row.id === issue.id)!;
                const status = str(form, "status") as Issue["status"];
                const role = str(form, "role") as Role;
                requireThat(
                  status !== "Resuelta" || str(form, "resolution"),
                  "Indica la resolución antes de cerrar.",
                );
                item.status = status;
                item.role = role;
                item.resolution = str(form, "resolution");
                const existing = draft.tasks.filter((row) => row.target === item.id);
                for (const row of existing) {
                  row.role = role;
                  row.done = status === "Resuelta";
                }
                record(draft, "Incidencia · " + status, item.id, role);
              })
            )
              setDialog(false);
          }}
        >
          <Field
            label="Estado"
            name="status"
            options={["Abierta", "En revisión", "Resuelta"]}
            value={issue.status}
          />
          <Field label="Departamento" name="role" options={roleOptions} value={issue.role} />
          <Field
            label="Resolución y acciones"
            name="resolution"
            type="textarea"
            value={issue.resolution}
          />
        </Form>
      </Modal>
    </>
  );
}
