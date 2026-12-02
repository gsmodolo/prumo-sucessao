// A carteira do assessor: "quem precisa de atenção?". O estado de cada família vem do motor
// (`avaliarCarteira`, que ensaia cada plano); a tela só ordena, filtra e mostra. A aba "Leis" recebe a lei
// nova; a aprovada volta aqui como aviso de quem mudou (`reensaiarCarteira`). Tudo FICTÍCIO.
// As famílias e as regras em vigor chegam prontas do `Raiz` (`estadoDaDemo.ts`).
import { useMemo, useState } from "react";
import { hoje } from "../adaptadores/relogio";
import {
  type EstadoDoPlano,
  type FamiliaNaCarteira,
  type FamiliaQueMudou,
  type LinhaDaCarteira,
  type PropostaDeRegra,
  type Regra,
  avaliarCarteira,
  reensaiarCarteira,
} from "../dominio";
import { AVISO_REINICIO } from "./BarraDaDemo";
import { regrasAntesDe } from "./estadoDaDemo";
import { dataPorExtenso, reais } from "./formato";
import { avisoDaLei } from "./formatoLeis";
import { Leis } from "./Leis";
import { IconeAtencao, IconeOk, IconeRelogio, IconeSemPlano } from "./Icones";
import { Marca } from "./Marca";
import { Rodape } from "./Rodape";
import "./carteira.css";

const ORDEM: EstadoDoPlano[] = ["sem-plano", "pode-estar-velho", "quebrado", "ok-ate-ultimo-evento"];

/** A assessora dona da carteira (FICTÍCIA): a demo abre como num sistema já logado, sem tela de login. */
export const ASSESSORA = "Renata Quintela";

const ESTADO: Record<EstadoDoPlano, { rotulo: string; classe: string; Icone: () => React.JSX.Element }> = {
  "sem-plano": { rotulo: "Sem plano", classe: "estado--sem-plano", Icone: IconeSemPlano },
  "pode-estar-velho": { rotulo: "A rever", classe: "estado--media", Icone: IconeRelogio },
  quebrado: { rotulo: "Pendência grave", classe: "estado--alta", Icone: IconeAtencao },
  "ok-ate-ultimo-evento": { rotulo: "Ok até a última mudança", classe: "estado--ok", Icone: IconeOk },
};

type Filtro = "atencao" | "todas";

/** Números em seminegrito, como num relatório: "11 de 50 famílias pedem atenção." */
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

export type AbaDaCarteira = "familias" | "leis";

interface Props {
  aba?: AbaDaCarteira;
  regras: Regra[];
  entradas: readonly FamiliaNaCarteira[];
  propostas: PropostaDeRegra[];
  aoMudarPropostas: (p: PropostaDeRegra[]) => void;
}

export function Carteira({ aba = "familias", regras, entradas, propostas, aoMudarPropostas }: Props) {
  const data = useMemo(hoje, []);
  const [reiniciada] = useState(lerAvisoDeReinicio);
  const [filtro, setFiltro] = useState<Filtro>("atencao");

  const carteira = useMemo(() => {
    const patrimonio = entradas.reduce((s, e) => s + e.familia.bens.reduce((t, b) => t + b.valor, 0), 0);
    return { ...avaliarCarteira(entradas, regras, data), patrimonio };
  }, [entradas, regras, data]);

  // A última lei aprovada: quem ela mudou, comparando com as regras de antes dela.
  const ultimaLei = useMemo(() => {
    const lei = propostas.filter((p) => p.estado === "aprovada").at(-1);
    if (!lei) return null;
    return { lei, mudaram: reensaiarCarteira(entradas, regrasAntesDe(propostas, lei.id), regras, data).mudaram };
  }, [propostas, entradas, regras, data]);
  const mudouPelaLei = new Set(ultimaLei?.mudaram.map((m) => m.familiaId));

  const { contagem, total } = carteira;
  const pedemAtencao = total - contagem["ok-ate-ultimo-evento"];
  const ordenadas = useMemo(
    () =>
      [...carteira.linhas].sort(
        (a, b) =>
          ORDEM.indexOf(a.estado) - ORDEM.indexOf(b.estado) ||
          (a.planoDesde ?? "").localeCompare(b.planoDesde ?? "") ||
          a.nome.localeCompare(b.nome),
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
              <dt>Assessora</dt>
              <dd>
                {ASSESSORA} <span className="mastro__ficticio">FICTÍCIA</span>
              </dd>
            </div>
            <div>
              <dt>Famílias</dt>
              <dd>{total}</dd>
            </div>
            <div>
              <dt>Pedem atenção</dt>
              <dd>{pedemAtencao}</dd>
            </div>
            <div>
              <dt>Patrimônio</dt>
              <dd>{reais(carteira.patrimonio)}</dd>
            </div>
          </dl>
          <nav className="abas" aria-label="Carteira">
            <a className="abas__aba" href="#/carteira" aria-current={aba === "familias" ? "page" : undefined}>
              Famílias
            </a>
            <a className="abas__aba" href="#/leis" aria-current={aba === "leis" ? "page" : undefined}>
              Leis
              {propostas.some((p) => p.estado === "pendente") && (
                <span className="abas__contagem">
                  1<span className="so-leitor"> lei por aprovar</span>
                </span>
              )}
            </a>
          </nav>
        </div>
      </header>

      {aba === "leis" ? (
        <main className="pagina carteira">
          <Leis regras={regras} propostas={propostas} aoMudarPropostas={aoMudarPropostas} entradas={entradas} data={data} />
        </main>
      ) : (
      <main className="pagina carteira">
        {reiniciada && (
          <p className="carteira__aviso" role="status">
            Demonstração reiniciada.
          </p>
        )}
        {ultimaLei && <AvisoDaLei lei={ultimaLei.lei} mudaram={ultimaLei.mudaram} />}

        <section className="carteira__topo" aria-labelledby="carteira-resumo">
          <h2 id="carteira-resumo" className="veredito__resumo">
            {comNumeros(carteira.resumo)}
          </h2>
          {pedemAtencao > 0 && (
            <p className="veredito__atencao">{detalheDaAtencao(contagem["sem-plano"], contagem["pode-estar-velho"], contagem.quebrado)}</p>
          )}

          <div className="carteira__fileira" aria-hidden="true">
            {ordenadas.map((l) => (
              <span key={l.familiaId} className={`carteira__marca carteira__marca--${l.estado}`} />
            ))}
          </div>
        </section>

        <section className="carteira__lista" aria-labelledby="carteira-familias">
          <div className="secao__topo">
            <h2 id="carteira-familias">Famílias</h2>
            <div className="carteira__acoes">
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
            <a className="botao botao--principal botao--link" href="#/nova-familia">
              Nova família
            </a>
            </div>
          </div>

          <table className="tabela carteira__tabela">
            <thead>
              <tr>
                <th scope="col">Família</th>
                <th scope="col">Situação</th>
                <th scope="col">Motivo</th>
                <th scope="col">Última mudança</th>
                <th scope="col">Plano</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => (
                <Linha key={l.familiaId} linha={l} lei={ultimaLei && mudouPelaLei.has(l.familiaId) ? ultimaLei.lei.pais : null} />
              ))}
            </tbody>
          </table>
          <p className="tabela__rodape">Na demonstração, abrem a família Rivera e as que você cadastrar.</p>
        </section>
      </main>
      )}

      <footer className="rodape">
        <Rodape />
      </footer>
    </>
  );
}

