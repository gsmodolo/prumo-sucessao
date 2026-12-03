// O ensaio "e se fosse hoje?" na tela do assessor, em quatro partes:
// os dois cenários lado a lado, a resposta em uma frase, a régua do tempo (uma raia por herdeiro, com o fio de prumo
// no mês em que o último termina de receber) e as pendências, cada uma citando a regra.
// Os textos de explicação vêm do motor; aqui só se arruma, se desenha e se escreve faixa.
import { type CSSProperties, Fragment, type JSX, type ReactNode, useId, useMemo, useState } from "react";
import type { Alerta, Checagem, Checagens, Citacao, Ensaio, Familia, Recebimento, Regra } from "../dominio";
import { IconeAtencao, IconeOk, IconeRisco, IconeSeta } from "./Icones";
import {
  agruparPorPrazo,
  comparar,
  dataPorExtenso,
  custoTotal,
  faixaDeMeses,
  faixaDeReais,
  type Momento,
  nomeNaFamilia,
  prazoPorExtenso,
  primeiroNome,
  reais,
  inicioDoPrazoFinal,
  rotuloDoPrumo,
  lugarDosRotulos,
  ultimoMes,
  veredito,
  vinculoPorExtenso,
} from "./formato";

export type Modo = Ensaio["modo"];
type Resultado = { ok: true; ensaio: Ensaio; checagens: Checagens } | { ok: false; motivo: string };
type Estado = "ok" | Alerta["gravidade"];

const mesma = (a: Citacao, b: Citacao) => a.id === b.id && a.versao === b.versao;
const ICONE: Record<Estado, () => JSX.Element> = { ok: IconeOk, alta: IconeAtencao, media: IconeRisco };
const SITUACAO: Record<Estado, string> = { ok: "No prazo", alta: "Atrasa", media: "Em risco" };
const pior = (alertas: Alerta[]): Estado =>
  alertas.some((a) => a.gravidade === "alta") ? "alta" : alertas.some((a) => a.gravidade === "media") ? "media" : "ok";
const pct = (x: number) => `${(x * 100).toFixed(3)}%`;

interface Props {
  resultados: Record<Modo, Resultado>;
  modo: Modo;
  aoTrocarModo: (m: Modo) => void;
  familia: Familia;
  /** null: a família ainda não tem plano, e só o cenário sem plano se escolhe. */
  planoVersao: number | null;
  regras: readonly Regra[];
}

