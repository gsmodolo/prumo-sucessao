// Escolhe a tela pelo endereço (ver `rota.ts`): a entrada, onde se escolhe a conta; a carteira do assessor; a
// ficha da família, cada papel com as suas abas; "#/indicado/<id>" é a página do herdeiro e "#/edital", o edital público (sem conta).
// O estado comum (regras em vigor, leis propostas, famílias da carteira) mora aqui e desce por parâmetro.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { App } from "./App";
import { Carteira } from "./Carteira";
import { lerEntradasDaCarteira } from "./carteiraDemo";
import type { TextoLido } from "./ColarTexto";
import { contaDaRota } from "./contextoDaConversa";
import { Conversa } from "./Conversa";
import { Edital } from "./Edital";
import { Entrada } from "./Entrada";
import { chaveDaTela } from "./guiaDasTelas";
import { Guia } from "./Guia";
import { useEstadoDaDemo } from "./estadoDaDemo";
import { PaginaDoIndicado } from "./PaginaDoIndicado";
import { NovaFamilia } from "./NovaFamilia";
import { type Aba, type Rota, lerRota, rotaDaAncora } from "./rota";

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
  // A ajuda leva à tela mesmo quando o endereço já é o dela e a pessoa trocou de aba à mão: conta como nova visita.
  const [visita, setVisita] = useState(0);
  const irPara = (endereco: string) => {
    if (endereco === chave) setVisita((v) => v + 1);
    window.location.hash = endereco;
  };
  const [aba, setAba] = useState<Aba>("ensaio");
  // O texto lido (na página ou na ajuda) vale só enquanto o cadastro está aberto.
  const [lido, setLido] = useState<{ n: number; texto: TextoLido } | null>(null);
  const [cadastroEscrito, setCadastroEscrito] = useState(false);
  const aoLer = (texto: TextoLido) => setLido((x) => ({ n: (x?.n ?? 0) + 1, texto }));
  useEffect(() => {
    if (rota.tela !== "nova-familia") setLido(null);
  }, [rota.tela]);
  // Trocar de tela começa do topo, como uma página nova.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [chave, visita]);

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
      {rota.tela === "edital" && <Edital />}
      {rota.tela === "indicado" && <PaginaDoIndicado herdeiroId={rota.herdeiroId} regras={demo.regras} />}
      {rota.tela === "nova-familia" && (
        <NovaFamilia key={lido?.n ?? 0} regras={demo.regras} entradas={entradas} lido={lido?.texto ?? null} aoLer={aoLer} aoEscrever={setCadastroEscrito} />
      )}
      {rota.tela === "familia" && (
        <App
          key={`${chave} ${visita}`}
          regras={demo.regras}
          papel={rota.papel}
          abaInicial={rota.aba}
          abas={rota.abas}
          familiaId={rota.familiaId}
          aoVerAba={setAba}
        />
      )}
      <Guia tela={chaveDaTela(rota, aba)} aoIr={irPara} />
      {/* O edital é público, de quem não tem conta: sem a ajuda da Lina, que fala com quem está dentro. */}
      {rota.tela !== "entrada" && rota.tela !== "edital" && (
        <Conversa
          key={contaDaRota(rota)}
          rota={rota}
          aba={aba}
          regras={demo.regras}
          aoIr={irPara}
          cadastroEscrito={cadastroEscrito}
          aoLerTexto={aoLer}
        />
      )}
    </>
  );
}
