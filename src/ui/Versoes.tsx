// Versões do plano: ajustar (nasce uma versão nova), comparar a anterior com a atual lado a lado
// e ler a explicação da Lina. A tela não decide nada: chama `versionar`, `ensaiar` e `explicarDiferenca`.
import { type FormEvent, useId, useMemo, useState } from "react";
import {
  type Alerta,
  type Ensaio,
  EnsaioImpossivel,
  type Historico,
  type Mudanca,
  type Regra,
  type VersaoDoPlano,
  ensaiar,
  explicarDiferenca,
} from "../dominio";
import { POSSIVEIS_PESSOAS_DE_CONFIANCA, pessoaDeFora } from "../dados";
import { IconeAtencao, IconeOk, IconeRisco } from "./Icones";
import { custoTotal, dataPorExtenso, faixaDeMeses, faixaDeReais, idadeEm, juntar, nomeNaFamilia, prazoDaUltimaParte, prazoPorExtenso, primeiroNome, ultimoMes } from "./formato";
import "./versoes.css";

type Ensaiada = { versao: VersaoDoPlano; ensaio: Ensaio | null; motivo: string };

function ensaiarVersao(versao: VersaoDoPlano, regras: readonly Regra[], data: string): Ensaiada {
  try {
    return { versao, ensaio: ensaiar(versao.familia, versao.plano, regras, data), motivo: "" };
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return { versao, ensaio: null, motivo: erro.message };
    throw erro;
  }
}

interface Props {
  historico: Historico;
  regras: readonly Regra[];
  data: string;
  /** Tenta gravar a correção; devolve os motivos da recusa, ou nada quando a versão nasceu. */
  aoVersionar: (mudancas: Mudanca[]) => string[];
  aoReiniciar: () => void;
}

export function Versoes({ historico, regras, data, aoVersionar, aoReiniciar }: Props) {
  const ensaiadas = useMemo(() => historico.map((v) => ensaiarVersao(v, regras, data)), [historico, regras, data]);
  const atual = ensaiadas.at(-1)!;
  const anterior = ensaiadas.length > 1 ? ensaiadas.at(-2)! : null;
  const [corrigindo, setCorrigindo] = useState(false);
  const mostrarCorrecao = anterior === null || corrigindo;

  return (
    <div className="versoes">
      {anterior && <Comparacao antes={anterior} depois={atual} />}

      {mostrarCorrecao ? (
        <Correcao
          atual={atual}
          data={data}
          aoGravar={(mudancas) => {
            const motivos = aoVersionar(mudancas);
            if (motivos.length === 0) setCorrigindo(false);
            return motivos;
          }}
          aoCancelar={anterior ? () => setCorrigindo(false) : undefined}
        />
      ) : (
        <p className="versoes__acoes">
          <button type="button" className="botao" onClick={() => setCorrigindo(true)}>
            Ajustar o plano
          </button>
        </p>
      )}

      <Registro historico={historico} aoReiniciar={aoReiniciar} />
    </div>
  );
}

/* ---------- v(n−1) × v(n) ---------- */

