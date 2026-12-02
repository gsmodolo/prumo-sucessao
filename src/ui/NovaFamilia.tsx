// Cadastro de família nova, em 3 passos curtos: pessoas → bens → plano (opcional). Quem recusa é o motor
// (`cadastrarFamilia`), e cada motivo aparece junto ao campo. Sem campo de CPF nem de documento: só dados
// FICTÍCIOS. Ao terminar, a família entra na carteira (adaptador `familias.ts`) e abre na simulação.
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { cadastrar, carregarFamilias, criarPlano, guardarFamilias, idParaFamilia } from "../adaptadores/familias";
import { hoje } from "../adaptadores/relogio";
import { exemploDeFamiliaNova } from "../dados";
import { type FamiliaNaCarteira, type Familia, type Plano, type Recusa, type Regra, cadastrarFamilia } from "../dominio";
import { reais } from "./formato";
import {
  type BemNoFormulario,
  type FormularioDeFamilia,
  type PessoaNoFormulario,
  TIPOS,
  VINCULOS,
  doRascunho,
  lerValor,
  paraRascunho,
  passoDaRecusa,
  proximoId,
} from "./formularioDeFamilia";
import { Marca } from "./Marca";
import { MenuDaConta } from "./MenuDaConta";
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
}

export function NovaFamilia({ regras, entradas }: Props) {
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

  const [form, setForm] = useState<FormularioDeFamilia>(() => ({
    nome: "",
    titular: { nome: "", nascimento: "", residencia: paisInicial },
    pessoas: [pessoaVazia("pessoa-1", paisInicial)],
    bens: [bemVazio("bem-1", paisInicial)],
  }));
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
  const mudarPessoa = (i: number, p: Partial<PessoaNoFormulario>) =>
    mudar({ ...form, pessoas: form.pessoas.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const mudarBem = (i: number, b: Partial<BemNoFormulario>) => mudar({ ...form, bens: form.bens.map((x, j) => (j === i ? { ...x, ...b } : x)) });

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
        <div className="mastro__dentro">
          <div className="mastro__barra">
            <Marca />
            <nav className="trilha" aria-label="Você está em">
              <a href="#/carteira">Carteira</a>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Nova família</span>
            </nav>
            <p className="ficticio">Demonstração, dados FICTÍCIOS</p>
            <MenuDaConta papel="assessor" />
          </div>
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
            <button
              type="button"
              className="botao-texto"
              onClick={() => {
                mudar(doRascunho(exemploDeFamiliaNova));
                setRecusas([]);
              }}
            >
              Preencher com exemplo
            </button>
          )}
        </div>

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
            <Campo id="nome" rotulo="Sobrenome da família" erro={erroDe("nome")}>
              {(p) => <input {...p} type="text" autoComplete="off" value={form.nome} onChange={(e) => mudar({ ...form, nome: e.target.value })} />}
            </Campo>

            <fieldset className="cadastro__pessoa cadastro__pessoa--titular">
              <legend>Titular</legend>
              <div className="cadastro__linha">
                <Campo id="titular.nome" rotulo="Nome" erro={erroDe("titular.nome")} largo>
                  {(p) => (
                    <input {...p} type="text" autoComplete="off" value={form.titular.nome} onChange={(e) => mudar({ ...form, titular: { ...form.titular, nome: e.target.value } })} />
                  )}
                </Campo>
                <Campo id="titular.nascimento" rotulo="Nascimento" erro={erroDe("titular.nascimento")}>
                  {(p) => (
                    <input
                      {...p}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="dd/mm/aaaa"
                      value={form.titular.nascimento}
                      onChange={(e) => mudar({ ...form, titular: { ...form.titular, nascimento: e.target.value } })}
                    />
                  )}
                </Campo>
                <Campo id="titular.residencia" rotulo="Mora no país" erro={erroDe("titular.residencia")}>
                  {(p) => (
                    <select {...p} value={form.titular.residencia} onChange={(e) => mudar({ ...form, titular: { ...form.titular, residencia: e.target.value } })}>
                      {paises.map((x) => (
                        <option key={x} value={x}>
                          País {x}
                        </option>
                      ))}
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
                      <Campo id={`${campo}.nome`} rotulo="Nome" erro={erroDe(`${campo}.nome`) ?? erroDe(`${campo}.id`)} largo>
                        {(p) => <input {...p} type="text" autoComplete="off" value={pessoa.nome} onChange={(e) => mudarPessoa(i, { nome: e.target.value })} />}
                      </Campo>
                      <Campo id={`${campo}.vinculo`} rotulo="Vínculo com o titular" erro={erroDe(`${campo}.vinculo`)}>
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
                      <Campo id={`${campo}.nascimento`} rotulo="Nascimento" erro={erroDe(`${campo}.nascimento`)}>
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
                      <Campo id={`${campo}.residencia`} rotulo="Mora no país" erro={erroDe(`${campo}.residencia`)}>
                        {(p) => (
                          <select {...p} value={pessoa.residencia} onChange={(e) => mudarPessoa(i, { residencia: e.target.value })}>
                            {paises.map((x) => (
                              <option key={x} value={x}>
                                País {x}
                              </option>
                            ))}
                          </select>
                        )}
                      </Campo>
                    </div>
                    {tipo === "companheiro" && (
                      <label className="marcar">
                        <input type="checkbox" checked={pessoa.comEscritura} onChange={(e) => mudarPessoa(i, { comEscritura: e.target.checked })} />
                        <span>A união tem escritura pública</span>
                      </label>
                    )}
                    {tipo === "neto" && (
                      <Campo id={`${campo}.filhoDe`} rotulo="Filho ou filha de" erro={erroDe(`${campo}.filhoDe`)}>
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
                    <Campo id={`${campo}.descricao`} rotulo="Descrição" erro={erroDe(`${campo}.descricao`) ?? erroDe(`${campo}.id`)} largo>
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
                    <Campo id={`${campo}.tipo`} rotulo="Tipo" erro={erroDe(`${campo}.tipo`)}>
                      {(p) => (
                        <select {...p} value={bem.tipo} onChange={(e) => mudarBem(i, { tipo: e.target.value as BemNoFormulario["tipo"] })}>
                          {TIPOS.map((t) => (
                            <option key={t.valor} value={t.valor}>
                              {t.rotulo}
                            </option>
                          ))}
                        </select>
                      )}
                    </Campo>
                    <Campo id={`${campo}.pais`} rotulo="Fica no país" erro={erroDe(`${campo}.pais`)}>
                      {(p) => (
                        <select {...p} value={bem.pais} onChange={(e) => mudarBem(i, { pais: e.target.value })}>
                          {paises.map((x) => (
                            <option key={x} value={x}>
                              País {x}
                            </option>
                          ))}
                        </select>
                      )}
                    </Campo>
                    <Campo id={`${campo}.valor`} rotulo="Valor (R$)" erro={erroDe(`${campo}.valor`)}>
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

/** Rótulo acima, ajuda em cinza embaixo e o erro junto do campo, ligado a ele para o leitor de tela. */
function Campo({
  id,
  rotulo,
  erro,
  ajuda,
  largo,
  children,
}: {
  id: string;
  rotulo: string;
  erro?: string;
  ajuda?: string;
  largo?: boolean;
  children: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}) {
  const base = useId();
  const campoId = `${base}-${id}`;
  const descricao = [ajuda ? `${campoId}-ajuda` : "", erro ? `${campoId}-erro` : ""].filter(Boolean).join(" ");
  return (
    <div className={`campo${largo ? " campo--nome" : ""}${erro ? " campo--erro" : ""}`}>
      <label htmlFor={campoId}>{rotulo}</label>
      {children({ id: campoId, ...(erro ? { "aria-invalid": true as const } : {}), ...(descricao ? { "aria-describedby": descricao } : {}) })}
      {ajuda && (
        <span className="campo__ajuda" id={`${campoId}-ajuda`}>
          {ajuda}
        </span>
      )}
      {erro && (
        <span className="campo__erro" id={`${campoId}-erro`}>
          {erro}
        </span>
      )}
    </div>
  );
}

const Acoes = ({ children }: { children: ReactNode }) => <p className="versoes__acoes cadastro__acoes">{children}</p>;
