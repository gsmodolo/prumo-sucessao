// A ajuda da Lina: uma aba na borda de baixo, em toda conta. A IA entende a pergunta; a resposta é do time ou do
// motor (`responder`, invariante 16), com a regra à vista e o caminho até a tela. Pergunta que nenhum tema cobre vai
// à pergunta livre: a IA redige só com a ficha de fatos da conta, e o texto só aparece se `conferirRedacao` aceitar. Aqui nada é gravado, confirmado,
// aprovado ou pago: a guarda está em arquitetura.test.ts.
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { PERGUNTA_MAX, criarEntendedor } from "../adaptadores/entenderPergunta";
import { criarRedator } from "../adaptadores/redigirResposta";
import { type Fato, type PedidoDeAjuda, type Regra, type RespostaDaAjuda, type SugestaoDaAjuda, type TelaDaAjuda, responder, sugestoesDaAjuda } from "../dominio";
import { ColarTexto, type TextoLido } from "./ColarTexto";
import { type RotaComConta, enderecoDaTela, lerContexto, telaDaRota } from "./contextoDaConversa";
import lina from "./imagens/lina-rosto.webp";
import type { Aba } from "./rota";
import "./conversa.css";

// A mesma chave do build da anotação; sem ela, as palavras-chave respondem.
const comLLM = import.meta.env.VITE_EXTRATOR_LLM === "1";
const entender = criarEntendedor({ buscar: comLLM ? globalThis.fetch.bind(globalThis) : null });
const redigir = comLLM ? criarRedator({ buscar: globalThis.fetch.bind(globalThis) }) : null;

const ABRIR: Record<TelaDaAjuda, string> = {
  carteira: "Abrir a carteira",
  leis: "Abrir as leis",
  "nova-familia": "Abrir Nova família",
  ensaio: "Abrir a simulação",
  sinais: "Abrir Mudanças",
  familia: "Abrir a família",
  versoes: "Abrir o plano",
  cartorio: "Abrir o cartório",
  auditoria: "Abrir a auditoria",
  provas: "Abrir os testes",
  parte: "Abrir a sua página",
};

/** A primeira linha da conversa, antes de qualquer pergunta: o que dá para perguntar ali. */
const CONVITE: Record<RotaComConta["papel"], string> = {
  assessor: "Pergunte por que alguém demora a receber, o que uma regra quer dizer ou como anda o inventário.",
  titular: "Pergunte o que cada herdeiro receberia, por que alguém demora ou como ajustar o plano.",
  herdeiro: "Pergunte sobre a sua parte, o prazo ou o que fazer se discordar.",
  confirmador: "Pergunte o que a sua confirmação faz e quando o pagamento sai.",
  analista: "Pergunte sobre as confirmações, as contestações ou o pagamento.",
};

interface Fala {
  n: number;
  pergunta: string;
  resposta: RespostaDaAjuda | null;
  /** Recusa antes de enviar (CPF, e-mail, telefone). */
  recusa?: string;
  porPalavras?: boolean;
  /** Pergunta livre: os fatos da ficha que sustentam o texto redigido pela IA e conferido. */
  fonte?: Fato[];
}

interface Props {
  rota: RotaComConta;
  aba: Aba;
  regras: readonly Regra[];
  /** Leva a uma tela, mesmo que o endereço seja o de agora. */
  aoIr: (endereco: string) => void;
  /** O formulário de Nova família já tem algo digitado. */
  cadastroEscrito: boolean;
  aoLerTexto: (t: TextoLido) => void;
}

