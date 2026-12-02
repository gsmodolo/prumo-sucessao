// Cadastro de família nova, em 3 passos curtos: pessoas → bens → plano (opcional). Quem recusa é o motor
// (`cadastrarFamilia`), e cada motivo aparece junto ao campo. Sem campo de CPF nem de documento: só dados
// FICTÍCIOS. Um texto colado preenche o formulário (`ColarTexto`), com o que falta marcado para conferir; ele nunca
// cadastra sozinho (invariante 15). Ao terminar, a família entra na carteira (adaptador `familias.ts`) e abre na simulação.
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { cadastrar, carregarFamilias, criarPlano, guardarFamilias, idParaFamilia } from "../adaptadores/familias";
import { hoje } from "../adaptadores/relogio";
import { exemploDeFamiliaNova } from "../dados";
import { type FamiliaNaCarteira, type Familia, type Plano, type Recusa, type Regra, cadastrarFamilia } from "../dominio";
import { Arvore } from "./Arvore";
import { type TextoLido, ColarTexto, ResumoDaLeitura } from "./ColarTexto";
import { juntar, reais } from "./formato";
import {
  type BemNoFormulario,
  type FormularioDeFamilia,
  type PessoaNoFormulario,
  TIPOS,
  VINCULOS,
  doRascunho,
  lerValor,
  paraDesenhar,
  paraRascunho,
  passoDaRecusa,
  proximoId,
  temAlgoEscrito,
} from "./formularioDeFamilia";
import { Barra } from "./Barra";
import { IconeRisco } from "./Icones";
import { PrimeiroPlano } from "./PrimeiroPlano";
import { Rodape } from "./Rodape";
import "./cadastro.css";

type Passo = 1 | 2 | 3;
const PASSOS: { n: Passo; rotulo: string }[] = [
  { n: 1, rotulo: "Pessoas" },
  { n: 2, rotulo: "Bens" },
  { n: 3, rotulo: "Plano" },
];

const pessoaVazia = (id: string, residencia: string): PessoaNoFormulario => ({
  id,
  nome: "",
  nascimento: "",
  residencia,
  vinculo: "",
  comEscritura: false,
  filhoDe: "",
});
const bemVazio = (id: string, pais: string): BemNoFormulario => ({ id, descricao: "", tipo: "investimento", pais, valor: "", designado: "" });

interface Props {
  regras: Regra[];
  /** As famílias da carteira: os códigos que já existem e os países onde há alguém. */
  entradas: readonly FamiliaNaCarteira[];
  /** O texto lido, colado aqui ou na ajuda. */
  lido: TextoLido | null;
  aoLer: (t: TextoLido) => void;
  /** Avisa se o formulário já tem algo digitado: quem for trocar por um texto pergunta antes. */
  aoEscrever: (tem: boolean) => void;
}

