import { describe, expect, it } from "vitest";
import { day, orderPercent, stockOf, walletStats } from "./model";
import { seed } from "./seed";
import {
  allocate,
  billShipments,
  consumeMaterials,
  dispatch,
  materialPlan,
  pickKey,
  postInvoices,
  reconcile,
  registerReceipt,
  releasePick,
  saveDecision,
  setEta,
  suggestInvoice,
  validateInvoice,
} from "./workflows";

describe("Flujos de operación", () => {
  it("avisa al cruzar el umbral y convierte la reserva de bolsa en consumo al expedir", () => {
    const state = seed();
    const order = state.orders.find((row) => row.id === "PV-1043")!;
    const wallet = state.wallets[0];
    const starting = walletStats(state, wallet);
    const stock = stockOf(state, order.lines[0]);
    allocate(state, order);
    expect(stockOf(state, order.lines[0])).toBe(0);
    expect(order.lines[0].allocated).toBe(60 + stock);
    saveDecision(
      state,
      order,
      {
        decision: "lines",
        bill: "wallet",
        group: "",
        note: "",
        review: "",
        wallet: wallet.id,
        reserve: 15000,
        selection: { L1: 20 },
      },
      [],
    );
    const pickId = releasePick(state, order);
    const pick = state.picks.find((row) => row.id === pickId)!;
    pick.status = "Preparado";
    pick.counted[pickKey(pick.items[0])] = 20;
    dispatch(state, pick);
    expect(walletStats(state, wallet)).toMatchObject({
      reserved: 13800,
      consumed: 7200,
      available: starting.available,
    });
    expect(state.shipments[0].due).toBe(0);
    expect(() => dispatch(state, pick)).toThrow();

    const other = state.orders.find((row) => row.id === "PV-1041")!;
    expect(orderPercent(other)).toBeLessThan(66);
    allocate(state, other);
    expect(orderPercent(other)).toBeGreaterThanOrEqual(66);
    expect(
      state.tasks.filter((row) => row.target === other.id && row.role === "comercial"),
    ).toHaveLength(1);
  });

  it("respeta unidades aceptadas en una recepción parcial y exige control obligatorio", () => {
    const state = seed();
    const receipt = state.receipts[0];
    const order = state.batches.find((row) => row.id === "OF-3021")!;
    receipt.status = "Por confirmar";
    receipt.counted = 190;
    receipt.accepted = 185;
    expect(() => registerReceipt(state, receipt)).toThrow("control de calidad");
    receipt.qualityDate = day();
    registerReceipt(state, receipt);
    expect(order.done).toBe(185);
    expect(order.phase).toBe("Por recibir");
    expect(state.purchases[0].received).toBe(185);
    expect(state.stock["CAM-125|Salvia|M"]).toBe(174);
    expect(state.stock["CAM-125|Salvia|L"]).toBe(51);
    expect(() => registerReceipt(state, receipt)).toThrow();
  });

  it("descuenta el escandallo una sola vez y publica el retraso a comercial", () => {
    const state = seed();
    const batch = state.batches.find((row) => row.id === "OF-3022")!;
    const prior = state.stock["TEJ-02"];
    const plan = materialPlan(batch);
    consumeMaterials(state, batch, {});
    expect(state.stock["TEJ-02"]).toBe(prior - plan[0].qty);
    expect(() => consumeMaterials(state, batch, {})).toThrow();
    setEta(state, batch, day(12));
    expect(
      state.tasks.some((item) => item.label.includes(batch.id) && item.role === "comercial"),
    ).toBe(true);
  });

  it("valida, contabiliza y concilia una sola vez, respetando los albaranes en espera", () => {
    const state = seed();
    const provider = state.invoices.find((row) => row.id === "FP-5098")!;
    expect(() => postInvoices(state, [provider.id])).toThrow();
    validateInvoice(state, provider, "");
    postInvoices(state, [provider.id]);
    expect(provider.status).toBe("Contabilizada");
    expect(() => postInvoices(state, [provider.id])).toThrow();

    const shipment = state.shipments[0];
    expect(() => billShipments(state, [shipment.id])).toThrow();
    shipment.bill = "shipped";
    billShipments(state, [shipment.id]);
    expect(shipment.invoice).toMatch(/^FC-/);
    expect(() => billShipments(state, [shipment.id])).toThrow();

    const movement = state.movements[0];
    const invoice = suggestInvoice(state, movement)!;
    expect(invoice.id).toBe("FC-4031");
    reconcile(state, movement, invoice);
    expect(invoice.paid).toBe(true);
    expect(() => reconcile(state, movement, invoice)).toThrow();
  });
});
