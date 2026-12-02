// Escolhe a tela pelo endereço (ver `rota.ts`): a entrada, onde se escolhe a conta; a carteira do assessor; a
// ficha da família, cada papel com as suas abas; "#/indicado/<id>" é a página do herdeiro (sem conta).
// O estado comum (regras em vigor, leis propostas, famílias da carteira) mora aqui e desce por parâmetro.
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { App } from "./App";
import { Carteira } from "./Carteira";
import { lerEntradasDaCarteira } from "./carteiraDemo";
import { Entrada } from "./Entrada";
import { useEstadoDaDemo } from "./estadoDaDemo";
import { PaginaDoIndicado } from "./PaginaDoIndicado";
import { NovaFamilia } from "./NovaFamilia";
import { type Rota, lerRota, rotaDaAncora } from "./rota";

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
  // Se a página já abre numa âncora, a tela vem da âncora: "#familia-holanda" é da carteira, "#pendencia-ana" é da ficha.
  const ultima = useRef<{ rota: Rota; hash: string }>({ rota: rotaDaAncora(hash), hash: "" });
  const lida = lerRota(hash);
  if (lida) ultima.current = { rota: lida, hash };
  const { rota, hash: chave } = ultima.current;
  const demo = useEstadoDaDemo();
  // As famílias são lidas de novo a cada troca de tela: a ficha pode ter mudado a Rivera, e o cadastro, a lista.
  const entradas = useMemo(() => lerEntradasDaCarteira(demo.regras), [chave, demo.regras]);
  // Trocar de tela começa do topo, como uma página nova.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [chave]);

  return (
    <>
      {rota.tela === "entrada" && <Entrada />}
      {(rota.tela === "carteira" || rota.tela === "leis") && (
        <Carteira
          aba={rota.tela === "leis" ? "leis" : "familias"}
          regras={demo.regras}
          entradas={entradas}
          propostas={demo.propostas}
          aoMudarPropostas={demo.mudarPropostas}
        />
      )}
      {rota.tela === "indicado" && <PaginaDoIndicado herdeiroId={rota.herdeiroId} regras={demo.regras} />}
      {rota.tela === "nova-familia" && <NovaFamilia regras={demo.regras} entradas={entradas} />}
      {rota.tela === "familia" && (
        <App key={chave} regras={demo.regras} papel={rota.papel} abaInicial={rota.aba} abas={rota.abas} familiaId={rota.familiaId} />
      )}
    </>
  );
}
