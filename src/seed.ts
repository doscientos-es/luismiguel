import { day, products, stockKey, type Batch, type Line, type Order, type State } from './model'

export function newLine(ref: string, size: string, qty: number, eta: string, allocated = 0, shipped = 0, id = 'L1'): Line {
  const product = products.find(item => item.id === ref)!
  return { id, ref, size, qty, eta, allocated, shipped, color: product.color, price: product.price }
}

export function seed(): State {
  const order = (id: string, client: string, offset: number, lines: Line[], extra: Partial<Order> = {}): Order => ({
    id: 'PV-' + id, client, date: day(offset), office: '01', seller: 'CM-014', kind: 'Nueva venta',
    priority: false, lines, decision: 'pending', bill: 'shipped', review: '', note: '', wallet: '', reserve: 0,
    group: '', selection: {}, ...extra,
  })
  const polo = (size: string, qty: number, allocated: number, id = 'L1') => newLine('POL-210', size, qty, day(5), allocated, 0, id)
  const orders = [
    order('1048', 'c1', -3, [polo('M', 100, 82), polo('L', 100, 60, 'L2')], { priority: true, alerted: true }),
    order('1047', 'c2', -4, [newLine('CHA-180', 'L', 80, day(10), 30)], { office: '03', seller: 'CM-027' }),
    order('1046', 'c3', -5, [newLine('CAM-125', 'M', 100, day(2), 100)], { decision: 'send', bill: 'slip' }),
    order('1045', 'c1', -6, [newLine('PAN-340', 'L', 160, day(6), 48)], { decision: 'complete' }),
    order('1044', 'c4', -6, [newLine('SUD-290', 'M', 150, day(4), 108)], { priority: true, alerted: true }),
    order('1043', 'c1', -9, [newLine('CHA-180', 'M', 250, day(8), 60)], { office: '03', seller: 'CM-027', wallet: 'BOL-1001', reserve: 15000, bill: 'wallet', kind: 'Prefacturado' }),
    order('1042', 'c5', -10, [newLine('PAN-340', 'M', 50, day(3), 34)], { kind: 'Reposición', office: '03', seller: 'CM-027', bill: 'paid', alerted: true }),
    order('1041', 'c1', -11, [polo('S', 80, 46)]),
    order('1040', 'c1', -12, [newLine('SUD-290', 'L', 50, day(4), 15)], { decision: 'review', review: day(2) }),
    order('1039', 'c1', -23, [newLine('CHA-180', 'L', 100, day(-12), 0, 100)], { decision: 'send', bill: 'wallet', office: '03', seller: 'CM-027', wallet: 'BOL-1001', kind: 'Prefacturado' }),
    order('1038', 'c3', -21, [newLine('CAM-125', 'L', 90, day(-8), 0, 90)], { decision: 'send', bill: 'slip' }),
    order('1037', 'c4', -28, [newLine('PAN-340', 'M', 80, day(-19), 0, 80)], { decision: 'send' }),
  ]
  const batch = (id: number, ref: string, mix: Record<string, number>, phase: Batch['phase'], eta: number, extra: Partial<Batch> = {}): Batch => ({
    id: 'OF-' + id, ref, color: products.find(p => p.id === ref)!.color, mix, phase, cut: 'Corte Vilar',
    sew: 'Confecciones Ribera', outside: '', start: day(-5), eta: day(eta), priority: 'Normal', done: 0,
    notes: '', consumed: false, movements: [], ...extra,
  })
  const stock: State['stock'] = { 'TEJ-01': 695, 'TEJ-02': 226, 'BOT-01': 1500, 'ETQ-01': 1900, 'CRE-01': 240 }
  for (const product of products) {
    for (const [index, size] of ['XS', 'S', 'M', 'L', 'XL', 'XXL'].entries()) stock[stockKey(product.id, size, product.color)] = [5, 14, 24, 16, 8, 2][index]
  }
  return {
    version: 1, role: 'direccion', threshold: 66, thresholds: {}, clientThresholds: {},
    protocols: {
      prendas: { required: true, sample: 10, checks: ['Referencia, talla y color', 'Costuras y acabados', 'Medidas y etiquetado', 'Estado y embalaje'] },
      materiales: { required: false, sample: 5, checks: ['Referencia y lote', 'Color y acabado', 'Medidas y estado'] },
    },
    stock, orders,
    wallets: [{ id: 'BOL-1001', client: 'c1', initial: 50000, source: 'FC-4018', date: day(-45), office: '03', collected: true, adjustments: [] }, { id: 'BOL-1002', client: 'c2', initial: 18000, source: 'FC-4025', date: day(-19), office: '03', collected: false, adjustments: [] }],
    prospects: [
      { id: 'PRE-1082', client: 'c1', kind: 'Presupuesto', ref: 'POL-210', qty: 100, date: day(-2) },
      { id: 'WEB-1073', client: 'c4', kind: 'Prepedido web', ref: 'POL-210', qty: 65, date: day(-1) },
      { id: 'PRE-1081', client: 'c5', kind: 'Presupuesto', ref: 'CHA-180', qty: 120, date: day(-5) },
      { id: 'WEB-1072', client: 'c2', kind: 'Prepedido web', ref: 'PAN-340', qty: 50, date: day(-4) },
    ],
    batches: [
      batch(3024, 'POL-210', { M: 120, L: 120 }, 'En confección', 5, { done: 40, consumed: true, priority: 'Alta', notes: 'Priorizar las tallas M y L para Nordic Workwear.' }),
      batch(3023, 'CHA-180', { M: 125, L: 100 }, 'En corte', -2, { consumed: true, priority: 'Urgente' }),
      batch(3022, 'PAN-340', { M: 75, L: 90 }, 'Pendiente de corte', 6),
      batch(3021, 'CAM-125', { M: 150, L: 50 }, 'Por recibir', 0, { consumed: true, sew: 'Taller Mirall' }),
      batch(3020, 'SUD-290', { M: 90, L: 65 }, 'Material pendiente', 4),
      batch(3019, 'POL-210', { S: 80, M: 80 }, 'Finalizada', -7, { done: 160, consumed: true }),
    ],
    purchases: [
      { id: 'PC-2086', supplier: 'Taller Mirall', ref: 'CAM-125', qty: 200, received: 0, price: 4.2, date: day(), batch: 'OF-3021', phase: 'Confección', status: 'Emitido' },
      { id: 'PC-2085', supplier: 'Tejidos Montseny', ref: 'TEJ-01', qty: 300, received: 0, price: 5.2, date: day(2), status: 'Emitido' },
      { id: 'PC-2084', supplier: 'Fornituras Beltrán', ref: 'CRE-01', qty: 400, received: 0, price: .7, date: day(3), status: 'Emitido' },
      { id: 'PC-2083', supplier: 'Confecciones Ribera', ref: 'POL-210', qty: 240, received: 0, price: 5.1, date: day(5), batch: 'OF-3024', phase: 'Confección', status: 'Emitido' },
      { id: 'PC-2082', supplier: 'Corte Vilar', ref: 'CHA-180', qty: 225, received: 0, price: 2.8, date: day(-2), batch: 'OF-3023', phase: 'Corte', status: 'Emitido' },
      { id: 'PC-2081', supplier: 'Tejidos Montseny', ref: 'TEJ-02', qty: 180, received: 180, price: 8.5, date: day(-7), status: 'Recibido' },
    ],
    receipts: [
      { id: 'RC-5061', doc: 'ALB-TM-0284', file: 'Albaran_Mirall_0284.pdf', purchase: 'PC-2086', date: day(), declared: 200, counted: null, accepted: null, status: 'Por contar', method: 'Recuento completo', checks: {}, note: '', inspector: '' },
      { id: 'RC-5058', doc: 'ALB-MO-6921', file: 'Albaran_Montseny_6921.pdf', purchase: 'PC-2081', date: day(-7), declared: 180, counted: 180, accepted: 180, status: 'Confirmada', method: 'Recuento por bultos', checks: {}, note: '', inspector: 'Hugo Martín' },
    ],
    picks: [
      { id: 'PK-8044', client: 'c3', group: 'PV-1038', items: [{ order: 'PV-1038', line: 'L1', qty: 90 }], status: 'Expedido', counted: { 'PV-1038:L1': 90 }, operator: 'Agente 121 · Hugo Martín', station: 'Mesa 02', start: day(-8) + 'T11:21', end: day(-8) + 'T11:34' },
      { id: 'PK-8043', client: 'c1', group: 'PV-1039', items: [{ order: 'PV-1039', line: 'L1', qty: 100 }], status: 'Expedido', counted: { 'PV-1039:L1': 100 }, operator: 'Agente 126 · Sara Bel', station: 'Mesa 03', start: day(-12) + 'T10:12', end: day(-12) + 'T10:28' },
    ],
    shipments: [
      { id: 'AL-6091', pick: 'PK-8044', client: 'c3', order: 'PV-1038', date: day(-8), amount: 1440, walletUsed: 0, due: 1440, bill: 'slip', invoice: '', review: day(3), lines: [{ line: 'L1', qty: 90 }] },
      { id: 'AL-6090', pick: 'PK-8043', client: 'c1', order: 'PV-1039', date: day(-12), amount: 6000, walletUsed: 6000, due: 0, bill: 'wallet', invoice: '', review: '', lines: [{ line: 'L1', qty: 100 }] },
      { id: 'AL-6089', pick: '', client: 'c4', order: 'PV-1037', date: day(-19), amount: 3040, walletUsed: 0, due: 3040, bill: 'shipped', invoice: 'FC-4031', review: '', lines: [{ line: 'L1', qty: 80 }] },
    ],
    invoices: [
      { id: 'FP-5098', number: 'FM-2026-191', type: 'Proveedor', party: 'Tejidos Montseny', date: day(-2), due: day(28), base: 1530, vat: 21, status: 'En revisión', docs: ['RC-5058'], file: 'FM-2026-191.pdf', note: '', paid: false },
      { id: 'FP-5097', number: 'FB-8451', type: 'Proveedor', party: 'Fornituras Beltrán', date: day(-3), due: day(27), base: 280, vat: 21, status: 'Con diferencias', docs: [], file: 'FB-8451.pdf', note: 'Pendiente de la recepción PC-2084.', paid: false },
      { id: 'FP-5096', number: 'CV-2026-421', type: 'Proveedor', party: 'Corte Vilar', date: day(-8), due: day(22), base: 497, vat: 21, status: 'Validada', docs: [], file: 'CV-2026-421.pdf', note: 'Servicio de corte revisado por administración.', paid: false },
      { id: 'FC-4031', number: 'FC-4031', type: 'Cliente', party: 'c4', date: day(-19), due: day(11), base: 3040, vat: 21, status: 'Emitida', docs: ['AL-6089'], file: '', note: '', paid: false },
      { id: 'FC-4018', number: 'FC-4018', type: 'Cliente', party: 'c1', date: day(-45), due: day(-15), base: 50000, vat: 21, status: 'Emitida', docs: ['BOL-1001'], file: '', note: 'Bolsa de suministro anual.', paid: true },
      { id: 'FC-4025', number: 'FC-4025', type: 'Cliente', party: 'c2', date: day(-19), due: day(11), base: 18000, vat: 21, status: 'Emitida', docs: ['BOL-1002'], file: '', note: 'Anticipo de suministro.', paid: false },
    ],
    movements: [
      { id: 'MB-1003', date: day(-1), description: 'TRANSFERENCIA VÉRTICE FC-4031', amount: 3678.4, invoice: 'FC-4031', matched: false },
      { id: 'MB-1002', date: day(-1), description: 'ABONO RECIBIDO · GRUPO ALTAMAR', amount: 5400, invoice: '', matched: false },
      { id: 'MB-1001', date: day(-16), description: 'NORDIC WORKWEAR FC-4018', amount: 60500, invoice: 'FC-4018', matched: true },
    ],
    messages: [
      { id: 'MSG-1094', name: 'Eva Soler', client: 'c1', channel: 'WhatsApp', subject: 'Reposición de polos Atlas', text: 'Buenos días, Lucía. ¿Podéis preparar 120 polos Atlas marino, talla M, para el equipo de Barcelona? Si podéis, confirmadnos en qué fecha estaría disponible el pedido completo. Gracias.', link: '', action: 'Pedido', ref: 'POL-210', qty: 120, date: day() + 'T09:18', read: false, replies: [], applied: false },
      { id: 'MSG-1093', name: 'Corte Vilar', client: '', channel: 'Correo', subject: 'Nueva fecha de entrega · OF-3023', text: 'La mesa de corte está parada por mantenimiento. Podemos terminar el lote de chaquetas Boreal en tres días. Disculpad el aviso con tan poco margen.', link: 'OF-3023', action: 'Retraso', ref: 'CHA-180', qty: 0, date: day() + 'T08:42', read: false, replies: [], applied: false },
      { id: 'MSG-1092', name: 'Julia Pons', client: 'c3', channel: 'Correo', subject: 'Diferencia en la entrega AL-6091', text: 'Al revisar la caja 3 nos faltan dos camisetas talla L. ¿Podéis comprobar la preparación del pedido PV-1038? Adjunto la referencia del albarán.', link: 'AL-6091', action: 'Reclamación', ref: 'CAM-125', qty: 2, date: day(-1) + 'T16:34', read: false, replies: [], applied: false },
      { id: 'MSG-1091', name: 'Nuria Ferrer', client: '', channel: 'Teams', subject: 'Previsión de confección para Atlas', text: 'La orden OF-3024 sigue en fecha. Han terminado las primeras 40 unidades y esperan entregar el resto el próximo jueves.', link: 'OF-3024', action: '', ref: 'POL-210', qty: 0, date: day(-1) + 'T11:05', read: true, replies: [], applied: false },
      { id: 'MSG-1090', name: 'Tejidos Montseny', client: '', channel: 'Correo', subject: 'Factura FM-2026-191', text: 'Adjuntamos la factura de la entrega de sarga registrada con el albarán ALB-MO-6921.', link: 'FP-5098', action: 'Factura', ref: 'TEJ-02', qty: 0, date: day(-2) + 'T13:06', read: true, replies: [], applied: false },
    ],
    tasks: [
      { id: 'TA-1003', label: 'Nordic Workwear ha alcanzado el 71 % de acoplamiento', role: 'comercial', target: 'PV-1048', date: day(), done: false },
      { id: 'TA-1002', label: 'Confirmar fecha con Corte Vilar', role: 'produccion', target: 'OF-3023', date: day(), done: false },
      { id: 'TA-1001', label: 'Comprobar factura de Tejidos Montseny', role: 'administracion', target: 'FP-5098', date: day(), done: false },
    ],
    issues: [{ id: 'IN-1001', title: 'Diferencia de unidades en caja 3', client: 'c3', target: 'AL-6091', role: 'almacen', date: day(-1), status: 'Abierta', note: 'Comprobar el intervalo de preparación de la mesa 02.', resolution: '' }],
    events: [
      { id: 'EV-1004', title: 'Albarán incorporado a recepción', actor: 'Hugo Martín', date: day() + 'T09:24', area: 'almacen', target: 'RC-5061' },
      { id: 'EV-1003', title: 'Alcanzado el umbral de acoplamiento', actor: 'Nexo Textil', date: day() + 'T08:56', area: 'comercial', target: 'PV-1048' },
      { id: 'EV-1002', title: '40 unidades terminadas en confección', actor: 'Nuria Ferrer', date: day(-1) + 'T15:40', area: 'produccion', target: 'OF-3024' },
      { id: 'EV-1001', title: 'Factura vinculada a su albarán', actor: 'Clara Ríos', date: day(-1) + 'T11:21', area: 'administracion', target: 'FP-5098' },
    ],
  }
}
