// A carteira do assessor: "quem precisa de atenção?". O estado de cada família vem do motor
// (`avaliarCarteira`, que ensaia cada plano); a tela só ordena, filtra e mostra. Tudo FICTÍCIO.
import { useMemo, useState } from "react";
import { carregarHistorico } from "../adaptadores/historico";
import { hoje } from "../adaptadores/relogio";
import { carregarSinais } from "../adaptadores/sinais";
import { dataPlanoRiveraV1, familiaRiveraCadastrada, planoRiveraV1, regrasDemo } from "../dados";
import { type EstadoDoPlano, type LinhaDaCarteira, aplicarEventos, avaliarCarteira } from "../dominio";
import { AVISO_REINICIO } from "./BarraDaDemo";
import { entradasDaCarteira } from "./carteiraDemo";
import { dataPorExtenso, reais } from "./formato";
import { IconeAtencao, IconeOk, IconeRelogio } from "./Icones";
import { Marca } from "./Marca";
import "./carteira.css";

const ORDEM: EstadoDoPlano[] = ["pode-estar-velho", "quebrado", "ok-ate-ultimo-evento"];

const ESTADO: Record<EstadoDoPlano, { rotulo: string; classe: string; Icone: () => React.JSX.Element }> = {
  "pode-estar-velho": { rotulo: "Pode estar velho", classe: "estado--media", Icone: IconeRelogio },
  quebrado: { rotulo: "Quebrado", classe: "estado--alta", Icone: IconeAtencao },
  "ok-ate-ultimo-evento": { rotulo: "Ok até o último evento", classe: "estado--ok", Icone: IconeOk },
};

type Filtro = "atencao" | "todas";

/** Números em seminegrito, como num relatório: "7 de 50 planos podem estar velhos." */
const comNumeros = (frase: string) => frase.split(/(\d+)/).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p));

function lerAvisoDeReinicio(): boolean {
  try {
    const havia = sessionStorage.getItem(AVISO_REINICIO) !== null;
    sessionStorage.removeItem(AVISO_REINICIO);
    return havia;
  } catch {
    return false;
  }
}

