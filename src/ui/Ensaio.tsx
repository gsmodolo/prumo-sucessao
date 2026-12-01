// O resultado do ensaio na tela do assessor: as pendências (cada uma cita a regra) e a tabela de distribuição,
// com o prazo desenhado na própria linha. Os textos de explicação vêm do motor; aqui só se arruma e se escreve faixa.
import { Fragment, type JSX, useId, useState } from "react";
import type { Alerta, Citacao, Ensaio, Familia, Recebimento, Regra } from "../dominio";
import { IconeAtencao, IconeDocumento, IconeOk, IconeRisco } from "./Icones";
import { agruparPorPrazo, faixaDeMeses, faixaDeReais, type Momento, nomeNaFamilia, reais, vinculoPorExtenso } from "./formato";

export type Modo = Ensaio["modo"];
type Estado = "ok" | Alerta["gravidade"];

interface Props {
  ensaio: Ensaio;
  familia: Familia;
  regras: readonly Regra[];
  escalaMeses: number;
}

const mesma = (a: Citacao, b: Citacao) => a.id === b.id && a.versao === b.versao;
const ICONE: Record<Estado, () => JSX.Element> = { ok: IconeOk, alta: IconeAtencao, media: IconeRisco };
const SITUACAO: Record<Estado, string> = { ok: "Normal", alta: "Atrasa", media: "Em risco" };
const pior = (alertas: Alerta[]): Estado =>
  alertas.some((a) => a.gravidade === "alta") ? "alta" : alertas.some((a) => a.gravidade === "media") ? "media" : "ok";

export function EnsaioDaFamilia({ ensaio, familia, regras, escalaMeses }: Props) {
  const regraDe = (c: Citacao) => regras.find((r) => r.id === c.id && r.versao === c.versao);
  const docsDe = (id: string) => ensaio.recebimentos.find((r) => r.herdeiroId === id)?.documentosFaltando ?? [];

  return (
    <div className="ensaio">
      <section className="caixa" aria-labelledby="titulo-pendencias">
        <div className="caixa__topo">
          <h2 id="titulo-pendencias">
            Pendências <span className="contador">{ensaio.alertas.length}</span>
          </h2>
        </div>
        {ensaio.alertas.length === 0 ? (
          <p className="caixa__vazio">
            <IconeOk /> Nada pendente. Pelas regras vigentes, ninguém fica esperando além do prazo normal.
          </p>
        ) : (
          <ul className="pendencias">
            {ensaio.alertas.map((a) => (
              <Pendencia
                key={`${a.tipo}-${a.herdeiroId}`}
                alerta={a}
                nome={nomeNaFamilia(familia, a.herdeiroId)}
                regra={regraDe(a.regra)}
                documentos={a.gravidade === "alta" ? docsDe(a.herdeiroId) : []}
              />
            ))}
          </ul>
        )}
      </section>

      <Distribuicao ensaio={ensaio} familia={familia} escalaMeses={escalaMeses} regraDe={regraDe} />
    </div>
  );
}

function Pendencia({ alerta, nome, regra, documentos }: { alerta: Alerta; nome: string; regra: Regra | undefined; documentos: string[] }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const Icone = ICONE[alerta.gravidade];
  return (
    <li className={`pendencia pendencia--${alerta.gravidade}`}>
      <div className="pendencia__linha">
        <span className="pendencia__icone">
          <Icone />
        </span>
        <p className="pendencia__texto">
          <strong>{nome}</strong>
          <span>{regra?.titulo ?? alerta.regra.id}</span>
        </p>
        <span className={`situacao situacao--${alerta.gravidade}`}>{SITUACAO[alerta.gravidade]}</span>
        <button type="button" className="botao-texto" aria-expanded={aberta} aria-controls={id} onClick={() => setAberta(!aberta)}>
          {aberta ? "Fechar" : `Ver regra ${alerta.regra.id}`}
        </button>
      </div>
      <div id={id} hidden={!aberta} className="pendencia__detalhe">
        <p>{alerta.explicacao}</p>
        {documentos.length > 0 && (
          <p className="falta">
            <IconeDocumento /> Falta: {documentos.join("; ")}
          </p>
        )}
        {regra && (
          <blockquote className="regra">
            <p className="regra__cabeca">
              {regra.id}, versão {regra.versao}, país {regra.pais}
              {regra.ficticia ? " (regra FICTÍCIA)" : ""}
            </p>
            <p>{regra.texto}</p>
            {regra.fonte && (
              <p>
                Fonte: <a href={regra.fonte.link}>{regra.fonte.artigo}</a>
              </p>
            )}
          </blockquote>
        )}
      </div>
    </li>
  );
}

