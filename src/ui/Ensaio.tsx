// O resultado do ensaio: pontos de atenção (cada um cita a regra) e quem recebe o quê, quando e a que custo.
// Todo texto de explicação vem do motor; aqui só se arruma e se escreve faixa.
import { type CSSProperties, useId, useState } from "react";
import type { Alerta, Citacao, Ensaio, Familia, Recebimento, Regra } from "../dominio";
import { IconeAtencao, IconeDocumento, IconeOk, IconeRisco, IconeSeta } from "./Icones";
import { agruparPorPrazo, citacao, nomeNaFamilia, faixaDeMeses, faixaDeReais, iniciais, type Momento, reais, vinculoPorExtenso } from "./formato";

export type Modo = Ensaio["modo"];

interface Props {
  ensaio: Ensaio;
  familia: Familia;
  regras: readonly Regra[];
  escalaMeses: number;
}

const mesma = (a: Citacao, b: Citacao) => a.id === b.id && a.versao === b.versao;

export function EnsaioDaFamilia({ ensaio, familia, regras, escalaMeses }: Props) {
  const nomeDe = (id: string) => nomeNaFamilia(familia, id);
  const regraDe = (c: Citacao) => regras.find((r) => r.id === c.id && r.versao === c.versao);
  const total = ensaio.recebimentos.reduce((s, r) => s + r.valor, 0);
  const custoTotal = ensaio.recebimentos.reduce((s, r) => ({ min: s.min + r.custo.min, max: s.max + r.custo.max }), { min: 0, max: 0 });
  const recebem = new Set(ensaio.recebimentos.map((r) => r.herdeiroId));
  const deFora = familia.pessoas.filter((p) => !recebem.has(p.id));
  const altas = ensaio.alertas.filter((a) => a.gravidade === "alta").length;

  return (
    <div className="ensaio">
      <p className="ensaio__resumo" aria-live="polite">
        {ensaio.modo === "sem-plano"
          ? `Sem plano, vale a partilha padrão do país ${familia.titular.residencia}. `
          : `Com o plano na versão ${ensaio.planoVersao}, `}
        {reais(total)} chegam a {ensaio.recebimentos.length} pessoas, com custo de{" "}
        {faixaDeReais(custoTotal)}.{" "}
        {ensaio.alertas.length === 0
          ? "Nenhum ponto pede atenção."
          : `${ensaio.alertas.length === 1 ? "Um ponto pede" : `${ensaio.alertas.length} pontos pedem`} atenção${altas ? `, e ${altas === ensaio.alertas.length ? (altas === 1 ? "ele atrasa" : "todos atrasam") : `${altas} ${altas === 1 ? "deles atrasa" : "deles atrasam"}`} o recebimento` : ""}.`}
      </p>

      {ensaio.alertas.length > 0 && (
        <section className="atencao" aria-labelledby="titulo-atencao">
          <h3 id="titulo-atencao">Pontos de atenção</h3>
          <ul className="atencao__lista">
            {ensaio.alertas.map((a) => (
              <PontoDeAtencao key={`${a.tipo}-${a.herdeiroId}`} alerta={a} nome={nomeDe(a.herdeiroId)} regra={regraDe(a.regra)} />
            ))}
          </ul>
        </section>
      )}

      <section className="quem" aria-labelledby="titulo-quem" style={{ "--divisoes": escalaMeses / 6 } as CSSProperties}>
        <h3 id="titulo-quem">Quem recebe o quê, e quando</h3>
        <Eixo escalaMeses={escalaMeses} />
        <ol className="quem__lista">
          {ensaio.recebimentos.map((r) => (
            <LinhaDoHerdeiro
              key={r.herdeiroId}
              recebimento={r}
              vinculo={vinculoPorExtenso(familia.vinculos.find((v) => v.pessoaId === r.herdeiroId), nomeDe)}
              alertas={ensaio.alertas.filter((a) => a.herdeiroId === r.herdeiroId)}
              escalaMeses={escalaMeses}
              regraDe={regraDe}
            />
          ))}
        </ol>
        {deFora.length > 0 && (
          <p className="quem__fora">
            {deFora.map((p) => p.nome).join(" e ")} {deFora.length === 1 ? "não recebe" : "não recebem"} nada neste ensaio.
          </p>
        )}
      </section>
    </div>
  );
}

function PontoDeAtencao({ alerta, nome, regra }: { alerta: Alerta; nome: string; regra: Regra | undefined }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const alta = alerta.gravidade === "alta";
  return (
    <li className={`ponto ponto--${alerta.gravidade}`}>
      <div className="ponto__sinal">
        {alta ? <IconeAtencao /> : <IconeRisco />}
        <span>{alta ? "Atrasa o recebimento" : "Risco se algo mudar"}</span>
      </div>
      <p className="ponto__titulo">
        {nome}: {regra?.titulo ?? alerta.regra.id}
      </p>
      <p className="ponto__texto">{alerta.explicacao}</p>
      <button type="button" className="regra-botao" aria-expanded={aberta} aria-controls={id} onClick={() => setAberta(!aberta)}>
        <IconeSeta />
        Regra {citacao(alerta.regra)}
      </button>
      <div id={id} hidden={!aberta} className="regra-texto">
        {regra ? <RegraCitada regra={regra} /> : <p>Regra não encontrada entre as vigentes.</p>}
      </div>
    </li>
  );
}

