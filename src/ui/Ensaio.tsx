// O ensaio "e se fosse hoje?" na tela do assessor, em quatro partes:
// os dois cenários lado a lado, a resposta em uma frase, a régua do tempo (uma raia por herdeiro, com o fio de prumo
// no mês em que o último termina de receber) e as pendências, cada uma citando a regra.
// Os textos de explicação vêm do motor; aqui só se arruma, se desenha e se escreve faixa.
import { type CSSProperties, Fragment, type JSX, type ReactNode, useId, useMemo, useState } from "react";
import type { Alerta, Citacao, Ensaio, Familia, Recebimento, Regra } from "../dominio";
import { IconeAtencao, IconeDocumento, IconeOk, IconeRisco } from "./Icones";
import {
  agruparPorPrazo,
  comparar,
  custoTotal,
  faixaDeMeses,
  faixaDeReais,
  type Momento,
  nomeNaFamilia,
  reais,
  ultimoMes,
  veredito,
  vinculoPorExtenso,
} from "./formato";

export type Modo = Ensaio["modo"];
type Resultado = { ok: true; ensaio: Ensaio } | { ok: false; motivo: string };
type Estado = "ok" | Alerta["gravidade"];

const mesma = (a: Citacao, b: Citacao) => a.id === b.id && a.versao === b.versao;
const ICONE: Record<Estado, () => JSX.Element> = { ok: IconeOk, alta: IconeAtencao, media: IconeRisco };
const SITUACAO: Record<Estado, string> = { ok: "Prazo normal", alta: "Atrasa", media: "Em risco" };
const pior = (alertas: Alerta[]): Estado =>
  alertas.some((a) => a.gravidade === "alta") ? "alta" : alertas.some((a) => a.gravidade === "media") ? "media" : "ok";
const pct = (x: number) => `${(x * 100).toFixed(3)}%`;

interface Props {
  resultados: Record<Modo, Resultado>;
  modo: Modo;
  aoTrocarModo: (m: Modo) => void;
  familia: Familia;
  planoVersao: number;
  regras: readonly Regra[];
}

export function EnsaioDaFamilia({ resultados, modo, aoTrocarModo, familia, planoVersao, regras }: Props) {
  // A mesma escala nos dois cenários, para que a troca mostre o prazo andar, e não o eixo.
  // Meio ano de folga depois do último prazo, para o fio de prumo não colar na borda.
  const escala = useMemo(() => {
    const maximo = Math.max(0, ...Object.values(resultados).flatMap((r) => (r.ok ? [ultimoMes(r.ensaio)] : [])));
    return Math.max(12, Math.ceil(maximo / 6) * 6 + 6);
  }, [resultados]);

  const [destaque, setDestaque] = useState<string | null>(null);
  const resultado = resultados[modo];
  const outro = resultados[modo === "com-plano" ? "sem-plano" : "com-plano"];
  const regraDe = (c: Citacao) => regras.find((r) => r.id === c.id && r.versao === c.versao);

  return (
    <div className="ensaio">
      <div className="topo-ensaio">
        <Cenarios resultados={resultados} modo={modo} aoTrocar={aoTrocarModo} planoVersao={planoVersao} pais={familia.titular.residencia} />
        {resultado.ok && <Veredito ensaio={resultado.ensaio} outro={outro.ok ? outro.ensaio : null} familia={familia} />}
      </div>

      {resultado.ok ? (
        <>
          <Regua
            ensaio={resultado.ensaio}
            familia={familia}
            escala={escala}
            prumoDoOutro={outro.ok ? ultimoMes(outro.ensaio) : null}
            regraDe={regraDe}
            destaque={destaque}
          />
          <Pendencias ensaio={resultado.ensaio} familia={familia} regraDe={regraDe} aoDestacar={setDestaque} />
        </>
      ) : (
        <div className="erro" role="alert">
          <p>
            <strong>Não foi possível ensaiar.</strong> {resultado.motivo}
          </p>
          <p>Corrija o cadastro da família ou o plano para refazer o ensaio.</p>
        </div>
      )}
    </div>
  );
}

