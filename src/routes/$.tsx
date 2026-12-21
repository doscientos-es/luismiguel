import { createFileRoute } from "@tanstack/react-router";
import { Commercial, NewOrder } from "../commercial";
import { Finance } from "../finance";
import { Inbox, Incidents } from "../inbox";
import { clients } from "../model";
import { canAct } from "../navigation";
import { Procurement } from "../procurement";
import { Production } from "../production";
import { Settings } from "../settings";
import { useWorkspace } from "../store";
import { Empty } from "../ui";
import { Warehouse } from "../warehouse";

export const Route = createFileRoute("/$")({ component: View });
function View() {
  const { state } = useWorkspace();
  const [section, id, suffix] = (Route.useParams()._splat ?? "").split("/");
  switch (section) {
    case "pedidos":
      if (id === "nuevo" && suffix && canAct(state.role, "comercial", "administracion"))
        return (
          <NewOrder key={suffix} initialClient={clients.find((item) => item.id === suffix)?.id} />
        );
      return <Commercial section={section} id={id} />;
    case "clientes":
    case "bolsas":
      return <Commercial section={section} id={id} />;
    case "produccion":
      return <Production id={id} ref={suffix} />;
    case "compras":
      return <Procurement id={id} />;
    case "almacen":
    case "expediciones":
      return <Warehouse section={section} id={id} />;
    case "administracion":
      return <Finance id={id} />;
    case "bandeja":
      return <Inbox id={id} suffix={suffix} />;
    case "incidencias":
      return <Incidents id={id} />;
    case "ajustes":
      return <Settings />;
    default:
      return <Empty title="Página no encontrada" />;
  }
}
