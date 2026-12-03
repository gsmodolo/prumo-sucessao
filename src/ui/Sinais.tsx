// Mudanças na família ("a vida mudou"): a anotação da reunião e o bloco "família e vida" do suitability viram
// suspeitas. Nada muda até o assessor confirmar; confirmado, o evento refaz o ensaio (invariante 2).
// A tela não decide nada: chama o motor (receberSinal, confirmarSuspeita) e mostra o que mudou.
import { Fragment, useMemo, useState } from "react";
import { baseDeObitosSimulada, obitoDeBrunoNaDemo } from "../adaptadores/baseDeObitos";
import { criarExtrator } from "../adaptadores/extrator";
import {
  type Alerta,
  type EventoDeVida,
  type Familia,
  type Plano,
  PERGUNTAS_FAMILIA_E_VIDA,
  type PerguntaFamiliaEVida,
  type Regra,
  type RespostaSuitability,
  type Sinais as EstadoSinais,
  type Suspeita,
  type SuspeitaExtraida,
  aplicarEventosAosFatos,
  confirmarSuspeita,
  descartarSuspeita,
  ensaiar,
  lerSuitability,
  receberSinal,
  sinalDaBaseDeObitos,
} from "../dominio";
import { IconeAtencao, IconeOk, IconeRisco } from "./Icones";
import { aindaRecebeDepoisDaSeparacao, dataPorExtenso, nomeNaFamilia, primeiroNome } from "./formato";
import "./sinais.css";

// A rede só entra quando a rota da LLM existir no servidor; sem ela, a leitura é a reserva, sem rede.
const extrator = criarExtrator({ buscar: import.meta.env.VITE_EXTRATOR_LLM === "1" ? globalThis.fetch.bind(globalThis) : null });

interface Props {
  familia: Familia;
  /** A família do cadastro, antes dos eventos: quem já saiu (óbito confirmado) continua com nome na lista de decididas. */
  familiaDeOrigem: Familia;
  plano: Plano;
  regras: readonly Regra[];
  data: string;
  sinais: EstadoSinais;
  /** Por que confirmar está bloqueado agora (caso sucessório aberto), ou null. */
  travado: string | null;
  /** Texto de exemplo da história da demo (FICTÍCIO). */
  anotacaoExemplo: string;
  /** A anotação da reunião ainda não foi lida: é a pendência que a carteira conta (`pendenciasDaRivera`). */
  anotacaoPorLer: boolean;
  aoMudar: (sinais: EstadoSinais) => void;
  /** Volta ao começo da história: sem suspeitas nem eventos. */
  aoRecomecar: () => void;
  aoVerEnsaio: () => void;
}

type Leitura = { texto: string; origem: "llm" | "reserva"; recusadas: { suspeita: SuspeitaExtraida; motivo: string }[] };
type Retorno = { evento: EventoDeVida; novos: Alerta[]; resolvidos: Alerta[] } | { descartada: Suspeita } | { recusa: string };

const FONTE = { reuniao: "Anotação da reunião", suitability: "Revisão do suitability", cliente: "Mensagem do cliente", lei: "Lei nova", "base-de-obitos": "Base de óbitos" } as const;

/** A mudança dita pela pessoa, pelo primeiro nome: "Ana muda para o país B". */
export function tituloDaSuspeita(s: SuspeitaExtraida, familia: Familia): string {
  const nome = primeiroNome(nomeNaFamilia(familia, s.pessoaId));
  switch (s.tipo) {
    case "mudanca-de-pais":
      return `${nome} muda para o país ${s.pais}`;
    case "uniao":
      return `Casamento ou união de ${nome}`;
    case "separacao":
      return `Separação ou divórcio de ${nome}`;
    case "nascimento":
      return `Nasce um filho ou neto de ${nome}`;
    case "obito":
      return `Falecimento de ${nome}`;
  }
}

const chaveDoAlerta = (a: Alerta) => `${a.tipo}|${a.herdeiroId}|${a.regra.id}`;

