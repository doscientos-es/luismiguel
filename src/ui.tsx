import {
  Button,
  IconButton,
  ResponsiveDialog,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@doscientos/ui";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  CircleAlert,
  Inbox,
  Search,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { date, time, type Event } from "./model";

export { Button, IconButton };
export const muted = (text: ReactNode) => <span className="muted">{text}</span>;
export function NavLink({
  path,
  children,
  className,
}: {
  path: string;
  children: ReactNode;
  className?: string;
}) {
  return path === "/" ? (
    <Link to="/" className={className}>
      {children}
    </Link>
  ) : (
    <Link to="/$" params={{ _splat: path.replace(/^\//, "") }} className={className}>
      {children}
    </Link>
  );
}
export function useGo() {
  const navigate = useNavigate();
  return (path: string) =>
    path === "/"
      ? navigate({ to: "/" })
      : navigate({ to: "/$", params: { _splat: path.replace(/^\//, "") } });
}
export function useFilters() {
  const navigate = useNavigate();
  const { pathname, search } = useRouterState({ select: (value) => value.location });
  const filter = search as { q?: string; view?: string; status?: string };
  return {
    ...filter,
    set: (key: "q" | "view" | "status", value: string) => {
      if (pathname === "/") return;
      void navigate({
        to: "/$",
        params: { _splat: pathname.slice(1) },
        search: {
          ...filter,
          [key]: value || undefined,
          ...(key === "view" ? { status: undefined } : {}),
        },
        replace: true,
        resetScroll: false,
      });
    },
  };
}
export function Header({
  title,
  description,
  actions,
  back,
  badge,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  back?: { path: string; label: string };
  badge?: ReactNode;
}) {
  return (
    <header className="page-heading">
      {back && (
        <NavLink path={back.path} className="back">
          <ArrowLeft size={15} />
          {back.label}
        </NavLink>
      )}
      <div className="heading-row">
        <div>
          <div className="title-line">
            <h1>{title}</h1>
            {badge}
          </div>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="heading-actions">{actions}</div>}
      </div>
    </header>
  );
}
export function Panel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title?: ReactNode;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className}>
      {title && (
        <div className="panel-heading">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  const text = String(children);
  const color =
    tone ??
    (/Autorizado|Confirmada|Finalizada|Emitida|Conciliado|Validada|Resuelta|Expedido|Contabilizada|Disponible|Recibido/.test(
      text,
    )
      ? "green"
      : /Urgente|retraso|diferencias|Anulado|bloqueada/i.test(text)
        ? "red"
        : /Pendiente|revisar|En espera|Por contar|Por recibir|Sin facturar|Alta/.test(text)
          ? "amber"
          : /En |Preparado|Programado|parcial/.test(text)
            ? "blue"
            : "neutral");
  return (
    <span className={"badge " + color}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}
export function Progress({ value, threshold = 66 }: { value: number; threshold?: number }) {
  return (
    <span className="progress" aria-label={value + " % acoplado"}>
      <span className="progress-track">
        <span style={{ width: value + "%" }} data-ready={value >= threshold} />
      </span>
      <b>{value}%</b>
    </span>
  );
}
export function Empty({
  title = "Sin resultados",
  description = "Prueba a cambiar la búsqueda o los filtros.",
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Inbox size={20} />
      </span>
      <strong>{title}</strong>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Tabs({
  value,
  items,
  onChange,
}: {
  value: string;
  items: { id: string; label: string; count?: number }[];
  onChange: (value: string) => void;
}) {
  return (
    <nav className="tabs" aria-label="Vistas">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-current={value === item.id ? "page" : undefined}
          onClick={() => onChange(item.id)}
        >
          {item.label}
          {item.count !== undefined && <span>{item.count}</span>}
        </button>
      ))}
    </nav>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Buscar…",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="searchbox">
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        aria-label={placeholder.replace("…", "")}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
export function Filter({
  value,
  onChange,
  options,
  label = "Estado",
}: {
  value: string;
  onChange: (value: string) => void;
  options: (string | { value: string; label: string })[];
  label?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      className="filter"
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) =>
        typeof option === "string" ? (
          <option key={option}>{option}</option>
        ) : (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ),
      )}
    </select>
  );
}
export const allOption = (label = "Todos los estados") => ({ value: "", label });
export function matches(query: string | undefined, ...values: (string | number | undefined)[]) {
  const normalize = (text: string) =>
    text
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  return !query || normalize(values.join(" ")).includes(normalize(query.trim()));
}
type Column<T> = {
  id: string;
  label: string;
  cell: (row: T) => ReactNode;
  sort?: (row: T) => string | number;
  num?: boolean;
  optional?: boolean;
};
export function Grid<T extends { id: string }>({
  columns,
  rows,
  empty,
  label = "Registros",
  toolbar,
  configurable,
}: {
  columns: Column<T>[];
  rows: T[];
  empty?: ReactNode;
  label?: string;
  toolbar?: ReactNode;
  configurable?: boolean;
}) {
  const [sort, setSort] = useState({ id: "", descending: false });
  const [hidden, setHidden] = useState<string[]>([]);
  const sortedBy = columns.find((column) => column.id === sort.id)?.sort;
  const visible = columns.filter((column) => !column.optional || !hidden.includes(column.id));
  const sorted = sortedBy
    ? [...rows].sort((a, b) => {
        const aa = sortedBy(a),
          bb = sortedBy(b);
        return (
          (typeof aa === "number" && typeof bb === "number"
            ? aa - bb
            : String(aa).localeCompare(String(bb), "es")) * (sort.descending ? -1 : 1)
        );
      })
    : rows;
  return (
    <>
      {(toolbar || configurable) && (
        <div className="toolbar">
          {toolbar}
          {configurable && (
            <details className="column-menu">
              <summary>Columnas</summary>
              <div>
                {columns
                  .filter((column) => column.optional)
                  .map((column) => (
                    <label key={column.id}>
                      <input
                        type="checkbox"
                        checked={!hidden.includes(column.id)}
                        onChange={() =>
                          setHidden((previous) =>
                            previous.includes(column.id)
                              ? previous.filter((id) => id !== column.id)
                              : [...previous, column.id],
                          )
                        }
                      />
                      {column.label}
                    </label>
                  ))}
                <button type="button" className="text-button" onClick={() => setHidden([])}>
                  Restablecer columnas
                </button>
              </div>
            </details>
          )}
        </div>
      )}
      {rows.length ? (
        <>
          <div className="table-scroll">
            <Table aria-label={label}>
              <TableHeader>
                <TableRow>
                  {visible.map((column) => (
                    <TableHead
                      key={column.id}
                      className={column.num ? "numeric" : undefined}
                      aria-sort={
                        sort.id === column.id
                          ? sort.descending
                            ? "descending"
                            : "ascending"
                          : undefined
                      }
                    >
                      {column.sort ? (
                        <button
                          className="sort"
                          type="button"
                          onClick={() =>
                            setSort({
                              id: column.id,
                              descending: sort.id === column.id ? !sort.descending : false,
                            })
                          }
                        >
                          {column.label}
                          {sort.id === column.id &&
                            (sort.descending ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                        </button>
                      ) : (
                        column.label
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((row) => (
                  <TableRow key={row.id}>
                    {visible.map((column) => (
                      <TableCell key={column.id} className={column.num ? "numeric" : undefined}>
                        {column.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="table-footer">
            {rows.length} {rows.length === 1 ? "registro" : "registros"}
          </div>
        </>
      ) : (
        (empty ?? <Empty />)
      )}
    </>
  );
}
export function RowLink({ path, title, sub }: { path: string; title: ReactNode; sub?: ReactNode }) {
  return (
    <NavLink path={path} className="row-link">
      <strong>{title}</strong>
      {sub && <small>{sub}</small>}
    </NavLink>
  );
}
export function Go({ path, label = "Abrir" }: { path: string; label?: string }) {
  return (
    <NavLink path={path} className="more-link">
      {label}
      <ArrowRight size={14} />
    </NavLink>
  );
}
export function ActionLink({ path, children }: { path: string; children: ReactNode }) {
  return (
    <NavLink path={path} className="action-link">
      {children}
      <ChevronRight size={16} />
    </NavLink>
  );
}
export function Stat({
  label,
  value,
  note,
  icon,
  path,
  tone,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  icon: ReactNode;
  path?: string;
  tone?: string;
}) {
  const body = (
    <>
      <span className="stat-top">
        <span className={"metric-icon " + (tone ?? "moss")}>{icon}</span>
        {path && <ArrowRight size={15} className="stat-arrow" />}
      </span>
      <span className="stat-label">{label}</span>
      <strong>{value}</strong>
      {note && <span className="stat-note">{note}</span>}
    </>
  );
  return path ? (
    <NavLink path={path} className="stat">
      {body}
    </NavLink>
  ) : (
    <div className="stat">{body}</div>
  );
}
export function Meta({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="meta">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Field({
  label,
  name,
  value,
  type = "text",
  options,
  required,
  min,
  max,
  step,
  placeholder,
  onChange,
  help,
}: {
  label: string;
  name: string;
  value?: string | number;
  type?: string;
  options?: (string | { value: string; label: string })[];
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  onChange?: (value: string) => void;
  help?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {options ? (
        <select
          name={name}
          defaultValue={value}
          required={required}
          onChange={(e) => onChange?.(e.target.value)}
        >
          {options.map((option) =>
            typeof option === "string" ? (
              <option key={option}>{option}</option>
            ) : (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ),
          )}
        </select>
      ) : type === "textarea" ? (
        <textarea
          name={name}
          defaultValue={value}
          placeholder={placeholder}
          required={required}
          rows={3}
          onChange={(e) => onChange?.(e.target.value)}
        />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value}
          placeholder={placeholder}
          required={required}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange?.(e.target.value)}
        />
      )}
      {help && <small>{help}</small>}
    </label>
  );
}
export function Check({
  label,
  name,
  value,
  checked,
  onChange,
}: {
  label: ReactNode;
  name?: string;
  value?: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={onChange ? undefined : checked}
        checked={onChange ? checked : undefined}
        onChange={(event) => onChange?.(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}
export function Form({
  children,
  submit,
  onSubmit,
  cancel,
}: {
  children?: ReactNode;
  submit: string;
  onSubmit: (data: FormData) => void;
  cancel?: () => void;
}) {
  function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }
  return (
    <form className="form" onSubmit={handle}>
      {children}
      <div className="form-actions">
        {cancel && (
          <Button variant="outline" type="button" onPress={cancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit">{submit}</Button>
      </div>
    </form>
  );
}
export function Modal({
  title,
  description,
  open,
  onClose,
  children,
  wide,
}: {
  title: string;
  description?: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    function dismissSheet(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (!document.querySelector('.nexo-modal [data-sheet-content][role="dialog"]')) return;
      event.preventDefault();
      onClose();
    }
    window.addEventListener("keydown", dismissSheet);
    return () => window.removeEventListener("keydown", dismissSheet);
  }, [open, onClose]);

  return (
    <ResponsiveDialog
      title={title}
      description={description}
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
      size={wide ? "lg" : "md"}
      className="nexo-modal"
    >
      {children}
    </ResponsiveDialog>
  );
}
export function Timeline({ events, paths }: { events: Event[]; paths?: (id: string) => string }) {
  return events.length ? (
    <ol className="timeline">
      {events.map((event) => (
        <li key={event.id}>
          <i aria-hidden="true" />
          <div>
            <strong>{event.title}</strong>
            <small>
              {event.actor} · {date(event.date)} {time(event.date)}
            </small>
          </div>
          {paths && (
            <NavLink path={paths(event.target)} className="timeline-ref">
              {event.target}
            </NavLink>
          )}
        </li>
      ))}
    </ol>
  ) : (
    <Empty
      title="Sin movimientos"
      description="Aquí aparecerán las acciones registradas en esta ficha."
    />
  );
}
export function Callout({ children, tone = "amber" }: { children: ReactNode; tone?: string }) {
  return (
    <div className={"callout " + tone}>
      <CircleAlert size={17} />
      <div>{children}</div>
    </div>
  );
}
export const str = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
export const num = (form: FormData, key: string) => Number(form.get(key) ?? 0);

export async function readOriginals(files: File[]) {
  if (files.reduce((sum, file) => sum + file.size, 0) > 1_000_000) {
    throw new Error("Selecciona hasta 1 MB de documentos por carga.");
  }
  return Promise.all(
    files.map(
      (file) =>
        new Promise<{ name: string; data: string }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve({ name: file.name, data: String(reader.result) });
          reader.onerror = () => reject(new Error("No se pudo leer " + file.name + "."));
          reader.readAsDataURL(file);
        }),
    ),
  );
}

export function OriginalDocument({ name, data }: { name: string; data?: string }) {
  return data ? (
    <a href={data} download={name}>
      {name}
    </a>
  ) : (
    <>{name || "—"}</>
  );
}
export function download(name: string, data: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
