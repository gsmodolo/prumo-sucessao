// Colar o texto de um cliente novo e ver o que a leitura trouxe. A IA lê, o motor confere (`conferirRascunho`), e a
// pessoa completa no formulário. Aqui nada é gravado: quem cadastra é o último passo do cadastro.
import { useEffect, useRef, useState } from "react";
import { criarLeitorDeFamilia } from "../adaptadores/leitorDeFamilia";
import { hoje } from "../adaptadores/relogio";
import { textoDeFamilia } from "../dados";
import { type ForaDoRascunho, type LeituraConferida, conferirRascunho } from "../dominio";
import { IconeRisco } from "./Icones";

export interface TextoLido {
  texto: string;
  origem: "llm" | "exemplo";
  conferida: LeituraConferida;
}

// A LLM só é chamada com o flag no build (o mesmo da anotação); sem ele, só o texto de exemplo tem leitura.
const lerFamilia = criarLeitorDeFamilia({ buscar: import.meta.env.VITE_EXTRATOR_LLM === "1" ? globalThis.fetch.bind(globalThis) : null });

export function ColarTexto({ temAlgo, aoLer, aoFechar }: { temAlgo: boolean; aoLer: (t: TextoLido) => void; aoFechar: () => void }) {
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const [trocar, setTrocar] = useState<TextoLido | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const vivo = useRef(true);

  useEffect(() => {
    vivo.current = true;
    campo.current?.focus();
    return () => {
      vivo.current = false;
    };
  }, []);

  const ler = async () => {
    setLendo(true);
    setErro(null);
    const r = await lerFamilia(texto);
    if (!vivo.current) return;
    setLendo(false);
    if (r.origem === null) {
      setErro(r.motivo);
      return;
    }
    const conferida = conferirRascunho(r.leitura, texto, hoje());
    const { titular, pessoas, bens } = conferida.rascunho;
    if (titular.nome === "" && pessoas.length === 0 && bens.length === 0) {
      setErro("Não há família neste texto.");
      return;
    }
    const lido: TextoLido = { texto, origem: r.origem, conferida };
    if (temAlgo) setTrocar(lido);
    else aoLer(lido);
  };

  if (trocar) {
    return (
      <div className="colar" role="alert">
        <p>O formulário já tem dados. Trocar pelo texto lido?</p>
        <div className="versoes__acoes">
          <button type="button" className="botao botao--principal" autoFocus onClick={() => aoLer(trocar)}>
            Trocar
          </button>
          <button type="button" className="botao" onClick={() => setTrocar(null)}>
            Manter o que está
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="colar"
      onSubmit={(e) => {
        e.preventDefault();
        void ler();
      }}
    >
      <label className="campo colar__campo">
        Cole o que você anotou do cliente
        <textarea
          ref={campo}
          rows={7}
          value={texto}
          readOnly={lendo}
          onChange={(e) => {
            setTexto(e.target.value);
            setErro(null);
          }}
        />
        <span className="campo__ajuda">Sem CPF, e-mail ou telefone.</span>
      </label>
      {erro && (
        <div className="erro colar__erro" role="alert">
          <p>{erro}</p>
        </div>
      )}
      <div className="versoes__acoes">
        <button type="submit" className="botao botao--principal" disabled={texto.trim() === "" || lendo}>
          {lendo ? "Lendo…" : "Ler o texto"}
        </button>
        <button
          type="button"
          className="botao-texto"
          disabled={lendo}
          onClick={() => {
            setTexto(textoDeFamilia);
            setErro(null);
          }}
        >
          Usar o texto de exemplo
        </button>
        <button type="button" className="botao-texto" onClick={aoFechar}>
          Fechar
        </button>
      </div>
    </form>
  );
}

const MOTIVO: Record<ForaDoRascunho["motivo"], string> = {
  plano: "É vontade do titular. Entra no plano, no passo 3.",
  outro: "Não é pessoa nem bem do cadastro.",
  limite: "Passa do limite de 20 por cadastro.",
};

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O que veio do texto, o que falta e o que ficou de fora, com o texto à mão para conferir. */
export function ResumoDaLeitura({ lido, faltam }: { lido: TextoLido; faltam: number }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  const { rascunho, fora } = lido.conferida;
  const n = rascunho.pessoas.length + (rascunho.titular.nome ? 1 : 0);
  return (
    <section className="lido" aria-labelledby="titulo-lido">
      <div className="secao__topo">
        <h2 id="titulo-lido" tabIndex={-1} ref={titulo}>
          {contar(n, "pessoa", "pessoas")} e {contar(rascunho.bens.length, "bem", "bens")} no texto
        </h2>
        <span className="carimbo-modo">{lido.origem === "llm" ? "Lida pela IA" : "Leitura de exemplo"}</span>
      </div>
      <div role="status">
        {faltam > 0 && (
          <p className="estado estado--media">
            <IconeRisco /> {contar(faltam, "campo", "campos")} por conferir
          </p>
        )}
      </div>
      <p className="secao__nota">Nada foi cadastrado. Confira cada campo com o texto.</p>
      {fora.length > 0 && (
        <>
          <h3 className="lido__fora-titulo">Ficou de fora</h3>
          <ul className="lido__fora">
            {fora.map((f, i) => (
              <li key={i}>
                <blockquote>{f.trecho}</blockquote>
                <span>{MOTIVO[f.motivo]}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <details className="recolhido">
        <summary>Ver o texto</summary>
        <p className="lido__texto">{lido.texto}</p>
      </details>
    </section>
  );
}