function alertas(familia: Familia, plano: Plano, regras: readonly Regra[], data: string): Alerta[] {
  try {
    return ensaiar(familia, plano, regras, data).alertas;
  } catch {
    return [];
  }
}

export function Sinais({ familia, familiaDeOrigem, plano, regras, data, sinais, travado, anotacaoExemplo, anotacaoPorLer, aoMudar, aoRecomecar, aoVerEnsaio }: Props) {
  // Para falar de quem já saiu (óbito confirmado) pelo nome, não pelo código.
  const comNomes = useMemo<Familia>(
    () => ({ ...familia, pessoas: [...familia.pessoas, ...familiaDeOrigem.pessoas.filter((p) => !familia.pessoas.some((x) => x.id === p.id))] }),
    [familia, familiaDeOrigem],
  );
  const paises = useMemo(() => [...new Set(regras.map((r) => r.pais))].sort(), [regras]);
  const [nota, setNota] = useState("");
  const [lendo, setLendo] = useState(false);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const [retorno, setRetorno] = useState<Retorno | null>(null);
  const abertas = sinais.suspeitas.filter((s) => s.estado === "aberta");
  const decididas = sinais.suspeitas.filter((s) => s.estado !== "aberta").reverse();

  const lerNota = async (texto: string) => {
    if (texto === "" || lendo) return;
    setLendo(true);
    const { extraidas, origem } = await extrator(texto, familia);
    const r = receberSinal(sinais, { fonte: "reuniao", texto, extraidas, familia, paises, data });
    setLendo(false);
    setLeitura({ texto, origem, recusadas: r.recusadas });
    setRetorno(null);
    aoMudar(r.sinais);
  };

  const registrarSuitability = (respostas: RespostaSuitability[]) => {
    const lido = lerSuitability(respostas, familia);
    const r = receberSinal(sinais, { fonte: "suitability", ...lido, familia, paises, data });
    setRetorno(null);
    aoMudar(r.sinais);
    return r.recusadas.map((x) => x.motivo);
  };

  const [consulta, setConsulta] = useState<string | null>(null);
  const consultarBase = async () => {
    if (lendo) return;
    setLendo(true);
    const achados = await baseDeObitosSimulada([obitoDeBrunoNaDemo])([familia.titular, ...familia.pessoas]);
    const r = receberSinal(sinais, { ...sinalDaBaseDeObitos(achados, familia), familia, paises, data });
    setLendo(false);
    setRetorno(null);
    setConsulta(
      r.criadas.length > 0
        ? "A base acusou um falecimento. Está em Para conferir."
        : (r.recusadas[0]?.motivo ?? "Nada encontrado."),
    );
    aoMudar(r.sinais);
  };

  // Depois de decidir, o item some da lista: o foco volta ao título, para quem navega por teclado.
  const focarTitulo = () => requestAnimationFrame(() => document.getElementById("titulo-suspeitas")?.focus());

  const confirmar = (s: Suspeita) => {
    if (travado || lendo) return;
    const r = confirmarSuspeita(sinais, s.id, data);
    if (!r.ok) return;
    const fatos = aplicarEventosAosFatos(familia, plano, [r.evento], regras, data);
    // Sem ninguém para receber a parte, o óbito não muda os fatos: fica na lista, com o motivo.
    if (fatos.naoAplicados.length > 0) {
      setRetorno({ recusa: fatos.naoAplicados[0]!.motivo });
      return;
    }
    const antes = alertas(familia, plano, regras, data);
    const depois = alertas(fatos.familia, fatos.plano, regras, data);
    const tinha = new Set(antes.map(chaveDoAlerta));
    const tem = new Set(depois.map(chaveDoAlerta));
    setRetorno({ evento: r.evento, novos: depois.filter((a) => !tinha.has(chaveDoAlerta(a))), resolvidos: antes.filter((a) => !tem.has(chaveDoAlerta(a))) });
    aoMudar(r.sinais);
    focarTitulo();
  };

  const descartar = (s: Suspeita) => {
    if (lendo) return;
    const r = descartarSuspeita(sinais, s.id);
    if (!r.ok) return;
    setRetorno({ descartada: s });
    aoMudar(r.sinais);
    focarTitulo();
  };

  return (
    <div className="sinais">
      <section aria-labelledby="titulo-suspeitas">
        <div className="secao__topo">
          <h2 id="titulo-suspeitas" tabIndex={-1}>
            Para conferir
          </h2>
          <p className="secao__nota">Nada muda até você confirmar.</p>
        </div>

        {/* Região viva sempre montada: o leitor de tela anuncia o que a decisão fez. */}
        <div role="status">
          {travado && abertas.length > 0 && <p className="sinais__retorno">{travado}</p>}
          {retorno && <RetornoDaDecisao retorno={retorno} familia={comNomes} plano={plano} aoVerEnsaio={aoVerEnsaio} />}
        </div>

        {/* Mesma conta da carteira: sem mudança aberta, a anotação da reunião segue por ler até virar mudança. */}
        {abertas.length === 0 && anotacaoPorLer ? (
          <ul className="suspeitas">
            <li className="pendencia suspeita">
              <span className="estado estado--media">
                <IconeAtencao /> Por ler
              </span>
              <div className="pendencia__corpo">
                <h3>Anotação da última reunião</h3>
                <figure className="suspeita__origem">
                  <blockquote>{anotacaoExemplo}</blockquote>
                  <figcaption>Ainda não lida</figcaption>
                </figure>
              </div>
              <div className="suspeita__acoes">
                <button type="button" className="botao botao--principal" disabled={lendo} onClick={() => void lerNota(anotacaoExemplo)}>
                  {lendo ? "Lendo…" : "Ler esta anotação"}
                </button>
              </div>
            </li>
          </ul>
        ) : abertas.length === 0 ? (
          <p className="vazio">
            <IconeOk /> Nenhuma mudança por conferir.
          </p>
        ) : (
          <ul className="suspeitas">
            {abertas.map((s) => (
              <li key={s.id} className="pendencia suspeita">
                <span className="estado estado--media">
                  <IconeRisco /> Mudança
                </span>
                <div className="pendencia__corpo">
                  <h3>{tituloDaSuspeita(s, comNomes)}</h3>
                  <figure className="suspeita__origem">
                    <blockquote>{s.trecho}</blockquote>
                    <figcaption>
                      {FONTE[s.fonte]}, {dataPorExtenso(s.recebidaEm)}
                    </figcaption>
                  </figure>
                </div>
                <div className="suspeita__acoes">
                  <button
                    type="button"
                    className="botao botao--principal"
                    disabled={travado !== null || lendo}
                    aria-label={`Confirmar, ${tituloDaSuspeita(s, comNomes)}`}
                    onClick={() => confirmar(s)}
                  >
                    Confirmar
                  </button>
                  <button type="button" className="botao" disabled={lendo} aria-label={`Descartar, ${tituloDaSuspeita(s, comNomes)}`} onClick={() => descartar(s)}>
                    Descartar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="sinais__entradas">
        <section className="entrada" aria-labelledby="titulo-reuniao">
          <div className="secao__topo">
            <h2 id="titulo-reuniao">Anotação da reunião</h2>
          </div>
          {leitura ? (
            <>
              <p className="nota-lida">
                <TextoMarcado texto={leitura.texto} trechos={sinais.suspeitas.filter((s) => s.fonte === "reuniao").map((s) => s.trecho)} />
              </p>
              <p className="leitura__origem">
                <span className="carimbo-modo">{leitura.origem === "llm" ? "Lida pela IA" : "Modo demonstração, leitura por palavras-chave"}</span>
              </p>
              {leitura.recusadas.length > 0 && (
                <div className="leitura__recusas">
                  <p>{leitura.recusadas.length === 1 ? "1 sugestão da leitura ficou de fora." : `${leitura.recusadas.length} sugestões da leitura ficaram de fora.`}</p>
                  <ul>
                    {leitura.recusadas.map((x, i) => (
                      <li key={i}>{x.motivo}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p>
                <button
                  type="button"
                  className="botao-texto"
                  onClick={() => {
                    setLeitura(null);
                    setNota("");
                  }}
                >
                  Ler outra anotação
                </button>
              </p>
            </>
          ) : (
            <form
              className="entrada__form"
              onSubmit={(e) => {
                e.preventDefault();
                void lerNota(nota.trim());
              }}
            >
              <label className="campo campo--largo">
                Cole a anotação da reunião
                <textarea rows={6} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ex.: a filha vai morar fora no ano que vem…" />
              </label>
              <div className="versoes__acoes">
                <button type="submit" className="botao botao--principal" disabled={nota.trim() === "" || lendo}>
                  {lendo ? "Lendo…" : "Ler a anotação"}
                </button>
                <button type="button" className="botao-texto" onClick={() => setNota(anotacaoExemplo)}>
                  Usar exemplo
                </button>
              </div>
            </form>
          )}
        </section>

        <BlocoSuitability familia={familia} paises={paises} aoRegistrar={registrarSuitability} />
      </div>

      <section className="entrada entrada--base" aria-labelledby="titulo-base">
        <div className="secao__topo">
          <h2 id="titulo-base">Base de óbitos</h2>
          <p className="secao__nota">Conferida toda semana</p>
        </div>
        <p>
          Última consulta: {dataPorExtenso(data)}.{" "}
          {sinais.suspeitas.some((s) => s.fonte === "base-de-obitos") ? "A base já acusou um falecimento." : "Nada encontrado."}
        </p>
        <div className="versoes__acoes">
          <button type="button" className="botao" disabled={lendo} onClick={() => void consultarBase()}>
            Simular: a base acusa o óbito de Bruno
          </button>
        </div>
        <div role="status">{consulta && <p className="nota-base">{consulta}</p>}</div>
        <p className="secao__nota">
          Caso de demonstração, FICTÍCIO. Na demo, a consulta é simulada. No Brasil, a fonte seria a Central do Registro Civil, que reúne os óbitos dos cartórios, ou a situação do CPF na Receita.
        </p>
      </section>

      {(decididas.length > 0 || sinais.eventos.length > 0) && (
        <section aria-labelledby="titulo-decididas">
          <div className="secao__topo">
            <h2 id="titulo-decididas">Decididas</h2>
          </div>
          <ul className="registro decididas">
            {decididas.map((s) => {
              const evento = sinais.eventos.find((e) => e.suspeitaId === s.id);
              return (
                <li key={s.id}>
                  <span className={`estado ${s.estado === "confirmada" ? "estado--ok" : ""}`}>
                    {s.estado === "confirmada" ? <IconeOk /> : <IconeAtencao />}
                    {s.estado === "confirmada" ? "Confirmada" : "Descartada"}
                  </span>
                  <span className="registro__data">{dataPorExtenso(evento?.confirmadoEm ?? s.recebidaEm)}</span>
                  <span>
                    {tituloDaSuspeita(s, comNomes)} <span className="registro__o-que">({FONTE[s.fonte].toLowerCase()})</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="registro__reiniciar">
            <button
              type="button"
              className="botao-texto"
              disabled={travado !== null}
              onClick={() => {
                setRetorno(null);
                setLeitura(null);
                aoRecomecar();
              }}
            >
              Desfazer todas as mudanças
            </button>
          </p>
        </section>
      )}
    </div>
  );
}

/** O texto da anotação com os trechos que viraram suspeita marcados: a origem fica à vista. */
function TextoMarcado({ texto, trechos }: { texto: string; trechos: readonly string[] }) {
  // Como o motor, compara sem diferenciar maiúsculas e com qualquer espaço entre as palavras.
  const escapar = (p: string) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const faixas = trechos
    .map((t) => new RegExp(t.trim().split(/\s+/).map(escapar).join("\\s+"), "i").exec(texto))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ ini: m.index, tam: m[0].length }))
    .sort((a, b) => a.ini - b.ini);
  const partes: { texto: string; marcado: boolean }[] = [];
  let pos = 0;
  for (const f of faixas) {
    if (f.ini < pos) continue;
    partes.push({ texto: texto.slice(pos, f.ini), marcado: false }, { texto: texto.slice(f.ini, f.ini + f.tam), marcado: true });
    pos = f.ini + f.tam;
  }
  partes.push({ texto: texto.slice(pos), marcado: false });
  return (
    <>
      {partes.map((p, i) => (p.marcado ? <mark key={i}>{p.texto}</mark> : <Fragment key={i}>{p.texto}</Fragment>))}
    </>
  );
}

function RetornoDaDecisao({ retorno, familia, plano, aoVerEnsaio }: { retorno: Retorno; familia: Familia; plano: Plano; aoVerEnsaio: () => void }) {
  if ("recusa" in retorno) {
    return (
      <p className="sinais__retorno sinais__retorno--alerta">
        <strong>Não deu para confirmar.</strong> {retorno.recusa}
      </p>
    );
  }
  if ("descartada" in retorno) {
    return (
      <p className="sinais__retorno">
        <strong>Descartado.</strong> Fica no histórico.
      </p>
    );
  }
  const { evento, novos, resolvidos } = retorno;
  const nome = primeiroNome(nomeNaFamilia(familia, evento.pessoaId));
  const obito = evento.tipo === "obito";
  const muda = evento.tipo === "mudanca-de-pais" || obito;
  const onde = obito ? `Sem ${nome} na família` : `Com ${nome} no país ${evento.pais}`;
  const resumo = !muda
    ? ((evento.tipo === "separacao" && aindaRecebeDepoisDaSeparacao(familia, plano, evento.pessoaId)) || "Atualize a família quando tiver os dados.")
    : novos.length === 0 && resolvidos.length === 0
      ? `${onde}, as pendências continuam as mesmas.${obito ? ` A parte de ${nome} segue a partilha sem plano.` : ""}`
      : novos.length === 0
        ? `${onde}, ${contar(resolvidos.length, "pendência se resolve", "pendências se resolvem")}.`
        : `${onde}, ${novos.length === 1 ? "surge 1 pendência nova" : `surgem ${novos.length} pendências novas`}${resolvidos.length ? `, e ${contar(resolvidos.length, "se resolve", "se resolvem")}` : ""}.`;
  return (
    <div className={`sinais__retorno${novos.length ? " sinais__retorno--alerta" : ""}`}>
      <p>
        <strong>{muda ? "Confirmado." : "Anotado."}</strong> {resumo}
      </p>
      {novos.length > 0 && (
        <ul className="retorno__alertas">
          {novos.map((a) => (
            <li key={chaveDoAlerta(a)}>
              <span className={`estado estado--${a.gravidade}`}>
                {a.gravidade === "alta" ? <IconeAtencao /> : <IconeRisco />}
                {a.gravidade === "alta" ? "Atrasa" : "Em risco"}
              </span>
              <span>{a.explicacao}</span>
            </li>
          ))}
        </ul>
      )}
      {muda && (
        <button type="button" className="botao-texto" onClick={aoVerEnsaio}>
          Ver a simulação
        </button>
      )}
    </div>
  );
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/* ---------- Suitability: bloco "família e vida" ---------- */

type Rascunho = Partial<Record<PerguntaFamiliaEVida, { pessoaId: string; pais: string; tipo: "uniao" | "separacao" }>>;

function BlocoSuitability({ familia, paises, aoRegistrar }: { familia: Familia; paises: string[]; aoRegistrar: (r: RespostaSuitability[]) => string[] }) {
  const pessoas = [familia.titular, ...familia.pessoas];
  const [rascunho, setRascunho] = useState<Rascunho>({});
  const [aviso, setAviso] = useState<string[] | null>(null);
  const padrao = { pessoaId: familia.pessoas[0]?.id ?? familia.titular.id, pais: paises.find((p) => p !== familia.titular.residencia) ?? paises[0] ?? "", tipo: "uniao" as const };

  const marcar = (id: PerguntaFamiliaEVida, sim: boolean) => {
    setAviso(null);
    setRascunho((r) => {
      const novo = { ...r };
      if (sim) novo[id] = r[id] ?? { ...padrao };
      else delete novo[id];
      return novo;
    });
  };
  const ajustar = (id: PerguntaFamiliaEVida, campo: "pessoaId" | "pais" | "tipo", valor: string) =>
    setRascunho((r) => ({ ...r, [id]: { ...r[id]!, [campo]: valor } }));

  const registrar = () => {
    const respostas: RespostaSuitability[] = PERGUNTAS_FAMILIA_E_VIDA.flatMap((p): RespostaSuitability[] => {
      const r = rascunho[p.id];
      if (!r) return [];
      if (p.id === "mudanca-de-pais") return [{ pergunta: p.id, pessoaId: r.pessoaId, pais: r.pais }];
      if (p.id === "uniao-ou-separacao") return [{ pergunta: p.id, pessoaId: r.pessoaId, tipo: r.tipo }];
      return [{ pergunta: p.id, pessoaId: r.pessoaId }];
    });
    const recusas = aoRegistrar(respostas);
    setRascunho({});
    setAviso(respostas.length === 0 ? ["Revisão registrada, sem mudança na família."] : recusas);
  };

  return (
    <section className="entrada" aria-labelledby="titulo-suitability">
      <div className="secao__topo">
        <h2 id="titulo-suitability">Revisão do suitability</h2>
        <p className="secao__nota">Família e vida, Resolução CVM 30</p>
      </div>
      <details className="suitability__abrir">
        <summary className="botao-texto">Responder as 4 perguntas</summary>
        <ol className="suitability">
          {PERGUNTAS_FAMILIA_E_VIDA.map((p) => {
            const r = rascunho[p.id];
            return (
              <li key={p.id} className="suitability__pergunta">
                <fieldset>
                  <legend>{p.texto}</legend>
                  <div className="escolha">
                    {(["Não", "Sim"] as const).map((rotulo) => (
                      <label key={rotulo} className={`escolha__opcao${rotulo === "Sim" ? " escolha__opcao--sim" : ""}`}>
                        <input type="radio" name={`suit-${p.id}`} checked={rotulo === "Sim" ? !!r : !r} onChange={() => marcar(p.id, rotulo === "Sim")} />
                        {rotulo}
                      </label>
                    ))}
                  </div>
                  {r && (
                    <div className="suitability__detalhe">
                      <label className="campo">
                        Quem
                        <select value={r.pessoaId} onChange={(e) => ajustar(p.id, "pessoaId", e.target.value)}>
                          {pessoas.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.nome}
                            </option>
                          ))}
                        </select>
                      </label>
                      {p.id === "mudanca-de-pais" && (
                        <label className="campo">
                          Para qual país
                          <select value={r.pais} onChange={(e) => ajustar(p.id, "pais", e.target.value)}>
                            {paises.map((x) => (
                              <option key={x} value={x}>
                                País {x}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {p.id === "uniao-ou-separacao" && (
                        <label className="campo">
                          O quê
                          <select value={r.tipo} onChange={(e) => ajustar(p.id, "tipo", e.target.value)}>
                            <option value="uniao">Casamento ou união</option>
                            <option value="separacao">Separação ou divórcio</option>
                          </select>
                        </label>
                      )}
                    </div>
                  )}
                </fieldset>
              </li>
            );
          })}
        </ol>
        <div className="versoes__acoes">
          <button type="button" className="botao botao--principal" onClick={registrar}>
            Registrar a revisão
          </button>
        </div>
      </details>
      {aviso && aviso.length > 0 && (
        <ul className="leitura__recusas" role="status">
          {aviso.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
