import { ArrowDownToLine, Building2, ShieldCheck } from "lucide-react";
import { clients, orderKinds, people, roles, type Role } from "./model";
import { canOpen, sections } from "./navigation";
import { useWorkspace } from "./store";
import { Badge, Button, download, Field, Form, Grid, Header, Meta, num, Panel } from "./ui";
import { alertOrder, requireThat } from "./workflows";

export function Settings() {
  const { state, update } = useWorkspace();
  return (
    <>
      <Header
        title="Configuración"
        description="Reglas comerciales, oficinas y permisos de trabajo."
        actions={
          <Button
            variant="outline"
            onPress={() =>
              download(
                "nexo-textil-respaldo.json",
                JSON.stringify(state, null, 2),
                "application/json",
              )
            }
          >
            <ArrowDownToLine size={16} /> Exportar respaldo
          </Button>
        }
      />
      <div className="detail-grid">
        <Panel
          title="Umbral de acoplamiento"
          description="La regla del cliente tiene prioridad sobre la del tipo de pedido."
        >
          <div className="panel-body">
            <Form
              submit="Guardar reglas"
              onSubmit={(form) =>
                update("Reglas comerciales actualizadas", (draft) => {
                  const base = num(form, "base");
                  requireThat(
                    Number.isInteger(base) && base >= 1 && base <= 100,
                    "El umbral general debe estar entre 1 y 100.",
                  );
                  draft.threshold = base;
                  draft.thresholds = Object.fromEntries(
                    orderKinds
                      .map((item) => [item, num(form, item)])
                      .filter(([, value]) => Number(value) > 0),
                  );
                  draft.clientThresholds = Object.fromEntries(
                    clients
                      .map((item) => [item.id, num(form, item.id)])
                      .filter(([, value]) => Number(value) >= 0),
                  );
                  for (const order of draft.orders) alertOrder(draft, order);
                })
              }
            >
              <Field
                label="Umbral general (%)"
                name="base"
                type="number"
                min={1}
                max={100}
                value={state.threshold}
                required
              />
              <h3>Reglas por tipo</h3>
              <div className="fields">
                {orderKinds.map((item) => (
                  <Field
                    key={item}
                    label={item}
                    name={item}
                    type="number"
                    min={0}
                    max={100}
                    value={state.thresholds[item] || 0}
                    help="0 para heredar"
                  />
                ))}
              </div>
              <h3>Reglas por cliente</h3>
              <div className="fields">
                {clients.map((item) => (
                  <Field
                    key={item.id}
                    label={item.name}
                    name={item.id}
                    type="number"
                    min={0}
                    max={100}
                    value={state.clientThresholds[item.id] ?? item.threshold}
                    help="0 para heredar"
                  />
                ))}
              </div>
            </Form>
          </div>
        </Panel>
        <div className="stack">
          <Panel
            title={
              <>
                <Building2 size={17} /> Oficinas comerciales
              </>
            }
          >
            <Meta
              items={[
                ["01 · Venta directa", "Nueva venta · CM-014"],
                ["03 · Circuito alternativo", "Cambios, reposiciones y bolsas · CM-027"],
                ["Responsable comercial", "Lucía Torres · CM-014 y CM-027"],
              ]}
            />
          </Panel>
          <Panel
            title={
              <>
                <ShieldCheck size={17} /> Espacio de trabajo
              </>
            }
          >
            <Meta
              items={[
                ["Perfil actual", roles[state.role]],
                ["Información y documentos", <Badge>Disponible</Badge>],
                ["Persistencia", "Navegador de este dispositivo"],
              ]}
            />
          </Panel>
        </div>
      </div>
      <Panel title="Matriz de acceso por departamento">
        <Grid
          rows={Object.entries(roles).map(([id, name]) => ({ id, name }))}
          label="Permisos y perfiles"
          columns={[
            {
              id: "id",
              label: "Perfil",
              cell: (item) => (
                <span className="cell-stack">
                  <strong>{item.name}</strong>
                  <small>{people[item.id as Role]}</small>
                </span>
              ),
            },
            {
              id: "scope",
              label: "Módulos permitidos",
              cell: (item) =>
                sections
                  .filter(
                    (section) => canOpen(item.id as Role, section.id) && section.group !== "Inicio",
                  )
                  .map((section) => section.label)
                  .join(" · "),
            },
          ]}
        />
      </Panel>
    </>
  );
}
