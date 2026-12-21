import { RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import { getRouter } from "./router";

const root = document.getElementById("root");
if (!root) throw new Error("No se encontró el contenedor de la aplicación.");
createRoot(root).render(
  <RouterProvider router={getRouter({ offline: window.location.protocol === "file:" })} />,
);
