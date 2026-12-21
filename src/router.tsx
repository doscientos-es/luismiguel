import { createHashHistory, createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter(options: { offline?: boolean } = {}) {
  return createRouter({
    routeTree,
    ...(options.offline ? { history: createHashHistory() } : {}),
    defaultPreload: "intent",
    scrollRestoration: true,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