export function Conversa({ rota, aba, regras, aoIr, cadastroEscrito, aoLerTexto }: Props) {
  const [aberta, setAberta] = useState(false);
  const [falas, setFalas] = useState<Fala[]>([]);
  const [pergunta, setPergunta] = useState("");
  const [lendo, setLendo] = useState(false);
  const [colando, setColando] = useState(false);
  const id = useId();
  const botao = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const registro = useRef<HTMLDivElement>(null);
  const viva = useRef(true);
  const n = useRef(0);

  useEffect(() => {
    viva.current = true;
    return () => {
      viva.current = false;
    };
  }, []);
  // A pergunta mais nova fica no alto da conversa, com a resposta inteira abaixo dela.
  useEffect(() => {
    const ultima = registro.current?.querySelector<HTMLElement>(".fala:last-of-type");
    if (ultima && registro.current) registro.current.scrollTop = ultima.offsetTop - registro.current.offsetTop;
  }, [falas, aberta]);

  const abrir = () => {
    setAberta(true);
    requestAnimationFrame(() => campo.current?.focus());
  };
  const recolher = () => {
    setAberta(false);
    setColando(false);
  };
  const fechar = () => {
    recolher();
    requestAnimationFrame(() => botao.current?.focus());
  };
  const juntar = (f: Omit<Fala, "n">) => setFalas((x) => [...x, { ...f, n: ++n.current }]);
  /** O contexto é lido na hora: a família, o plano e o inventário podem ter mudado desde a última pergunta. */
  const dizer = (texto: string, pedido: PedidoDeAjuda, porPalavras = false) => juntar({ pergunta: texto, resposta: responder(pedido, lerContexto(rota, regras)), porPalavras });

  const perguntar = async (e: FormEvent) => {
    e.preventDefault();
    const texto = pergunta.trim();
    if (texto === "" || lendo) return;
    setLendo(true);
    const r = await entender(texto, lerContexto(rota, regras));
    if (!viva.current) return;
    if (r.origem === null) {
      setLendo(false);
      juntar({ pergunta: texto, resposta: null, recusa: r.motivo });
      return;
    }
    // Nenhum tema serve, e não é conselho nem ordem: a IA tenta redigir com os fatos da conta.
    const livre = r.origem === "llm" && r.pedido.tema === null && r.pedido.recado !== "conselho" && r.pedido.recado !== "acao";
    const redacao = livre && redigir ? await redigir(texto, lerContexto(rota, regras, true)) : null;
    if (!viva.current) return;
    setLendo(false);
    setPergunta("");
    if (redacao?.ok) {
      const vistas = new Set<string>();
      const citadas = redacao.fatos.flatMap((f) => f.regras).filter((x) => !vistas.has(`${x.id}@${x.versao}`) && vistas.add(`${x.id}@${x.versao}`));
      juntar({ pergunta: texto, resposta: { texto: redacao.texto, regras: citadas.slice(0, 3), sugestoes: [] }, fonte: redacao.fatos.filter((f) => !f.texto.startsWith("Regra ")) });
      return;
    }
    const recado = redacao && !redacao.ok && (redacao.recado === "conselho" || redacao.recado === "acao") ? redacao.recado : null;
    dizer(texto, recado ? { ...r.pedido, recado } : r.pedido, r.origem === "palavras" && r.pedido.tema !== "regra");
  };

  const ir = (tela: TelaDaAjuda) => {
    aoIr(enderecoDaTela(tela, rota));
    // No celular a folha cobre a tela: ela se recolhe para a pessoa ver aonde chegou.
    if (window.matchMedia("(max-width: 640px)").matches) fechar();
  };

  const tela = telaDaRota(rota, aba);
  const contexto = aberta ? lerContexto(rota, regras) : null;
  const clienteNovo = rota.papel === "assessor";
  const sugestoes = contexto ? sugestoesDaAjuda(contexto, tela).slice(0, clienteNovo ? 2 : 3) : [];

  return (
    <>
      {!aberta && (
        <button type="button" ref={botao} className="conversa__aba" aria-expanded={false} onClick={abrir}>
          <img src={lina} alt="" width={26} height={34} />
          Ajuda da Lina
        </button>
      )}
      {aberta && (
        <section
          className="conversa"
          aria-labelledby={`${id}-titulo`}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();
            fechar();
          }}
        >
          <header className="conversa__topo">
            <img src={lina} alt="" width={34} height={44} />
            <div>
              <h2 id={`${id}-titulo`}>Ajuda da Lina</h2>
              <p>A IA entende a pergunta. Os fatos e os números vêm das regras e da simulação.</p>
            </div>
            <button type="button" className="conversa__fechar" onClick={fechar}>
              Fechar
            </button>
          </header>

          <div className="conversa__meio" ref={registro}>
            {falas.length === 0 && <p className="fala__resposta conversa__convite">{CONVITE[rota.papel]}</p>}
            <div role="log" aria-label="Conversa" aria-live="polite">
              {falas.map((f) => (
                <article key={f.n} className="fala">
                  <p className="fala__pergunta">
                    <span className="so-leitor">Você perguntou: </span>
                    {f.pergunta}
                  </p>
                  {f.recusa && <p className="fala__texto">{f.recusa}</p>}
                  {f.resposta && (
                    <Resposta resposta={f.resposta} aqui={tela} aoIr={ir} aoPedir={(s) => dizer(s.rotulo, s.pedido)}>
                      {f.porPalavras && <p className="fala__modo">Entendida por palavras-chave, sem IA.</p>}
                      {f.fonte && <Fonte fatos={f.fonte} />}
                    </Resposta>
                  )}
                </article>
              ))}
            </div>

            {colando ? (
              <ColarTexto
                temAlgo={cadastroEscrito}
                aoFechar={() => {
                  setColando(false);
                  campo.current?.focus();
                }}
                aoLer={(t) => {
                  juntar({ pergunta: "Tenho um cliente novo", resposta: { texto: "Preenchi o formulário com o que li. Confira cada campo. Nada foi cadastrado.", regras: [], sugestoes: [] } });
                  aoLerTexto(t);
                  // O formulário é o que a pessoa confere agora: a conversa sai da frente, e o foco vai para o que foi lido.
                  recolher();
                  aoIr(enderecoDaTela("nova-familia", rota));
                }}
              />
            ) : (
              <div className="conversa__prontas" role="group" aria-label="Perguntas prontas">
                {clienteNovo && (
                  <button type="button" className="pronta" onClick={() => setColando(true)}>
                    Tenho um cliente novo
                  </button>
                )}
                {sugestoes.map((s) => (
                  <button key={s.rotulo} type="button" className="pronta" onClick={() => dizer(s.rotulo, s.pedido)}>
                    {s.rotulo}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form className="conversa__pe" onSubmit={perguntar}>
            <label className="so-leitor" htmlFor={`${id}-pergunta`}>
              Sua pergunta
            </label>
            <input
              id={`${id}-pergunta`}
              ref={campo}
              type="text"
              autoComplete="off"
              maxLength={PERGUNTA_MAX}
              placeholder="Escreva a pergunta"
              value={pergunta}
              readOnly={lendo}
              onChange={(e) => setPergunta(e.target.value)}
            />
            <button type="submit" className="botao botao--principal" disabled={pergunta.trim() === "" || lendo}>
              {lendo ? "Lendo…" : "Perguntar"}
            </button>
          </form>
        </section>
      )}
    </>
  );
}

interface PropsDaResposta {
  resposta: RespostaDaAjuda;
  /** A tela à vista: não se oferece ir para onde já se está. */
  aqui: TelaDaAjuda;
  aoIr: (t: TelaDaAjuda) => void;
  aoPedir: (s: SugestaoDaAjuda) => void;
  children?: ReactNode;
}

function Resposta({ resposta, aqui, aoIr, aoPedir, children }: PropsDaResposta) {
  const { texto, regras, ir, sugestoes } = resposta;
  return (
    <div className="fala__resposta">
      <p className="fala__texto">
        <span className="so-leitor">Lina: </span>
        {texto}
      </p>
      {regras.map((r) => (
        <details key={`${r.id}@${r.versao}`} className="recolhido fala__regra" open={regras.length === 1}>
          <summary>
            § {r.id}, {r.titulo}
          </summary>
          <blockquote>
            {r.texto}
            <footer>
              Regra {r.ficticia ? "FICTÍCIA " : ""}do país {r.pais}, versão {r.versao}
              {r.inspiracao && <span className="fala__origem">De onde vem: {r.inspiracao}</span>}
            </footer>
          </blockquote>
        </details>
      ))}
      {ir && ir !== aqui && (
        <button type="button" className="botao-texto" onClick={() => aoIr(ir)}>
          {ABRIR[ir]}
        </button>
      )}
      {sugestoes.length > 0 && (
        <div className="conversa__prontas" role="group" aria-label="Perguntas prontas">
          {sugestoes.map((s) => (
            <button key={s.rotulo} type="button" className="pronta" onClick={() => aoPedir(s)}>
              {s.rotulo}
            </button>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

/** O que sustenta a resposta redigida: os fatos do motor que ela cita, como estão na ficha. */
function Fonte({ fatos }: { fatos: Fato[] }) {
  return (
    <>
      {fatos.length > 0 && (
        <details className="recolhido fala__regra">
          <summary>De onde veio</summary>
          <ul className="fala__fatos">
            {fatos.map((f) => (
              <li key={f.id}>{f.texto}</li>
            ))}
          </ul>
        </details>
      )}
      <p className="fala__modo">Redigida pela IA só com dados da simulação e das regras. Cada número foi conferido.</p>
    </>
  );
}
