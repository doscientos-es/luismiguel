import {
  activeOrder,
  availableUnits,
  batchQty,
  billing,
  clientName,
  clients,
  date,
  day,
  invoiceValue,
  money,
  orderPercent,
  orderStatus,
  pendingUnits,
  productName,
  record,
  roles,
  walletStats,
  type Role,
  type State,
} from "./model";
import { canAct, canOpen, recordPath, visibleRecord } from "./navigation";
import { requireThat, setEta, task } from "./workflows";

type Source = { path: string; label: string; detail?: string };
export type Proposal =
  | { kind: "task"; target: string; label: string; role: Role; date: string }
  | { kind: "eta"; target: string; date: string };
export type Answer = {
  text: string;
  sources?: Source[];
  context?: { ref?: string; client?: string };
  proposal?: Proposal;
  draft?: string;
  followups?: string[];
};

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const source = (id: string, detail?: string): Source => ({
  path: recordPath(id),
  label: id,
  detail,
});
const reference = (text: string) =>
  text
    .match(/\b(?:PV|OF|PC|RC|PK|AL|FC|FP|BOL|IN|TA|MSG)[ -]\d+\b/i)?.[0]
    .toUpperCase()
    .replace(" ", "-");

export function answerQuestion(
  state: State,
  prompt: string,
  previous: Answer["context"] = {},
): Answer {
  const query = normalize(prompt);
  const named = clients.find((item) => query.includes(normalize(item.name)));
  const explicit = reference(prompt);
  const ref = explicit ?? (named ? undefined : previous.ref);
  if (ref && !visibleRecord(state, ref))
    return {
      text: "Esa referencia queda fuera de los módulos de tu perfil. Puedo consultar los documentos a los que sí tienes acceso.",
    };
  const order = state.orders.find((item) => item.id === ref);
  const batch = state.batches.find((item) => item.id === ref);
  const client = named?.id ?? order?.client ?? previous.client;
  const context = { ref, client };

  if (/^(?:muestra |ver |dime las )?(?:mis )?tareas pendientes$/.test(query.trim())) {
    const tasks = state.tasks.filter(
      (item) => !item.done && (state.role === "direccion" || item.role === state.role),
    );
    return {
      text: tasks.length
        ? "Hay " + tasks.length + " tareas pendientes. Estas son las próximas:"
        : "Tu perfil está al día. No hay tareas pendientes.",
      sources: tasks.slice(0, 5).map((item) => source(item.id, item.label)),
    };
  }

  if (/saldo|bolsa|anticipo/.test(query) || ref?.startsWith("BOL-")) {
    if (!canOpen(state.role, "bolsas"))
      return {
        text: "La consulta de saldos está reservada a los perfiles con acceso a Bolsas económicas.",
      };
    const wallets = state.wallets.filter((item) =>
      ref?.startsWith("BOL-") ? item.id === ref : !client || item.client === client,
    );
    return {
      text: wallets.length
        ? wallets
            .map((item) => {
              const amounts = walletStats(state, item);
              return (
                clientName(item.client) +
                " · " +
                money(amounts.available) +
                " disponibles. Hay " +
                money(amounts.reserved) +
                " reservados y " +
                money(amounts.consumed) +
                " consumidos."
              );
            })
            .join("\n")
        : "No hay una bolsa económica asociada a esa referencia.",
      sources: wallets.map((item) => source(item.id, clientName(item.client))),
      context,
    };
  }
  if (/\b(crea|asigna|prepara|anota|programa)\b.*\b(tarea|revisar|recordatorio)\b/.test(query)) {
    const requestedRole = Object.keys(roles).find((key) =>
      query.includes(normalize(roles[key as Role])),
    ) as Role | undefined;
    return {
      text: "He preparado la tarea. Revisa el responsable, la fecha y el vínculo antes de guardarla.",
      context,
      proposal: {
        kind: "task",
        target: ref ?? "",
        label: ref ? "Revisar " + ref : prompt,
        date: query.includes("mañana") || query.includes("manana") ? day(1) : day(),
        role: requestedRole ?? (state.role === "direccion" ? "comercial" : state.role),
      },
    };
  }
  if (batch && /aplaza|mueve|cambia|actualiza|pospon/.test(query)) {
    if (!canAct(state.role, "produccion"))
      return {
        text: "Tu perfil puede consultar la previsión de esta orden. Producción puede modificarla.",
        context,
        sources: [source(batch.id)],
      };
    const eta =
      prompt.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] ?? (query.includes("manana") ? day(1) : batch.eta);
    return {
      text:
        "La previsión actual de " +
        batch.id +
        " es el " +
        date(batch.eta) +
        ". Al confirmar la nueva fecha, se actualizarán los pedidos vinculados y se avisará a comercial si hay retraso.",
      proposal: { kind: "eta", target: batch.id, date: eta },
      sources: [source(batch.id)],
      context,
    };
  }
  if (order) {
    const missing = pendingUnits(order) - availableUnits(order);
    const forecast = order.lines
      .filter((line) => line.qty > line.shipped + line.allocated)
      .map((line) => line.eta)
      .filter(Boolean)
      .sort()
      .at(-1);
    if (
      /respuesta|correo|whatsapp|redacta|mensaje/.test(query) &&
      canAct(state.role, "comercial", "administracion")
    ) {
      return {
        text:
          "He preparado un borrador para " +
          clientName(order.client) +
          " con la disponibilidad registrada.",
        draft:
          "Hola,\n\nEn relación con vuestro pedido " +
          order.id +
          ", tenemos " +
          availableUnits(order) +
          " unidades acopladas." +
          (missing > 0
            ? " Quedan " +
              missing +
              " por acoplar" +
              (forecast ? ", con disponibilidad prevista el " + date(forecast) : "") +
              "."
            : "") +
          "\n\nUn saludo.",
        sources: [source(order.id, clientName(order.client))],
        context,
      };
    }
    return {
      text:
        order.id +
        " · " +
        clientName(order.client) +
        ". Estado: " +
        orderStatus(order).toLowerCase() +
        ".\n" +
        availableUnits(order) +
        " de " +
        pendingUnits(order) +
        " unidades pendientes están acopladas (" +
        orderPercent(order) +
        " %)." +
        (missing > 0
          ? " Faltan " +
            missing +
            " por acoplar" +
            (forecast ? " y la última disponibilidad prevista es el " + date(forecast) : "") +
            "."
          : "") +
        (state.role !== "almacen"
          ? "\nTratamiento del albarán: " + billing[order.bill].toLowerCase() + "."
          : ""),
      sources: [source(order.id, clientName(order.client))],
      context,
      followups: canAct(state.role, "comercial", "administracion")
        ? ["Redacta una respuesta al cliente", "Crea una tarea para revisarlo mañana"]
        : ["Crea una tarea para revisarlo mañana"],
    };
  }
  if (batch)
    return {
      text:
        batch.id +
        " · " +
        productName(batch.ref) +
        ". Fase: " +
        batch.phase.toLowerCase() +
        ".\n" +
        batch.done +
        " de " +
        batchQty(batch) +
        " unidades terminadas. Previsión: " +
        date(batch.eta) +
        ". Corte: " +
        batch.cut +
        ". Confección: " +
        batch.sew +
        ".",
      sources: [source(batch.id, productName(batch.ref))],
      context,
      followups: [
        "Crea una tarea para revisar esta orden",
        ...(canAct(state.role, "produccion") ? ["Cambia la fecha prevista"] : []),
      ],
    };
  if (ref) {
    const invoice = state.invoices.find((item) => item.id === ref);
    const receipt = state.receipts.find((item) => item.id === ref);
    const shipment = state.shipments.find((item) => item.id === ref);
    const purchase = state.purchases.find((item) => item.id === ref);
    const picking = state.picks.find((item) => item.id === ref);
    const issue = state.issues.find(
      (item) =>
        item.id === ref &&
        (canAct(state.role, "comercial", "administracion") || item.role === state.role),
    );
    const text = invoice
      ? invoice.number +
        " · " +
        invoice.status +
        " · " +
        money(invoiceValue(invoice)) +
        ". Vencimiento: " +
        date(invoice.due) +
        "."
      : receipt
        ? receipt.doc +
          " · " +
          receipt.status +
          ". Se han declarado " +
          receipt.declared +
          " unidades" +
          (receipt.accepted !== null ? " y se han aceptado " + receipt.accepted : "") +
          "."
        : shipment
          ? shipment.id +
            " · " +
            clientName(shipment.client) +
            ". Expedición del " +
            date(shipment.date) +
            ". Tratamiento: " +
            billing[shipment.bill].toLowerCase() +
            "."
          : purchase
            ? purchase.id +
              " · " +
              purchase.supplier +
              ". " +
              purchase.received +
              " de " +
              purchase.qty +
              " unidades recibidas. Previsión: " +
              date(purchase.date) +
              "."
            : picking
              ? picking.id +
                " · " +
                picking.status +
                ". " +
                picking.items.reduce((sum, item) => sum + item.qty, 0) +
                " unidades."
              : issue
                ? issue.title + " · " + issue.status + ". Asignada a " + roles[issue.role] + "."
                : "";
    if (text) return { text, sources: [source(ref)], context };
    if (explicit)
      return {
        text:
          "No encuentro " + explicit + " entre los registros accesibles de tu espacio de trabajo.",
      };
  }
  if (canOpen(state.role, "produccion") && /retras|fabricacion|produccion/.test(query)) {
    const late = state.batches.filter((item) => item.phase !== "Finalizada" && item.eta < day());
    return /retras/.test(query)
      ? {
          text: late.length
            ? "Hay " + late.length + " órdenes de fabricación con la fecha prevista vencida."
            : "No hay órdenes de fabricación vencidas.",
          sources: late
            .slice(0, 5)
            .map((item) => source(item.id, productName(item.ref) + " · " + date(item.eta))),
        }
      : {
          text: "En Necesidades puedes ver demanda, stock y cobertura por variante.",
          sources: [{ label: "Necesidades de fabricación", path: "/produccion/necesidades" }],
        };
  }
  if (canOpen(state.role, "pedidos") && (client || /pedido|autorizar|acopla/.test(query))) {
    const rows = state.orders
      .filter((item) => activeOrder(item) && (!client || item.client === client))
      .filter((item) => !/autorizar/.test(query) || orderStatus(item) === "Por revisar");
    return {
      text:
        (client ? clientName(client) + " tiene " : "Hay ") +
        rows.length +
        " pedidos abiertos" +
        (/autorizar/.test(query) ? " por revisar." : "."),
      sources: rows
        .slice(0, 6)
        .map((item) =>
          source(item.id, clientName(item.client) + " · " + orderPercent(item) + " %"),
        ),
      context: { client },
    };
  }
  return {
    text: "Dime qué pedido, orden o documento quieres consultar. Puedes indicar su referencia o el nombre del cliente.",
    followups: suggestions(state),
  };
}