function Cenarios({
  resultados,
  modo,
  aoTrocar,
  planoVersao,
  pais,
}: {
  resultados: Record<Modo, Resultado>;
  modo: Modo;
  aoTrocar: (m: Modo) => void;
  planoVersao: number;
  pais: string;
}) {
  const nome = useId();
  const opcoes: { id: Modo; titulo: string; detalhe: string }[] = [
    { id: "com-plano", titulo: "Com o plano atual", detalhe: `Versão ${planoVersao}` },
    { id: "sem-plano", titulo: "Sem plano", detalhe: `Partilha padrão do país ${pais}` },
  ];
  return (
    <fieldset className="cenarios">
      <legend className="so-leitor">Cenário do ensaio</legend>
      {opcoes.map((o) => {
        const r = resultados[o.id];
        return (
          <label key={o.id} className="cenario">
            <input type="radio" name={nome} value={o.id} checked={modo === o.id} onChange={() => aoTrocar(o.id)} />
            <span className="cenario__titulo">{o.titulo}</span>
            <span className="cenario__detalhe">{o.detalhe}</span>
            <span className="cenario__numeros">
              {r.ok ? `Até ${ultimoMes(r.ensaio)} meses, ${faixaDeReais(custoTotal(r.ensaio))}` : "Ensaio impossível"}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** Põe em seminegrito, na ordem, cada número que aparece no texto: leitura rápida, como num relatório. */
function comDados(texto: string, dados: readonly string[]): ReactNode[] {
  const pedacos: ReactNode[] = [];
  let resto = texto;
  dados.forEach((d, i) => {
    const k = resto.indexOf(d);
    if (k < 0) return;
    pedacos.push(resto.slice(0, k), <b key={i}>{d}</b>);
    resto = resto.slice(k + d.length);
  });
  return [...pedacos, resto];
}

function Veredito({ ensaio, outro, familia }: { ensaio: Ensaio; outro: Ensaio | null; familia: Familia }) {
  const { resumo, atencao, dados } = veredito(ensaio, familia);
  return (
    <div className="veredito" aria-live="polite">
      <p className="veredito__resumo">{comDados(resumo, dados)}</p>
      <p className="veredito__atencao">{atencao}</p>
      {outro && (
        <p className="veredito__comparacao">
          <span className="veredito__traco" aria-hidden="true" />
          {comparar(ensaio, outro, familia)}
        </p>
      )}
    </div>
  );
}

function Regua({
  ensaio,
  familia,
  escala,
  prumoDoOutro,
  regraDe,
  destaque,
}: {
  ensaio: Ensaio;
  familia: Familia;
  escala: number;
  prumoDoOutro: number | null;
  regraDe: (c: Citacao) => Regra | undefined;
  destaque: string | null;
}) {
  const total = ensaio.recebimentos.reduce((s, r) => s + r.valor, 0);
  const recebem = new Set(ensaio.recebimentos.map((r) => r.herdeiroId));
  const deFora = familia.pessoas.filter((p) => !recebem.has(p.id));
  const prumo = ultimoMes(ensaio);
  const marcas = Array.from({ length: Math.floor(escala / 12) + 1 }, (_, i) => i * 12);
  const outro = prumoDoOutro !== null && prumoDoOutro !== prumo ? prumoDoOutro : null;

  // Grade a cada 6 meses e a posição dos fios, herdadas por todas as raias.
  const varsDaRegua = {
    "--grade": pct(6 / escala),
    "--prumo": pct(prumo / escala),
    ...(outro !== null && { "--prumo-outro": pct(outro / escala) }),
  } as CSSProperties;

  return (
    <section className={outro !== null ? "regua regua--comparando" : "regua"} aria-labelledby="titulo-regua" style={varsDaRegua}>
      <div className="secao__topo">
        <h2 id="titulo-regua">Quem recebe, quando e quanto custa</h2>
        <p className="secao__nota">Abra um nome para ver bem a bem.</p>
      </div>

      <div className="regua__quadro">
        <div className="raia raia--cabeca" aria-hidden="true">
          <span>Herdeiro</span>
          <span className="tempo">
            {marcas.map((m) => (
              <span key={m} className="tempo__marca" style={{ left: pct(m / escala) }}>
                {m === 0 ? "Hoje" : `${m / 12} ${m === 12 ? "ano" : "anos"}`}
              </span>
            ))}
            <span className={`prumo-rotulo${prumo / escala > 0.6 ? " prumo-rotulo--antes" : ""}`}>
              <svg className="prumo-rotulo__peso" viewBox="0 0 12 18" width="12" height="18" aria-hidden="true">
                <path d="M6 0v4" />
                <path d="M6 4 11 9.5 6 18 1 9.5Z" />
              </svg>
              Todos recebem em até {prumo} meses
            </span>
          </span>
          <span className="num">Recebe e custo estimado</span>
        </div>

        <ul className="raias">
          {ensaio.recebimentos.map((r) => (
            <Raia
              key={r.herdeiroId}
              recebimento={r}
              parte={r.valor / total}
              vinculo={vinculoPorExtenso(
                familia.vinculos.find((v) => v.pessoaId === r.herdeiroId),
                (id) => nomeNaFamilia(familia, id),
              )}
              alertas={ensaio.alertas.filter((a) => a.herdeiroId === r.herdeiroId)}
              escala={escala}
              regraDe={regraDe}
              destacada={destaque === r.herdeiroId}
            />
          ))}
          {deFora.map((p) => (
            <li key={p.id} className="raia raia--fora">
              <span className="raia__quem">
                <span className="raia__nome">{p.nome}</span>
                <span className="raia__vinculo">Não recebe neste cenário</span>
              </span>
              <span className="tempo" aria-hidden="true" />
              <span className="num raia__valor">
                <strong>R$ 0</strong>
              </span>
            </li>
          ))}
        </ul>

        <div className="raia raia--total">
          <span>Total</span>
          <span className="tempo" aria-hidden="true" />
          <span className="num raia__valor">
            <strong>{reais(total)}</strong>
            <span>custo {faixaDeReais(custoTotal(ensaio))}</span>
          </span>
        </div>
      </div>
      {outro !== null && (
        <p className="regua__legenda">
          <span className="regua__legenda-traco" aria-hidden="true" /> No outro cenário, todos recebem em até {outro} meses.
        </p>
      )}
    </section>
  );
}

function Raia({
  recebimento: r,
  parte,
  vinculo,
  alertas,
  escala,
  regraDe,
  destacada,
}: {
  recebimento: Recebimento;
  parte: number;
  vinculo: string;
  alertas: Alerta[];
  escala: number;
  regraDe: (c: Citacao) => Regra | undefined;
  destacada: boolean;
}) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const momentos = agruparPorPrazo(r.parcelas);
  const estadoDo = (m: Momento): Estado => alertas.find((x) => m.regras.some((c) => mesma(c, x.regra)))?.gravidade ?? "ok";
  const situacao = pior(alertas);
  const Icone = ICONE[situacao];

  return (
    <li className={`raia raia--${situacao}${aberta ? " raia--aberta" : ""}${destacada ? " raia--destacada" : ""}`}>
      <span className="raia__quem">
        <button type="button" className="raia__nome" aria-expanded={aberta} aria-controls={id} onClick={() => setAberta(!aberta)}>
          {r.nome}
        </button>
        <span className="raia__vinculo">{vinculo}</span>
        {alertas.length > 0 ? (
          <a className={`estado estado--${situacao}`} href={`#${idDaPendencia(alertas[0]!)}`}>
            <Icone />
            {SITUACAO[situacao]}
            <span className="estado__regra">, regra {alertas.map((a) => a.regra.id).join(" e ")}</span>
          </a>
        ) : (
          <span className={`estado estado--${situacao}`}>
            <Icone />
            {SITUACAO[situacao]}
          </span>
        )}
      </span>

      <span className="tempo">
        {momentos.map((m, i) => {
          const ini = m.prazoMeses.min / escala;
          const fim = m.prazoMeses.max / escala;
          return (
            <span
              key={i}
              className={`faixa faixa--${estadoDo(m)}`}
              style={{ left: pct(ini), width: `max(6px, ${pct(fim - ini)})` }}
            >
              <span className={`faixa__rotulo${fim > 0.62 ? " faixa__rotulo--antes" : ""}`}>{faixaDeMeses(m.prazoMeses)}</span>
            </span>
          );
        })}
      </span>

      <span className="num raia__valor">
        <strong>{reais(r.valor)}</strong>
        <span>{Math.round(parte * 100)}% do total</span>
        <span>custo {faixaDeReais(r.custo)}</span>
      </span>

      <div id={id} hidden={!aberta} className="raia__detalhe">
        {r.documentosFaltando.length > 0 && (
          <p className="falta">
            <IconeDocumento /> Falta: {r.documentosFaltando.join("; ")}
          </p>
        )}
        <div className="rolavel">
          <table className="tabela">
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
                <th scope="col">Regras</th>
              </tr>
            </thead>
            <tbody>
              {r.parcelas.map((p) => (
                <tr key={p.bemId}>
                  <th scope="row">
                    {p.descricao} <span className="pais">País {p.pais}</span>
                  </th>
                  <td className="num">{(p.fracao * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</td>
                  <td className="num">{reais(p.valor)}</td>
                  <td>{faixaDeMeses(p.prazoMeses)}</td>
                  <td className="num">{faixaDeReais(p.custo)}</td>
                  <td>
                    {p.regras.map((c, i) => (
                      <Fragment key={`${c.id}@${c.versao}`}>
                        {i > 0 && ", "}
                        <abbr className="regra-id" title={regraDe(c)?.titulo}>
                          {c.id}
                        </abbr>
                      </Fragment>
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

const idDaPendencia = (a: Alerta) => `pendencia-${a.tipo}-${a.herdeiroId}`;

function Pendencias({
  ensaio,
  familia,
  regraDe,
  aoDestacar,
}: {
  ensaio: Ensaio;
  familia: Familia;
  regraDe: (c: Citacao) => Regra | undefined;
  aoDestacar: (herdeiroId: string | null) => void;
}) {
  const docsDe = (id: string) => ensaio.recebimentos.find((r) => r.herdeiroId === id)?.documentosFaltando ?? [];
  const n = ensaio.alertas.length;
  return (
    <section className="pendencias" aria-labelledby="titulo-pendencias">
      <div className="secao__topo">
        <h2 id="titulo-pendencias">Pendências</h2>
        <p className="secao__nota">{n === 0 ? "Nenhuma" : `${n} ${n === 1 ? "item" : "itens"}, em ordem de impacto`}</p>
      </div>
      {n === 0 ? (
        <p className="vazio">
          <IconeOk /> Pelas regras vigentes, ninguém fica esperando além do prazo normal.
        </p>
      ) : (
        <ol className="pendencias__lista">
          {[...ensaio.alertas]
            .sort((a, b) => (a.gravidade === b.gravidade ? 0 : a.gravidade === "alta" ? -1 : 1))
            .map((a) => (
              <Pendencia
                key={`${a.tipo}-${a.herdeiroId}`}
                alerta={a}
                nome={nomeNaFamilia(familia, a.herdeiroId)}
                regra={regraDe(a.regra)}
                documentos={a.gravidade === "alta" ? docsDe(a.herdeiroId) : []}
                aoDestacar={aoDestacar}
              />
            ))}
        </ol>
      )}
    </section>
  );
}

function Pendencia({
  alerta,
  nome,
  regra,
  documentos,
  aoDestacar,
}: {
  alerta: Alerta;
  nome: string;
  regra: Regra | undefined;
  documentos: string[];
  aoDestacar: (herdeiroId: string | null) => void;
}) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  const Icone = ICONE[alerta.gravidade];
  return (
    <li
      id={idDaPendencia(alerta)}
      className={`pendencia pendencia--${alerta.gravidade}`}
      onMouseEnter={() => aoDestacar(alerta.herdeiroId)}
      onMouseLeave={() => aoDestacar(null)}
      onFocus={() => aoDestacar(alerta.herdeiroId)}
      onBlur={() => aoDestacar(null)}
    >
      <span className={`estado estado--${alerta.gravidade}`}>
        <Icone />
        {SITUACAO[alerta.gravidade]}
      </span>
      <div className="pendencia__corpo">
        <h3>
          {nome}: {regra?.titulo ?? alerta.regra.id}
        </h3>
        <p>{alerta.explicacao}</p>
        {documentos.length > 0 && (
          <p className="falta">
            <IconeDocumento /> Falta: {documentos.join("; ")}
          </p>
        )}
        {regra && (
          <blockquote id={id} hidden={!aberta} className="citacao">
            <p className="citacao__fonte">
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
        )}
      </div>
      <button type="button" className="botao-texto" aria-expanded={aberta} aria-controls={id} onClick={() => setAberta(!aberta)}>
        {aberta ? "Fechar regra" : `Ler regra ${alerta.regra.id}`}
      </button>
    </li>
  );
}
