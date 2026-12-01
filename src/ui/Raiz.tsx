// Escolhe a tela pelo endereço: "#/indicado/<id>" é a página do herdeiro (sem conta); o resto é o assessor.
import { useSyncExternalStore } from "react";
import { App } from "./App";
import { PaginaDoIndicado } from "./PaginaDoIndicado";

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
  const indicado = /^#\/indicado\/([\w-]+)$/.exec(useHash());
  if (indicado) return <PaginaDoIndicado herdeiroId={indicado[1]!} />;
  return <App />;
}
