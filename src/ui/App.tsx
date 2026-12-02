// Família Rivera (FICTÍCIA): o ensaio "e se fosse hoje?" e a ficha, na tela do assessor.
// A tela não decide nada: chama `ensaiar` e mostra o resultado.
import { type KeyboardEvent, Suspense, lazy, useEffect, useMemo, useState } from "react";
import { carregarHistorico, guardarHistorico, refazerHistorico } from "../adaptadores/historico";
import { hoje } from "../adaptadores/relogio";
import { carregarSinais, guardarSinais } from "../adaptadores/sinais";
import { anotacaoReuniaoRivera, dataPlanoRiveraV1, familiaRiveraCadastrada, planoRiveraV1, regrasDemo } from "../dados";
import {
  type Checagens,
  type Ensaio,
  EnsaioImpossivel,
  type Familia,
  type Plano,
  type Historico,
  type Mudanca,
  type Sinais as EstadoSinais,
  aplicarEventos,
  checar,
  ensaiar,
  planoTravado,
  sinaisVazios,
  transicionar,
  versionar,
} from "../dominio";
import { Auditoria } from "./Auditoria";
import { Cartorio } from "./Cartorio";
import { useCasoDemo } from "./casoDemo";
import { EnsaioDaFamilia, type Modo } from "./Ensaio";
import { Ficha } from "./Ficha";
import { Marca } from "./Marca";
import { Sinais } from "./Sinais";
import { Versoes } from "./Versoes";
import type { Aba, Papel } from "./rota";
import { dataPorExtenso, idadeEm, reais } from "./formato";

// O fast-check e os geradores só baixam quando a aba Provas abre.
const Provas = lazy(() => import("./Provas"));

export type Resultado = { ok: true; ensaio: Ensaio; checagens: Checagens } | { ok: false; motivo: string };

/** O ensaio de hoje e, por trás, as checagens "e se" sobre os mesmos fatos, plano e regras. */
function tentar(familia: Familia, plano: Plano | null, data: string): Resultado {
  try {
    return { ok: true, ensaio: ensaiar(familia, plano, regrasDemo, data), checagens: checar(familia, plano, regrasDemo, data) };
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return { ok: false, motivo: erro.message };
    throw erro;
  }
}

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "ensaio", rotulo: "Ensaio" },
  { id: "sinais", rotulo: "Sinais" },
  { id: "familia", rotulo: "Família e plano" },
  { id: "versoes", rotulo: "Versões" },
  { id: "cartorio", rotulo: "Cartório" },
  { id: "auditoria", rotulo: "Auditoria" },
  { id: "provas", rotulo: "Provas" },
];