/** Cada leitura começa um cadastro novo: o `Raiz` troca a `key`, e o formulário já abre preenchido. */
export function NovaFamilia({ regras, entradas, lido, aoLer, aoEscrever }: Props) {
  const data = useMemo(hoje, []);
  // Os países que o sistema conhece: os das regras e os de quem já está na carteira. País sem regra fica na
  // lista, e o cadastro diz por que não serve.
  const paises = useMemo(() => {
    const todos = new Set(regras.map((r) => r.pais));
    for (const e of entradas) {
      todos.add(e.familia.titular.residencia);
      for (const p of e.familia.pessoas) todos.add(p.residencia);
      for (const b of e.familia.bens) todos.add(b.pais);
    }
    return [...todos].sort();
  }, [regras, entradas]);
  const paisInicial = paises[0] ?? "A";

  const [form, setForm] = useState<FormularioDeFamilia>(() => {
    const f = lido ? doRascunho(lido.conferida.rascunho) : null;
    return {
      nome: f?.nome ?? "",
      titular: f?.titular ?? { nome: "", nascimento: "", residencia: paisInicial },
      pessoas: f?.pessoas.length ? f.pessoas : [pessoaVazia("pessoa-1", f ? "" : paisInicial)],
      bens: f?.bens.length ? f.bens : [bemVazio("bem-1", f ? "" : paisInicial)],
    };
  });
  // O que falta conferir depois de um texto lido, por campo ("pessoa-3.nascimento"). Mexer no campo tira a marca.
  const [marcas, setMarcas] = useState<Record<string, string>>(() =>
    Object.fromEntries((lido?.conferida.aConferir ?? []).map((c) => [`${c.alvo}.${c.campo}`, c.motivo])),
  );
  const [colando, setColando] = useState(false);
  const [doTexto, setDoTexto] = useState(lido !== null);
  const [passo, setPasso] = useState<Passo>(1);
  const [recusas, setRecusas] = useState<Recusa[]>([]);
  const [aceita, setAceita] = useState<Familia | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const resumo = useRef<HTMLDivElement>(null);
  const primeiraVez = useRef(true);

  // Trocar de passo leva o foco ao título do passo, como uma página nova.
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    titulo.current?.focus();
  }, [passo]);

  const id = useMemo(() => idParaFamilia(form.nome, new Set(entradas.map((e) => e.familia.id))), [form.nome, entradas]);
  const erroDe = (campo: string) => recusas.find((r) => r.campo === campo)?.motivo;
  const doPasso = recusas.filter((r) => passoDaRecusa(r) === passo);

  const mudar = (f: FormularioDeFamilia) => {
    setForm(f);
    setAceita(null);
  };
  const conferido = (alvo: string, campos: object) => {
    const chaves = Object.keys(campos).map((c) => `${alvo}.${c}`);
    if (chaves.some((c) => c in marcas)) setMarcas(Object.fromEntries(Object.entries(marcas).filter(([c]) => !chaves.includes(c))));
  };
  const mudarTitular = (t: Partial<FormularioDeFamilia["titular"]>) => {
    mudar({ ...form, titular: { ...form.titular, ...t } });
    conferido("titular", t);
  };
  const mudarPessoa = (i: number, p: Partial<PessoaNoFormulario>) => {
    mudar({ ...form, pessoas: form.pessoas.map((x, j) => (j === i ? { ...x, ...p } : x)) });
    conferido(form.pessoas[i]!.id, p);
  };
  const mudarBem = (i: number, b: Partial<BemNoFormulario>) => {
    mudar({ ...form, bens: form.bens.map((x, j) => (j === i ? { ...x, ...b } : x)) });
    conferido(form.bens[i]!.id, b);
  };
  const ids = new Set(["familia", "titular", ...form.pessoas.map((p) => p.id), ...form.bens.map((b) => b.id)]);
  const faltam = Object.keys(marcas).filter((c) => ids.has(c.split(".")[0]!)).length;
  const { familia: desenho, semLugar } = paraDesenhar(form);
  const escrito = temAlgoEscrito(form);
  useEffect(() => {
    aoEscrever(escrito);
    return () => aoEscrever(false);
  }, [escrito, aoEscrever]);

  /** Confere com o motor; mostra só as recusas até o passo pedido. Devolve a família, se aceita. */
  const conferir = (ate: 1 | 2): Familia | null => {
    const r = cadastrarFamilia(paraRascunho(form, id), regras, data);
    const lista = r.ok ? [] : r.recusas.filter((x) => passoDaRecusa(x) <= ate);
    setRecusas(lista);
    if (lista.length > 0) {
      const volta = Math.min(...lista.map(passoDaRecusa)) as Passo;
      if (volta !== passo) setPasso(volta);
      else requestAnimationFrame(() => resumo.current?.focus());
      return null;
    }
    return r.ok ? r.familia : null;
  };

  const concluir = (plano: Plano | null): string[] => {
    const c = cadastrar(paraRascunho(form, id), regras, data);
    if (!c.ok) {
      setRecusas(c.recusas);
      setPasso(passoDaRecusa(c.recusas[0]!));
      return [];
    }
    let nova = c.cadastrada;
    if (plano) {
      const p = criarPlano(nova, plano, data);
      if (!p.ok) return p.motivos;
      nova = p.cadastrada;
    }
    guardarFamilias([...carregarFamilias(regras), nova]);
    window.location.hash = `#/familia/${nova.familia.id}`;
    return [];
  };

  const filhos = form.pessoas.filter((p) => p.vinculo.startsWith("filho:"));
  const patrimonio = form.bens.reduce((s, b) => s + (lerValor(b.valor) > 0 ? lerValor(b.valor) : 0), 0);

  return (
    <>
      <header className="mastro">
        <Barra papel="assessor" />
        <div className="mastro__dentro">
          <nav className="trilha" aria-label="Você está em">
            <a href="#/carteira">Carteira</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Nova família</span>
          </nav>
          <h1 className="mastro__titulo">Nova família</h1>
          <ol className="passos" aria-label="Passos do cadastro">
            {PASSOS.map((p) => (
              <li key={p.n} className="passos__passo" aria-current={p.n === passo ? "step" : undefined}>
                <span className="passos__numero" aria-hidden="true">
                  {p.n}
                </span>
                {p.rotulo}
                {p.n === 3 && <span className="passos__nota"> (opcional)</span>}
              </li>
            ))}
          </ol>
        </div>
      </header>

      <main className="pagina cadastro">
        <div className="cadastro__topo">
          <p className="cadastro__aviso">
            <b>Use só dados FICTÍCIOS.</b> Nomes, datas e valores inventados. Não há campo de CPF nem de documento.
          </p>
          {passo === 1 && (
            <div className="cadastro__atalhos">
              <button type="button" className="botao" aria-expanded={colando} onClick={() => setColando(!colando)}>
                Colar um texto
              </button>
              <button
                type="button"
                className="botao-texto"
                onClick={() => {
                  mudar(doRascunho(exemploDeFamiliaNova));
                  setMarcas({});
                  setDoTexto(false);
                  setRecusas([]);
                }}
              >
                Preencher com exemplo
              </button>
            </div>
          )}
        </div>

        {passo === 1 && colando && <ColarTexto temAlgo={escrito} aoLer={aoLer} aoFechar={() => setColando(false)} />}
        {passo < 3 && lido && doTexto && <ResumoDaLeitura lido={lido} faltam={faltam} />}

        <h2 className="cadastro__titulo" ref={titulo} tabIndex={-1}>
          {PASSOS[passo - 1]!.rotulo}
        </h2>

        {doPasso.length > 0 && (
          <div className="erro cadastro__resumo" role="alert" tabIndex={-1} ref={resumo}>
            <p>
              <b>{doPasso.length === 1 ? "Falta corrigir 1 campo." : `Falta corrigir ${doPasso.length} campos.`}</b> O motivo está junto de cada um.
            </p>
          </div>
        )}

        {passo === 1 && (
          <div className="cadastro__arvore">
            <Arvore familia={desenho} data={data} />
            {semLugar.length > 0 && (
              <p className="estado estado--media cadastro__sem-lugar">
                <IconeRisco /> Falta o vínculo de {juntar(semLugar)}.
              </p>
            )}
          </div>
        )}

        {passo === 1 && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (conferir(1)) {
                setRecusas([]);
                setPasso(2);
              }
            }}
          >
            <Campo id="nome" rotulo="Sobrenome da família" erro={erroDe("nome")} conferir={marcas["familia.nome"]}>
              {(p) => (
                <input
                  {...p}
                  type="text"
                  autoComplete="off"
                  value={form.nome}
                  onChange={(e) => {
                    mudar({ ...form, nome: e.target.value });
                    conferido("familia", { nome: "" });
                  }}
                />
              )}
            </Campo>

            <fieldset className="cadastro__pessoa cadastro__pessoa--titular">
              <legend>Titular</legend>
              <div className="cadastro__linha">
                <Campo id="titular.nome" rotulo="Nome" erro={erroDe("titular.nome")} conferir={marcas["titular.nome"]} largo>
                  {(p) => (
                    <input {...p} type="text" autoComplete="off" value={form.titular.nome} onChange={(e) => mudarTitular({ nome: e.target.value })} />
                  )}
                </Campo>
                <Campo id="titular.nascimento" rotulo="Nascimento" erro={erroDe("titular.nascimento")} conferir={marcas["titular.nascimento"]}>
                  {(p) => (
                    <input
                      {...p}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="dd/mm/aaaa"
                      value={form.titular.nascimento}
                      onChange={(e) => mudarTitular({ nascimento: e.target.value })}
                    />
                  )}
                </Campo>
                <Campo id="titular.residencia" rotulo="Mora no país" erro={erroDe("titular.residencia")} conferir={marcas["titular.residencia"]}>
                  {(p) => (
                    <select {...p} value={form.titular.residencia} onChange={(e) => mudarTitular({ residencia: e.target.value })}>
                      <OpcoesDePais paises={paises} valor={form.titular.residencia} />
                    </select>
                  )}
                </Campo>
              </div>
            </fieldset>

            <section className="cadastro__grupo" aria-labelledby="cadastro-pessoas">
              <div className="secao__topo">
                <h3 id="cadastro-pessoas">Família do titular</h3>
                <p className="secao__nota">Quem herda ou cuida. O titular não entra aqui.</p>
              </div>
              {erroDe("pessoas") && <p className="cadastro__erro">{erroDe("pessoas")}</p>}
              {form.pessoas.map((pessoa, i) => {
                const campo = `pessoas.${i}`;
                const [tipo] = pessoa.vinculo.split(":");
                return (
                  <fieldset key={pessoa.id} className="cadastro__pessoa">
                    <legend>{pessoa.nome.trim() || `Pessoa ${i + 1}`}</legend>
                    <div className="cadastro__linha">
                      <Campo id={`${campo}.nome`} rotulo="Nome" erro={erroDe(`${campo}.nome`) ?? erroDe(`${campo}.id`)} conferir={marcas[`${pessoa.id}.nome`]} largo>
                        {(p) => <input {...p} type="text" autoComplete="off" value={pessoa.nome} onChange={(e) => mudarPessoa(i, { nome: e.target.value })} />}
                      </Campo>
                      <Campo id={`${campo}.vinculo`} rotulo="Vínculo com o titular" erro={erroDe(`${campo}.vinculo`)} conferir={marcas[`${pessoa.id}.vinculo`]}>
                        {(p) => (
                          <select {...p} value={pessoa.vinculo} onChange={(e) => mudarPessoa(i, { vinculo: e.target.value })}>
                            <option value="">Escolha</option>
                            {VINCULOS.map((v) => (
                              <option key={v.valor} value={v.valor}>
                                {v.rotulo}
                              </option>
                            ))}
                          </select>
                        )}
                      </Campo>
                      <Campo id={`${campo}.nascimento`} rotulo="Nascimento" erro={erroDe(`${campo}.nascimento`)} conferir={marcas[`${pessoa.id}.nascimento`]}>
                        {(p) => (
                          <input
                            {...p}
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder="dd/mm/aaaa"
                            value={pessoa.nascimento}
                            onChange={(e) => mudarPessoa(i, { nascimento: e.target.value })}
                          />
                        )}
                      </Campo>
                      <Campo id={`${campo}.residencia`} rotulo="Mora no país" erro={erroDe(`${campo}.residencia`)} conferir={marcas[`${pessoa.id}.residencia`]}>
                        {(p) => (
                          <select {...p} value={pessoa.residencia} onChange={(e) => mudarPessoa(i, { residencia: e.target.value })}>
                      <OpcoesDePais paises={paises} valor={pessoa.residencia} />
                          </select>
                        )}
                      </Campo>
                    </div>
                    {tipo === "companheiro" && (
                      <label className="marcar">
                        <input type="checkbox" checked={pessoa.comEscritura} onChange={(e) => mudarPessoa(i, { comEscritura: e.target.checked })} />
                        <span>A união tem escritura pública</span>
                        {marcas[`${pessoa.id}.comEscritura`] && <Conferir motivo={marcas[`${pessoa.id}.comEscritura`]!} />}
                      </label>
                    )}
                    {tipo === "neto" && (
                      <Campo id={`${campo}.filhoDe`} rotulo="Filho ou filha de" erro={erroDe(`${campo}.filhoDe`)} conferir={marcas[`${pessoa.id}.filhoDe`]}>
                        {(p) => (
                          <select {...p} value={pessoa.filhoDe} onChange={(e) => mudarPessoa(i, { filhoDe: e.target.value })}>
                            <option value="">Escolha</option>
                            {filhos
                              .filter((f) => f.id !== pessoa.id)
                              .map((f, k) => (
                                <option key={f.id} value={f.id}>
                                  {f.nome.trim() || `Pessoa ${form.pessoas.indexOf(f) + 1 || k + 1}`}
                                </option>
                              ))}
                          </select>
                        )}
                      </Campo>
                    )}
                    {form.pessoas.length > 1 && (
                      <button
                        type="button"
                        className="botao-texto cadastro__tirar"
                        onClick={() => mudar({ ...form, pessoas: form.pessoas.filter((_, j) => j !== i) })}
                      >
                        Tirar {pessoa.nome.trim().split(" ")[0] || `a pessoa ${i + 1}`}
                      </button>
                    )}
                  </fieldset>
                );
              })}
              <button
                type="button"
                className="botao"
                onClick={() => mudar({ ...form, pessoas: [...form.pessoas, pessoaVazia(proximoId("pessoa", form.pessoas), form.titular.residencia)] })}
              >
                Adicionar pessoa
              </button>
            </section>

            <Acoes>
              <button type="submit" className="botao botao--principal">
                Continuar para os bens
              </button>
              <a className="botao botao--link" href="#/carteira">
                Cancelar
              </a>
            </Acoes>
          </form>
        )}

        {passo === 2 && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const f = conferir(2);
              if (f) {
                setAceita(f);
                setRecusas([]);
                setPasso(3);
              }
            }}
          >
            {erroDe("bens") && <p className="cadastro__erro">{erroDe("bens")}</p>}
            {form.bens.map((bem, i) => {
              const campo = `bens.${i}`;
              return (
                <fieldset key={bem.id} className="cadastro__pessoa">
                  <legend>{bem.descricao.trim() || `Bem ${i + 1}`}</legend>
                  <div className="cadastro__linha">
                    <Campo id={`${campo}.descricao`} rotulo="Descrição" erro={erroDe(`${campo}.descricao`) ?? erroDe(`${campo}.id`)} conferir={marcas[`${bem.id}.descricao`]} largo>
                      {(p) => (
                        <input
                          {...p}
                          type="text"
                          autoComplete="off"
                          placeholder="Apartamento, conta, fundo"
                          value={bem.descricao}
                          onChange={(e) => mudarBem(i, { descricao: e.target.value })}
                        />
                      )}
                    </Campo>
                    <Campo id={`${campo}.tipo`} rotulo="Tipo" erro={erroDe(`${campo}.tipo`)} conferir={marcas[`${bem.id}.tipo`]}>
                      {(p) => (
                        <select {...p} value={bem.tipo} onChange={(e) => mudarBem(i, { tipo: e.target.value as BemNoFormulario["tipo"] })}>
                          {bem.tipo === "" && <option value="">Escolha</option>}
                          {TIPOS.map((t) => (
                            <option key={t.valor} value={t.valor}>
                              {t.rotulo}
                            </option>
                          ))}
                        </select>
                      )}
                    </Campo>
                    <Campo id={`${campo}.pais`} rotulo="Fica no país" erro={erroDe(`${campo}.pais`)} conferir={marcas[`${bem.id}.pais`]}>
                      {(p) => (
                        <select {...p} value={bem.pais} onChange={(e) => mudarBem(i, { pais: e.target.value })}>
                      <OpcoesDePais paises={paises} valor={bem.pais} />
                        </select>
                      )}
                    </Campo>
                    <Campo id={`${campo}.valor`} rotulo="Valor (R$)" erro={erroDe(`${campo}.valor`)} conferir={marcas[`${bem.id}.valor`]}>
                      {(p) => (
                        <input
                          {...p}
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="450.000"
                          className="cadastro__valor"
                          value={bem.valor}
                          onChange={(e) => mudarBem(i, { valor: e.target.value })}
                        />
                      )}
                    </Campo>
                  </div>
                  {bem.tipo === "previdencia" && (
                    <Campo id={`${campo}.beneficiarioDesignado`} rotulo="Vai direto para" erro={erroDe(`${campo}.beneficiarioDesignado`)} ajuda="Opcional. Sem ninguém aqui, a previdência entra no plano.">
                      {(p) => (
                        <select {...p} value={bem.designado} onChange={(e) => mudarBem(i, { designado: e.target.value })}>
                          <option value="">Ninguém, entra no plano</option>
                          {form.pessoas.map((x, k) => (
                            <option key={x.id} value={x.id}>
                              {x.nome.trim() || `Pessoa ${k + 1}`}
                            </option>
                          ))}
                        </select>
                      )}
                    </Campo>
                  )}
                  {form.bens.length > 1 && (
                    <button
                      type="button"
                      className="botao-texto cadastro__tirar"
                      aria-label={`Tirar este bem, ${bem.descricao.trim() || `bem ${i + 1}`}`}
                      onClick={() => mudar({ ...form, bens: form.bens.filter((_, j) => j !== i) })}
                    >
                      Tirar este bem
                    </button>
                  )}
                </fieldset>
              );
            })}
            <p className="cadastro__soma">
              <button type="button" className="botao" onClick={() => mudar({ ...form, bens: [...form.bens, bemVazio(proximoId("bem", form.bens), form.titular.residencia)] })}>
                Adicionar bem
              </button>
              <span>
                Patrimônio: <b>{reais(patrimonio)}</b>
              </span>
            </p>

            <Acoes>
              <button type="submit" className="botao botao--principal">
                Continuar para o plano
              </button>
              <button
                type="button"
                className="botao"
                onClick={() => {
                  setRecusas([]);
                  setPasso(1);
                }}
              >
                Voltar
              </button>
            </Acoes>
          </form>
        )}

        {passo === 3 && aceita && (
          <>
            <p className="cadastro__nota">
              Sem plano, vale a regra do país {aceita.titular.residencia}, e a família já entra na carteira. O plano pode ser feito depois, na aba Plano.
            </p>
            <PrimeiroPlano
              familia={aceita}
              data={data}
              rotuloGravar="Cadastrar com este plano"
              aoGravar={concluir}
              outrasAcoes={
                <>
                  <button type="button" className="botao" onClick={() => concluir(null)}>
                    Cadastrar sem plano
                  </button>
                  <button type="button" className="botao-texto" onClick={() => setPasso(2)}>
                    Voltar aos bens
                  </button>
                </>
              }
            />
          </>
        )}
      </main>

      <footer className="rodape">
        <Rodape />
      </footer>
    </>
  );
}

