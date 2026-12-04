// A ficha da família na tela do assessor: o ensaio "e se fosse hoje?", a família e o plano. A Rivera (FICTÍCIA)
// é a da história, com mudanças, cartório e auditoria; as outras famílias da carteira abrem em `FichaDaCarteira`,
// e as cadastradas, em `FichaCadastrada`.
// A tela não decide nada: chama `ensaiar` e mostra o resultado.
import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { carregarHistorico, guardarHistorico, refazerHistorico } from "../adaptadores/historico";
import { hoje } from "../adaptadores/relogio";
import { carregarSinais, guardarSinais } from "../adaptadores/sinais";
import { anotacaoReuniaoRivera, dataPlanoRiveraV1, familiaRiveraCadastrada, planoRiveraV1 } from "../dados";
import {
  type Regra,
  type Historico,
  type Mudanca,
  type Sinais as EstadoSinais,
  planoTravado,
  regrasDoCaso,
  sinaisVazios,
  transicionar,
  versionar,
} from "../dominio";
import { Auditoria } from "./Auditoria";
import { Cartorio } from "./Cartorio";
import { pendenciasDaRivera } from "./carteiraDemo";
import { useCasoDemo } from "./casoDemo";
import { EnsaioDaFamilia, type Modo } from "./Ensaio";
import { Ficha } from "./Ficha";
import { CabecalhoDaFamilia } from "./CabecalhoDaFamilia";
import { type Resultado, tentar } from "./simulacao";
import { FichaCadastrada } from "./FichaCadastrada";
import { FichaDaCarteira, ehFamiliaDaCarteira } from "./FichaDaCarteira";
import { Rodape } from "./Rodape";
import { fatosDaRivera } from "./fatosDaRivera";
import { Sinais } from "./Sinais";
import { Versoes } from "./Versoes";
import type { Aba, Papel } from "./rota";
import { dataPorExtenso } from "./formato";

// O fast-check e os geradores só baixam quando a aba Testes (id "provas") abre.
const Provas = lazy(() => import("./Provas"));

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "ensaio", rotulo: "E se fosse hoje?" },
  { id: "sinais", rotulo: "Mudanças" },
  { id: "familia", rotulo: "Família" },
  { id: "versoes", rotulo: "Plano" },
  { id: "cartorio", rotulo: "Cartório" },
  { id: "auditoria", rotulo: "Auditoria" },
  { id: "provas", rotulo: "Testes" },
];

interface Props {
  regras: Regra[];
  papel?: Papel;
  abaInicial?: Aba;
  abas?: readonly Aba[];
  /** Outra família da carteira ou uma cadastrada na demo; sem ele, é a Rivera. */
  familiaId?: string;
  /** Avisa qual aba está à vista (as sugestões da ajuda dependem dela). */
  aoVerAba?: (aba: Aba) => void;
}

/** A ficha da família. As regras em vigor vêm do `Raiz`. */
export function App(props: Props) {
  const { familiaId, regras, abaInicial, aoVerAba } = props;
  if (!familiaId) return <FichaRivera {...props} />;
  return ehFamiliaDaCarteira(familiaId) ? (
    <FichaDaCarteira familiaId={familiaId} regras={regras} abaInicial={abaInicial} aoVerAba={aoVerAba} />
  ) : (
    <FichaCadastrada familiaId={familiaId} regras={regras} abaInicial={abaInicial} aoVerAba={aoVerAba} />
  );
}