function Distribuicao({
  ensaio,
  familia,
  escalaMeses,
  regraDe,
}: {
  ensaio: Ensaio;
  familia: Familia;
  escalaMeses: number;
  regraDe: (c: Citacao) => Regra | undefined;
}) {
  const total = ensaio.recebimentos.reduce((s, r) => s + r.valor, 0);
  const custo = ensaio.recebimentos.reduce((s, r) => ({ min: s.min + r.custo.min, max: s.max + r.custo.max }), { min: 0, max: 0 });
  const recebem = new Set(ensaio.recebimentos.map((r) => r.herdeiroId));
  const deFora = familia.pessoas.filter((p) => !recebem.has(p.id));
  const marcas = Array.from({ length: escalaMeses / 12 + 1 }, (_, i) => i * 12);

  return (
    <section className="caixa" aria-labelledby="titulo-distribuicao">
      <div className="caixa__topo">
        <h2 id="titulo-distribuicao">Distribuição</h2>
        <p className="caixa__nota">Toque no nome para ver bem a bem</p>
      </div>
      <div className="tabela-rolavel" tabIndex={0} role="region" aria-label="Tabela de distribuição">
        <table className="tabela distribuicao">
          <thead>
            <tr>
              <th scope="col">Herdeiro</th>
              <th scope="col" className="num">
                Parte
              </th>
              <th scope="col" className="num">
                Valor
              </th>
              <th scope="col" className="col-prazo">
                <span className="so-leitor">Prazo estimado</span>
                <span className="escala" aria-hidden="true">
                  {marcas.map((m) => (
                    <span key={m} style={{ left: `${(m / escalaMeses) * 100}%` }}>
                      {m === 0 ? "hoje" : `${m / 12} ${m === 12 ? "ano" : "anos"}`}
                    </span>
                  ))}
                </span>
              </th>
              <th scope="col" className="num">
                Custo estimado
              </th>
              <th scope="col">Situação</th>
            </tr>
          </thead>
          <tbody>
            {ensaio.recebimentos.map((r) => (
              <LinhaDoHerdeiro
                key={r.herdeiroId}
                recebimento={r}
                parte={r.valor / total}
                vinculo={vinculoPorExtenso(
                  familia.vinculos.find((v) => v.pessoaId === r.herdeiroId),
                  (id) => nomeNaFamilia(familia, id),
                )}
                alertas={ensaio.alertas.filter((a) => a.herdeiroId === r.herdeiroId)}
                escalaMeses={escalaMeses}
                regraDe={regraDe}
              />
            ))}
            {deFora.map((p) => (
              <tr key={p.id} className="linha--fora">
                <th scope="row">
                  <span className="herdeiro__nome">{p.nome}</span>
                </th>
                <td colSpan={5}>Não recebe neste cenário.</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="num">100%</td>
              <td className="num">{reais(total)}</td>
              <td />
              <td className="num">{faixaDeReais(custo)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function LinhaDoHerdeiro({
  recebimento: r,
  parte,
  vinculo,
  alertas,
  escalaMeses,
  regraDe,
}: {
  recebimento: Recebimento;
  parte: number;
  vinculo: string;
  alertas: Alerta[];
  escalaMeses: number;
  regraDe: (c: Citacao) => Regra | undefined;
}) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const momentos = agruparPorPrazo(r.parcelas);
  const estadoDo = (m: Momento): Estado => alertas.find((x) => m.regras.some((c) => mesma(c, x.regra)))?.gravidade ?? "ok";
  const situacao = pior(alertas);
  const pct = Math.round(parte * 100);

  return (
    <Fragment>
      <tr className={aberta ? "linha linha--aberta" : "linha"}>
        <th scope="row">
          <button type="button" className="herdeiro" aria-expanded={aberta} aria-controls={id} onClick={() => setAberta(!aberta)}>
            <span className="herdeiro__nome">{r.nome}</span>
            <span className="herdeiro__vinculo">{vinculo}</span>
          </button>
        </th>
        <td className="num" data-rotulo="Parte">
          <span className="parte">
            <span className="parte__barra" aria-hidden="true">
              <span style={{ width: `${pct}%` }} />
            </span>
            {pct}%
          </span>
        </td>
        <td className="num forte" data-rotulo="Valor">
          {reais(r.valor)}
        </td>
        <td className="col-prazo" data-rotulo="Prazo">
          <span className="prazo">
            {momentos.map((m) => {
              const e = estadoDo(m);
              const esq = (m.prazoMeses.min / escalaMeses) * 100;
              const larg = Math.max(((m.prazoMeses.max - m.prazoMeses.min) / escalaMeses) * 100, 2);
              return (
                <span key={m.descricoes.join("+")} className={`prazo__trilho prazo__trilho--${e}`} title={`${m.descricoes.join(" e ")}: ${faixaDeMeses(m.prazoMeses)}`}>
                  <span className="prazo__faixa" style={{ left: `${esq}%`, width: `${larg}%` }} />
                </span>
              );
            })}
          </span>
          <span className="prazo__texto">{momentos.map((m) => faixaDeMeses(m.prazoMeses)).join(" e ")}</span>
        </td>
        <td className="num" data-rotulo="Custo">
          {faixaDeReais(r.custo)}
        </td>
        <td data-rotulo="Situação">
          <span className={`situacao situacao--${situacao}`}>{SITUACAO[situacao]}</span>
        </td>
      </tr>
      <tr id={id} hidden={!aberta} className="detalhe">
        <td colSpan={6}>
          {r.documentosFaltando.length > 0 && (
            <p className="falta">
              <IconeDocumento /> Falta: {r.documentosFaltando.join("; ")}
            </p>
          )}
          <table className="tabela tabela--interna">
            <caption className="so-leitor">Parcelas de {r.nome}, bem a bem</caption>
            <thead>
              <tr>
                <th scope="col">Bem</th>
                <th scope="col" className="num">
                  Parte do bem
                </th>
                <th scope="col" className="num">
                  Valor
                </th>
                <th scope="col">Prazo</th>
                <th scope="col" className="num">
                  Custo
                </th>
                <th scope="col">Regras aplicadas</th>
              </tr>
            </thead>
            <tbody>
              {r.parcelas.map((p) => (
                <tr key={p.bemId}>
                  <th scope="row">
                    {p.descricao} <span className="pais-selo">{p.pais}</span>
                  </th>
                  <td className="num">{(p.fracao * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</td>
                  <td className="num">{reais(p.valor)}</td>
                  <td>{faixaDeMeses(p.prazoMeses)}</td>
                  <td className="num">{faixaDeReais(p.custo)}</td>
                  <td>
                    {p.regras.map((c) => (
                      <abbr key={`${c.id}@${c.versao}`} className="selo" title={regraDe(c)?.titulo}>
                        {c.id}
                      </abbr>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </td>
      </tr>
    </Fragment>
  );
}