/** A segunda linha do título: de onde vêm os que pedem atenção. */
function detalheDaAtencao(semPlano: number, rever: number, graves: number): string {
  const partes = [
    semPlano > 0 ? `${semPlano} ${semPlano === 1 ? "está" : "estão"} sem plano` : "",
    rever > 0 ? `${rever} ${rever === 1 ? "tem mudança" : "têm mudança"} por conferir` : "",
    graves > 0 ? `${graves} ${graves === 1 ? "tem" : "têm"} pendência grave` : "",
  ].filter(Boolean);
  const frase = partes.length > 2 ? `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}` : partes.join(" e ");
  return `${frase}.`.replace(/^./, (c) => c.toUpperCase());
}

/** Depois de aprovar uma lei: quantas famílias ela mudou e, para cada uma, o motivo novo, com link para a linha. */
function AvisoDaLei({ lei, mudaram }: { lei: PropostaDeRegra; mudaram: FamiliaQueMudou[] }) {
  return (
    <div className="carteira__aviso carteira__aviso--lei" role="status">
      <p>
        <b>{avisoDaLei(lei.pais, mudaram.length)}</b>
      </p>
      {mudaram.length > 0 && (
        <ul>
          {mudaram.map((m) => (
            <li key={m.familiaId}>
              <a href={`#familia-${m.familiaId}`}>{m.nome}</a>. {m.depois.motivo}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** `lei`: o país da última lei aprovada, quando ela mudou esta família. */
function Linha({ linha: l, lei }: { linha: LinhaDaCarteira; lei: string | null }) {
  const { rotulo, classe, Icone } = ESTADO[l.estado];
  // Abrem a Rivera (a família da história) e as cadastradas pela assessora.
  const href = l.familiaId === "rivera" ? "#/familia" : l.cadastradaEm ? `#/familia/${l.familiaId}` : null;
  const abre = href !== null;
  return (
    <tr id={`familia-${l.familiaId}`} className={abre ? "carteira__linha carteira__linha--abre" : "carteira__linha"}>
      <th scope="row">
        {abre ? (
          <a className="carteira__familia" href={href}>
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
      <td className="carteira__motivo">
        {l.motivo}
        {lei && <span className="tabela__nota">Mudou com a lei nova do país {lei}.</span>}
      </td>
      <td className={l.ultimoEvento || l.cadastradaEm ? undefined : "carteira__sem-evento"}>
        {l.ultimoEvento ? (
          <time dateTime={l.ultimoEvento}>{dataPorExtenso(l.ultimoEvento)}</time>
        ) : l.cadastradaEm ? (
          <>
            Cadastro em <time dateTime={l.cadastradaEm}>{dataPorExtenso(l.cadastradaEm)}</time>
          </>
        ) : (
          <span className="tabela__nota tabela__nota--linha">Nenhuma desde o plano</span>
        )}
      </td>
      <td>
        {l.planoVersao === null || l.planoDesde === null ? (
          <span className="tabela__nota tabela__nota--linha">Nenhum ainda</span>
        ) : (
          <>
            Versão {l.planoVersao}
            <span className="tabela__nota">
              de <time dateTime={l.planoDesde}>{dataPorExtenso(l.planoDesde)}</time>
            </span>
          </>
        )}
      </td>
    </tr>
  );
}
