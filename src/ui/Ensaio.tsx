// O resultado do ensaio em três blocos visuais: quem fica com quanto, o que trava e quando cada um recebe.
// Todo texto de explicação vem do motor; aqui só se arruma, se desenha e se escreve faixa.
import { type CSSProperties, type JSX, useId, useState } from "react";
import type { Alerta, Citacao, Ensaio, Familia, Recebimento, Regra } from "../dominio";
import { IconeAtencao, IconeDocumento, IconeOk, IconeRisco, IconeSeta } from "./Icones";
import {
  agruparPorPrazo,
  faixaDeMeses,
  faixaDeReais,
  iniciais,
  type Momento,
  nomeNaFamilia,
  reais,
  vinculoPorExtenso,
} from "./formato";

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
const PALAVRA: Record<Estado, string> = { ok: "No prazo normal", alta: "Atrasa", media: "Em risco" };
const primeiro = (nome: string) => nome.split(" ")[0] ?? nome;

export function EnsaioDaFamilia({ ensaio, familia, regras, escalaMeses }: Props) {
  const regraDe = (c: Citacao) => regras.find((r) => r.id === c.id && r.versao === c.versao);
  // A cor segue a pessoa (a ordem do cadastro), nunca a posição no ensaio.
  const tomDe = (id: string) => Math.max(0, familia.pessoas.findIndex((p) => p.id === id)) % 4;
  const docsDe = (id: string) => ensaio.recebimentos.find((r) => r.herdeiroId === id)?.documentosFaltando ?? [];

  return (
    <div className="ensaio">
      <Distribuicao ensaio={ensaio} familia={familia} tomDe={tomDe} />

      {ensaio.alertas.length === 0 ? (
        <section className="atencao" aria-labelledby="titulo-atencao">
          <h3 id="titulo-atencao">O que trava</h3>
          <p className="tudo-certo estado estado--ok">
            <IconeOk /> Nada trava neste ensaio, pelas regras vigentes.
          </p>
        </section>
      ) : (
        <section className="atencao" aria-labelledby="titulo-atencao">
          <h3 id="titulo-atencao">
            O que trava
            <Contagem alertas={ensaio.alertas} />
          </h3>
          <ul className="atencao__lista">
            {ensaio.alertas.map((a) => (
              <PontoDeAtencao
                key={`${a.tipo}-${a.herdeiroId}`}
                alerta={a}
                nome={nomeNaFamilia(familia, a.herdeiroId)}
                regra={regraDe(a.regra)}
                documentos={a.gravidade === "alta" ? docsDe(a.herdeiroId) : []}
              />
            ))}
          </ul>
        </section>
      )}

      <Cronograma ensaio={ensaio} familia={familia} escalaMeses={escalaMeses} regraDe={regraDe} />
    </div>
  );
}

function Contagem({ alertas }: { alertas: Alerta[] }) {
  const altas = alertas.filter((a) => a.gravidade === "alta").length;
  const medias = alertas.filter((a) => a.gravidade === "media").length;
  return (
    <span className="contagem">
      {altas > 0 && (
        <span className="estado estado--alta">
          <IconeAtencao /> {altas} {altas === 1 ? "atrasa" : "atrasam"}
        </span>
      )}
      {medias > 0 && (
        <span className="estado estado--media">
          <IconeRisco /> {medias} em risco
        </span>
      )}
    </span>
  );
}

