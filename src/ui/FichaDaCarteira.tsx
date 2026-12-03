// A ficha de uma das 49 famílias de partida da carteira (FICTÍCIAS): "E se fosse hoje?", Família e Plano, com o
// mesmo cabeçalho e as mesmas telas da Rivera. O plano de partida é a versão 1; a assessora corrige e nasce a
// versão seguinte, guardada no navegador (`adaptadores/carteira.ts`), e a carteira passa a mostrar o plano novo.
// Mudanças, cartório e auditoria seguem só na família da história.
import { useEffect, useMemo, useState } from "react";
import { guardarHistoricoDaCarteira, historicoDaCarteira } from "../adaptadores/carteira";
import { hoje } from "../adaptadores/relogio";
import { outrasFamiliasDaCarteira } from "../dados/carteira";
import { type Historico, type Mudanca, type Regra, versionar } from "../dominio";
import { CabecalhoDaFamilia } from "./CabecalhoDaFamilia";
import { EnsaioDaFamilia, type Modo } from "./Ensaio";
import { Ficha } from "./Ficha";
import { dataPorExtenso } from "./formato";
import { Rodape } from "./Rodape";
import type { Aba } from "./rota";
import { type Resultado, tentar } from "./simulacao";
import { Versoes } from "./Versoes";
import "./carteira.css";

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "ensaio", rotulo: "E se fosse hoje?" },
  { id: "familia", rotulo: "Família" },
  { id: "versoes", rotulo: "Plano" },
];

/** As famílias de partida que abrem nesta ficha (a Rivera e as cadastradas abrem nas suas). */
export const ehFamiliaDaCarteira = (id: string) => outrasFamiliasDaCarteira.some((e) => e.familia.id === id);

interface Props {
  familiaId: string;
  regras: Regra[];
  abaInicial?: Aba;
  aoVerAba?: (aba: Aba) => void;
}

export function FichaDaCarteira({ familiaId, regras, abaInicial = "ensaio", aoVerAba }: Props) {
  const data = useMemo(hoje, []);
  const entrada = outrasFamiliasDaCarteira.find((e) => e.familia.id === familiaId)!;
  const [historico, setHistorico] = useState<Historico | null>(() => historicoDaCarteira(entrada));
  const [aba, setAba] = useState<Aba>(abaInicial);
  useEffect(() => aoVerAba?.(aba), [aba, aoVerAba]);
  const [modo, setModo] = useState<Modo>("com-plano");
  const atual = historico?.at(-1) ?? null;
  const familia = atual?.familia ?? entrada.familia;
  const plano = atual?.plano ?? null;

  const resultados = useMemo<Record<Modo, Resultado>>(
    () => ({
      "com-plano": plano ? tentar(familia, plano, regras, data) : { ok: false, motivo: "A família ainda não tem plano." },
      "sem-plano": tentar(familia, null, regras, data),
    }),
    [familia, plano, regras, data],
  );

  const mudar = (h: Historico) => {
    setHistorico(h);
    guardarHistoricoDaCarteira(familiaId, h);
  };
  const aoVersionar = (mudancas: Mudanca[]): string[] => {
    if (!historico) return ["A família ainda não tem plano."];
    const r = versionar(historico, mudancas, data);
    if (!r.ok) return r.motivos;
    mudar(r.historico);
    return [];
  };
  const { ultimoEvento, sinaisPendentes } = entrada;

  return (
    <>
      <CabecalhoDaFamilia
        familia={familia}
        planoVersao={plano?.versao ?? null}
        herdeiros={plano?.beneficiarios.length ?? null}
        ultimaMudanca={ultimoEvento ? <time dateTime={ultimoEvento}>{dataPorExtenso(ultimoEvento)}</time> : "Nenhuma"}
        data={data}
        papel="assessor"
        abas={ABAS}
        aba={aba}
        aoTrocarAba={setAba}
      />

      <main className="pagina">
        {sinaisPendentes > 0 && (
          <p className="carteira__aviso">
            <b>{sinaisPendentes === 1 ? "1 mudança por conferir." : `${sinaisPendentes} mudanças por conferir.`}</b> Na demonstração, conferir
            mudanças, o cartório e a auditoria ficam na <a href="#/familia">família Rivera</a>.
          </p>
        )}
        <section id="painel-ensaio" role="tabpanel" tabIndex={0} aria-labelledby="aba-ensaio" hidden={aba !== "ensaio"}>
          <EnsaioDaFamilia
            resultados={resultados}
            modo={plano ? modo : "sem-plano"}
            aoTrocarModo={setModo}
            familia={familia}
            planoVersao={plano?.versao ?? null}
            regras={regras}
            data={data}
          />
        </section>

        <section id="painel-familia" role="tabpanel" tabIndex={0} aria-labelledby="aba-familia" hidden={aba !== "familia"}>
          <Ficha familia={familia} plano={plano} data={data} />
        </section>

        <section id="painel-versoes" role="tabpanel" tabIndex={0} aria-labelledby="aba-versoes" hidden={aba !== "versoes"}>
          {historico && (
            <Versoes historico={historico} regras={regras} data={data} aoVersionar={aoVersionar} aoReiniciar={() => mudar(historico.slice(0, 1))} />
          )}
        </section>
      </main>

      <footer className="rodape">
        <Rodape />
      </footer>
    </>
  );
}
