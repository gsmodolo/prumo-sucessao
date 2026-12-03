// O "Como usar" de cada tela: um balão por vez, preso ao elemento que explica, com o resto da tela escurecido.
// Abre só quando alguém pede (menu da conta ou entrada), nunca sozinho. Esc fecha; as setas andam.
// O texto e os alvos estão em `guiaDasTelas.ts`; aqui só se acha o elemento, se rola até ele e se posiciona o balão.
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { type PassoDoGuia, type Proximo, guiaDe } from "./guiaDasTelas";
import "./guia.css";

// ——— Quem pediu o guia (menu da conta, entrada, o próprio guia ao seguir a história) ———
type Pedido = { chave: string | null; n: number };
let pedido: Pedido | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

/** Abre o guia de uma tela; sem chave, o da tela à vista. */
export function abrirGuia(chave: string | null = null) {
  pedido = { chave, n: (pedido?.n ?? 0) + 1 };
  avisar();
}
export function fecharGuia() {
  pedido = null;
  avisar();
}
function usePedido(): Pedido | null {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => pedido,
  );
}

// ——— Achar o elemento ———
const visivel = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 2 && r.height > 2 && !el.closest("[hidden]");
};

/** O primeiro alvo visível. Um título leva à seção que ele nomeia, se ela couber na tela. */
function achar(alvo: string[] | undefined): HTMLElement | null {
  for (const seletor of alvo ?? []) {
    const el = [...document.querySelectorAll<HTMLElement>(seletor)].find(visivel);
    if (!el) continue;
    if (/^H[23]$/.test(el.tagName) && el.id) {
      const secao = el.closest<HTMLElement>(`[aria-labelledby="${el.id}"]`);
      if (secao && secao.getBoundingClientRect().height < window.innerHeight * 0.7) return secao;
    }
    return el;
  }
  // Um título só para leitor de tela (como "Antes e depois") não serve de alvo, mas a seção dele serve.
  for (const seletor of alvo ?? []) {
    const el = document.querySelector<HTMLElement>(seletor);
    const secao = el?.id ? el.closest<HTMLElement>(`[aria-labelledby="${el.id}"]`) : null;
    if (secao && visivel(secao)) return secao;
  }
  return null;
}

/**
 * Um balão vale para a tela como ela está agora: o que tem alvo só aparece se o alvo estiver à vista, e o que
 * tem `soSe` só aparece se uma daquelas partes estiver à vista (o inventário ainda fechado, por exemplo).
 */
function seAplica(p: PassoDoGuia): boolean {
  if (p.soSe && !achar(p.soSe)) return false;
  return !p.alvo || achar(p.alvo) !== null;
}

const ESTREITA = 640;
const MARGEM = 16;
const FOLGA = 8;
const reduzido = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Caixa {
  top: number;
  left: number;
  width: number;
  height: number;
}
const mesma = (a: Caixa | null, b: Caixa | null) =>
  a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);

/** Onde o balão fica: embaixo do alvo, ou em cima; se não couber, no canto de baixo. No celular, sempre embaixo, na largura da tela. */
function posicao(alvo: Caixa | null, balao: { w: number; h: number }): CSSProperties {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw <= ESTREITA) return { left: MARGEM / 2, right: MARGEM / 2, bottom: MARGEM / 2 };
  if (!alvo) return { left: Math.max(MARGEM, (vw - balao.w) / 2), top: Math.max(MARGEM, (vh - balao.h) / 2) };
  const left = Math.min(Math.max(MARGEM, alvo.left), vw - balao.w - MARGEM);
  const abaixo = alvo.top + alvo.height + FOLGA + 12;
  if (abaixo + balao.h + MARGEM <= vh) return { left, top: abaixo };
  const acima = alvo.top - FOLGA - 12 - balao.h;
  if (acima >= MARGEM) return { left, top: acima };
  return { right: MARGEM, bottom: MARGEM };
}

interface Props {
  /** A chave da tela à vista (`chaveDaTela`). */
  tela: string;
  /** Vai a um endereço, como os links da página. */
  aoIr: (endereco: string) => void;
}