/** País em branco tem a opção "Escolha", para o primeiro da lista não parecer a resposta. */
const OpcoesDePais = ({ paises, valor }: { paises: string[]; valor: string }) => (
  <>
    {valor === "" && <option value="">Escolha</option>}
    {(valor === "" || paises.includes(valor) ? paises : [...paises, valor]).map((x) => (
      <option key={x} value={x}>
        País {x}
      </option>
    ))}
  </>
);

const Conferir = ({ id, motivo }: { id?: string; motivo: string }) => (
  <span className="estado estado--media campo__conferir" id={id}>
    <IconeRisco /> {motivo}
  </span>
);

/** Rótulo acima, ajuda em cinza embaixo e o erro junto do campo, ligado a ele para o leitor de tela. */
function Campo({
  id,
  rotulo,
  erro,
  conferir,
  ajuda,
  largo,
  children,
}: {
  id: string;
  rotulo: string;
  erro?: string;
  /** O texto lido não trouxe este campo, ou pede que se confira. Some quando há erro: o erro diz mais. */
  conferir?: string;
  ajuda?: string;
  largo?: boolean;
  children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}) {
  const base = useId();
  const campoId = `${base}-${id}`;
  const marca = erro ? undefined : conferir;
  const descricao = [ajuda ? `${campoId}-ajuda` : "", marca ? `${campoId}-conferir` : "", erro ? `${campoId}-erro` : ""].filter(Boolean).join(" ");
  return (
    <div className={`campo${largo ? " campo--nome" : ""}${erro ? " campo--erro" : marca ? " campo--conferir" : ""}`}>
      <label htmlFor={campoId}>{rotulo}</label>
      {children({ id: campoId, ...(erro ? { "aria-invalid": true as const } : {}), ...(descricao ? { "aria-describedby": descricao } : {}) })}
      {ajuda && (
        <span className="campo__ajuda" id={`${campoId}-ajuda`}>
          {ajuda}
        </span>
      )}
      {marca && <Conferir id={`${campoId}-conferir`} motivo={marca} />}
      {erro && (
        <span className="campo__erro" id={`${campoId}-erro`}>
          {erro}
        </span>
      )}
    </div>
  );
}

const Acoes = ({ children }: { children: ReactNode }) => <p className="versoes__acoes cadastro__acoes">{children}</p>;