/** A ficha da família Rivera. Cada papel vê só as abas que lhe cabem; o assessor vê todas. */
export function App({ papel = "assessor", abaInicial = "ensaio", abas }: { papel?: Papel; abaInicial?: Aba; abas?: readonly Aba[] }) {
  const data = useMemo(hoje, []);
  const [modo, setModo] = useState<Modo>("com-plano");
  const [aba, setAba] = useState<Aba>(abaInicial);
  const visiveis = abas ? ABAS.filter((a) => abas.includes(a.id)) : ABAS;
  // Os fatos da família vêm do cadastro mais os eventos de vida confirmados; o plano versiona por cima.
  const [sinais, setSinais] = useState<EstadoSinais>(carregarSinais);
  const [historico, setHistorico] = useState<Historico>(() =>
    carregarHistorico(aplicarEventos(familiaRiveraCadastrada, sinais.eventos), planoRiveraV1, dataPlanoRiveraV1),
  );
  const { familia, plano } = historico.at(-1)!;
  const demo = useCasoDemo();
  // Depois de aberta, a aba Provas fica montada: trocar de aba não perde a rodada.
  const [provasAbertas, setProvasAbertas] = useState(aba === "provas");
  useEffect(() => {
    if (aba === "provas") setProvasAbertas(true);
  }, [aba]);
  // No celular a fileira de abas rola: a aba escolhida precisa ficar à vista.
  useEffect(() => {
    const el = document.getElementById(`aba-${aba}`);
    if (!el?.parentElement) return;
    const fila = el.parentElement;
    fila.scrollLeft = Math.max(0, el.offsetLeft - (fila.clientWidth - el.offsetWidth) / 2);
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
      mudarHistorico(refazerHistorico(aplicarEventos(familiaRiveraCadastrada, s.eventos), planoRiveraV1, dataPlanoRiveraV1, historico));
    }
  };
  const abertas = sinais.suspeitas.filter((x) => x.estado === "aberta").length;
  // Com o caso sucessório aberto, os fatos ficam como estavam na abertura: o caso executa o que ensaiou.
  const fatosTravados = demo && planoTravado(demo.caso) ? "Há um caso sucessório aberto: os fatos da família ficam como estavam na abertura do caso." : null;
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
  const titular = familia.titular;
  const patrimonio = familia.bens.reduce((s, b) => s + b.valor, 0);

  const resultados = useMemo<Record<Modo, Resultado>>(
    () => ({
      "com-plano": tentar(familia, plano, data),
      "sem-plano": tentar(familia, null, data),
    }),
    [familia, plano, data],
  );

  // Teclado das abas (padrão WAI-ARIA): setas andam e dão a volta; Home e End vão às pontas.
  const teclaNaAba = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = visiveis.findIndex((a) => a.id === aba);
    const n = visiveis.length;
    const destino = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const proxima = visiveis[destino]!.id;
    setAba(proxima);
    document.getElementById(`aba-${proxima}`)?.focus();
  };

  return (
    <>
      <header className="mastro">
        <div className="mastro__dentro">
          <div className="mastro__barra">
            <Marca />
            <nav className="trilha" aria-label="Você está em">
              {papel === "assessor" && (
                <>
                  <a href="#/carteira">Carteira</a>
                  <span aria-hidden="true">/</span>
                </>
              )}
              <span aria-current="page">Família {familia.nome}</span>
            </nav>
            <p className="ficticio">Demonstração, dados FICTÍCIOS</p>
          </div>

          <h1 className="mastro__titulo">Família {familia.nome}</h1>
          <dl className="mastro__dados">
            <div>
              <dt>Titular</dt>
              <dd>
                {titular.nome}, {idadeEm(titular.nascimento, data)} anos
              </dd>
            </div>
            <div>
              <dt>Residência</dt>
              <dd>País {titular.residencia}</dd>
            </div>
            <div>
              <dt>Patrimônio</dt>
              <dd>{reais(patrimonio)}</dd>
            </div>
            <div>
              <dt>Herdeiros no plano</dt>
              <dd>{plano.beneficiarios.length}</dd>
            </div>
            <div>
              <dt>Plano</dt>
              <dd>Versão {plano.versao}</dd>
            </div>
            <div>
              <dt>Último evento confirmado</dt>
              <dd>{ultimoEvento ? <time dateTime={ultimoEvento}>{dataPorExtenso(ultimoEvento)}</time> : "Nenhum desde o plano"}</dd>
            </div>
            <div>
              <dt>Data-base</dt>
              <dd>
                <time dateTime={data}>{dataPorExtenso(data)}</time>
              </dd>
            </div>
          </dl>

          <div className="abas" role="tablist" aria-label="Visões da família">
            {visiveis.map((a) => (
              <button
                key={a.id}
                id={`aba-${a.id}`}
                type="button"
                role="tab"
                className="abas__aba"
                aria-selected={aba === a.id}
                aria-controls={`painel-${a.id}`}
                tabIndex={aba === a.id ? 0 : -1}
                onClick={() => setAba(a.id)}
                onKeyDown={teclaNaAba}
              >
                {a.rotulo}
                {a.id === "sinais" && abertas > 0 && (
                  <span className="abas__contagem">
                    {abertas}
                    <span className="so-leitor"> {abertas === 1 ? "suspeita aberta" : "suspeitas abertas"}</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="pagina">
        <section id="painel-ensaio" role="tabpanel" tabIndex={0} aria-labelledby="aba-ensaio" hidden={aba !== "ensaio"}>
          <EnsaioDaFamilia
            resultados={resultados}
            modo={modo}
            aoTrocarModo={setModo}
            familia={familia}
            planoVersao={plano.versao}
            regras={regrasDemo}
            data={data}
          />
        </section>

        <section id="painel-sinais" role="tabpanel" tabIndex={0} aria-labelledby="aba-sinais" hidden={aba !== "sinais"}>
          <Sinais
            familia={familia}
            plano={plano}
            regras={regrasDemo}
            data={data}
            sinais={sinais}
            travado={fatosTravados}
            anotacaoExemplo={anotacaoReuniaoRivera}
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
            regras={regrasDemo}
            data={data}
            aoVersionar={aoVersionar}
            aoReiniciar={() => mudarHistorico(historico.slice(0, 1))}
          />
        </section>

        <section id="painel-cartorio" role="tabpanel" tabIndex={0} aria-labelledby="aba-cartorio" hidden={aba !== "cartorio"}>
          <Cartorio familia={familia} plano={plano} regras={regrasDemo} data={data} />
        </section>

        <section id="painel-auditoria" role="tabpanel" tabIndex={0} aria-labelledby="aba-auditoria" hidden={aba !== "auditoria"}>
          <Auditoria />
        </section>

        <section id="painel-provas" role="tabpanel" tabIndex={0} aria-labelledby="aba-provas" hidden={aba !== "provas"}>
          {aba === "provas" || provasAbertas ? (
            <Suspense fallback={<p className="secao__nota">Carregando as provas…</p>}>
              <Provas ativo={aba === "provas"} />
            </Suspense>
          ) : null}
        </section>
      </main>

      <footer className="rodape">
        <p>
          Pessoas, países e regras desta demonstração são inventados. O Prumo explica as regras e mostra o efeito do plano; não
          dá orientação jurídica nem de investimento. Hacklab Glina 2026.
        </p>
      </footer>
    </>
  );
}