function RegraCitada({ regra }: { regra: Regra }) {
  return (
    <>
      <p>
        <strong>
          {regra.id} {regra.titulo}
        </strong>{" "}
        (país {regra.pais}, versão {regra.versao}, vigente desde {regra.vigenteDesde.split("-").reverse().join("/")})
        {regra.ficticia ? ", regra FICTÍCIA." : "."}
      </p>
      <p>{regra.texto}</p>
      {regra.fonte && (
        <p>
          Fonte: <a href={regra.fonte.link}>{regra.fonte.artigo}</a>
        </p>
      )}
    </>
  );
}

const MARCAS = [0, 6, 12, 18, 24, 30, 36, 42, 48];
const rotuloDoMes = (m: number) => (m === 0 ? "hoje" : m % 12 === 0 ? `${m / 12} ${m === 12 ? "ano" : "anos"}` : `${m} meses`);

function Eixo({ escalaMeses }: { escalaMeses: number }) {
  return (
    <div className="eixo" aria-hidden="true">
      <div className="eixo__regua">
        {MARCAS.filter((m) => m <= escalaMeses).map((m) => (
          <span key={m} className={m % 12 === 0 ? "eixo__marca" : "eixo__marca eixo__marca--menor"} style={{ left: `${(m / escalaMeses) * 100}%` }}>
            {rotuloDoMes(m)}
          </span>
        ))}
      </div>
    </div>
  );
}

function LinhaDoHerdeiro({
  recebimento: r,
  vinculo,
  alertas,
  escalaMeses,
  regraDe,
}: {
  recebimento: Recebimento;
  vinculo: string;
  alertas: Alerta[];
  escalaMeses: number;
  regraDe: (c: Citacao) => Regra | undefined;
}) {
  const momentos = agruparPorPrazo(r.parcelas);
  const estado = (m: Momento) => {
    const a = alertas.find((x) => m.regras.some((c) => mesma(c, x.regra)));
    return a ? a.gravidade : "ok";
  };
  return (
    <li className="herdeiro">
      <div className="herdeiro__pessoa">
        <span className="avatar" aria-hidden="true">
          {iniciais(r.nome)}
        </span>
        <div>
          <p className="herdeiro__nome">{r.nome}</p>
          <p className="herdeiro__vinculo">{vinculo}</p>
        </div>
      </div>

      <div className="herdeiro__numeros">
        <p>
          <span className="rotulo">Recebe</span>
          <span className="valor">{reais(r.valor)}</span>
        </p>
        <p>
          <span className="rotulo">Custo estimado</span>
          <span className="valor">{faixaDeReais(r.custo)}</span>
        </p>
      </div>

      <ul className="herdeiro__momentos">
        {momentos.map((m) => {
          const e = estado(m);
          const esq = (m.prazoMeses.min / escalaMeses) * 100;
          const larg = Math.max(((m.prazoMeses.max - m.prazoMeses.min) / escalaMeses) * 100, 1.5);
          return (
            <li key={m.descricoes.join("+")} className={`momento momento--${e}`}>
              <p className="momento__texto">
                <span className="momento__sinal">
                  {e === "alta" ? <IconeAtencao /> : e === "media" ? <IconeRisco /> : <IconeOk />}
                </span>
                <span>
                  {m.descricoes.join(" e ")}: <strong>{reais(m.valor)}</strong> em <strong>{faixaDeMeses(m.prazoMeses)}</strong>
                  {e === "alta" && <span className="momento__nota"> (atrasado)</span>}
                  {e === "media" && <span className="momento__nota"> (em risco)</span>}
                </span>
              </p>
              <div className="trilho" aria-hidden="true">
                <span className="faixa" style={{ left: `${esq}%`, width: `${larg}%` }} />
              </div>
            </li>
          );
        })}
      </ul>

      {r.documentosFaltando.length > 0 && (
        <div className="herdeiro__falta">
          <IconeDocumento />
          <p>
            Falta: {r.documentosFaltando.join("; ")}.
          </p>
        </div>
      )}

      <details className="herdeiro__conta">
        <summary>Como o ensaio chegou a isso</summary>
        <table>
          <caption className="so-leitor">Parcelas de {r.nome}, bem a bem</caption>
          <thead>
            <tr>
              <th scope="col">Bem</th>
              <th scope="col">Parte</th>
              <th scope="col">Valor</th>
              <th scope="col">Prazo</th>
              <th scope="col">Custo</th>
              <th scope="col">Regras</th>
            </tr>
          </thead>
          <tbody>
            {r.parcelas.map((p) => (
              <tr key={p.bemId}>
                <th scope="row">
                  {p.descricao}
                  <span className="pais"> (país {p.pais})</span>
                </th>
                <td className="num">{(p.fracao * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</td>
                <td className="num">{reais(p.valor)}</td>
                <td className="num">{faixaDeMeses(p.prazoMeses)}</td>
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
      </details>
    </li>
  );
}
