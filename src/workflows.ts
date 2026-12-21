import {
  activeOrder,
  authorized,
  batchQty,
  billing,
  clientName,
  clients,
  day,
  decisions,
  invoiceValue,
  nextId,
  orderPercent,
  orderValue,
  pendingUnits,
  phases,
  productName,
  products,
  record,
  rounded,
  stockKey,
  stockOf,
  thresholdFor,
  walletStats,
  type Batch,
  type Invoice,
  type Order,
  type Picking,
  type Receipt,
  type Role,
  type State,
} from "./model";

export function requireThat(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function registerOrder(
  state: State,
  input: Pick<Order, "client" | "office" | "kind" | "priority" | "lines" | "note">,
  options: { source?: string; prospect?: string; allocate?: boolean } = {},
) {
  requireThat(
    ["direccion", "comercial", "administracion"].includes(state.role),
    "Tu perfil no puede registrar pedidos.",
  );
  requireThat(
    clients.some((client) => client.id === input.client),
    "Selecciona un cliente.",
  );
  requireThat(
    input.lines.length &&
      input.lines.every((line) => Number.isSafeInteger(line.qty) && line.qty > 0),
    "Revisa las cantidades de las líneas.",
  );
  const prospect = state.prospects.find((item) => item.id === options.prospect);
  requireThat(
    !options.prospect || (prospect && !prospect.order),
    "Esta solicitud ya se convirtió en pedido.",
  );
  const message = state.messages.find((item) => item.id === options.source);
  requireThat(
    !options.source || (message && !message.applied),
    "La solicitud ya tiene un pedido asociado o no está disponible.",
  );
  const id = nextId("PV", state.orders);
  const order: Order = {
    ...input,
    id,
    date: day(),
    seller: input.office === "01" ? "CM-014" : "CM-027",
    decision: "pending",
    bill: input.kind === "Prefacturado" || input.kind === "Reposición" ? "paid" : "shipped",
    review: "",
    wallet: "",
    reserve: 0,
    group: "",
    selection: {},
  };
  state.orders.unshift(order);
  if (prospect) prospect.order = id;
  if (message) {
    message.link = id;
    message.applied = true;
    message.read = true;
  }
  record(
    state,
    "Pedido confirmado · oficina " +
      order.office +
      (message ? " · " + message.channel + " " + message.id : ""),
    id,
    "comercial",
  );
  if (options.allocate) allocate(state, order);
  return id;
}

export function task(state: State, label: string, role: Role, target: string, date = day()) {
  state.tasks.unshift({ id: nextId("TA", state.tasks), label, role, target, date, done: false });
}

export function alertOrder(state: State, order: Order) {
  if (order.alerted || orderPercent(order) < thresholdFor(state, order) || !activeOrder(order))
    return;
  order.alerted = true;
  task(
    state,
    clientName(order.client) + " · " + orderPercent(order) + " % acoplado",
    "comercial",
    order.id,
  );
  record(state, "Alcanzado el umbral de acoplamiento", order.id, "comercial", "Nexo Textil");
}

export function allocate(state: State, order: Order, amounts?: Record<string, number>) {
  requireThat(activeOrder(order), "El pedido está cerrado.");
  let allocated = 0;
  for (const line of order.lines) {
    const key = stockKey(line.ref, line.size, line.color);
    const max = Math.min(stockOf(state, line), line.qty - line.allocated - line.shipped);
    const qty = amounts?.[line.id] ?? max;
    requireThat(
      Number.isInteger(qty) && qty >= 0 && qty <= max,
      "La cantidad supera las existencias disponibles.",
    );
    state.stock[key] = (state.stock[key] ?? 0) - qty;
    line.allocated += qty;
    allocated += qty;
  }
  if (allocated) {
    record(state, allocated + " unidades acopladas", order.id, "almacen");
    alertOrder(state, order);
  }
  return allocated;
}

export function hasOpenPicking(state: State, order: string) {
  return state.picks.some(
    (pick) => pick.status !== "Expedido" && pick.items.some((item) => item.order === order),
  );
}

export function saveDecision(
  state: State,
  order: Order,
  input: Pick<
    Order,
    "decision" | "bill" | "review" | "note" | "wallet" | "reserve" | "selection" | "group"
  >,
  grouped: string[],
) {
  requireThat(
    activeOrder(order) && !hasOpenPicking(state, order.id),
    "La preparación está en curso. Devuelve el picking para cambiar la decisión.",
  );
  requireThat(input.decision !== "review" || input.review, "Indica la fecha de revisión.");
  requireThat(
    input.bill === "full" ||
      !state.shipments.some((row) => row.order === order.id && row.bill === "full" && row.due > 0),
    "El pedido completo ya tiene un albarán de facturación asignado.",
  );
  const used = state.shipments.some((row) => row.order === order.id && row.walletUsed > 0);
  requireThat(
    !used || order.wallet === input.wallet,
    "El pedido ya tiene entregas imputadas a esta bolsa.",
  );
  if (input.bill === "wallet") {
    const wallet = state.wallets.find(
      (row) => row.id === input.wallet && row.client === order.client,
    );
    requireThat(wallet, "Selecciona una bolsa del cliente.");
    const capacity =
      walletStats(state, wallet).available + (order.wallet === wallet.id ? order.reserve : 0);
    const openValue = order.lines.reduce(
      (sum, line) => sum + (line.qty - line.shipped) * line.price,
      0,
    );
    requireThat(
      input.reserve >= 0 &&
        input.reserve <= Math.min(capacity, openValue) &&
        Number.isFinite(input.reserve),
      "El importe reservado supera el saldo o el importe pendiente.",
    );
  } else {
    input.wallet = used ? order.wallet : "";
    input.reserve = 0;
  }
  if (input.decision === "lines") {
    requireThat(
      order.lines.some((line) => (input.selection[line.id] || 0) > 0),
      "Selecciona al menos una unidad.",
    );
    requireThat(
      order.lines.every(
        (line) =>
          Number.isInteger(input.selection[line.id] ?? 0) &&
          (input.selection[line.id] ?? 0) >= 0 &&
          (input.selection[line.id] ?? 0) <= line.allocated,
      ),
      "Revisa las cantidades seleccionadas.",
    );
  }
  if (order.group) {
    for (const peer of state.orders.filter(
      (row) => row.group === order.group && row.id !== order.id,
    )) {
      requireThat(!hasOpenPicking(state, peer.id), "El grupo ya tiene una preparación abierta.");
      peer.group = "";
      if (peer.decision === "group") peer.decision = "pending";
    }
  }
  if (input.decision === "group") {
    requireThat(grouped.length, "Selecciona otro pedido del cliente.");
    input.group = order.id;
    for (const id of grouped) {
      const peer = state.orders.find((row) => row.id === id && row.client === order.client);
      requireThat(
        peer && peer.id !== order.id && activeOrder(peer) && !hasOpenPicking(state, id),
        "Uno de los pedidos ya está en preparación o cerrado.",
      );
      peer.decision = "group";
      peer.group = order.id;
      record(state, "Incluido en expedición agrupada", id, "comercial");
    }
  } else input.group = "";
  Object.assign(order, input);
  state.tasks
    .filter((row) => row.target === order.id && row.role === "comercial")
    .forEach((row) => (row.done = true));
  if (input.review) task(state, "Revisar decisión comercial", "comercial", order.id, input.review);
  record(state, decisions[order.decision] + " · " + billing[order.bill], order.id, "comercial");
}

export function cancelOrder(state: State, order: Order) {
  requireThat(
    activeOrder(order) &&
      !hasOpenPicking(state, order.id) &&
      !order.lines.some((line) => line.shipped),
    "El pedido tiene una preparación o expedición vinculada.",
  );
  for (const line of order.lines) {
    const key = stockKey(line.ref, line.size, line.color);
    state.stock[key] = stockOf(state, line) + line.allocated;
    line.allocated = 0;
  }
  order.reserve = 0;
  order.cancelled = true;
  for (const row of state.tasks.filter((row) => row.target === order.id)) row.done = true;
  record(state, "Pedido anulado y reservas liberadas", order.id, "comercial");
}

export function releasePick(state: State, order: Order) {
  requireThat(
    authorized(order) && !hasOpenPicking(state, order.id),
    "El pedido no está disponible para preparar.",
  );
  const orders = order.group
    ? state.orders.filter((row) => row.group === order.group && authorized(row))
    : [order];
  requireThat(
    orders.every((row) => !hasOpenPicking(state, row.id)),
    "El grupo ya tiene una preparación abierta.",
  );
  const items = orders.flatMap((row) =>
    row.lines
      .map((line) => ({
        order: row.id,
        line: line.id,
        qty:
          row.decision === "lines"
            ? Math.min(line.allocated, row.selection[line.id] || 0)
            : line.allocated,
      }))
      .filter((item) => item.qty > 0),
  );
  requireThat(items.length, "No hay unidades acopladas.");
  const id = nextId("PK", state.picks);
  state.picks.unshift({
    id,
    group: order.group || order.id,
    client: order.client,
    items,
    status: "Por preparar",
    counted: {},
    operator: "",
    station: "",
    start: "",
    end: "",
  });
  record(state, "Orden de picking liberada", id, "almacen");
  return id;
}

export function pickKey(item: Picking["items"][number]) {
  return item.order + ":" + item.line;
}

export function dispatch(state: State, pick: Picking) {
  requireThat(pick.status === "Preparado", "Completa la preparación antes de expedir.");
  for (const orderId of new Set(pick.items.map((item) => item.order))) {
    const order = state.orders.find((row) => row.id === orderId)!;
    const items = pick.items.filter((item) => item.order === orderId);
    let amount = 0;
    for (const item of items) {
      const line = order.lines.find((row) => row.id === item.line)!;
      requireThat(
        item.qty <= line.allocated && pick.counted[pickKey(item)] === item.qty,
        "Revisa las cantidades preparadas.",
      );
      amount += item.qty * line.price;
      line.allocated -= item.qty;
      line.shipped += item.qty;
    }
    const walletUsed = order.bill === "wallet" ? rounded(Math.min(order.reserve, amount)) : 0;
    order.reserve = rounded(order.reserve - walletUsed);
    const id = nextId("AL", state.shipments);
    const billed = state.shipments.some(
      (row) => row.order === order.id && row.invoice && row.bill === "full",
    );
    const openFull = state.shipments.find(
      (row) => row.order === order.id && row.bill === "full" && row.due > 0,
    );
    const alreadyDeclared = state.shipments
      .filter((row) => row.order === order.id)
      .reduce(
        (sum, row) => sum + row.due + row.walletUsed + (row.bill === "paid" ? row.amount : 0),
        0,
      );
    const due =
      order.bill === "paid" || billed
        ? 0
        : order.bill === "full"
          ? openFull
            ? 0
            : rounded(Math.max(0, orderValue(order) - alreadyDeclared))
          : rounded(amount - walletUsed);
    state.shipments.unshift({
      id,
      pick: pick.id,
      client: order.client,
      order: order.id,
      date: day(),
      amount: rounded(amount),
      walletUsed,
      due,
      bill: order.bill,
      invoice: billed
        ? state.shipments.find(
            (row) => row.order === order.id && row.invoice && row.bill === "full",
          )!.invoice
        : "",
      review: order.review,
      lines: items.map(({ line, qty }) => ({ line, qty })),
    });
    if (!pendingUnits(order)) order.reserve = 0;
    else {
      order.decision = "pending";
      order.group = "";
      order.alerted = false;
      alertOrder(state, order);
    }
    record(state, "Expedición confirmada · " + order.id, id, "almacen");
  }
  pick.status = "Expedido";
}

export function materialPlan(batch: Batch) {
  const product = products.find((row) => row.id === batch.ref)!;
  return product.materials.map(([ref, multiplier]) => ({
    ref,
    qty: rounded(multiplier * batchQty(batch)),
  }));
}

export function generatePurchases(state: State, batch: Batch) {
  const plan = [
    { supplier: batch.cut, phase: "Corte", price: 2.8, status: "Emitido" as const },
    { supplier: batch.sew, phase: "Confección", price: 5.1, status: "Programado" as const },
    ...(batch.outside
      ? [{ supplier: batch.outside, phase: "Acabados", price: 1.2, status: "Programado" as const }]
      : []),
  ];
  for (const step of plan) {
    if (state.purchases.some((row) => row.batch === batch.id && row.phase === step.phase)) continue;
    state.purchases.unshift({
      id: nextId("PC", state.purchases),
      ref: batch.ref,
      qty: batchQty(batch),
      received: 0,
      date: batch.eta,
      batch: batch.id,
      ...step,
    });
  }
}

export function consumeMaterials(state: State, batch: Batch, actual: Record<string, number>) {
  requireThat(!batch.consumed, "Ya se confirmó el consumo de esta orden.");
  for (const { ref, qty } of materialPlan(batch)) {
    const used = actual[ref] ?? qty;
    requireThat(
      Number.isFinite(used) && used >= 0 && used <= (state.stock[ref] ?? 0),
      "No hay existencias suficientes de " + productName(ref) + ".",
    );
    state.stock[ref] = rounded((state.stock[ref] ?? 0) - used);
    batch.movements.push({ ref, qty: used, kind: "Consumo inicial", date: day() });
  }
  batch.consumed = true;
  record(state, "Albarán interno confirmado · materiales descontados", batch.id, "produccion");
}

export function setEta(state: State, batch: Batch, eta: string) {
  requireThat(eta >= batch.start, "La fecha prevista debe ser posterior al inicio.");
  const delayed = eta > batch.eta;
  batch.eta = eta;
  for (const purchase of state.purchases.filter(
    (row) => row.batch === batch.id && row.status !== "Recibido",
  ))
    purchase.date = eta;
  let remaining = batchQty(batch) - batch.done;
  for (const order of [...state.orders]
    .filter(activeOrder)
    .sort((a, b) => Number(b.priority) - Number(a.priority) || a.date.localeCompare(b.date))) {
    for (const line of order.lines.filter(
      (row) =>
        row.ref === batch.ref && row.color === batch.color && row.qty > row.shipped + row.allocated,
    )) {
      if (remaining <= 0) break;
      const supplied = Math.min(remaining, line.qty - line.shipped - line.allocated);
      remaining -= supplied;
      if (supplied < line.qty - line.shipped - line.allocated && line.eta > eta) continue;
      line.eta = eta;
      if (
        delayed &&
        !state.tasks.some(
          (row) => !row.done && row.target === order.id && row.label.includes(batch.id),
        )
      ) {
        task(state, "Nueva previsión de entrega · " + batch.id, "comercial", order.id);
      }
    }
  }
  record(state, "Previsión de producción actualizada", batch.id, "produccion");
}

export function changePhase(state: State, batch: Batch, phase: Batch["phase"]) {
  requireThat(
    phase !== "Finalizada" || batch.done === batchQty(batch),
    "Confirma la recepción y calidad de todas las unidades.",
  );
  if (phases.indexOf(phase) >= phases.indexOf("En corte")) {
    requireThat(batch.consumed, "Confirma primero el consumo de materiales.");
    generatePurchases(state, batch);
  }
  const nextWorkshop =
    phase === "En confección" ? "Confección" : phase === "Proceso externo" ? "Acabados" : "";
  const next = state.purchases.find((row) => row.batch === batch.id && row.phase === nextWorkshop);
  if (next?.status === "Programado") next.status = "Emitido";
  batch.phase = phase;
  record(state, "Producción · " + phase, batch.id, "produccion");
}

export function protocolFor(state: State, ref: string) {
  return (
    state.protocols[ref] ??
    state.protocols[products.some((row) => row.id === ref) ? "prendas" : "materiales"]
  );
}

export function registerReceipt(state: State, receipt: Receipt) {
  requireThat(
    receipt.status === "Por confirmar" && receipt.counted !== null && receipt.accepted !== null,
    "Completa recuento y calidad.",
  );
  const purchase = state.purchases.find((row) => row.id === receipt.purchase)!;
  const qty = receipt.accepted;
  requireThat(qty <= receipt.counted && qty >= 0, "Revisa las unidades aceptadas.");
  requireThat(
    !protocolFor(state, purchase.ref).required || receipt.qualityDate,
    "Completa el control de calidad obligatorio.",
  );
  purchase.received += qty;
  if (purchase.received >= purchase.qty) purchase.status = "Recibido";
  const batch = state.batches.find((row) => row.id === purchase.batch);
  const product = products.find((row) => row.id === purchase.ref);
  if (batch && purchase.phase === "Corte") {
    batch.phase = "Pendiente de confección";
  } else if (product && batch) {
    requireThat(
      batch.done + qty <= batchQty(batch),
      "Las unidades aceptadas superan la orden de fabricación.",
    );
    let left = qty;
    let previous = batch.done;
    for (const [size, planned] of Object.entries(batch.mix)) {
      const already = Math.min(previous, planned);
      previous -= already;
      const add = Math.min(left, planned - already);
      const key = stockKey(product.id, size, batch.color);
      state.stock[key] = (state.stock[key] ?? 0) + add;
      left -= add;
    }
    batch.done += qty;
    batch.phase = batch.done >= batchQty(batch) ? "Finalizada" : "Por recibir";
  } else if (product) {
    const key = stockKey(product.id, "M", product.color);
    state.stock[key] = (state.stock[key] ?? 0) + qty;
  } else state.stock[purchase.ref] = rounded((state.stock[purchase.ref] ?? 0) + qty);
  receipt.status = "Confirmada";
  record(state, "Albarán confirmado · " + qty + " aceptadas", receipt.id, "almacen");
  if (qty && (!batch || purchase.phase !== "Corte")) {
    const affected = state.orders.filter(
      (row) =>
        activeOrder(row) &&
        row.lines.some(
          (line) => line.ref === purchase.ref && line.qty > line.shipped + line.allocated,
        ),
    );
    for (const order of affected)
      task(state, "Mercancía recibida · " + productName(purchase.ref), "almacen", order.id);
  }
}

export function expectedBase(state: State, invoice: Invoice) {
  return rounded(
    invoice.docs.reduce((sum, id) => {
      const receipt = state.receipts.find((row) => row.id === id && row.status === "Confirmada");
      const purchase = state.purchases.find((row) => row.id === receipt?.purchase);
      return sum + (receipt?.accepted ?? 0) * (purchase?.price ?? 0);
    }, 0),
  );
}

export function validateInvoice(state: State, invoice: Invoice, reason: string) {
  requireThat(
    invoice.type === "Proveedor" && ["En revisión", "Con diferencias"].includes(invoice.status),
    "La factura ya está revisada.",
  );
  requireThat(
    !state.invoices.some(
      (row) =>
        row.id !== invoice.id &&
        row.party === invoice.party &&
        row.number.trim().toLowerCase() === invoice.number.trim().toLowerCase() &&
        row.status === "Contabilizada",
    ),
    "Ya existe una factura contabilizada con esta numeración.",
  );
  if (!invoice.docs.length || Math.abs(expectedBase(state, invoice) - invoice.base) > 0.01)
    requireThat(reason.trim(), "Indica el motivo para validar la diferencia.");
  invoice.note = reason;
  invoice.status = "Validada";
  record(state, "Factura revisada y validada", invoice.id, "administracion");
}

export function postInvoices(state: State, ids: string[]) {
  requireThat(ids.length, "Selecciona al menos una factura validada.");
  for (const id of ids) {
    const invoice = state.invoices.find((row) => row.id === id);
    requireThat(invoice?.status === "Validada", "Solo se pueden contabilizar facturas validadas.");
    requireThat(
      !state.invoices.some(
        (row) =>
          row.status === "Contabilizada" &&
          row.party === invoice.party &&
          row.number.trim().toLowerCase() === invoice.number.trim().toLowerCase(),
      ),
      "Factura duplicada: " + invoice.number,
    );
    invoice.status = "Contabilizada";
    record(state, "Factura contabilizada", id, "administracion");
  }
}

export function readyToBill(state: State, row: State["shipments"][number]) {
  const order = state.orders.find((item) => item.id === row.order);
  return (
    row.due > 0 &&
    !row.invoice &&
    row.bill !== "slip" &&
    (row.bill !== "wait" || Boolean(order && !pendingUnits(order)))
  );
}

export function billShipments(state: State, ids: string[]) {
  const rows = state.shipments.filter((row) => ids.includes(row.id));
  requireThat(
    rows.length && rows.every((row) => readyToBill(state, row) && row.client === rows[0].client),
    "Selecciona albaranes facturables del mismo cliente.",
  );
  const id = nextId("FC", state.invoices);
  state.invoices.unshift({
    id,
    number: id,
    type: "Cliente",
    party: rows[0].client,
    date: day(),
    due: day(30),
    base: rounded(rows.reduce((sum, row) => sum + row.due, 0)),
    vat: 21,
    status: "Emitida",
    docs: ids,
    file: "",
    note: "",
    paid: false,
  });
  for (const row of rows) row.invoice = id;
  record(state, "Factura de cliente emitida", id, "administracion");
  return id;
}

export function suggestInvoice(state: State, movement: State["movements"][number]) {
  const matches = state.invoices.filter(
    (row) =>
      !row.paid &&
      ["Emitida", "Contabilizada"].includes(row.status) &&
      Math.abs(invoiceValue(row) - Math.abs(movement.amount)) < 0.01 &&
      (row.type === "Cliente" ? movement.amount > 0 : movement.amount < 0),
  );
  return (
    matches.find((row) => movement.description.toLowerCase().includes(row.number.toLowerCase())) ??
    (matches.length === 1 ? matches[0] : undefined)
  );
}

export function reconcile(state: State, movement: State["movements"][number], invoice: Invoice) {
  requireThat(
    !movement.matched &&
      !invoice.paid &&
      ["Emitida", "Contabilizada"].includes(invoice.status) &&
      Math.abs(invoiceValue(invoice) - Math.abs(movement.amount)) < 0.01 &&
      (invoice.type === "Cliente" ? movement.amount > 0 : movement.amount < 0),
    "El movimiento y la factura no coinciden.",
  );
  movement.invoice = invoice.id;
  movement.matched = true;
  invoice.paid = true;
  for (const wallet of state.wallets.filter((row) => row.source === invoice.id))
    wallet.collected = true;
  record(state, "Movimiento bancario conciliado", invoice.id, "administracion");
}

export function addIssue(
  state: State,
  title: string,
  client: string,
  target: string,
  role: Role,
  note: string,
) {
  const id = nextId("IN", state.issues);
  state.issues.unshift({
    id,
    title,
    client,
    target,
    role,
    note,
    date: day(),
    status: "Abierta",
    resolution: "",
  });
  task(state, title, role, id);
  record(state, "Incidencia registrada", id, role);
  return id;
}