export function EnsaioDaFamilia({ resultados, modo, aoTrocarModo, familia, planoVersao, regras, data }: Props & { data: string }) {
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
          <MorteSimultanea checagens={resultado.checagens} familia={familia} regraDe={regraDe} aoDestacar={setDestaque} />
          <Laudo ensaio={resultado.ensaio} data={data} planoVersao={planoVersao} regraDe={regraDe} />
        </>
      ) : (
        <div className="erro" role="alert">
          <p>
            <strong>Não deu para simular.</strong> {resultado.motivo}
          </p>
          <p>Confira bens, percentuais e vínculos na aba Família.</p>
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
  planoVersao: number | null;
  pais: string;
}) {
  const nome = useId();
  const opcoes: { id: Modo; titulo: string; detalhe: string }[] = [
    { id: "com-plano", titulo: "Com o plano", detalhe: planoVersao === null ? "Nenhum ainda" : `Versão ${planoVersao}` },
    { id: "sem-plano", titulo: "Sem plano", detalhe: `Regra do país ${pais}` },
  ];
  return (
    <fieldset className="cenarios">
      <legend className="so-leitor">Cenário</legend>
      {opcoes.map((o) => {
        const r = resultados[o.id];
        const semPlanoAinda = o.id === "com-plano" && planoVersao === null;
        return (
          <label key={o.id} className={semPlanoAinda ? "cenario cenario--vazio" : "cenario"}>
            <input
              type="radio"
              name={nome}
              value={o.id}
              checked={modo === o.id}
              disabled={semPlanoAinda}
              onChange={() => aoTrocar(o.id)}
            />
            <span className="cenario__titulo">{o.titulo}</span>
            <span className="cenario__detalhe">{o.detalhe}</span>
            <span className="cenario__numeros">
              {semPlanoAinda ? (
                "Monte o plano na aba Plano."
              ) : r.ok ? (
                <>
                  {inicioDoPrazoFinal(r.ensaio)} <b>{prazoPorExtenso(ultimoMes(r.ensaio))}</b>
                  <br />
                  Custo de <b>{faixaDeReais(custoTotal(r.ensaio))}</b>
                </>
              ) : (
                "Não deu para simular"
              )}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** Põe em seminegrito, na ordem, cada número que aparece no texto: leitura rápida, como num relatório. */
export function comDados(texto: string, dados: readonly string[]): ReactNode[] {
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
    <div className="veredito" aria-live="polite" aria-atomic="true">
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
        <h2 id="titulo-regua">Quem recebe</h2>
        <p className="secao__nota">O custo soma imposto de transmissão e custas. Toque num nome para ver o detalhe.</p>
      </div>

      <div className="regua__quadro">
        <div className="raia raia--cabeca" aria-hidden="true">
          <span>Herdeiro</span>
          <span className="tempo">
            {marcas.map((m) => (
              <span
                key={m}
                className={m === escala ? "tempo__marca tempo__marca--fim" : "tempo__marca"}
                style={m === escala ? { right: 0 } : { left: pct(m / escala) }}
              >
                {m === 0 ? "Hoje" : `${m / 12} ${m === 12 ? "ano" : "anos"}`}
              </span>
            ))}
            <span className={`prumo-rotulo${prumo / escala > 0.45 ? " prumo-rotulo--antes" : ""}`}>
              <svg className="prumo-rotulo__peso" viewBox="0 0 12 18" width="12" height="18" aria-hidden="true">
                <path d="M6 0v4" />
                <path d="M6 4 11 9.5 6 18 1 9.5Z" />
              </svg>
              {rotuloDoPrumo(ensaio)} {prazoPorExtenso(prumo)}
            </span>
          </span>
          <span className="num">Recebe</span>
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
                familia.pessoas.find((p) => p.id === r.herdeiroId)?.genero,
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
                <span className="raia__vinculo">Não recebe</span>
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
          <span className="regua__legenda-traco" aria-hidden="true" /> No outro cenário, todos recebem em até {prazoPorExtenso(outro)}.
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
  // Com mais de uma faixa na raia, o rótulo diz de qual bem é cada uma (se for um só).
  const qualDe = (m: Momento) => (momentos.length > 1 && m.descricoes.length === 1 ? `${m.descricoes[0]}, ` : "");
  const lugares = lugarDosRotulos(
    momentos.map((m) => ({ ini: m.prazoMeses.min / escala, fim: m.prazoMeses.max / escala, texto: qualDe(m) + faixaDeMeses(m.prazoMeses) })),
  );
  const estadoDo = (m: Momento): Estado => alertas.find((x) => m.regras.some((c) => mesma(c, x.regra)))?.gravidade ?? "ok";
  const situacao = pior(alertas);
  const Icone = ICONE[situacao];

  return (
    <li className={`raia raia--${situacao}${aberta ? " raia--aberta" : ""}${destacada ? " raia--destacada" : ""}`}>
      <span className="raia__quem">
        <button
          type="button"
          className="raia__nome"
          aria-expanded={aberta}
          aria-controls={id}
          aria-label={`${r.nome}, ${aberta ? "fechar" : "ver"} o que recebe de cada bem`}
          onClick={() => setAberta(!aberta)}
        >
          <IconeSeta />
          {r.nome}
        </button>
        <span className="raia__vinculo">{vinculo}</span>
        {alertas.length > 0 ? (
          <a className={`estado estado--${situacao}`} href={`#${idDaPendencia(alertas[0]!)}`}>
            <Icone />
            {SITUACAO[situacao]}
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
          const qual = qualDe(m);
          const lugar = lugares[i]!;
          return (
            <span
              key={i}
              className={`faixa faixa--${estadoDo(m)}`}
              style={{ left: pct(ini), width: `max(8px, ${pct(fim - ini)})` }}
              title={`${m.descricoes.join(", ")}: ${faixaDeMeses(m.prazoMeses)}`}
            >
              <span className={`faixa__rotulo${lugar.antes ? " faixa__rotulo--antes" : ""}${lugar.abaixo ? " faixa__rotulo--abaixo" : ""}`}>
                {qual && <span className="faixa__qual">{qual}</span>}
                {faixaDeMeses(m.prazoMeses)}
              </span>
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
        {r.documentosFaltando.length > 0 && <Falta documentos={r.documentosFaltando} />}
        <div className="rolavel" tabIndex={0} role="region" aria-label={`Parcelas de ${r.nome}`}>
          <table className="tabela">
            <caption className="so-leitor">O que {r.nome} recebe de cada bem</caption>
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
                    {p.descricao}
                    <span className="tabela__nota">País {p.pais}</span>
                  </th>
                  <td className="num">{(p.fracao * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</td>
                  <td className="num">{reais(p.valor)}</td>
                  <td>{faixaDeMeses(p.prazoMeses)}</td>
                  <td className="num">{faixaDeReais(p.custo)}</td>
                  <td>
                    {p.regras.map((c, i) => (
                      <Fragment key={`${c.id}@${c.versao}`}>
                        {i > 0 && ", "}
                        <span className="regra-id">{c.id}</span>
                      </Fragment>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="legenda-regras">
          {regrasDasParcelas(r).map((c) => (
            <li key={`${c.id}@${c.versao}`}>
              <span className="regra-id">{c.id}</span> {regraDe(c)?.titulo ?? "texto da regra indisponível"}
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

/** "Falta a escritura pública de união estável": o documento dito numa frase, sem rótulo com dois-pontos. */
function Falta({ documentos }: { documentos: string[] }) {
  const lista = juntarDocs(documentos.map((d) => d.replace(/^./, (c) => c.toLowerCase())));
  return (
    <p className="falta">
      <b>{documentos.length === 1 ? "Falta" : "Faltam"}</b> {lista}.
    </p>
  );
}
const juntarDocs = (docs: string[]) => (docs.length > 1 ? `${docs.slice(0, -1).join(", ")} e ${docs.at(-1)}` : (docs[0] ?? ""));

const regrasDasParcelas = (r: Recebimento): Citacao[] =>
  r.parcelas
    .flatMap((p) => p.regras)
    .filter((c, i, todas) => todas.findIndex((x) => mesma(x, c)) === i)
    .sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));

/** Um alerta do ensaio de hoje ou uma checagem "e se" que quebrou: a tela mostra os dois do mesmo jeito. */
type Item = Pick<Alerta, "gravidade" | "herdeiroId" | "regra" | "explicacao"> & { tipo: string };

const idDaPendencia = (a: Item) => `pendencia-${a.tipo}-${a.herdeiroId}`;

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
        {n > 1 && <p className="secao__nota">As que atrasam vêm primeiro</p>}
      </div>
      {n === 0 ? (
        <p className="vazio">
          <IconeOk /> Nenhuma pendência. Todos recebem no prazo.
        </p>
      ) : (
        <ol className="pendencias__lista">
          {[...ensaio.alertas]
            .sort((a, b) => (a.gravidade === b.gravidade ? 0 : a.gravidade === "alta" ? -1 : 1))
            .map((a) => (
              <Pendencia
                key={`${a.tipo}-${a.herdeiroId}`}
                alerta={a}
                nome={primeiroNome(nomeNaFamilia(familia, a.herdeiroId))}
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
  alerta: Item;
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
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) aoDestacar(null);
      }}
    >
      <span className={`estado estado--${alerta.gravidade}`}>
        <Icone />
        {SITUACAO[alerta.gravidade]}
      </span>
      <div className="pendencia__corpo">
        <h3>{nome}</h3>
        <p>{alerta.explicacao}</p>
        {documentos.length > 0 && <Falta documentos={documentos} />}
        {regra && (
          <blockquote id={id} hidden={!aberta} className="citacao">
            <p className="citacao__fonte">
              Regra {regra.id}, {regra.titulo.replace(/^./, (c) => c.toLowerCase())}. Versão {regra.versao}, país {regra.pais}
              {regra.ficticia ? ", FICTÍCIA" : ""}.
            </p>
            <p>{regra.texto}</p>
            {regra.inspiracao && <p className="citacao__origem">De onde vem: {regra.inspiracao}</p>}
            {regra.fonte && (
              <p>
                Fonte:{" "}
                <a href={regra.fonte.link} target="_blank" rel="noopener noreferrer">
                  {regra.fonte.artigo}
                  <span className="so-leitor"> (abre em outra aba)</span>
                </a>
              </p>
            )}
          </blockquote>
        )}
      </div>
      <button
        type="button"
        className="botao-regra"
        aria-expanded={aberta}
        aria-controls={id}
        aria-label={`${aberta ? "Fechar" : "Ver"} a regra ${alerta.regra.id}, sobre ${nome}`}
        onClick={() => setAberta(!aberta)}
      >
        <span className="botao-regra__sinal" aria-hidden="true">
          §
        </span>
        {aberta ? "Fechar regra" : `Ver regra ${alerta.regra.id}`}
      </button>
    </li>
  );
}

/**
 * As checagens "e se": o motor refaz o ensaio em cada futuro em que o titular morre no mesmo evento que outra
 * pessoa da família. Só o que quebra aparece, como pendência citando a regra; se nada quebra, uma linha diz quantos
 * futuros foram conferidos.
 */
function MorteSimultanea({
  checagens: { futuros, quebradas },
  familia,
  regraDe,
  aoDestacar,
}: {
  checagens: Checagens;
  familia: Familia;
  regraDe: (c: Citacao) => Regra | undefined;
  aoDestacar: (herdeiroId: string | null) => void;
}) {
  if (futuros === 0) return null;
  const quebram = new Set(quebradas.flatMap((q: Checagem) => q.morremJunto)).size;
  const titular = primeiroNome(familia.titular.nome);
  return (
    <section className="pendencias" aria-labelledby="titulo-e-se">
      <div className="secao__topo">
        <h2 id="titulo-e-se">Se alguém faltar junto com {titular}</h2>
        <p className="secao__nota">
          {quebram === 0
            ? `${futuros} ${futuros === 1 ? "caso conferido" : "casos conferidos"}`
            : `${quebram} de ${futuros} casos com pendência`}
        </p>
      </div>
      {quebradas.length === 0 ? (
        <p className="vazio">
          <IconeOk />
          <span className="vazio__texto">Nenhum atraso novo, com qualquer pessoa da família faltando junto.</span>
        </p>
      ) : (
        <ol className="pendencias__lista">
          {quebradas.map((q) => (
            <Pendencia
              key={`${q.tipo}-${q.herdeiroId}`}
              alerta={{ ...q, tipo: `e-se-${q.tipo}` }}
              nome={comQuemFalta(primeiroNome(nomeNaFamilia(familia, q.herdeiroId)), q.morremJunto.map((id) => primeiroNome(nomeNaFamilia(familia, id))))}
              regra={regraDe(q.regra)}
              documentos={[]}
              aoDestacar={aoDestacar}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

/** A explicação cita o primeiro caso; com mais de um, o título diz todos: "Sofia, se Bruno ou Ana faltar junto". */
const comQuemFalta = (nome: string, mortos: string[]) =>
  mortos.length > 1 ? `${nome}, se ${mortos.slice(0, -1).join(", ")} ou ${mortos.at(-1)} faltar junto` : nome;

/** O rodapé de laudo: com que data, plano e regras este ensaio foi calculado. É o que a auditoria pede. */
function Laudo({
  ensaio,
  data,
  planoVersao,
  regraDe,
}: {
  ensaio: Ensaio;
  data: string;
  planoVersao: number | null;
  regraDe: (c: Citacao) => Regra | undefined;
}) {
  const citadas = ensaio.recebimentos
    .flatMap(regrasDasParcelas)
    .concat(ensaio.alertas.map((a) => a.regra))
    .filter((c, i, todas) => todas.findIndex((x) => mesma(x, c)) === i)
    .sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));
  const ficticias = citadas.every((c) => regraDe(c)?.ficticia !== false);
  const versoes = new Set(citadas.map((c) => c.versao));
  const umaVersao = versoes.size === 1;
  const ids = citadas.map((c) => (umaVersao ? c.id : `${c.id} (versão ${c.versao})`));
  const lista = ids.length > 1 ? `${ids.slice(0, -1).join(", ")} e ${ids.at(-1)}` : (ids[0] ?? "");
  const notas = [umaVersao ? `versão ${[...versoes][0]}` : "", ficticias ? "FICTÍCIAS" : ""].filter(Boolean).join(", ");
  return (
    <p className="laudo">
      Simulação de {dataPorExtenso(data)}, {ensaio.modo === "com-plano" ? `plano versão ${planoVersao}` : "sem plano"},{" "}
      {citadas.length === 1 ? "regra" : "regras"} {lista}
      {notas && ` (${notas})`}.
    </p>
  );
}
