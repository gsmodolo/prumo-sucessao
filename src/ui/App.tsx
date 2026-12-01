// Família Rivera (FICTÍCIA): o ensaio "e se fosse hoje?" e a ficha, na tela do assessor.
// A tela não decide nada: chama `ensaiar` e mostra o resultado.
import { type KeyboardEvent, useMemo, useState } from "react";
import { hoje } from "../adaptadores/relogio";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { type Ensaio, EnsaioImpossivel, ensaiar } from "../dominio";
import { EnsaioDaFamilia, type Modo } from "./Ensaio";
import { Ficha } from "./Ficha";
import { Marca } from "./Marca";
import { dataPorExtenso, idadeEm, reais } from "./formato";

type Aba = "ensaio" | "familia";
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
];

export function App() {
  const data = useMemo(hoje, []);
  const [modo, setModo] = useState<Modo>("com-plano");
  const [aba, setAba] = useState<Aba>("ensaio");
  const familia = familiaRivera;
  const plano = planoRiveraV1;
  const titular = familia.titular;
  const patrimonio = familia.bens.reduce((s, b) => s + b.valor, 0);

  const resultados = useMemo<Record<Modo, Resultado>>(
    () => ({
      "com-plano": tentar(() => ensaiar(familia, plano, regrasDemo, data)),
      "sem-plano": tentar(() => ensaiar(familia, null, regrasDemo, data)),
    }),
    [familia, plano, data],
  );

  const teclaNaAba = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const proxima = ABAS[(ABAS.findIndex((a) => a.id === aba) + 1) % ABAS.length]!.id;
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
            <p className="ficticio">Dados FICTÍCIOS</p>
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
        <section id="painel-ensaio" role="tabpanel" aria-labelledby="aba-ensaio" hidden={aba !== "ensaio"}>
          <EnsaioDaFamilia
            resultados={resultados}
            modo={modo}
            aoTrocarModo={setModo}
            familia={familia}
            planoVersao={plano.versao}
            regras={regrasDemo}
          />
        </section>

        <section id="painel-familia" role="tabpanel" aria-labelledby="aba-familia" hidden={aba !== "familia"}>
          <Ficha familia={familia} plano={plano} data={data} />
        </section>
      </main>

      <footer className="rodape">
        <p>
          Protótipo feito para o Hacklab Glina 2026. Pessoas, países e regras são inventados. Não é orientação jurídica nem de
          investimento.
        </p>
      </footer>
    </>
  );
}
