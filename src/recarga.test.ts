// Depois de um deploy, uma aba aberta antes (ou um index.html guardado) pede
// assets/index-<hash>.js que não existe mais: 404 e tela em branco.
// Duas defesas, as duas provadas aqui:
// 1. vercel.json: o HTML revalida sempre; os assets com hash ficam imutáveis.
// 2. index.html: se um script ou CSS de /assets/ falhar, recarrega UMA vez.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = resolve(import.meta.dirname, "..");
const ler = (arquivo: string) => readFileSync(join(RAIZ, arquivo), "utf8");

type Cabecalho = { key: string; value: string };
type Regra = { source: string; headers: Cabecalho[] };
const config = JSON.parse(ler("vercel.json")) as { headers: Regra[] };

const cacheDe = (source: string) =>
  config.headers.find((r) => r.source === source)?.headers.find((h) => h.key.toLowerCase() === "cache-control")
    ?.value;

describe("vercel.json: cache do HTML e dos assets", () => {
  it("o HTML (/ e /index.html) revalida sempre", () => {
    expect(cacheDe("/")).toBe("no-cache");
    expect(cacheDe("/index.html")).toBe("no-cache");
  });

  it("os assets com hash ficam um ano, imutáveis", () => {
    expect(cacheDe("/assets/(.*)")).toBe("public, max-age=31536000, immutable");
  });

  it("nenhuma regra alcança /api (a rota da LLM decide o próprio cache)", () => {
    const fontes = config.headers.map((r) => r.source);
    const alheias = fontes.filter((f) => f !== "/" && f !== "/index.html" && !f.startsWith("/assets/"));
    expect(alheias).toEqual([]);
  });
});

// --- O script de recarga do index.html, rodado com janela e armazenamento falsos ---

const html = ler("index.html");
const codigo = /<script id="recarga">([\s\S]*?)<\/script>/.exec(html)?.[1];

type Ouvinte = (evento: Record<string, unknown>) => void;

function montar(opcoes: { armazenamentoQuebrado?: boolean; jaRecarregou?: boolean } = {}) {
  const ouvintes: Record<string, Ouvinte[]> = {};
  const guardado = new Map<string, string>();
  if (opcoes.jaRecarregou) guardado.set("prumo-recarga", "1");
  let recargas = 0;
  const janela = {
    addEventListener: (tipo: string, f: Ouvinte) => (ouvintes[tipo] ??= []).push(f),
  };
  const armazenamento = {
    getItem: (k: string) => {
      if (opcoes.armazenamentoQuebrado) throw new Error("bloqueado");
      return guardado.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (opcoes.armazenamentoQuebrado) throw new Error("bloqueado");
      guardado.set(k, v);
    },
  };
  const local = { reload: () => void recargas++ };
  new Function("window", "sessionStorage", "location", codigo!)(janela, armazenamento, local);
  const disparar = (tipo: string, evento: Record<string, unknown>) => ouvintes[tipo]?.forEach((f) => f(evento));
  return { disparar, recargas: () => recargas };
}

const falhaDe = (tagName: string, url: string) =>
  tagName === "LINK" ? { target: { tagName, href: url } } : { target: { tagName, src: url } };

describe("index.html: recarrega uma vez quando um asset some", () => {
  it("o script existe e vem antes da entrada do app", () => {
    expect(codigo).toBeTruthy();
    expect(html.indexOf('id="recarga"')).toBeLessThan(html.indexOf('src="/src/main.tsx"'));
  });

  it("script ou CSS de /assets/ com 404: recarrega uma vez, nunca em laço", () => {
    const p = montar();
    p.disparar("error", falhaDe("SCRIPT", "https://x.app/assets/index-velho.js"));
    expect(p.recargas()).toBe(1);
    p.disparar("error", falhaDe("LINK", "https://x.app/assets/index-velho.css"));
    expect(p.recargas()).toBe(1);
  });

  it("CSS de /assets/ com 404 também recarrega", () => {
    const p = montar();
    p.disparar("error", falhaDe("LINK", "https://x.app/assets/index-velho.css"));
    expect(p.recargas()).toBe(1);
  });

  it("imagem quebrada ou erro de JavaScript comum não recarregam", () => {
    const p = montar();
    p.disparar("error", falhaDe("IMG", "https://x.app/assets/lina-velha.png"));
    p.disparar("error", { target: {}, message: "TypeError" });
    p.disparar("error", falhaDe("SCRIPT", "https://outro.site/x.js"));
    expect(p.recargas()).toBe(0);
  });

  it("chunk preguiçoso (vite:preloadError): recarrega e segura o erro; na 2ª vez deixa o erro seguir", () => {
    const p = montar();
    let segurado = 0;
    p.disparar("vite:preloadError", { preventDefault: () => void segurado++ });
    expect([p.recargas(), segurado]).toEqual([1, 1]);
    p.disparar("vite:preloadError", { preventDefault: () => void segurado++ });
    expect([p.recargas(), segurado]).toEqual([1, 1]);
  });

  it("se já recarregou nesta aba e o app não chegou a montar, não recarrega de novo", () => {
    const p = montar({ jaRecarregou: true });
    p.disparar("error", falhaDe("SCRIPT", "https://x.app/assets/index-velho.js"));
    expect(p.recargas()).toBe(0);
  });

  it("sem sessionStorage (modo privado restrito) não recarrega: sem trava, sem laço", () => {
    const p = montar({ armazenamentoQuebrado: true });
    p.disparar("error", falhaDe("SCRIPT", "https://x.app/assets/index-velho.js"));
    expect(p.recargas()).toBe(0);
  });

  it("o app, ao montar, apaga a trava (a próxima falha pode recarregar de novo)", () => {
    expect(ler("src/main.tsx")).toContain('sessionStorage.removeItem("prumo-recarga")');
  });
});
