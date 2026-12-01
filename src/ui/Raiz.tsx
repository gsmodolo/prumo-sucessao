// Escolhe a tela pelo endereço (ver `rota.ts`): a carteira do assessor é a porta de entrada; a ficha da
// família, cada papel com as suas abas; "#/indicado/<id>" é a página do herdeiro (sem conta).
import { useEffect, useRef, useSyncExternalStore } from "react";
import { App } from "./App";
import { BarraDaDemo } from "./BarraDaDemo";
import { Carteira } from "./Carteira";
import { PaginaDoIndicado } from "./PaginaDoIndicado";
import { type Rota, lerRota } from "./rota";

function useHash(): string {
  return useSyncExternalStore(
    (avisar) => {
      window.addEventListener("hashchange", avisar);
      return () => window.removeEventListener("hashchange", avisar);
    },
    () => window.location.hash,
  );
}

export function Raiz() {
  const hash = useHash();
  // Uma âncora dentro da página (como "#pendencia-ana") não troca de tela: fica a última rota.
  // Se a página já abre numa âncora (recarregar com "#pendencia-ana"), a âncora é da ficha da família.
  const ultima = useRef<{ rota: Rota; hash: string }>({ rota: { papel: "assessor", tela: "familia", aba: "ensaio" }, hash: "" });
  const lida = lerRota(hash);
  if (lida) ultima.current = { rota: lida, hash };
  const { rota, hash: chave } = ultima.current;
  // Trocar de tela começa do topo, como uma página nova.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [chave]);

  return (
    <>
      <BarraDaDemo papel={rota.papel} />
      {rota.tela === "carteira" && <Carteira />}
      {rota.tela === "indicado" && <PaginaDoIndicado herdeiroId={rota.herdeiroId} />}
      {rota.tela === "familia" && <App key={chave} papel={rota.papel} abaInicial={rota.aba} abas={rota.abas} />}
    </>
  );
}
