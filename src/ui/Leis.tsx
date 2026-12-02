// Leis dos países, na carteira do assessor: colar o texto de uma lei nova, ver ao lado o que ela põe nas
// regras e quem ela muda, e aprovar ou recusar. Nada vale antes da aprovação (o motor garante). Tudo FICTÍCIO.
import { useMemo, useState } from "react";
import { criarLeitorDeLeis } from "../adaptadores/leitorDeLeis";
import { textoLeiC } from "../dados";
import {
  type FamiliaNaCarteira,
  type FamiliaQueMudou,
  type PropostaDeRegra,
  type Recebimento,
  type Regra,
  aprovarProposta,
  proporRegras,
  recusarProposta,
  reensaiarCarteira,
} from "../dominio";
import { dataPorExtenso, faixaDeMeses, faixaDeReais, prazoDaUltimaParte } from "./formato";
import { fatosDaRegra, previaDaLei } from "./formatoLeis";
import { IconeAtencao, IconeOk } from "./Icones";
import "./leis.css";

interface Props {
  regras: Regra[];
  propostas: PropostaDeRegra[];
  aoMudarPropostas: (p: PropostaDeRegra[]) => void;
  entradas: readonly FamiliaNaCarteira[];
  data: string;
}

const POR = "assessor";

// A LLM só é chamada com o flag no build (como na leitura de anotações); sem ele, a proposta de exemplo.
const lerLei = criarLeitorDeLeis({ buscar: import.meta.env.VITE_PROPOSTA_LLM === "1" ? globalThis.fetch.bind(globalThis) : null });

