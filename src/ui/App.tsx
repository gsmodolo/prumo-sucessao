// Ficha da família Rivera (FICTÍCIA) com o ensaio "e se fosse hoje?".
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

export function App() {
  const data = useMemo(hoje, []);
  const [modo, setModo] = useState<Modo>("com-plano");
  const familia = familiaRivera;
  const plano = planoRiveraV1;

  const resultados = useMemo(
    () => ({
      "com-plano": tentar(() => ensaiar(familia, plano, regrasDemo, data)),
      "sem-plano": tentar(() => ensaiar(familia, null, regrasDemo, data)),
    }),
    [familia, plano, data],
  );

  // A mesma escala nos dois modos, para que a troca mostre o prazo andar, e não o eixo.
  const escalaMeses = useMemo(() => {
    const maximos = Object.values(resultados).flatMap((r) => (r.ok ? r.ensaio.recebimentos.map((x) => x.prazoMeses.max) : []));
    return Math.max(12, Math.ceil(Math.max(0, ...maximos) / 6) * 6);
  }, [resultados]);

  const resultado = resultados[modo];
  const titular = familia.titular;
  const [aba, setAba] = useState<Aba>("ensaio");
  const abas: { id: Aba; rotulo: string }[] = [
    { id: "ensaio", rotulo: "E se fosse hoje?" },
    { id: "familia", rotulo: "Família e plano" },
  ];
  const teclaNaAba = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const proxima = abas[(abas.findIndex((a) => a.id === aba) + 1) % abas.length]!.id;
    setAba(proxima);
    document.getElementById(`aba-${proxima}`)?.focus();
  };

  return (
    <>
      <header className="barra">
        <div className="barra__dentro">
          <Marca />
          <span className="ficticio">
            Demo com dados <strong>FICTÍCIOS</strong>
          </span>
        </div>
      </header>

      <main className="pagina">
        <div className="cabecalho">
          <h1>Família {familia.nome}</h1>
          <p className="cabecalho__titular">
            Titular {titular.nome}, {idadeEm(titular.nascimento, data)} anos, país {titular.residencia}
          </p>
        </div>

        <div className="abas" role="tablist" aria-label="Visões da família">
          {abas.map((a) => (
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
          <h2 className="so-leitor">E se fosse hoje?</h2>
          <div className="painel__topo">
            <p className="painel__data">
              Regras vigentes em <time dateTime={data}>{dataPorExtenso(data)}</time>
              {modo === "sem-plano" && <>, partilha padrão do país {titular.residencia}</>}
            </p>
            <fieldset className="alternar">
              <legend className="so-leitor">Ensaiar com qual plano</legend>
              <label className="alternar__opcao">
                <input type="radio" name="modo" value="com-plano" checked={modo === "com-plano"} onChange={() => setModo("com-plano")} />
                <span>
                  Com o plano<span className="alternar__versao"> (versão {plano.versao})</span>
                </span>
              </label>
              <label className="alternar__opcao">
                <input type="radio" name="modo" value="sem-plano" checked={modo === "sem-plano"} onChange={() => setModo("sem-plano")} />
                <span>Sem plano</span>
              </label>
            </fieldset>
          </div>

          {resultado.ok ? (
            <EnsaioDaFamilia ensaio={resultado.ensaio} familia={familia} regras={regrasDemo} escalaMeses={escalaMeses} />
          ) : (
            <div className="impossivel" role="alert">
              <h3>O ensaio não pôde ser feito</h3>
              <p>{resultado.motivo}</p>
              <p>Corrija o cadastro da família ou o plano e o ensaio será refeito.</p>
            </div>
          )}
        </section>

        <section id="painel-familia" role="tabpanel" aria-labelledby="aba-familia" hidden={aba !== "familia"} className="painel">
          <h2 className="so-leitor">Família e plano</h2>
          <Ficha familia={familia} plano={plano} data={data} />
        </section>
      </main>

      <footer className="rodape">
        <p>
          Prumo, protótipo para o Hacklab Glina 2026. Os países A e B e as suas regras foram inventados para a demonstração. Nada aqui é
          orientação jurídica ou de investimento.
        </p>
      </footer>
    </>
  );
}