function Distribuicao({ ensaio, familia, tomDe }: { ensaio: Ensaio; familia: Familia; tomDe: (id: string) => number }) {
  const total = ensaio.recebimentos.reduce((s, r) => s + r.valor, 0);
  const custo = ensaio.recebimentos.reduce((s, r) => ({ min: s.min + r.custo.min, max: s.max + r.custo.max }), { min: 0, max: 0 });
  const recebem = new Set(ensaio.recebimentos.map((r) => r.herdeiroId));
  const deFora = familia.pessoas.filter((p) => !recebem.has(p.id));
  const pct = (v: number) => Math.round((v / total) * 100);

  return (
    <section className="dist" aria-labelledby="titulo-dist">
      <h3 id="titulo-dist" className="so-leitor">
        Quem fica com quanto
      </h3>
      <div className="dist__numeros" aria-live="polite">
        <p className="dist__total">
          <span className="valor-grande">{reais(total)}</span>
          <span className="dist__para">para {ensaio.recebimentos.length} pessoas</span>
        </p>
        <p className="dist__custo">
          <span className="rotulo">Custo estimado</span>
          <span className="valor">{faixaDeReais(custo)}</span>
        </p>
      </div>

      <div className="dist__barra" aria-hidden="true">
        {ensaio.recebimentos.map((r) => (
          <span key={r.herdeiroId} className={`seg tom-${tomDe(r.herdeiroId)}`} style={{ flexGrow: r.valor }} />
        ))}
      </div>
      <ul className="dist__legenda">
        {ensaio.recebimentos.map((r) => (
          <li key={r.herdeiroId}>
            <span className={`amostra tom-${tomDe(r.herdeiroId)}`} aria-hidden="true" />
            <span className="dist__nome">{primeiro(r.nome)}</span>
            <span className="num">{pct(r.valor)}%</span>
          </li>
        ))}
        {deFora.map((p) => (
          <li key={p.id} className="dist__fora">
            <span className="amostra amostra--vazia" aria-hidden="true" />
            <span className="dist__nome">{primeiro(p.nome)}</span>
            <span>fica de fora</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PontoDeAtencao({ alerta, nome, regra, documentos }: { alerta: Alerta; nome: string; regra: Regra | undefined; documentos: string[] }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const Icone = ICONE[alerta.gravidade];
  return (
    <li className={`ponto ponto--${alerta.gravidade}`}>
      <button type="button" className="ponto__linha" aria-expanded={aberta} aria-controls={id} onClick={() => setAberta(!aberta)}>
        <span className="ponto__icone">
          <Icone />
        </span>
        <span className="avatar avatar--mini" aria-hidden="true">
          {iniciais(nome)}
        </span>
        <span className="ponto__titulo">
          <strong>{primeiro(nome)}</strong> <span>{regra?.titulo ?? alerta.regra.id}</span>
        </span>
        <span className="ponto__estado">{PALAVRA[alerta.gravidade]}</span>
        <span className="selo">{alerta.regra.id}</span>
        <span className="seta">
          <IconeSeta />
        </span>
      </button>
      <div id={id} hidden={!aberta} className="ponto__detalhe">
        <p>{alerta.explicacao}</p>
        {documentos.length > 0 && (
          <p className="falta">
            <IconeDocumento /> Falta: {documentos.join("; ")}
          </p>
        )}
        {regra && <RegraCitada regra={regra} />}
      </div>
    </li>
  );
}

function RegraCitada({ regra }: { regra: Regra }) {
  return (
    <blockquote className="regra">
      <p className="regra__cabeca">
        Regra {regra.id}, versão {regra.versao}, país {regra.pais}
        {regra.ficticia ? " (FICTÍCIA)" : ""}
      </p>
      <p>{regra.texto}</p>
      {regra.fonte && (
        <p>
          Fonte: <a href={regra.fonte.link}>{regra.fonte.artigo}</a>
        </p>
      )}
    </blockquote>
  );
}

const MARCAS = [0, 6, 12, 18, 24, 30, 36, 42, 48];
const rotuloDoMes = (m: number) => (m === 0 ? "hoje" : m % 12 === 0 ? `${m / 12} ${m === 12 ? "ano" : "anos"}` : `${m} meses`);

function Cronograma({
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
  return (
    <section className="crono" aria-labelledby="titulo-crono" style={{ "--divisoes": escalaMeses / 6 } as CSSProperties}>
      <div className="crono__cabeca">
        <h3 id="titulo-crono">Quando cada um recebe</h3>
        <ul className="crono__legenda" aria-label="Legenda">
          {(["ok", "alta", "media"] as const).map((e) => (
            <li key={e} className={`estado estado--${e}`}>
              <span className={`amostra-barra trilho--${e}`} aria-hidden="true" />
              {PALAVRA[e]}
            </li>
          ))}
        </ul>
      </div>
      <div className="crono__grade crono__eixo" aria-hidden="true">
        <span />
        <div className="eixo">
          {MARCAS.filter((m) => m <= escalaMeses).map((m) => (
            <span key={m} className={m % 12 === 0 ? "eixo__marca" : "eixo__marca eixo__marca--menor"} style={{ left: `${(m / escalaMeses) * 100}%` }}>
              {rotuloDoMes(m)}
            </span>
          ))}
        </div>
        <span className="eixo__total">Recebe</span>
      </div>
      <ol className="crono__lista">
        {ensaio.recebimentos.map((r) => (
          <LinhaDoHerdeiro
            key={r.herdeiroId}
            recebimento={r}
            vinculo={vinculoPorExtenso(
              familia.vinculos.find((v) => v.pessoaId === r.herdeiroId),
              (id) => nomeNaFamilia(familia, id),
            )}
            alertas={ensaio.alertas.filter((a) => a.herdeiroId === r.herdeiroId)}
            escalaMeses={escalaMeses}
            regraDe={regraDe}
          />
        ))}
      </ol>
      <p className="crono__dica">Toque num nome para ver a conta bem a bem.</p>
    </section>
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
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const momentos = agruparPorPrazo(r.parcelas);
  const estado = (m: Momento): Estado => alertas.find((x) => m.regras.some((c) => mesma(c, x.regra)))?.gravidade ?? "ok";

  return (
    <li className="crono__grade linha">
      <button type="button" className="linha__pessoa" aria-expanded={aberta} aria-controls={id} onClick={() => setAberta(!aberta)}>
        <span className="avatar" aria-hidden="true">
          {iniciais(r.nome)}
        </span>
        <span className="linha__nomes">
          <span className="linha__nome">{r.nome}</span>
          <span className="linha__vinculo">{vinculo}</span>
        </span>
        <span className="seta">
          <IconeSeta />
        </span>
      </button>

      <ul className="linha__trilhos">
        {momentos.map((m) => {
          const e = estado(m);
          const esq = (m.prazoMeses.min / escalaMeses) * 100;
          const larg = Math.max(((m.prazoMeses.max - m.prazoMeses.min) / escalaMeses) * 100, 1.5);
          const rotuloAEsquerda = esq + larg > 70;
          return (
            <li key={m.descricoes.join("+")} className={`trilho trilho--${e}`} title={`${m.descricoes.join(" e ")}: ${faixaDeMeses(m.prazoMeses)}`}>
              <span className="so-leitor">
                {m.descricoes.join(" e ")}: {reais(m.valor)} em {faixaDeMeses(m.prazoMeses)}. {PALAVRA[e]}.
              </span>
              <span className="faixa" style={{ left: `${esq}%`, width: `${larg}%` }} aria-hidden="true">
                <span className={rotuloAEsquerda ? "faixa__rotulo faixa__rotulo--esq" : "faixa__rotulo"}>{reais(m.valor)}</span>
              </span>
            </li>
          );
        })}
      </ul>

      <p className="linha__valor">
        <span className="so-leitor">Recebe ao todo </span>
        {reais(r.valor)}
      </p>

      <div id={id} hidden={!aberta} className="linha__detalhe">
        <dl className="fatos">
          <div>
            <dt>Prazo</dt>
            <dd>{faixaDeMeses(r.prazoMeses)}</dd>
          </div>
          <div>
            <dt>Custo estimado</dt>
            <dd>{faixaDeReais(r.custo)}</dd>
          </div>
          {r.documentosFaltando.length > 0 && (
            <div className="fatos__falta">
              <dt>
                <IconeDocumento /> Falta
              </dt>
              <dd>{r.documentosFaltando.join("; ")}</dd>
            </div>
          )}
        </dl>
        <div className="tabela-rolavel" tabIndex={0} role="region" aria-label={`Conta de ${r.nome}`}>
          <table className="conta">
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
                    {p.descricao} <span className="pais-selo">{p.pais}</span>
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
        </div>
      </div>
    </li>
  );
}
