// O cabeçalho da família, igual para a Rivera e para as famílias cadastradas: marca, trilha, carimbo FICTÍCIO,
// nome, dados em lista e as abas (padrão WAI-ARIA: setas andam e dão a volta; Home e End vão às pontas).
import { type KeyboardEvent, type ReactNode, useEffect } from "react";
import type { Familia } from "../dominio";
import { idadeEm, reais } from "./formato";
import { Marca } from "./Marca";
import { MenuDaConta } from "./MenuDaConta";
import type { Aba, Papel } from "./rota";

export interface AbaVisivel {
  id: Aba;
  rotulo: string;
  /** Um número ao lado do rótulo (mudanças por conferir), com o texto para o leitor de tela. */
  contagem?: { n: number; leitor: string };
}

interface Props {
  familia: Familia;
  /** null: a família ainda não tem plano. */
  planoVersao: number | null;
  herdeiros: number | null;
  ultimaMudanca: ReactNode;
  data: string;
  papel: Papel;
  abas: AbaVisivel[];
  aba: Aba;
  aoTrocarAba: (a: Aba) => void;
}

export function CabecalhoDaFamilia({ familia, planoVersao, herdeiros, ultimaMudanca, data, papel, abas, aba, aoTrocarAba }: Props) {
  const titular = familia.titular;
  const patrimonio = familia.bens.reduce((s, b) => s + b.valor, 0);

  // No celular a fileira de abas rola: a aba escolhida precisa ficar à vista.
  useEffect(() => {
    const el = document.getElementById(`aba-${aba}`);
    if (!el?.parentElement) return;
    const fila = el.parentElement;
    fila.scrollLeft = Math.max(0, el.offsetLeft - (fila.clientWidth - el.offsetWidth) / 2);
  }, [aba]);

  const teclaNaAba = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = abas.findIndex((a) => a.id === aba);
    const n = abas.length;
    const destino = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const proxima = abas[destino]!.id;
    aoTrocarAba(proxima);
    document.getElementById(`aba-${proxima}`)?.focus();
  };

  return (
    <header className="mastro">
      <div className="mastro__dentro">
        <div className="mastro__barra">
          <Marca />
          {papel === "assessor" && (
            <nav className="trilha" aria-label="Você está em">
              <a href="#/carteira">Carteira</a>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Família {familia.nome}</span>
            </nav>
          )}
          <p className="ficticio">Demonstração, dados FICTÍCIOS</p>
          <MenuDaConta papel={papel} />
        </div>

        <h1 className="mastro__titulo">Família {familia.nome}</h1>
        <dl className="mastro__dados">
          <div>
            <dt>Titular</dt>
            <dd>
              {titular.nome}, {idadeEm(titular.nascimento, data)} anos
            </dd>
          </div>
          <div className="mastro__dado--extra">
            <dt>Residência</dt>
            <dd>País {titular.residencia}</dd>
          </div>
          {/* A pessoa de confiança só confirma o falecimento: não vê patrimônio, herdeiros nem plano. */}
          {papel !== "confirmador" && (
            <>
              <div>
                <dt>Patrimônio</dt>
                <dd>{reais(patrimonio)}</dd>
              </div>
              {herdeiros !== null && (
                <div className="mastro__dado--extra">
                  <dt>Herdeiros</dt>
                  <dd>{herdeiros}</dd>
                </div>
              )}
              <div>
                <dt>Plano</dt>
                <dd>{planoVersao === null ? "Sem plano" : `Versão ${planoVersao}`}</dd>
              </div>
              <div className="mastro__dado--extra">
                <dt>Última mudança</dt>
                <dd>{ultimaMudanca}</dd>
              </div>
            </>
          )}
        </dl>

        <div className="abas" role="tablist" aria-label="Visões da família">
          {abas.map((a) => (
            <button
              key={a.id}
              id={`aba-${a.id}`}
              type="button"
              role="tab"
              className="abas__aba"
              aria-selected={aba === a.id}
              aria-controls={`painel-${a.id}`}
              tabIndex={aba === a.id ? 0 : -1}
              onClick={() => aoTrocarAba(a.id)}
              onKeyDown={teclaNaAba}
            >
              {a.rotulo}
              {a.contagem && a.contagem.n > 0 && (
                <span className="abas__contagem">
                  {a.contagem.n}
                  <span className="so-leitor"> {a.contagem.leitor}</span>
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