export function suggestions(state: State, ref?: string): string[] {
  if (ref && visibleRecord(state, ref))
    return ["¿En qué estado está " + ref + "?", "Tareas pendientes"];
  return [
    ...(canOpen(state.role, "pedidos") ? ["Estado de PV-1048", "Pedidos de Nordic Workwear"] : []),
    ...(canOpen(state.role, "produccion") ? ["¿Qué producciones van con retraso?"] : []),
    ...(state.role === "administracion" ? ["Consulta FP-5098"] : []),
    "Tareas pendientes",
  ];
}

export function applyProposal(state: State, proposal: Proposal) {
  requireThat(
    !proposal.target || visibleRecord(state, proposal.target),
    "La referencia está fuera de tu perfil.",
  );
  requireThat(
    /^\d{4}-\d{2}-\d{2}$/.test(proposal.date) &&
      Number.isFinite(Date.parse(proposal.date)) &&
      new Date(proposal.date).toISOString().slice(0, 10) === proposal.date,
    "Indica una fecha válida.",
  );
  if (proposal.kind === "task") {
    requireThat(proposal.label.trim(), "Indica el asunto de la tarea.");
    task(state, proposal.label.trim(), proposal.role, proposal.target, proposal.date);
    record(state, "Tarea creada desde el asistente", proposal.target || state.tasks[0].id);
  } else {
    requireThat(
      canAct(state.role, "produccion"),
      "Tu perfil no puede modificar fechas de fabricación.",
    );
    const batch = state.batches.find((item) => item.id === proposal.target);
    requireThat(batch && batch.phase !== "Finalizada", "La orden ya no admite cambios de fecha.");
    setEta(state, batch, proposal.date);
  }
}