export function Leis({ regras, propostas, aoMudarPropostas, entradas, data }: Props) {
  const [texto, setTexto] = useState("");
  const [erros, setErros] = useState<string[] | null>(null);
  const [lendo, setLendo] = useState(false);
  const pendente = propostas.find((p) => p.estado === "pendente");
  const decididas = propostas.filter((p) => p.estado !== "pendente").reverse();

  const trocar = (nova: PropostaDeRegra) => aoMudarPropostas(propostas.map((p) => (p.id === nova.id ? nova : p)));

  const ler = async () => {
    setLendo(true);
    const leitura = await lerLei(
      texto,
      regras.map((r) => `${r.id}@${r.versao}`),
    );
    setLendo(false);
    if (leitura.origem === null) {
      setErros(["Não há leitura automática para este texto agora. Use a lei de exemplo do país C."]);
      return;
    }
    const r = proporRegras({ id: `lei-${propostas.length + 1}`, textoDaLei: texto, sugestao: leitura.sugestao, origem: leitura.origem, data }, regras);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    setErros(null);
    setTexto("");
    aoMudarPropostas([...propostas, r.proposta]);
  };

  return (
    <div className="leis">
      <Paises regras={regras} entradas={entradas} />

      {pendente ? (
        <Proposta
          proposta={pendente}
          regras={regras}
          entradas={entradas}
          data={data}
          erros={erros}
          aoAprovar={() => {
            const r = aprovarProposta(pendente, regras, { por: POR, data });
            if (!r.ok) {
              setErros(r.erros);
              return;
            }
            setErros(null);
            trocar(r.proposta);
            window.location.hash = "#/carteira";
          }}
          aoRecusar={() => {
            const r = recusarProposta(pendente, { por: POR, data });
            if (r.ok) trocar(r.proposta);
            setErros(null);
          }}
        />
      ) : (
        <section className="entrada leis__entrada" aria-labelledby="titulo-lei-nova">
          <div className="secao__topo">
            <h2 id="titulo-lei-nova">Lei nova</h2>
          </div>
          <form
            className="entrada__form"
            onSubmit={(e) => {
              e.preventDefault();
              void ler();
            }}
          >
            <label className="campo campo--largo">
              Cole o texto da lei
              <textarea
                rows={7}
                value={texto}
                onChange={(e) => {
                  setTexto(e.target.value);
                  setErros(null);
                }}
              />
            </label>
            {erros && <Erros erros={erros} />}
            <div className="versoes__acoes">
              <button type="submit" className="botao botao--principal" disabled={texto.trim() === "" || lendo}>
                {lendo ? "Lendo…" : "Ler a lei"}
              </button>
              <button
                type="button"
                className="botao-texto"
                onClick={() => {
                  setTexto(textoLeiC);
                  setErros(null);
                }}
              >
                Usar a lei de exemplo do país C
              </button>
            </div>
          </form>
        </section>
      )}

      {decididas.length > 0 && (
        <section className="leis__decididas" aria-labelledby="titulo-leis-decididas">
          <div className="secao__topo">
            <h2 id="titulo-leis-decididas">Leis decididas</h2>
          </div>
          <ul className="registro decididas">
            {decididas.map((p) => (
              <li key={p.id}>
                <span className={`estado ${p.estado === "aprovada" ? "estado--ok" : ""}`}>
                  {p.estado === "aprovada" ? <IconeOk /> : <IconeAtencao />}
                  {p.estado === "aprovada" ? "Aprovada" : "Recusada"}
                </span>
                <span className="registro__data">{dataPorExtenso(p.decididaEm ?? p.propostaEm)}</span>
                <span>
                  Lei nova do país {p.pais} <span className="registro__o-que">({p.regras.map((r) => r.id).join(", ")})</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Que países a carteira conhece: quantas regras cada um tem e quantas famílias têm alguém morando lá. */
function Paises({ regras, entradas }: { regras: readonly Regra[]; entradas: readonly FamiliaNaCarteira[] }) {
  const linhas = useMemo(() => {
    const moram = (pais: string) =>
      entradas.filter((e) => e.familia.titular.residencia === pais || e.familia.pessoas.some((p) => p.residencia === pais)).length;
    const paises = new Set([...regras.map((r) => r.pais), ...entradas.flatMap((e) => [e.familia.titular.residencia, ...e.familia.pessoas.map((p) => p.residencia)])]);
    return [...paises].sort().map((pais) => ({ pais, regras: new Set(regras.filter((r) => r.pais === pais).map((r) => r.id)).size, familias: moram(pais) }));
  }, [regras, entradas]);

  return (
    <section className="leis__paises-secao" aria-labelledby="titulo-paises">
      <div className="secao__topo">
        <h2 id="titulo-paises">Países</h2>
        <p className="secao__nota">Países e regras FICTÍCIOS</p>
      </div>
      <table className="tabela">
        <thead>
          <tr>
            <th scope="col">País</th>
            <th scope="col">Regras</th>
            <th scope="col">Famílias com alguém morando lá</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.pais}>
              <th scope="row">País {l.pais}</th>
              <td className={l.regras === 0 ? "leis__sem-regras" : undefined}>
                {l.regras === 0 ? (
                  <span className="estado estado--media">
                    <IconeAtencao />
                    Sem regras
                  </span>
                ) : (
                  l.regras
                )}
              </td>
              <td>{l.familias}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Proposta({
  proposta,
  regras,
  entradas,
  data,
  erros,
  aoAprovar,
  aoRecusar,
}: {
  proposta: PropostaDeRegra;
  regras: Regra[];
  entradas: readonly FamiliaNaCarteira[];
  data: string;
  erros: string[] | null;
  aoAprovar: () => void;
  aoRecusar: () => void;
}) {
  // A prévia é a mesma conta da aprovação, feita antes: quem mudaria se a lei valesse hoje.
  const mudariam = useMemo(
    () => reensaiarCarteira(entradas, regras, [...regras, ...proposta.regras], data).mudaram,
    [entradas, regras, proposta, data],
  );

  return (
    <section className="leis__proposta" aria-labelledby="titulo-proposta">
      <div className="secao__topo">
        <h2 id="titulo-proposta">Lei nova do país {proposta.pais}</h2>
        <span className="carimbo-modo">{proposta.origem === "llm" ? "Lida pela IA" : "Proposta de exemplo"}</span>
      </div>

      <div className="leis__lado-a-lado">
        <div>
          <h3 className="leis__subtitulo">Texto da lei</h3>
          <div className="nota-lida leis__texto">
            {proposta.textoDaLei.split("\n").map((linha, i) => (
              <p key={i}>{linha}</p>
            ))}
          </div>
        </div>
        <div>
          <h3 className="leis__subtitulo">O que entra nas regras</h3>
          {proposta.regras.map((r) => (
            <article key={`${r.id}@${r.versao}`} className="leis__regra" aria-labelledby={`regra-${r.id}`}>
              <h4 id={`regra-${r.id}`}>
                {r.titulo} <span className="leis__id">{r.id}</span>
              </h4>
              <dl className="leis__fatos">
                {fatosDaRegra(r).map(([rotulo, valor]) => (
                  <div key={rotulo}>
                    <dt>{rotulo}</dt>
                    <dd>{valor}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      </div>

      <div className="leis__decisao">
        <p className="leis__previa">{previaDaLei(mudariam.map((m) => m.nome))}</p>
        {mudariam.length > 0 && <QuemMuda mudariam={mudariam} />}
        <p className="secao__nota">Nada muda antes da aprovação.</p>
        {erros && <Erros erros={erros} />}
        <div className="versoes__acoes">
          <button type="button" className="botao botao--principal" onClick={aoAprovar}>
            Aprovar
          </button>
          <button type="button" className="botao" onClick={aoRecusar}>
            Recusar
          </button>
        </div>
      </div>
    </section>
  );
}

const prazo = (r: Recebimento | null) => (r ? faixaDeMeses(prazoDaUltimaParte(r)) : "Não recebe");
const custo = (r: Recebimento | null) => (r ? faixaDeReais(r.custo) : "Não recebe");

/** Uma linha por pessoa que passa a receber diferente; a família em que só muda a pendência mostra o motivo de hoje e o da lei. */
function QuemMuda({ mudariam }: { mudariam: readonly FamiliaQueMudou[] }) {
  return (
    <div className="rolavel" role="region" aria-label="O que muda para cada herdeiro, com rolagem lateral" tabIndex={0}>
      <table className="tabela leis__muda">
        <caption className="so-leitor">O que muda para cada herdeiro se a lei for aprovada</caption>
        <thead>
          <tr>
            <th scope="col">Herdeiro</th>
            <th scope="col" className="num">
              Prazo hoje
            </th>
            <th scope="col" className="num">
              Prazo com a lei
            </th>
            <th scope="col" className="num">
              Custo hoje
            </th>
            <th scope="col" className="num">
              Custo com a lei
            </th>
          </tr>
        </thead>
        <tbody>
          {mudariam.flatMap((m) =>
            m.pessoas.length === 0
              ? [
                  <tr key={m.familiaId}>
                    <th scope="row">Família {m.nome}</th>
                    <td colSpan={4}>
                      Hoje: {m.antes.motivo}
                      <br />
                      Com a lei: {m.depois.motivo}
                    </td>
                  </tr>,
                ]
              : m.pessoas.map((p) => (
                  <tr key={`${m.familiaId}-${p.herdeiroId}`}>
                    <th scope="row">
                      {p.nome}
                      <span className="tabela__nota">Família {m.nome}</span>
                    </th>
                    <td className="num">{prazo(p.antes)}</td>
                    <td className={`num${prazo(p.antes) === prazo(p.depois) ? "" : " mudou"}`}>{prazo(p.depois)}</td>
                    <td className="num">{custo(p.antes)}</td>
                    <td className={`num${custo(p.antes) === custo(p.depois) ? "" : " mudou"}`}>{custo(p.depois)}</td>
                  </tr>
                )),
          )}
        </tbody>
      </table>
    </div>
  );
}

function Erros({ erros }: { erros: string[] }) {
  return (
    <div className="erro leis__erros" role="alert">
      {erros.length === 1 ? (
        <p>{erros[0]}</p>
      ) : (
        <>
          <p>A proposta não pode entrar nas regras:</p>
          <ul>
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
