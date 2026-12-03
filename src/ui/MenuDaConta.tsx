// O menu da conta, no canto do cabeçalho de toda tela: quem está dentro, trocar de conta (1 toque, sem senha),
// o guia "Como usar esta tela", reiniciar a demonstração e sair para a entrada.
import { useEffect, useRef, useState } from "react";
import { reiniciarDemo } from "../adaptadores/reiniciar";
import { familiaRivera } from "../dados";
import { abrirGuia } from "./Guia";
import { IconeOk, IconeSeta } from "./Icones";
import { CONTAS, type Papel, contaDe } from "./rota";

/** Aviso de uma linha que sobrevive ao recarregar: a entrada mostra "Demonstração reiniciada". */
export const AVISO_REINICIO = "prumo-reiniciada";

function reiniciar() {
  reiniciarDemo();
  try {
    sessionStorage.setItem(AVISO_REINICIO, "1");
  } catch {
    // sem armazenamento: recomeça sem o aviso
  }
  // O estado em memória (caso, histórico, sinais) também volta ao começo: recarrega na entrada.
  history.replaceState(null, "", `${location.pathname}#/`);
  location.reload();
}

interface Props {
  papel: Papel;
  /** Na página de um herdeiro, quem é: o link do aviso pode ser de qualquer um deles. */
  herdeiroId?: string;
}

export function MenuDaConta({ papel, herdeiroId }: Props) {
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const conta = contaDe(papel);
  const herdeiro = familiaRivera.pessoas.find((p) => p.id === herdeiroId);
  const nome = herdeiro?.nome ?? conta.nome;
  const rotulo = herdeiro?.genero === "masculino" ? "Herdeiro" : conta.papel;

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: Event) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAberto(false);
      botao.current?.focus();
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("focusin", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("focusin", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  return (
    <div className="conta" ref={raiz}>
      <button type="button" ref={botao} className="conta__botao" aria-expanded={aberto} aria-controls="conta-menu" onClick={() => setAberto(!aberto)}>
        <span className="conta__quem">
          <span className="conta__nome">{nome}</span>
          {rotulo && <span className="conta__papel">{rotulo}</span>}
        </span>
        <span className="so-leitor">, trocar de conta</span>
        <IconeSeta />
      </button>

      <div id="conta-menu" className="conta__menu" hidden={!aberto}>
        <p className="conta__titulo" id="conta-titulo">
          Trocar de conta
        </p>
        <ul aria-labelledby="conta-titulo">
          {CONTAS.map((c) => {
            const atual = c.id === papel && nome === c.nome;
            return (
              <li key={c.id}>
                <a className="conta__opcao" href={c.href} aria-current={atual ? "true" : undefined} onClick={() => setAberto(false)}>
                  <span className="conta__quem">
                    <span className="conta__nome">{c.nome}</span>
                    {c.papel && <span className="conta__papel">{c.papel}</span>}
                  </span>
                  {atual && <IconeOk />}
                </a>
              </li>
            );
          })}
        </ul>
        <div className="conta__acoes">
          <button
            type="button"
            className="conta__acao"
            onClick={() => {
              setAberto(false);
              abrirGuia();
            }}
          >
            Como usar esta tela
          </button>
          <button type="button" className="conta__acao" onClick={reiniciar}>
            Reiniciar demonstração
          </button>
          <a className="conta__acao" href="#/">
            Sair
          </a>
        </div>
      </div>
    </div>
  );
}
