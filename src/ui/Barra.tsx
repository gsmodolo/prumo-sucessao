// A barra do sistema, de ponta a ponta da tela: marca, carimbo FICTÍCIO e conta. Igual em toda tela depois da entrada.
import { Marca } from "./Marca";
import { MenuDaConta } from "./MenuDaConta";
import type { Papel } from "./rota";

export function Barra({ papel, herdeiroId }: { papel: Papel; herdeiroId?: string }) {
  return (
    <div className="barra">
      <Marca />
      <p className="ficticio">Demonstração, dados FICTÍCIOS</p>
      <MenuDaConta papel={papel} herdeiroId={herdeiroId} />
    </div>
  );
}
