import { UiMessagesProvider, WorkspaceShell } from "@doscientos/ui";
import { Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Menu,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { Assistant } from "./assistant";
import { clientName, clients, people, productName, roles, type Role } from "./model";
import { canOpen, recordPath, sections, visibleRecord } from "./navigation";
import { useWorkspace } from "./store";
import { Button, IconButton, Empty, Modal, NavLink, SearchBox, matches, useGo } from "./ui";

export function Shell() {
  const { state, update, notice, persistent } = useWorkspace();
  const router = useRouter();
  const location = useRouterState({ select: (item) => item.location.pathname });
  const go = useGo();
  const current = sections.find(
    (item) => item.path === (location === "/" ? "/" : "/" + location.split("/")[1]),
  );
  const [dialog, setDialog] = useState("");
  const [query, setQuery] = useState("");
  const allowed = sections.filter((item) => canOpen(state.role, item.id));
  const groups = [...new Set(allowed.map((item) => item.group))].map((group) => ({
    id: group,
    label: group === "Inicio" ? undefined : group,
    items: allowed
      .filter((item) => item.group === group)
      .map((item) => ({
        id: item.id,
        label: item.label,
        mobileLabel: item.short,
        href: router.history.createHref(item.path),
        active: current?.id === item.id,
        icon: <item.icon aria-hidden="true" />,
      })),
  }));
  const records = [
    ...state.orders.map((item) => ({
      id: item.id,
      label: clientName(item.client),
      area: "Pedido",
    })),
    ...clients.map((item) => ({
      id: item.id,
      label: item.name,
      area: "Cliente",
      path: "/clientes/" + item.id,
    })),
    ...state.batches.map((item) => ({
      id: item.id,
      label: productName(item.ref),
      area: "Fabricación",
    })),
    ...state.shipments.map((item) => ({
      id: item.id,
      label: clientName(item.client),
      area: "Albarán",
    })),
    ...state.purchases.map((item) => ({ id: item.id, label: item.supplier, area: "Compra" })),
    ...state.receipts.map((item) => ({ id: item.id, label: item.doc, area: "Recepción" })),
    ...state.invoices.map((item) => ({ id: item.id, label: item.number, area: "Factura" })),
    ...state.issues.map((item) => ({ id: item.id, label: item.title, area: "Incidencia" })),
  ].filter((item) =>
    "path" in item && item.path ? canOpen(state.role, "clientes") : visibleRecord(state, item.id),
  );
  const notifications = state.tasks.filter(
    (item) => !item.done && (state.role === "direccion" || item.role === state.role),
  );
  useEffect(() => {
    function open(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector("[role=dialog]")
      ) {
        event.preventDefault();
        setQuery("");
        setDialog("search");
      }
    }
    window.addEventListener("keydown", open);
    return () => window.removeEventListener("keydown", open);
  }, []);
  function follow(event: MouseEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    const anchor = (event.target as Element).closest("a");
    if (!anchor?.closest("[data-slot=app-shell-sidebar-content], [data-slot=mobile-navigation]"))
      return;
    const href = anchor.getAttribute("href") ?? "";
    const path = href.includes("#/") ? href.slice(href.indexOf("#/") + 1) : anchor.pathname;
    if (!allowed.some((item) => item.path === path)) return;
    event.preventDefault();
    void go(path);
  }
  const brand = (
    <NavLink path="/" className="brand">
      Nexo Textil
    </NavLink>
  );
  const profile = (
    <button
      className="profile"
      type="button"
      onClick={() => setDialog("roles")}
      aria-label="Cambiar perfil de trabajo"
    >
      <span className="avatar moss">
        {people[state.role]
          .split(" ")
          .map((item) => item[0])
          .join("")}
      </span>
      <span>
        <strong>{people[state.role]}</strong>
        <small>{roles[state.role]}</small>
      </span>
      <ChevronDown size={15} />
    </button>
  );
  const chooseRole = (role: Role) => {
    update("", (draft) => {
      draft.role = role;
    });
    setDialog("");
    if (!current || !canOpen(role, current.id)) void go("/");
  };
  function jump(path: string) {
    setDialog("");
    void go(path);
  }
  return (
    <UiMessagesProvider locale="es">
      <div onClickCapture={follow}>
        <WorkspaceShell
          className="nexo-shell"
          groups={groups}
          brand={brand}
          sidebarFooter={profile}
          mobileHeaderActions={
            <div className="phone-actions">
              <IconButton label="Abrir módulos" variant="ghost" onPress={() => setDialog("menu")}>
                <Menu size={19} />
              </IconButton>
              <IconButton label="Cambiar perfil" variant="ghost" onPress={() => setDialog("roles")}>
                <span className="avatar moss">{people[state.role][0]}</span>
              </IconButton>
            </div>
          }
          onSearch={() => {
            setQuery("");
            setDialog("search");
          }}
          searchLabel="Buscar"
          searchShortcut="Ctrl K"
          mobileItemIds={allowed
            .filter((item) => item.id !== "inicio")
            .slice(0, 3)
            .map((item) => item.id)
            .reduce((ids, id) => [...ids, id], ["inicio"])}
        >
          <div className="topbar">
            <div className="crumb">
              <span>Espacio de trabajo</span>
              <ChevronRight size={13} />
              <strong>{current?.label ?? "Nexo Textil"}</strong>
            </div>
            <div className="top-actions">
              <button
                type="button"
                className="assistant-trigger"
                onClick={() => setDialog("assistant")}
              >
                <Sparkles size={16} /> <span>Asistente</span>
              </button>
              <div className="bell">
                <IconButton label="Avisos" variant="ghost" onPress={() => setDialog("notices")}>
                  <Bell size={18} />
                </IconButton>
                {notifications.length > 0 && <span />}
              </div>
            </div>
          </div>
          <div className="workspace-view">
            {!persistent && (
              <p role="status" className="storage-note">
                Los cambios de esta sesión no se han podido guardar en el navegador.
              </p>
            )}
            {current && canOpen(state.role, current.id) ? (
              <Outlet />
            ) : (
              <Empty
                title={current ? "Vista fuera de tu perfil" : "Página no encontrada"}
                description="Vuelve al resumen para acceder a las herramientas de tu perfil."
                action={
                  <NavLink className="more-link" path="/">
                    Ir al resumen
                  </NavLink>
                }
              />
            )}
          </div>
        </WorkspaceShell>
      </div>
      <Modal
        title={dialog === "menu" ? "Módulos" : "Buscar en Nexo"}
        open={dialog === "search" || dialog === "menu"}
        onClose={() => setDialog("")}
        wide
      >
        <div className="search-dialog">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Buscar módulos, pedidos o documentos…"
          />
          {allowed
            .filter((item) => matches(query, item.label, item.group))
            .map((item) => (
              <button
                key={item.id}
                className="search-result"
                type="button"
                onClick={() => jump(item.path)}
              >
                <item.icon size={17} />
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.group}</small>
                </span>
                <ChevronRight size={15} />
              </button>
            ))}
          {query &&
            records
              .filter((item) => matches(query, item.id, item.label, item.area))
              .slice(0, 12)
              .map((item) => (
                <button
                  className="search-result"
                  type="button"
                  key={item.id}
                  onClick={() =>
                    jump("path" in item && item.path ? String(item.path) : recordPath(item.id))
                  }
                >
                  <Search size={16} />
                  <span>
                    <strong>{item.label}</strong>
                    <small>
                      {item.area} · {item.id}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
          {query &&
            !allowed.some((item) => matches(query, item.label, item.group)) &&
            !records.some((item) => matches(query, item.id, item.label, item.area)) && <Empty />}
        </div>
      </Modal>
      <Modal
        title="Perfil de trabajo"
        description="Cambia de departamento para ver su bandeja y herramientas."
        open={dialog === "roles"}
        onClose={() => setDialog("")}
      >
        <div className="search-dialog">
          {Object.entries(roles).map(([role, label]) => (
            <button
              type="button"
              className="search-result"
              key={role}
              onClick={() => chooseRole(role as Role)}
            >
              <span className="avatar moss">
                {people[role as Role]
                  .split(" ")
                  .map((item) => item[0])
                  .join("")}
              </span>
              <span>
                <strong>{label}</strong>
                <small>
                  {people[role as Role]}
                  {role === "comercial" ? " · CM-014, CM-027" : ""}
                </small>
              </span>
              {state.role === role && <Check size={17} />}
            </button>
          ))}
        </div>
      </Modal>
      <Modal title="Avisos y tareas" open={dialog === "notices"} onClose={() => setDialog("")}>
        <div className="search-dialog">
          {notifications.length ? (
            notifications.map((item) => (
              <button
                type="button"
                className="search-result"
                key={item.id}
                onClick={() =>
                  jump(recordPath(visibleRecord(state, item.target) ? item.target : item.id))
                }
              >
                <Bell size={16} />
                <span>
                  <strong>{item.label}</strong>
                  <small>
                    {roles[item.role]} · {item.target}
                  </small>
                </span>
                <ChevronRight size={15} />
              </button>
            ))
          ) : (
            <Empty
              title="Todo al día"
              description="Los avisos de tu departamento aparecerán aquí."
            />
          )}
          <Button variant="outline" onPress={() => jump("/bandeja")}>
            Abrir bandeja
          </Button>
        </div>
      </Modal>
      {dialog === "assistant" && (
        <Assistant key={state.role} pathname={location} onClose={() => setDialog("")} jump={jump} />
      )}
      {notice && (
        <div
          className={"toast " + (notice.error ? "error" : "")}
          role={notice.error ? "alert" : "status"}
        >
          {notice.error ? <CircleAlert size={18} /> : <Check size={18} />}
          <span>{notice.text}</span>
        </div>
      )}
    </UiMessagesProvider>
  );
}
