import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ClipboardList,
  Copy,
  FileText,
  MessageCircle,
  Plus,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  answerQuestion,
  applyProposal,
  suggestions,
  type Answer,
  type Proposal,
} from "./assistant-model";
import { date, roles, time, type Role } from "./model";
import { canAct, recordPath, visibleRecord } from "./navigation";
import { useWorkspace } from "./store";
import { Badge, Button, Field, Form, Modal, str } from "./ui";
import { OrderIntake } from "./whatsapp-order";
import "./assistant.css";

type Turn = { id: string; question: string; answer: Answer; time: string; applied?: boolean };

function readHistory(key: string): Turn[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function Assistant({
  pathname,
  onClose,
  jump,
}: {
  pathname: string;
  onClose: () => void;
  jump: (path: string) => void;
}) {
  const { state, update } = useWorkspace();
  const historyKey = "nexo.asistente.v1." + state.role;
  const [turns, setTurns] = useState<Turn[]>(() => readHistory(historyKey));
  const [question, setQuestion] = useState("");
  const [contextEnabled, setContextEnabled] = useState(true);
  const [review, setReview] = useState("");
  const [copied, setCopied] = useState("");
  const [intake, setIntake] = useState<{ initial?: string; text?: string } | null>(null);
  const history = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const id = pathname.split("/")[2] ?? "";
  const pageRef =
    contextEnabled && /^[A-Z]+-\d+$/.test(id) && visibleRecord(state, id) ? id : undefined;
  const canPrepare = canAct(state.role, "comercial", "administracion");
  const latest = turns.at(-1);
  const activeRef = latest?.answer.context?.ref ?? pageRef;
  const prompts =
    latest?.answer.followups ?? suggestions(state, turns.length ? undefined : pageRef);

  useEffect(() => {
    try {
      localStorage.setItem(historyKey, JSON.stringify(turns.slice(-30)));
    } catch {
      /* The active conversation is still available. */
    }
  }, [historyKey, turns]);

  useEffect(() => {
    const panel = history.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [turns, review]);

  function send(text: string) {
    const content = text.trim();
    if (!content) return;
    if (
      canPrepare &&
      /\b(prepara|convierte|crea)\b/i.test(content) &&
      /\b(pedido|orden)\b/i.test(content)
    ) {
      const source = content.match(/MSG-\d+/i)?.[0].toUpperCase() ?? pageRef;
      const message = state.messages.find(
        (item) => item.id === source && (item.action === "Pedido" || item.channel === "WhatsApp"),
      );
      setIntake(
        message
          ? { initial: message.id }
          : /whatsapp|bandeja/i.test(content) && !content.includes(":")
            ? { initial: "" }
            : {
                text: content.includes(":") ? content.slice(content.indexOf(":") + 1).trim() : "",
              },
      );
      setQuestion("");
      return;
    }
    const when = new Date();
    const answer = answerQuestion(state, content, latest?.answer.context ?? { ref: pageRef });
    setTurns((previous) => [
      ...previous,
      { id: crypto.randomUUID(), question: content, answer, time: when.toISOString() },
    ]);
    setQuestion("");
    setReview("");
    input.current?.focus();
  }

  function confirm(turn: Turn, proposal: Proposal) {
    if (
      update(proposal.kind === "task" ? "Tarea guardada" : "Previsión actualizada", (draft) =>
        applyProposal(draft, proposal),
      )
    ) {
      setTurns((previous) =>
        previous.map((item) => (item.id === turn.id ? { ...item, applied: true } : item)),
      );
      setReview("");
    }
  }

  return (
    <Modal title="Asistente de operaciones" open onClose={onClose} wide className="assistant-modal">
      {intake && canPrepare ? (
        <OrderIntake
          initial={intake.initial}
          initialText={intake.text}
          back={() => setIntake(null)}
          jump={jump}
        />
      ) : (
        <div className="chat-layout">
          <aside className="chat-context" aria-label="Contexto del asistente">
            <Button
              variant="outline"
              onPress={() => {
                setTurns([]);
                setQuestion("");
                setReview("");
                input.current?.focus();
              }}
            >
              <Plus size={16} /> Nueva conversación
            </Button>
            {canPrepare && (
              <Button size="sm" onPress={() => setIntake({})}>
                <MessageCircle size={15} /> Pegar texto
              </Button>
            )}
            <dl>
              <div>
                <dt>Perfil</dt>
                <dd>{roles[state.role]}</dd>
              </div>
              {activeRef && (
                <div>
                  <dt>Referencia activa</dt>
                  <dd>
                    <button
                      className="chat-link"
                      type="button"
                      onClick={() => jump(recordPath(activeRef))}
                    >
                      {activeRef}
                      <ArrowUpRight size={13} />
                    </button>
                  </dd>
                </div>
              )}
            </dl>
            {id && visibleRecord(state, id) && /^[A-Z]+-\d+$/.test(id) && (
              <label className="chat-toggle">
                <input
                  type="checkbox"
                  checked={contextEnabled}
                  onChange={(event) => setContextEnabled(event.target.checked)}
                />{" "}
                Usar ficha abierta
              </label>
            )}
          </aside>
          <section className="chat-main" aria-label="Conversación">
            <div
              className="chat-history"
              ref={history}
              role="log"
              aria-label="Mensajes de la conversación"
            >
              {!turns.length && (
                <div className="chat-welcome">
                  <span className="chat-glyph">
                    <Sparkles size={23} strokeWidth={1.6} />
                  </span>
                  <h2>¿Qué necesitas resolver?</h2>
                  <div className="chat-prompts">
                    {prompts.map((label) => (
                      <button key={label} type="button" onClick={() => send(label)}>
                        <span>{label}</span>
                        <ArrowRight size={15} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {turns.map((turn) => (
                <div key={turn.id} className="chat-turn">
                  <div className="chat-question">
                    <p>{turn.question}</p>
                    <time dateTime={turn.time}>{time(turn.time)}</time>
                  </div>
                  <div className="chat-response">
                    <span className="chat-glyph">
                      <Sparkles size={15} strokeWidth={1.6} />
                    </span>
                    <div className="chat-response-content">
                      <p className="chat-answer">{turn.answer.text}</p>
                      {!!turn.answer.sources?.length && (
                        <div className="chat-sources">
                          {turn.answer.sources.map((item) => (
                            <button
                              className="chat-source"
                              key={item.path}
                              type="button"
                              onClick={() => jump(item.path)}
                            >
                              <FileText size={15} />
                              <span>
                                <span>{item.label}</span>
                                {item.detail && <small>{item.detail}</small>}
                              </span>
                              <ArrowUpRight size={14} />
                            </button>
                          ))}
                        </div>
                      )}
                      {turn.answer.draft && (
                        <div className="chat-draft">
                          <div>
                            <span>Borrador de respuesta</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onPress={async () => {
                                try {
                                  await navigator.clipboard.writeText(turn.answer.draft!);
                                  setCopied(turn.id);
                                } catch {
                                  const node = document.getElementById(
                                    "draft-" + turn.id,
                                  ) as HTMLTextAreaElement | null;
                                  node?.select();
                                }
                              }}
                            >
                              {copied === turn.id ? <Check size={14} /> : <Copy size={14} />}{" "}
                              {copied === turn.id ? "Copiado" : "Copiar"}
                            </Button>
                          </div>
                          <textarea
                            readOnly
                            id={"draft-" + turn.id}
                            rows={6}
                            aria-label="Borrador de respuesta"
                            value={turn.answer.draft}
                          />
                        </div>
                      )}
                      {turn.answer.proposal && (
                        <div className="chat-proposal">
                          <div className="chat-proposal-title">
                            <ClipboardList size={17} />
                            <span>
                              {turn.answer.proposal.kind === "task"
                                ? "Tarea de seguimiento"
                                : "Nueva fecha prevista"}
                            </span>
                            <Badge tone={turn.applied ? "green" : "amber"}>
                              {turn.applied ? "Aplicada" : "Por confirmar"}
                            </Badge>
                          </div>
                          {review === turn.id && !turn.applied ? (
                            <Form
                              submit="Confirmar cambio"
                              onSubmit={(form) => {
                                const proposal = turn.answer.proposal!;
                                confirm(
                                  turn,
                                  proposal.kind === "task"
                                    ? {
                                        ...proposal,
                                        label: str(form, "label"),
                                        role: str(form, "role") as Role,
                                        date: str(form, "date"),
                                      }
                                    : { ...proposal, date: str(form, "date") },
                                );
                              }}
                            >
                              {turn.answer.proposal.kind === "task" && (
                                <>
                                  <Field
                                    label="Tarea"
                                    name="label"
                                    value={turn.answer.proposal.label}
                                    required
                                  />
                                  <Field
                                    label="Departamento"
                                    name="role"
                                    value={turn.answer.proposal.role}
                                    options={Object.entries(roles).map(([value, label]) => ({
                                      value,
                                      label,
                                    }))}
                                  />
                                </>
                              )}
                              <Field
                                label="Fecha"
                                name="date"
                                type="date"
                                value={turn.answer.proposal.date}
                                required
                              />
                            </Form>
                          ) : (
                            !turn.applied && (
                              <div className="chat-proposal-preview">
                                <small>
                                  {turn.answer.proposal.target || "Sin referencia"} ·{" "}
                                  {date(turn.answer.proposal.date)}
                                </small>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onPress={() => setReview(turn.id)}
                                >
                                  Revisar propuesta
                                </Button>
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="chat-compose">
              {!!latest?.answer.followups?.length && (
                <div className="chat-suggestions" aria-label="Preguntas sugeridas">
                  {latest.answer.followups.map((label) => (
                    <button type="button" key={label} onClick={() => send(label)}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  send(question);
                }}
              >
                <textarea
                  ref={input}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  aria-label="Pregunta"
                  placeholder="Escribe una pregunta"
                  rows={2}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      send(question);
                    }
                  }}
                />
                <Button type="submit" isDisabled={!question.trim()} aria-label="Enviar pregunta">
                  <ArrowRight size={17} />
                </Button>
              </form>
            </div>
          </section>
        </div>
      )}
    </Modal>
  );
}
