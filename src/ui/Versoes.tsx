// Versões do plano: corrigir (nasce uma versão nova), comparar a anterior com a atual lado a lado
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
import { IconeAtencao, IconeOk, IconeRisco } from "./Icones";
import { custoTotal, dataPorExtenso, faixaDeMeses, faixaDeReais, idadeEm, nomeNaFamilia, ultimoMes } from "./formato";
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
            Corrigir a versão {atual.versao.versao}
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
    return <p className="erro">Uma das versões não pôde ser ensaiada: {antes.motivo || depois.motivo}</p>;
  }
  const lina = explicarDiferenca(antes.ensaio, depois.ensaio, depois.versao.mudancas);
  const familia = depois.versao.familia;
  const nomes = [...new Set([...antes.ensaio.recebimentos, ...depois.ensaio.recebimentos].map((r) => r.herdeiroId))];
  const de = (e: Ensaio, id: string) => e.recebimentos.find((r) => r.herdeiroId === id);

  return (
    <>
      <section className="lado-a-lado" aria-labelledby="titulo-comparacao">
        <h2 id="titulo-comparacao" className="so-leitor">
          Versão {antes.versao.versao} e versão {depois.versao.versao}, lado a lado
        </h2>
        <p className="lado-a-lado__resposta">{inseparavel(lina.resumo)}</p>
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
          <p className="secao__nota">Prazo até o último recebimento e custo, em faixa</p>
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
                const mudouPrazo = a?.prazoMeses.max !== d?.prazoMeses.max;
                const mudouCusto = a?.custo.max !== d?.custo.max;
                return (
                  <tr key={id}>
                    <th scope="row">{nomeNaFamilia(familia, id)}</th>
                    <td className="num">{a ? faixaDeMeses(a.prazoMeses) : "Não recebe"}</td>
                    <td className={`num${mudouPrazo ? " mudou" : ""}`}>{d ? faixaDeMeses(d.prazoMeses) : "Não recebe"}</td>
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
          <h2 id="titulo-lina">O que a Lina explica à família</h2>
          <p className="secao__nota">Só o que o motor calculou, sem recomendar nada</p>
        </div>
        {lina.pontos.length === 0 ? (
          <p className="vazio">Nada mudou no resultado do ensaio.</p>
        ) : (
          <ul className="lina__pontos">
            {lina.pontos.map((p) => (
              <li key={`${p.herdeiroId}-${p.regra ?? "valor"}-${p.texto}`}>{inseparavel(p.texto)}</li>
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
              <dt>Último recebe em</dt>
              <dd>até {ultimoMes(ensaio)} meses</dd>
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
                      {nomeNaFamilia(familia, a.herdeiroId)}, regra {a.regra.id}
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
    if (tutor) mudancas.push({ tipo: "tutores", tutores: [...plano.tutores, tutor] });
    if (instrucoes !== plano.instrucoes.join("\n")) mudancas.push({ tipo: "instrucoes", instrucoes: instrucoes.split("\n") });
    setMotivos(aoGravar(mudancas));
  };

  // Um seletor só, no primeiro alerta de tutor: com dois menores, o mesmo tutor vale para os dois.
  const primeiroDeTutor = alertas.find((a) => a.tipo === "tutor-ausente" || a.tipo === "tutor-reserva-ausente");

  return (
    <section className="secao-versoes correcao" aria-labelledby="titulo-correcao">
      <div className="secao__topo">
        <h2 id="titulo-correcao">Corrigir a versão {atual.versao.versao}</h2>
        <p className="secao__nota">Gravar cria a versão {atual.versao.versao + 1}; a {atual.versao.versao} fica no histórico</p>
      </div>

      <form onSubmit={gravar} noValidate>
        {alertas.length > 0 && (
          <fieldset className="correcao__grupo">
            <legend>Pendências do ensaio da versão {atual.versao.versao}</legend>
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
                        {nome(a.herdeiroId)}, regra {a.regra.id}
                      </p>
                      <p className="correcao__porque">{a.explicacao}</p>
                      {a.tipo === "representante-local-ausente" && (
                        <div className="campo">
                          <label htmlFor={id}>Representante local constituído</label>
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
                          <label htmlFor={id}>{a.tipo === "tutor-ausente" ? "Tutor" : "Tutor reserva, depois de " + plano.tutores.map(nome).join(", ")}</label>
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
          <legend>Percentuais sobre os bens sem beneficiário designado</legend>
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
            {somaCerta ? <IconeOk /> : <IconeAtencao />} Soma: {Number.isFinite(soma) ? soma.toLocaleString("pt-BR") : "inválida"}%
            {!somaCerta && ", e precisa dar 100%"}
          </p>
        </fieldset>

        <div className="campo campo--largo">
          <label htmlFor={`${base}-instrucoes`}>Instruções do titular, uma por linha</label>
          <textarea id={`${base}-instrucoes`} rows={3} value={instrucoes} onChange={(e) => setInstrucoes(e.target.value)} />
        </div>

        {motivos.length > 0 && (
          <div className="erro" role="alert">
            <p>
              <b>A versão {atual.versao.versao + 1} não foi gravada.</b>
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
            Gravar a versão {atual.versao.versao + 1}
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

function descrever(m: Mudanca, v: VersaoDoPlano): string {
  const nome = (id: string) => nomeNaFamilia(v.familia, id);
  switch (m.tipo) {
    case "percentuais":
      return "percentuais refeitos";
    case "tutores":
      return `tutores: ${m.tutores.map(nome).join(", depois ") || "nenhum"}`;
    case "representante":
      return `representante de ${nome(m.herdeiroId)} no país ${m.pais}`;
    case "instrucoes":
      return "instruções atualizadas";
    case "escritura-da-uniao":
      return `escritura da união com ${nome(m.pessoaId)}`;
  }
}

function Registro({ historico, aoReiniciar }: { historico: Historico; aoReiniciar: () => void }) {
  return (
    <section className="secao-versoes" aria-labelledby="titulo-historico">
      <div className="secao__topo">
        <h2 id="titulo-historico">Histórico do plano</h2>
        <p className="secao__nota">Só cresce: corrigir nunca apaga uma versão</p>
      </div>
      <ol className="registro" reversed>
        {[...historico].reverse().map((v) => (
          <li key={v.versao}>
            <span className="registro__versao">Versão {v.versao}</span>
            <span className="registro__data">{dataPorExtenso(v.data)}</span>
            <span className="registro__o-que">{v.mudancas.length === 0 ? "plano inicial" : v.mudancas.map((m) => descrever(m, v)).join("; ")}</span>
          </li>
        ))}
      </ol>
      {historico.length > 1 && (
        <p className="registro__reiniciar">
          <button type="button" className="botao-texto" onClick={aoReiniciar}>
            Reiniciar a demonstração (volta à versão 1)
          </button>
        </p>
      )}
    </section>
  );
}