export function Guia({ tela, aoIr }: Props) {
  const p = usePedido();
  const chave = p ? (p.chave ?? tela) : null;
  const guia = chave ? guiaDe(chave) : null;
  /** O balão à vista, como índice na lista inteira; -1 enquanto a tela ainda monta. */
  const [i, setI] = useState(-1);
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  const [tamanho, setTamanho] = useState({ w: 360, h: 200 });
  const balao = useRef<HTMLDivElement>(null);
  const antes = useRef<Element | null>(null);
  const telaAtual = useRef(tela);
  telaAtual.current = tela;

  // Pedido sem chave vira o da tela à vista. Um pedido novo espera a tela aparecer (até 1,5 s) e começa
  // no primeiro balão que se aplica a ela.
  useEffect(() => {
    if (!p) return;
    if (p.chave === null) return abrirGuia(tela);
    setI(-1);
    const g = guiaDe(p.chave);
    if (!g) return;
    let espera = 0;
    const t = setInterval(() => {
      const primeiro = g.passos.findIndex(seAplica);
      const comAlvo = primeiro >= 0 && (!g.passos[primeiro]!.alvo || achar(g.passos[primeiro]!.alvo));
      if (comAlvo || ++espera >= 15) {
        clearInterval(t);
        setI(Math.max(0, primeiro));
      }
    }, 100);
    return () => clearInterval(t);
    // Só o pedido novo reinicia o guia.
  }, [p?.n]);

  // A pessoa foi para outra tela por conta própria: o guia fecha. Espera um instante, porque a aba à vista
  // chega um pouco depois do endereço.
  useEffect(() => {
    if (!chave || chave === tela) return;
    const t = setTimeout(() => {
      if (pedido?.chave && pedido.chave !== telaAtual.current) fecharGuia();
    }, 400);
    return () => clearTimeout(t);
  }, [tela, chave]);

  const passo: PassoDoGuia | undefined = guia && i >= 0 ? guia.passos[i] : undefined;
  const depois = (de: number) => (guia ? guia.passos.findIndex((x, k) => k > de && seAplica(x)) : -1);
  const antesDe = (de: number) => (guia ? guia.passos.findLastIndex((x, k) => k < de && seAplica(x)) : -1);
  const avancar = () => setI((x) => (depois(x) >= 0 ? depois(x) : x));
  const voltar = () => setI((x) => (antesDe(x) >= 0 ? antesDe(x) : x));

  // Acha o alvo, rola até ele e segue a posição dele. Num balão que espera um toque, avança quando o
  // resultado do toque aparece na tela.
  useEffect(() => {
    if (!passo) return;
    let el: HTMLElement | null = null;
    let quadro = 0;
    let vivo = true;
    const seguir = () => {
      if (!vivo) return;
      if (passo.esperar && achar(passo.esperar)) {
        avancar();
        return;
      }
      if (!el || !el.isConnected) {
        el = achar(passo.alvo);
        if (el) rolarAte(el);
      }
      const r = el?.getBoundingClientRect();
      const nova = r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
      setCaixa((velha) => (mesma(velha, nova) ? velha : nova));
      quadro = requestAnimationFrame(seguir);
    };
    setCaixa(null);
    quadro = requestAnimationFrame(seguir);
    return () => {
      vivo = false;
      cancelAnimationFrame(quadro);
    };
  }, [passo]);

  // O foco vai para o balão a cada passo; ao fechar, volta para onde estava.
  useEffect(() => {
    if (!passo) return;
    if (!antes.current) antes.current = document.activeElement;
    balao.current?.focus({ preventScroll: true });
  }, [passo]);
  useEffect(() => {
    if (p || !antes.current) return;
    // Aberto pelo menu da conta, o foco estava num item que sumiu: volta ao botão da conta.
    const volta = antes.current === document.body ? document.querySelector<HTMLElement>(".conta__botao") : (antes.current as HTMLElement);
    volta?.focus?.({ preventScroll: true });
    antes.current = null;
  }, [p]);

  useLayoutEffect(() => {
    const b = balao.current;
    if (!b) return;
    const w = b.offsetWidth;
    const h = b.offsetHeight;
    setTamanho((t) => (t.w === w && t.h === h ? t : { w, h }));
  });

  useEffect(() => {
    if (!guia) return;
    const tecla = (e: KeyboardEvent) => {
      const dentro = balao.current?.contains(document.activeElement);
      // Esc no menu da conta ou na ajuda da Lina fecha só aquilo.
      if (e.key === "Escape" && (dentro || !document.activeElement?.closest(".conta, .conversa"))) fecharGuia();
      if (!dentro) return;
      if (e.key === "ArrowRight") avancar();
      if (e.key === "ArrowLeft") voltar();
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  });

  if (!guia || !passo || p?.chave === null) return null;
  // Um balão que espera um toque nunca é o último enquanto houver balões depois dele, mesmo que ainda não se apliquem.
  const ultimo = passo.esperar ? i === guia.passos.length - 1 : depois(i) < 0;
  const numero = guia.passos.filter((x, k) => k < i && seAplica(x)).length + 1;
  const total = numero + guia.passos.filter((x, k) => k > i && seAplica(x)).length;
  const seguirHistoria = (prox: Proximo) => {
    if ("href" in prox) {
      abrirGuia(prox.chave);
      aoIr(prox.href);
      return;
    }
    const aba = document.getElementById(`aba-${prox.aba}`);
    if (!aba) return fecharGuia();
    abrirGuia(prox.chave);
    aba.click();
    window.scrollTo({ top: 0 });
  };
  const titulo = `guia-titulo-${i}`;

  return (
    <div className="guia">
      {caixa ? (
        <div
          className="guia__destaque"
          aria-hidden="true"
          style={{ top: caixa.top - 6, left: caixa.left - 6, width: caixa.width + 12, height: caixa.height + 12 }}
        />
      ) : (
        <div className="guia__veu" aria-hidden="true" />
      )}
      <div
        ref={balao}
        className="guia__balao"
        role="dialog"
        aria-modal="false"
        aria-labelledby={titulo}
        tabIndex={-1}
        style={posicao(caixa, tamanho)}
      >
        <div className="guia__topo">
          <span className="guia__passo num">
            Como usar · {numero} de {total}
          </span>
          <button type="button" className="guia__fechar" onClick={fecharGuia}>
            Fechar
          </button>
        </div>
        <h2 id={titulo} className="guia__titulo">
          {passo.titulo}
        </h2>
        <p className="guia__texto">{passo.texto}</p>
        {passo.lista && (
          <ol className="guia__lista">
            {passo.lista.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ol>
        )}
        <div className="guia__acoes">
          {numero > 1 && (
            <button type="button" className="botao-texto" onClick={voltar}>
              Voltar
            </button>
          )}
          {passo.esperar && !ultimo ? (
            <button
              type="button"
              className="botao-texto"
              onClick={() => (depois(i) >= 0 ? avancar() : guia.proximo ? seguirHistoria(guia.proximo) : fecharGuia())}
            >
              Pular
            </button>
          ) : !ultimo ? (
            <button type="button" className="botao botao--principal" onClick={avancar}>
              Próximo
            </button>
          ) : guia.proximo ? (
            <>
              <button type="button" className="botao-texto" onClick={fecharGuia}>
                Concluir
              </button>
              <button type="button" className="botao botao--principal" onClick={() => seguirHistoria(guia.proximo!)}>
                {guia.proximo.rotulo}
              </button>
            </>
          ) : (
            <button type="button" className="botao botao--principal" onClick={fecharGuia}>
              Concluir
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Rola até o alvo: no meio da tela, ou, no celular, perto do topo (o balão fica embaixo). */
function rolarAte(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const estreita = window.innerWidth <= ESTREITA;
  const dentro = r.top >= 72 && r.bottom <= vh * (estreita ? 0.5 : 0.85);
  if (dentro) return;
  const topo = estreita ? 72 : Math.max(72, (vh - Math.min(r.height, vh * 0.6)) / 2 - 60);
  window.scrollTo({ top: window.scrollY + r.top - topo, behavior: reduzido() ? "auto" : "smooth" });
}
