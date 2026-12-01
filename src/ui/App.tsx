// Família Rivera (FICTÍCIA): o ensaio "e se fosse hoje?" e a ficha, na tela do assessor.
// A tela não decide nada: chama `ensaiar` e mostra o resultado.
import { type KeyboardEvent, useMemo, useState } from "react";
import { hoje } from "../adaptadores/relogio";
import { familiaRivera, planoRiveraV1, regrasDemo } from "../dados";
import { type Ensaio, EnsaioImpossivel, ensaiar } from "../dominio";
import { EnsaioDaFamilia, type Modo } from "./Ensaio";
import { Ficha } from "./Ficha";
import { Marca } from "./Marca";
import { dataPorExtenso, idadeEm } from "./formato";

type Aba = "ensaio" | "familia";
type Resultado = { ok: true; ensaio: Ensaio } | { ok: false; motivo: string };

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

  const resultados = useMemo(
    () => ({
      "com-plano": tentar(() => ensaiar(familia, plano, regrasDemo, data)),
      "sem-plano": tentar(() => ensaiar(familia, null, regrasDemo, data)),
    }),
    [familia, plano, data],
  );

  // A mesma escala nos dois cenários, para que a troca mostre o prazo andar, e não o eixo.
  const escalaMeses = useMemo(() => {
    const maximos = Object.values(resultados).flatMap((r) => (r.ok ? r.ensaio.recebimentos.map((x) => x.prazoMeses.max) : []));
    return Math.max(12, Math.ceil(Math.max(0, ...maximos) / 12) * 12);
  }, [resultados]);

  const resultado = resultados[modo];

  const teclaNaAba = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const proxima = ABAS[(ABAS.findIndex((a) => a.id === aba) + 1) % ABAS.length]!.id;
    setAba(proxima);
    document.getElementById(`aba-${proxima}`)?.focus();
  };

  return (
    <>
      <header className="topo">
        <div className="topo__dentro">
          <Marca />
          <p className="topo__aviso">
            Demonstração: dados <strong>FICTÍCIOS</strong>
          </p>
        </div>
      </header>

      <main className="pagina">
        <nav className="trilha" aria-label="Você está em">
          <span>Carteira</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Família {familia.nome}</span>
        </nav>

        <div className="cabecalho">
          <h1>Família {familia.nome}</h1>
          <p className="cabecalho__dados">
            Titular: {titular.nome}, {idadeEm(titular.nascimento, data)} anos, residente no país {titular.residencia}
          </p>
        </div>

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

        <section id="painel-ensaio" role="tabpanel" aria-labelledby="aba-ensaio" hidden={aba !== "ensaio"} className="painel">
          <div className="filtros">
            <label className="campo">
              <span className="campo__rotulo">Cenário</span>
              <select value={modo} onChange={(e) => setModo(e.target.value as Modo)}>
                <option value="com-plano">Plano atual (versão {plano.versao})</option>
                <option value="sem-plano">Sem plano: partilha padrão do país {titular.residencia}</option>
              </select>
            </label>
            <p className="campo">
              <span className="campo__rotulo">Data-base</span>
              <time dateTime={data} className="campo__valor">
                {dataPorExtenso(data)}
              </time>
            </p>
          </div>

          {resultado.ok ? (
            <EnsaioDaFamilia ensaio={resultado.ensaio} familia={familia} regras={regrasDemo} escalaMeses={escalaMeses} />
          ) : (
            <div className="aviso aviso--erro" role="alert">
              <p>
                <strong>Não foi possível ensaiar.</strong> {resultado.motivo}
              </p>
              <p>Corrija o cadastro da família ou o plano para refazer o ensaio.</p>
            </div>
          )}
        </section>

        <section id="painel-familia" role="tabpanel" aria-labelledby="aba-familia" hidden={aba !== "familia"} className="painel">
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
