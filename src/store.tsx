import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { seed } from "./seed";
import { type State } from "./model";

const storageKey = "nexo-textil.workspace.v1";
type Update = (draft: State) => void;
type Notice = { text: string; error: boolean; id: number };
type Workspace = {
  state: State;
  update: (message: string, change: Update) => boolean;
  notice: Notice | null;
  persistent: boolean;
};
const WorkspaceContext = createContext<Workspace | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(seed);
  const [persistent, setPersistent] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const current = useRef(state);
  useEffect(() => {
    function load(saved: string | null) {
      try {
        const parsed = saved ? (JSON.parse(saved) as State) : seed();
        if (parsed.version === 1 && Array.isArray(parsed.orders)) {
          current.current = parsed;
          setState(parsed);
        }
      } catch {
        setPersistent(false);
      }
    }
    try {
      load(window.localStorage.getItem(storageKey));
    } catch {
      setPersistent(false);
    }
    function sync(event: StorageEvent) {
      if (event.key === storageKey) load(event.newValue);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  function update(message: string, change: Update) {
    try {
      let base = current.current;
      try {
        const saved = window.localStorage.getItem(storageKey);
        if (saved && persistent) {
          const parsed = JSON.parse(saved) as State;
          if (parsed.version === 1) base = parsed;
        }
      } catch {
        setPersistent(false);
      }
      const draft = structuredClone(base);
      change(draft);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(draft));
        setPersistent(true);
      } catch {
        setPersistent(false);
      }
      current.current = draft;
      setState(draft);
      if (message) setNotice({ text: message, error: false, id: Date.now() });
      return true;
    } catch (error) {
      setNotice({
        text: error instanceof Error ? error.message : "No se pudo guardar el cambio.",
        error: true,
        id: Date.now(),
      });
      return false;
    }
  }
  return (
    <WorkspaceContext.Provider value={{ state, update, notice, persistent }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("Falta el espacio de trabajo.");
  return context;
}
