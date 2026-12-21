import { describe, expect, it } from "vitest";
import { answerQuestion, applyProposal } from "./assistant-model";
import { day } from "./model";
import { seed } from "./seed";

describe("Asistente de operaciones", () => {
  it("resuelve seguimientos con el pedido anterior y enlaza su ficha", () => {
    const state = seed();
    const order = answerQuestion(state, "Estado de PV-1048");
    const draft = answerQuestion(state, "Redacta una respuesta al cliente", order.context);
    expect(draft.draft).toContain("PV-1048");
    expect(draft.sources?.[0].path).toBe("/pedidos/PV-1048");
  });

  it("espera confirmación para crear una tarea vinculada", () => {
    const state = seed();
    const size = state.tasks.length;
    const answer = answerQuestion(state, "Crea una tarea para revisarlo mañana", {
      ref: "PV-1048",
    });
    expect(state.tasks).toHaveLength(size);
    expect(answer.proposal?.kind).toBe("task");
    applyProposal(state, answer.proposal!);
    expect(state.tasks[0]).toMatchObject({ target: "PV-1048", date: day(1) });
  });

  it("aplica las reglas de acceso a consultas y cambios de fecha", () => {
    const state = seed();
    const answer = answerQuestion(state, "Cambia la fecha de OF-3024 a " + day(25));
    const before = state.batches.find((item) => item.id === "OF-3024")?.eta;
    expect(before).not.toBe(day(25));
    expect(answer.proposal?.kind).toBe("eta");
    state.role = "comercial";
    expect(answerQuestion(state, "Estado de OF-3024").sources).toBeUndefined();
    expect(() => applyProposal(state, answer.proposal!)).toThrow();
    state.role = "produccion";
    applyProposal(state, answer.proposal!);
    expect(state.batches.find((item) => item.id === "OF-3024")?.eta).toBe(day(25));
  });
});
