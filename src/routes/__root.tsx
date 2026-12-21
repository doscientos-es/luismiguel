import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { type ReactNode } from "react";
import { Shell } from "../shell";
import { WorkspaceProvider } from "../store";
import "@doscientos/ui/styles.css";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "../styles.css";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Nexo Textil" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  validateSearch: (
    search: Record<string, unknown>,
  ): { q?: string; view?: string; status?: string } => ({
    q: typeof search.q === "string" ? search.q : undefined,
    view: typeof search.view === "string" ? search.view : undefined,
    status: typeof search.status === "string" ? search.status : undefined,
  }),
  ...(import.meta.env.MODE === "offline" ? {} : { shellComponent: Document }),
  component: () => (
    <WorkspaceProvider>
      <Shell />
    </WorkspaceProvider>
  ),
});
function Document({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
