import { Panel, Pill, Table } from "@/demos/kit/ui";
import { Note } from "./parts";
import { can, PERMISSIONS, ROLE_LABEL, STORE_CODE, type Role } from "./data";
import type { ImeonStore } from "./store";

const ROLES: Role[] = ["propietario", "vendedor"];

/** Usuarios y roles: quién entra a la tienda y qué puede hacer cada rol. Los permisos se leen aquí y se aplican en las demás pantallas. */
export function Users({ store }: { store: ImeonStore }) {
  const { users, currentUser } = store;
  return (
    <div className="flex flex-col gap-5">
      <Note>
        Estás usando la demo como <strong className="font-semibold text-text">{currentUser.name}</strong> ({ROLE_LABEL[currentUser.role]}). Cámbialo abajo en el menú, en &quot;Usar la demo como&quot;, y mira cómo cambian las pantallas.
      </Note>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Usuarios de la tienda">
          <p className="mb-3 text-[13px] text-text-muted">
            Los empleados entran con el código de tienda <strong className="font-semibold text-text">{STORE_CODE}</strong> y su usuario, sin necesidad de un correo.
          </p>
          <Table label="Usuarios" minWidth="26rem" head={["Nombre", "Usuario", "Rol"]}>
            {users.map((u) => (
              <tr key={u.id}>
                <th scope="row" className="font-normal">
                  <span className="font-semibold text-text">{u.name}</span>
                  {u.id === currentUser.id && <span className="ml-2 text-[12px] text-text-muted">(tú)</span>}
                </th>
                <td className="whitespace-nowrap">{u.username}</td>
                <td>
                  <Pill tone={u.role === "propietario" ? "brand" : "neutral"}>{ROLE_LABEL[u.role]}</Pill>
                </td>
              </tr>
            ))}
          </Table>
        </Panel>

        <Panel title="Qué puede hacer cada rol">
          <Table label="Permisos por rol" minWidth="26rem" head={["Permiso", ...ROLES.map((r) => ROLE_LABEL[r])]}>
            {PERMISSIONS.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="font-normal text-text">
                  {p.label}
                </th>
                {ROLES.map((r) => (
                  <td key={r} className={can(r, p.id) ? "font-semibold text-success" : "text-text-muted"}>
                    {can(r, p.id) ? "Sí" : "No"}
                  </td>
                ))}
              </tr>
            ))}
          </Table>
        </Panel>
      </div>
    </div>
  );
}