export function Carteira() {
  const data = useMemo(hoje, []);
  const [reiniciada] = useState(lerAvisoDeReinicio);
  const [filtro, setFiltro] = useState<Filtro>("atencao");

  const carteira = useMemo(() => {
    // A Rivera entra com o estado vivo da demo: os eventos confirmados e as versões do plano.
    const sinais = carregarSinais();
    const historico = carregarHistorico(aplicarEventos(familiaRiveraCadastrada, sinais.eventos), planoRiveraV1, dataPlanoRiveraV1);
    const entradas = entradasDaCarteira(historico, sinais);
    const patrimonio = entradas.reduce((s, e) => s + e.familia.bens.reduce((t, b) => t + b.valor, 0), 0);
    return { ...avaliarCarteira(entradas, regrasDemo, data), patrimonio };
  }, [data]);

  const { contagem, total } = carteira;
  const pedemAtencao = contagem["pode-estar-velho"] + contagem.quebrado;
  const ordenadas = useMemo(
    () =>
      [...carteira.linhas].sort(
        (a, b) => ORDEM.indexOf(a.estado) - ORDEM.indexOf(b.estado) || a.planoDesde.localeCompare(b.planoDesde) || a.nome.localeCompare(b.nome),
      ),
    [carteira.linhas],
  );
  const visiveis = filtro === "todas" ? ordenadas : ordenadas.filter((l) => l.estado !== "ok-ate-ultimo-evento");

  return (
    <>
      <header className="mastro">
        <div className="mastro__dentro">
          <div className="mastro__barra">
            <Marca />
            <nav className="trilha" aria-label="Você está em">
              <span aria-current="page">Carteira</span>
            </nav>
            <p className="ficticio">Demonstração, dados FICTÍCIOS</p>
          </div>

          <h1 className="mastro__titulo">Carteira</h1>
          <dl className="mastro__dados mastro__dados--fim">
            <div>
              <dt>Famílias</dt>
              <dd>{total}</dd>
            </div>
            <div>
              <dt>Patrimônio acompanhado</dt>
              <dd>{reais(carteira.patrimonio)}</dd>
            </div>
            <div>
              <dt>Pedem atenção</dt>
              <dd>{pedemAtencao}</dd>
            </div>
            <div>
              <dt>Data-base</dt>
              <dd>
                <time dateTime={data}>{dataPorExtenso(data)}</time>
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <main className="pagina carteira">
        {reiniciada && (
          <p className="carteira__aviso" role="status">
            A demo voltou ao começo: a Ana ainda mora no país A, o plano da Rivera está na versão 1 e não há caso aberto.
          </p>
        )}

        <section className="carteira__topo" aria-labelledby="carteira-resumo">
          <h2 id="carteira-resumo" className="veredito__resumo">
            {comNumeros(carteira.resumo)}
          </h2>
          <p className="veredito__atencao">
            {contagem.quebrado === 1 ? "1 está quebrado" : `${contagem.quebrado} estão quebrados`}, e {contagem["ok-ate-ultimo-evento"]} estão ok até
            o último evento confirmado.
          </p>

          <div className="carteira__fileira" aria-hidden="true">
            {ordenadas.map((l) => (
              <span key={l.familiaId} className={`carteira__marca carteira__marca--${l.estado}`} />
            ))}
          </div>
        </section>

        <section className="carteira__lista" aria-labelledby="carteira-familias">
          <div className="secao__topo">
            <h2 id="carteira-familias">Famílias</h2>
            <fieldset className="filtro">
              <legend className="so-leitor">Mostrar</legend>
              {(
                [
                  ["atencao", `Pedem atenção (${pedemAtencao})`],
                  ["todas", `Todas (${total})`],
                ] as const
              ).map(([valor, rotulo]) => (
                <label key={valor} className="filtro__opcao">
                  <input type="radio" name="filtro-carteira" value={valor} checked={filtro === valor} onChange={() => setFiltro(valor)} />
                  {rotulo}
                </label>
              ))}
            </fieldset>
          </div>

          <table className="tabela carteira__tabela">
            <thead>
              <tr>
                <th scope="col">Família</th>
                <th scope="col">Estado do plano</th>
                <th scope="col">Por quê</th>
                <th scope="col">Último evento confirmado</th>
                <th scope="col">Plano</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => (
                <Linha key={l.familiaId} linha={l} />
              ))}
            </tbody>
          </table>
          <p className="tabela__rodape">
            Nesta demonstração, só a família Rivera abre a ficha completa; as outras {total - 1} dão escala à carteira. O estado de cada uma
            sai do mesmo ensaio da ficha, com as regras dos países A e B (FICTÍCIAS).
          </p>
        </section>
      </main>

      <footer className="rodape">
        <p>
          Pessoas, países e regras desta demonstração são inventados. O Prumo explica as regras e mostra o efeito do plano; não dá
          orientação jurídica nem de investimento. Hacklab Glina 2026.
        </p>
      </footer>
    </>
  );
}

function Linha({ linha: l }: { linha: LinhaDaCarteira }) {
  const { rotulo, classe, Icone } = ESTADO[l.estado];
  const abre = l.familiaId === "rivera";
  return (
    <tr className={abre ? "carteira__linha carteira__linha--abre" : "carteira__linha"}>
      <th scope="row">
        {abre ? (
          <a className="carteira__familia" href="#/familia">
            {l.nome}
          </a>
        ) : (
          <span className="carteira__familia">{l.nome}</span>
        )}
        <span className="tabela__nota">{l.titular}</span>
      </th>
      <td>
        <span className={`estado ${classe}`}>
          <Icone />
          {rotulo}
        </span>
      </td>
      <td className="carteira__motivo">{l.motivo}</td>
      <td className={l.ultimoEvento ? undefined : "carteira__sem-evento"}>
        {l.ultimoEvento ? (
          <>
            em <time dateTime={l.ultimoEvento}>{dataPorExtenso(l.ultimoEvento)}</time>
          </>
        ) : (
          <span className="tabela__nota tabela__nota--linha">Nenhum desde o plano</span>
        )}
      </td>
      <td>
        Versão {l.planoVersao}
        <span className="tabela__nota">
          de <time dateTime={l.planoDesde}>{dataPorExtenso(l.planoDesde)}</time>
        </span>
      </td>
    </tr>
  );
}