function Comparacao({ antes, depois }: { antes: Ensaiada; depois: Ensaiada }) {
  if (!antes.ensaio || !depois.ensaio) {
    return <p className="erro">Não deu para simular uma das versões. {antes.motivo || depois.motivo}</p>;
  }
  const lina = explicarDiferenca(antes.ensaio, depois.ensaio, depois.versao.mudancas);
  const familia = depois.versao.familia;
  const nomes = [...new Set([...antes.ensaio.recebimentos, ...depois.ensaio.recebimentos].map((r) => r.herdeiroId))];
  const de = (e: Ensaio, id: string) => e.recebimentos.find((r) => r.herdeiroId === id);

  return (
    <>
      <section className="lado-a-lado" aria-labelledby="titulo-comparacao">
        <h2 id="titulo-comparacao" className="so-leitor">
          O que mudou da versão {antes.versao.versao} para a versão {depois.versao.versao}
        </h2>
        <p className="lado-a-lado__resposta">{inseparavel(lina.resumo)}</p>
        {depois.versao.mudancas.some((m) => m.tipo === "pessoas-de-confianca") && (
          <p className="lado-a-lado__confianca">
            {depois.versao.mudancas.flatMap((m) => (m.tipo === "pessoas-de-confianca" ? [`${descrever(m, depois.versao, antes.versao)}.`] : [])).join(" ")}
          </p>
        )}
        <div className="lado-a-lado__colunas">
          <Coluna e={antes} papel="antes" />
          <div className="fio" aria-hidden="true">
            <span className="fio__peso" />
          </div>
          <Coluna e={depois} papel="depois" />
        </div>
      </section>

      <section className="secao-versoes" aria-labelledby="titulo-por-herdeiro">
        <div className="secao__topo">
          <h2 id="titulo-por-herdeiro">Por herdeiro</h2>
          <p className="secao__nota">Quando chega a última parte, e quanto custa</p>
        </div>
        <div className="rolagem" role="region" aria-label="Tabela por herdeiro, com rolagem lateral" tabIndex={0}>
          <table className="tabela tabela--versoes">
            <thead>
              <tr>
                <th scope="col">Herdeiro</th>
                <th scope="col" className="num">
                  Prazo v{antes.versao.versao}
                </th>
                <th scope="col" className="num">
                  Prazo v{depois.versao.versao}
                </th>
                <th scope="col" className="num">
                  Custo v{antes.versao.versao}
                </th>
                <th scope="col" className="num">
                  Custo v{depois.versao.versao}
                </th>
              </tr>
            </thead>
            <tbody>
              {nomes.map((id) => {
                const a = de(antes.ensaio!, id);
                const d = de(depois.ensaio!, id);
                const [pa, pd] = [a && prazoDaUltimaParte(a), d && prazoDaUltimaParte(d)];
                const mudouPrazo = pa?.min !== pd?.min || pa?.max !== pd?.max;
                const mudouCusto = a?.custo.max !== d?.custo.max;
                return (
                  <tr key={id}>
                    <th scope="row">{nomeNaFamilia(familia, id)}</th>
                    <td className="num">{a ? faixaDeMeses(prazoDaUltimaParte(a)) : "Não recebe"}</td>
                    <td className={`num${mudouPrazo ? " mudou" : ""}`}>{d ? faixaDeMeses(prazoDaUltimaParte(d)) : "Não recebe"}</td>
                    <td className="num">{a ? faixaDeReais(a.custo) : "Não recebe"}</td>
                    <td className={`num${mudouCusto ? " mudou" : ""}`}>{d ? faixaDeReais(d.custo) : "Não recebe"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="secao-versoes lina" aria-labelledby="titulo-lina">
        <div className="secao__topo">
          <h2 id="titulo-lina">O que muda para cada um</h2>
        </div>
        {lina.pontos.length === 0 ? (
          <p className="vazio">Ninguém da família é afetado.</p>
        ) : (
          <ul className="lina__pontos">
            {lina.pontos.map((p) => (
              <li key={`${p.herdeiroId}-${p.regra ?? "valor"}-${p.texto}`}>
                {inseparavel(p.texto)}
                {p.regra && <span className="regra-id lina__regra">§ {p.regra}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** "R$" e o número nunca se separam na quebra de linha. */
const inseparavel = (t: string) => t.replace(/R\$ /g, "R$\u00a0");

const ICONE = { alta: IconeAtencao, media: IconeRisco };
const PALAVRA = { alta: "Atrasa", media: "Em risco" };

function Coluna({ e, papel }: { e: Ensaiada; papel: "antes" | "depois" }) {
  const { versao, ensaio } = e;
  const familia = versao.familia;
  return (
    <div className={`coluna coluna--${papel}`}>
      <h3 className="coluna__titulo">
        Versão {versao.versao}
        <span className="coluna__data">
          {papel === "antes" ? "anterior" : "atual"}, de {dataPorExtenso(versao.data)}
        </span>
      </h3>
      {!ensaio ? (
        <p className="erro">{e.motivo}</p>
      ) : (
        <>
          <dl className="coluna__numeros">
            <div>
              <dt>Todos recebem em</dt>
              <dd>até {prazoPorExtenso(ultimoMes(ensaio))}</dd>
            </div>
            <div>
              <dt>Custo</dt>
              <dd>{faixaDeReais(custoTotal(ensaio))}</dd>
            </div>
          </dl>
          {ensaio.alertas.length === 0 ? (
            <p className="estado estado--ok coluna__limpa">
              <IconeOk /> Sem pendências
            </p>
          ) : (
            <ul className="coluna__pendencias">
              {ordenar(ensaio.alertas).map((a) => {
                const Icone = ICONE[a.gravidade];
                return (
                  <li key={`${a.tipo}-${a.herdeiroId}`}>
                    <span className={`estado estado--${a.gravidade}`}>
                      <Icone />
                      {PALAVRA[a.gravidade]}
                    </span>
                    <span>
                      {primeiroNome(nomeNaFamilia(familia, a.herdeiroId))} <span className="regra-id">§ {a.regra.id}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

const ordenar = (alertas: readonly Alerta[]) =>
  [...alertas].sort((a, b) => (a.gravidade === b.gravidade ? 0 : a.gravidade === "alta" ? -1 : 1));

/* ---------- a correção ---------- */

function Correcao({
  atual,
  data,
  aoGravar,
  aoCancelar,
}: {
  atual: Ensaiada;
  data: string;
  aoGravar: (mudancas: Mudanca[]) => string[];
  aoCancelar?: () => void;
}) {
  const { familia, plano } = atual.versao;
  const alertas = atual.ensaio ? ordenar(atual.ensaio.alertas) : [];
  const base = useId();
  const nome = (id: string) => nomeNaFamilia(familia, id);

  const inicial = Object.fromEntries(familia.pessoas.map((p) => [p.id, String(plano.beneficiarios.find((b) => b.pessoaId === p.id)?.percentual ?? "")]));
  const [percentuais, setPercentuais] = useState<Record<string, string>>(inicial);
  const [representantes, setRepresentantes] = useState<Record<string, string>>({});
  const [tutor, setTutor] = useState("");
  const [escrituras, setEscrituras] = useState<Record<string, boolean>>({});
  const [instrucoes, setInstrucoes] = useState(plano.instrucoes.join("\n"));
  const [motivos, setMotivos] = useState<string[]>([]);
  const confiancaAtual = plano.pessoasDeConfianca ?? [];
  const [confianca, setConfianca] = useState<string[]>(confiancaAtual);
  const [trocando, setTrocando] = useState<number | null>(null);

  const numero = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(",", ".")));
  const soma = familia.pessoas.reduce((s, p) => s + numero(percentuais[p.id] ?? ""), 0);
  const adultos = familia.pessoas.filter((p) => idadeEm(p.nascimento, data) >= 18 && !plano.tutores.includes(p.id));
  const somaCerta = Math.abs(soma - 100) < 1e-6;

  const gravar = (e: FormEvent) => {
    e.preventDefault();
    const mudancas: Mudanca[] = [];
    const beneficiarios = familia.pessoas
      .filter((p) => (percentuais[p.id] ?? "").trim() !== "")
      .map((p) => ({ pessoaId: p.id, percentual: numero(percentuais[p.id]!) }));
    if (JSON.stringify(percentuais) !== JSON.stringify(inicial)) mudancas.push({ tipo: "percentuais", beneficiarios });
    for (const a of alertas) {
      if (a.tipo === "representante-local-ausente" && (representantes[a.herdeiroId] ?? "").trim() !== "") {
        const pais = familia.pessoas.find((p) => p.id === a.herdeiroId)?.residencia ?? "";
        mudancas.push({ tipo: "representante", herdeiroId: a.herdeiroId, pais, nome: representantes[a.herdeiroId]! });
      }
      if (a.tipo === "uniao-sem-escritura" && escrituras[a.herdeiroId]) mudancas.push({ tipo: "escritura-da-uniao", pessoaId: a.herdeiroId });
    }
    if (JSON.stringify(confianca) !== JSON.stringify(confiancaAtual)) mudancas.push({ tipo: "pessoas-de-confianca", pessoas: confianca });
    if (tutor) mudancas.push({ tipo: "tutores", tutores: [...plano.tutores, tutor] });
    if (instrucoes !== plano.instrucoes.join("\n")) mudancas.push({ tipo: "instrucoes", instrucoes: instrucoes.split("\n") });
    setMotivos(aoGravar(mudancas));
  };

  // Um seletor só, no primeiro alerta de tutor: com dois menores, o mesmo tutor vale para os dois.
  const primeiroDeTutor = alertas.find((a) => a.tipo === "tutor-ausente" || a.tipo === "tutor-reserva-ausente");

  return (
    <section className="secao-versoes correcao" aria-labelledby="titulo-correcao">
      <div className="secao__topo">
        <h2 id="titulo-correcao">Ajustar o plano</h2>
        <p className="secao__nota">A versão {atual.versao.versao} continua guardada.</p>
      </div>

      <form onSubmit={gravar} noValidate>
        {alertas.length > 0 && (
          <fieldset className="correcao__grupo">
            <legend>O que falta resolver</legend>
            <ol className="correcao__lista">
              {alertas.map((a) => {
                const Icone = ICONE[a.gravidade];
                const id = `${base}-${a.tipo}-${a.herdeiroId}`;
                return (
                  <li key={id} className="correcao__item">
                    <span className={`estado estado--${a.gravidade}`}>
                      <Icone />
                      {PALAVRA[a.gravidade]}
                    </span>
                    <div className="correcao__corpo">
                      <p className="correcao__quem">
                        {primeiroNome(nome(a.herdeiroId))} <span className="regra-id">§ {a.regra.id}</span>
                      </p>
                      <p className="correcao__porque">{a.explicacao}</p>
                      {a.tipo === "representante-local-ausente" && (
                        <div className="campo">
                          <label htmlFor={id}>Representante local</label>
                          <input
                            id={id}
                            type="text"
                            autoComplete="off"
                            placeholder="Nome do escritório ou da pessoa"
                            value={representantes[a.herdeiroId] ?? ""}
                            onChange={(e) => setRepresentantes({ ...representantes, [a.herdeiroId]: e.target.value })}
                          />
                        </div>
                      )}
                      {a.tipo === "uniao-sem-escritura" && (
                        <label className="marcar" htmlFor={id}>
                          <input
                            id={id}
                            type="checkbox"
                            checked={escrituras[a.herdeiroId] ?? false}
                            onChange={(e) => setEscrituras({ ...escrituras, [a.herdeiroId]: e.target.checked })}
                          />
                          <span>A escritura pública da união foi registrada</span>
                        </label>
                      )}
                      {a === primeiroDeTutor && (
                        <div className="campo">
                          <label htmlFor={id}>{a.tipo === "tutor-ausente" ? "Tutor" : `Tutor reserva, depois de ${juntar(plano.tutores.map((t) => primeiroNome(nome(t))))}`}</label>
                          <select id={id} value={tutor} onChange={(e) => setTutor(e.target.value)}>
                            <option value="">Escolha um adulto da família</option>
                            {adultos.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nome}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </fieldset>
        )}

        <fieldset className="correcao__grupo">
          <legend>Divisão da herança</legend>
          <p className="correcao__ajuda">Fora os bens que vão direto para alguém.</p>
          <div className="percentuais">
            {familia.pessoas.map((p) => (
              <div key={p.id} className="campo campo--pct">
                <label htmlFor={`${base}-pct-${p.id}`}>{p.nome}</label>
                <span className="campo__unidade">
                  <input
                    id={`${base}-pct-${p.id}`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={percentuais[p.id] ?? ""}
                    onChange={(e) => setPercentuais({ ...percentuais, [p.id]: e.target.value })}
                  />
                  <span aria-hidden="true">%</span>
                </span>
              </div>
            ))}
          </div>
          <p className={`percentuais__soma${somaCerta ? "" : " percentuais__soma--errada"}`} aria-live="polite">
            {somaCerta ? <IconeOk /> : <IconeAtencao />}{" "}
            {Number.isFinite(soma) ? `A soma dá ${soma.toLocaleString("pt-BR")}%` : "A soma não fecha"}
            {somaCerta ? "." : ". Precisa dar 100%."}
          </p>
        </fieldset>

        {confiancaAtual.length > 0 && (
          <fieldset className="correcao__grupo">
            <legend>Pessoas de confiança</legend>
            <p className="correcao__ajuda">Confirmam o falecimento quando a hora chegar. Bastam duas de três. Quem herda não pode ser uma delas.</p>
            <ul className="confianca">
              {confianca.map((id, i) => {
                const p = pessoaDeFora(id);
                const livres = POSSIVEIS_PESSOAS_DE_CONFIANCA.filter((x) => !confianca.includes(x) && !plano.beneficiarios.some((b) => b.pessoaId === x));
                return (
                  <li key={id} className="confianca__item">
                    <span className="confianca__quem">
                      <b>{p?.nome ?? id}</b>
                      {p && <span className="confianca__papel">{p.papel}</span>}
                    </span>
                    {trocando === i ? (
                      <span className="confianca__troca">
                        <label className="so-leitor" htmlFor={`${base}-troca-${i}`}>
                          Quem entra no lugar de {p?.nome ?? id}
                        </label>
                        <select
                          id={`${base}-troca-${i}`}
                          value=""
                          onChange={(e) => {
                            if (e.target.value) setConfianca(confianca.map((c, j) => (j === i ? e.target.value : c)));
                            setTrocando(null);
                          }}
                        >
                          <option value="">Escolha quem entra</option>
                          {livres.map((x) => (
                            <option key={x} value={x}>
                              {pessoaDeFora(x)?.nome} ({pessoaDeFora(x)?.papel})
                            </option>
                          ))}
                        </select>
                        <button type="button" className="botao-texto" onClick={() => setTrocando(null)}>
                          Cancelar
                        </button>
                      </span>
                    ) : (
                      <button type="button" className="botao" aria-label={`Trocar ${p?.nome ?? id}`} onClick={() => setTrocando(i)}>
                        Trocar
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}

        <div className="campo campo--largo">
          <label htmlFor={`${base}-instrucoes`}>Instruções do titular, uma por linha</label>
          <textarea id={`${base}-instrucoes`} rows={3} value={instrucoes} onChange={(e) => setInstrucoes(e.target.value)} />
        </div>

        {motivos.length > 0 && (
          <div className="erro" role="alert">
            <p>
              <b>Não deu para salvar a versão {atual.versao.versao + 1}.</b>
            </p>
            <ul>
              {motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="versoes__acoes">
          <button type="submit" className="botao botao--principal">
            Salvar como versão {atual.versao.versao + 1}
          </button>
          {aoCancelar && (
            <button type="button" className="botao" onClick={aoCancelar}>
              Cancelar
            </button>
          )}
        </p>
      </form>
    </section>
  );
}

/* ---------- histórico ---------- */

/** Cada mudança numa frase curta, pelo primeiro nome: "Escritura da união de Helena". */
function descrever(m: Mudanca, v: VersaoDoPlano, anterior: VersaoDoPlano | null): string {
  const nome = (id: string) => primeiroNome(nomeNaFamilia(v.familia, id));
  switch (m.tipo) {
    case "percentuais":
      return "Divisão da herança refeita";
    case "tutores":
      return m.tutores.length === 0 ? "Sem tutor" : m.tutores.length === 1 ? `Tutor ${nome(m.tutores[0]!)}` : `Tutores ${juntar(m.tutores.map(nome))}, nessa ordem`;
    case "representante":
      return `Representante de ${nome(m.herdeiroId)} no país ${m.pais}`;
    case "instrucoes":
      return "Instruções atualizadas";
    case "escritura-da-uniao":
      return `Escritura da união de ${nome(m.pessoaId)}`;
    case "pessoas-de-confianca": {
      const antes = anterior?.plano.pessoasDeConfianca ?? [];
      const completo = (id: string) => pessoaDeFora(id)?.nome ?? id;
      const saem = antes.filter((id) => !m.pessoas.includes(id)).map(completo);
      const entram = m.pessoas.filter((id) => !antes.includes(id)).map(completo);
      if (saem.length === 0 && entram.length === 0) return "Pessoas de confiança na mesma ordem";
      return `${juntar(saem)} ${saem.length > 1 ? "saem" : "sai"} das pessoas de confiança; ${entram.length > 1 ? "entram" : "entra"} ${juntar(entram)}`;
    }
  }
}

function Registro({ historico, aoReiniciar }: { historico: Historico; aoReiniciar: () => void }) {
  return (
    <section className="secao-versoes" aria-labelledby="titulo-historico">
      <div className="secao__topo">
        <h2 id="titulo-historico">Versões do plano</h2>
      </div>
      <ol className="registro" reversed>
        {[...historico].reverse().map((v) => (
          <li key={v.versao}>
            <span className="registro__versao">Versão {v.versao}</span>
            <span className="registro__data">{dataPorExtenso(v.data)}</span>
            <span className="registro__o-que">{v.mudancas.length === 0 ? "Primeira versão." : v.mudancas.map((m) => `${descrever(m, v, historico[v.versao - 2] ?? null)}.`).join(" ")}</span>
          </li>
        ))}
      </ol>
      {historico.length > 1 && (
        <p className="registro__reiniciar">
          <button type="button" className="botao-texto" onClick={aoReiniciar}>
            Voltar à versão 1
          </button>
        </p>
      )}
    </section>
  );
}