/** A ficha da família Rivera, a da história. Cada papel vê só as abas que lhe cabem; o assessor vê todas. */
function FichaRivera({ regras, papel = "assessor", abaInicial = "ensaio", abas, aoVerAba }: Props) {
  const data = useMemo(hoje, []);
  const [modo, setModo] = useState<Modo>("com-plano");
  const [aba, setAba] = useState<Aba>(abaInicial);
  useEffect(() => aoVerAba?.(aba), [aba, aoVerAba]);
  const visiveis = abas ? ABAS.filter((a) => abas.includes(a.id)) : ABAS;
  // Os fatos da família vêm do cadastro mais os eventos de vida confirmados; o plano versiona por cima.
  const [sinais, setSinais] = useState<EstadoSinais>(carregarSinais);
  const demo = useCasoDemo();
  const [historico, setHistorico] = useState<Historico>(() => {
    const caso = demo?.caso;
    const regrasDaFamilia = caso && planoTravado(caso) ? regrasDoCaso(caso, regras) ?? regras : regras;
    const partida = fatosDaRivera(sinais.eventos, regrasDaFamilia);
    return carregarHistorico(partida.familia, partida.plano, dataPlanoRiveraV1);
  });
  const { familia, plano } = historico.at(-1)!;
  // Depois de aberta, a aba Testes fica montada: trocar de aba não perde a rodada.
  const [provasAbertas, setProvasAbertas] = useState(aba === "provas");
  useEffect(() => {
    if (aba === "provas") setProvasAbertas(true);
  }, [aba]);
  const mudarHistorico = (h: Historico) => {
    setHistorico(h);
    guardarHistorico(h);
  };
  const mudarSinais = (s: EstadoSinais) => {
    setSinais(s);
    guardarSinais(s);
    // Só um evento confirmado muda os fatos e refaz o ensaio (invariante 2).
    if (s.eventos.length !== sinais.eventos.length) {
      const partida = fatosDaRivera(s.eventos, regras);
      mudarHistorico(refazerHistorico(partida.familia, partida.plano, dataPlanoRiveraV1, historico));
    }
  };
  // A mesma conta da carteira: a anotação por ler também é uma mudança por conferir.
  const pendentes = pendenciasDaRivera(sinais);
  // Com o caso sucessório aberto, os fatos ficam como estavam na abertura: o caso executa o que ensaiou.
  const fatosTravados =
    demo && planoTravado(demo.caso) ? `Inventário aberto em ${dataPorExtenso(demo.caso.abertoEm)}. A família fica como estava nessa data.` : null;
  const ultimoEvento = sinais.eventos.at(-1)?.confirmadoEm;
  const aoVersionar = (mudancas: Mudanca[]): string[] => {
    // Com um caso sucessório aberto, quem diz se o plano pode mudar é o cartório (invariante 5).
    if (demo && planoTravado(demo.caso)) {
      const travado = transicionar(demo.caso, { tipo: "versionar-plano", versao: plano.versao + 1, por: "assessor", data });
      if (!travado.ok) return [travado.motivo];
    }
    const r = versionar(historico, mudancas, data);
    if (!r.ok) return r.motivos;
    mudarHistorico(r.historico);
    return [];
  };

  const resultados = useMemo<Record<Modo, Resultado>>(
    () => ({
      "com-plano": tentar(familia, plano, regras, data),
      "sem-plano": tentar(familia, null, regras, data),
    }),
    [familia, plano, regras, data],
  );


  const abasComContagem = visiveis.map((a) =>
    a.id === "sinais" ? { ...a, contagem: { n: pendentes.total, leitor: pendentes.total === 1 ? "mudança por conferir" : "mudanças por conferir" } } : a,
  );

  return (
    <>
      <CabecalhoDaFamilia
        familia={familia}
        planoVersao={plano.versao}
        herdeiros={plano.beneficiarios.length}
        ultimaMudanca={ultimoEvento ? <time dateTime={ultimoEvento}>{dataPorExtenso(ultimoEvento)}</time> : "Nenhuma"}
        data={data}
        papel={papel}
        abas={abasComContagem}
        aba={aba}
        aoTrocarAba={setAba}
      />

      <main className="pagina">
        <section id="painel-ensaio" role="tabpanel" tabIndex={0} aria-labelledby="aba-ensaio" hidden={aba !== "ensaio"}>
          <EnsaioDaFamilia
            resultados={resultados}
            modo={modo}
            aoTrocarModo={setModo}
            familia={familia}
            planoVersao={plano.versao}
            regras={regras}
            data={data}
          />
        </section>

        <section id="painel-sinais" role="tabpanel" tabIndex={0} aria-labelledby="aba-sinais" hidden={aba !== "sinais"}>
          <Sinais
            familiaDeOrigem={familiaRiveraCadastrada}
            familia={familia}
            plano={plano}
            regras={regras}
            data={data}
            sinais={sinais}
            travado={fatosTravados}
            anotacaoExemplo={anotacaoReuniaoRivera}
            anotacaoPorLer={pendentes.anotacaoPorLer}
            aoMudar={mudarSinais}
            aoRecomecar={() => {
              setSinais(sinaisVazios);
              guardarSinais(sinaisVazios);
              mudarHistorico(refazerHistorico(familiaRiveraCadastrada, planoRiveraV1, dataPlanoRiveraV1, historico));
            }}
            aoVerEnsaio={() => {
              setModo("com-plano");
              setAba("ensaio");
              window.scrollTo({ top: 0 });
            }}
          />
        </section>

        <section id="painel-familia" role="tabpanel" tabIndex={0} aria-labelledby="aba-familia" hidden={aba !== "familia"}>
          <Ficha familia={familia} plano={plano} data={data} />
        </section>

        <section id="painel-versoes" role="tabpanel" tabIndex={0} aria-labelledby="aba-versoes" hidden={aba !== "versoes"}>
          <Versoes
            historico={historico}
            regras={regras}
            data={data}
            aoVersionar={aoVersionar}
            aoReiniciar={() => mudarHistorico(historico.slice(0, 1))}
          />
        </section>

        <section id="painel-cartorio" role="tabpanel" tabIndex={0} aria-labelledby="aba-cartorio" hidden={aba !== "cartorio"}>
          <Cartorio familia={familia} plano={plano} regras={regras} data={data} papel={papel} />
        </section>

        <section id="painel-auditoria" role="tabpanel" tabIndex={0} aria-labelledby="aba-auditoria" hidden={aba !== "auditoria"}>
          <Auditoria />
        </section>

        <section id="painel-provas" role="tabpanel" tabIndex={0} aria-labelledby="aba-provas" hidden={aba !== "provas"}>
          {aba === "provas" || provasAbertas ? (
            <Suspense fallback={<p className="secao__nota">Carregando o teste…</p>}>
              <Provas ativo={aba === "provas"} />
            </Suspense>
          ) : null}
        </section>
      </main>

      <footer className="rodape">
        <Rodape />
      </footer>
    </>
  );
}
