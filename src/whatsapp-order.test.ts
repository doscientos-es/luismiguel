import { describe, expect, it } from "vitest";
import { seed } from "./seed";
import { extractOrderLines, inferOrderClient, projectOrderLines } from "./whatsapp-order-model";
import { registerOrder } from "./workflows";

describe("Pedidos desde WhatsApp", () => {
  it("interpreta texto libre, reconoce el cliente y conserva las cantidades de cada talla", () => {
    const text =
      "Para Nordic Workwear: 30 polos Atlas talla M y 20 talla L, 8 chaquetas Boreal talla S";
    expect(inferOrderClient(text)).toBe("c1");
    const result = extractOrderLines({ text });
    expect(result.unresolved).toEqual([]);
    expect(result.lines.map(({ ref, size, qty }) => [ref, size, qty])).toEqual([
      ["POL-210", "M", 30],
      ["POL-210", "L", 20],
      ["CHA-180", "S", 8],
    ]);
  });
  it("extrae cinco variantes y conserva el fragmento original por línea", () => {
    const state = seed();
    const message = state.messages.find((item) => item.id === "MSG-1095")!;
    const result = extractOrderLines(message);
    expect(result.unresolved).toEqual([]);
    expect(result.lines.map(({ ref, size, qty }) => [ref, size, qty])).toEqual([
      ["POL-210", "S", 24],
      ["POL-210", "M", 60],
      ["POL-210", "L", 36],
      ["CHA-180", "M", 18],
      ["CHA-180", "L", 12],
    ]);
    expect(result.lines.every((row) => message.text.includes(row.evidence))).toBe(true);
    expect(
      extractOrderLines(state.messages.find((item) => item.id === "MSG-1094")!).lines[0],
    ).toMatchObject({ ref: "POL-210", size: "M", qty: 120 });
  });

  it("señala mensajes ambiguos y no duplica el stock de una variante", () => {
    const state = seed();
    const original = state.messages[0];
    expect(
      extractOrderLines({ ...original, text: "Atlas M: 20 y Boreal L: 10" }).unresolved,
    ).toHaveLength(1);
    const rows = extractOrderLines({ ...original, text: "Polo Atlas: M: 40; M: 40" }).lines;
    expect(rows).toHaveLength(2);
    state.stock["POL-210|Marino|M"] = 45;
    expect(projectOrderLines(state, rows).map((row) => row.immediate)).toEqual([40, 5]);
  });

  it("proyecta sin mutar y confirma una sola vez con referencia de origen y acoplamiento", () => {
    const state = seed();
    const message = state.messages.find((item) => item.id === "MSG-1095")!;
    const count = state.orders.length;
    const stockBefore = { ...state.stock };
    const rows = projectOrderLines(state, extractOrderLines(message).lines);
    expect(state.orders).toHaveLength(count);
    expect(state.stock).toEqual(stockBefore);
    const input = {
      client: message.client,
      office: "01",
      kind: "Nueva venta" as const,
      priority: false,
      note: "",
      lines: rows.map((row) => row.line!),
    };
    const id = registerOrder(state, input, { source: message.id, allocate: true });
    expect(state.orders[0].id).toBe(id);
    expect(state.orders[0].lines.map((line) => line.allocated)).toEqual(
      rows.map((row) => row.immediate),
    );
    expect(message).toMatchObject({ link: id, applied: true });
    expect(
      state.events.some((event) => event.target === id && event.title.includes(message.id)),
    ).toBe(true);
    expect(() => registerOrder(state, input, { source: message.id })).toThrow();
    expect(state.orders).toHaveLength(count + 1);
  });
});
