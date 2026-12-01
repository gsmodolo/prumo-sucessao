// Família Rivera (FICTÍCIA): o ensaio "e se fosse hoje?" e a ficha, na tela do assessor.
// A tela não decide nada: chama `ensaiar` e mostra o resultado.
import { type KeyboardEvent, Suspense, lazy, useEffect, useMemo, useState } from "react";
import { carregarHistorico, guardarHistorico } from "../adaptadores/historico";
import { hoje } from "../adaptadores/relogio";
import { dataPlanoRiveraV1, familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { type Ensaio, EnsaioImpossivel, type Historico, type Mudanca, ensaiar, planoTravado, transicionar, versionar } from "../dominio";
import { Auditoria } from "./Auditoria";
import { Cartorio } from "./Cartorio";
import { useCasoDemo } from "./casoDemo";
import { EnsaioDaFamilia, type Modo } from "./Ensaio";
import { Ficha } from "./Ficha";
import { Marca } from "./Marca";
import { Versoes } from "./Versoes";
import { dataPorExtenso, idadeEm, reais } from "./formato";

// O fast-check e os geradores só baixam quando a aba Provas abre.
const Provas = lazy(() => import("./Provas"));

type Aba = "ensaio" | "familia" | "versoes" | "cartorio" | "auditoria" | "provas";
export type Resultado = { ok: true; ensaio: Ensaio } | { ok: false; motivo: string };

function tentar(fazer: () => Ensaio): Resultado {
  try {
    return { ok: true, ensaio: fazer() };
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return { ok: false, motivo: erro.message };
    throw erro;
  }
}

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "ensaio", rotulo: "Ensaio" },
  { id: "familia", rotulo: "Família e plano" },
  { id: "versoes", rotulo: "Versões" },
  { id: "cartorio", rotulo: "Cartório" },
  { id: "auditoria", rotulo: "Auditoria" },
  { id: "provas", rotulo: "Provas" },
];

export function App() {
  const data = useMemo(hoje, []);
  const [modo, setModo] = useState<Modo>("com-plano");
  const [aba, setAba] = useState<Aba>(() => {
    const h = window.location.hash.slice(1);
    return h === "cartorio" || h === "auditoria" || h === "provas" ? h : "ensaio";
  });
  const [historico, setHistorico] = useState<Historico>(() => carregarHistorico(familiaRivera, planoRiveraV1, dataPlanoRiveraV1));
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
      "com-plano": tentar(() => ensaiar(familia, plano, regrasDemo, data)),
      "sem-plano": tentar(() => ensaiar(familia, null, regrasDemo, data)),
    }),
    [familia, plano, data],
  );

  // Teclado das abas (padrão WAI-ARIA): setas andam e dão a volta; Home e End vão às pontas.
  const teclaNaAba = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = ABAS.findIndex((a) => a.id === aba);
    const n = ABAS.length;
    const destino = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const proxima = ABAS[destino]!.id;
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
              <span>Carteira</span>
              <span aria-hidden="true">/</span>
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
              <dt>Data-base</dt>
              <dd>
                <time dateTime={data}>{dataPorExtenso(data)}</time>
              </dd>
            </div>
          </dl>

          <div className="abas" role="tablist" aria-label="Visões da família">
            {ABAS.map((a) => (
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
