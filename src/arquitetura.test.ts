// Guardas de arquitetura: transformam as regras de docs/arquitetura.md em teste.
// Se um destes testes ficar vermelho, a correção é no código, não no teste.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(import.meta.dirname);
const DOMINIO = join(SRC, "dominio");

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

function semComentarios(codigo: string): string {
  return codigo.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function importacoes(codigo: string): string[] {
  const padrao = /(?:from\s*|import\s*\(\s*|import\s+)(["'`])([^"'`]+)\1/g;
  return [...codigo.matchAll(padrao)].map((m) => m[2]!);
}

const rel = (caminho: string) => relative(SRC, caminho).split(sep).join("/");
const todos = arquivos(SRC);
const doMotor = todos.filter((a) => a.startsWith(DOMINIO + sep));
const foraDoMotor = todos.filter((a) => !a.startsWith(DOMINIO + sep));
const contextoDe = (caminho: string) => relative(DOMINIO, caminho).split(sep)[0];

// As setas do mapa em docs/arquitetura.md incluem dependências só de tipos.
const dependenciasPorContexto: Readonly<Record<string, readonly string[]>> = {
  cadastro: ["regras"],
  regras: [],
  ensaio: ["cadastro", "regras"],
  sinais: ["cadastro", "ensaio", "regras"],
  carteira: ["cadastro", "ensaio", "regras"],
  cartorio: ["cadastro", "ensaio", "regras"],
  auditoria: ["cartorio", "regras"],
  explicacao: ["cadastro", "carteira", "ensaio", "regras"],
};

describe("arquitetura", () => {
  it("o motor só importa arquivos do próprio motor (sem React, UI, adaptadores ou pacotes)", () => {
    const violacoes = doMotor.flatMap((arquivo) =>
      importacoes(semComentarios(readFileSync(arquivo, "utf8")))
        .filter((alvo) => !alvo.startsWith(".") || !resolve(dirname(arquivo), alvo).startsWith(DOMINIO))
        .map((alvo) => `${rel(arquivo)} importa "${alvo}"`),
    );
    expect(violacoes).toEqual([]);
  });

  it("o motor é puro: sem relógio, aleatoriedade, rede ou navegador", () => {
    const proibidos: [RegExp, string][] = [
      [/\bDate\.now\s*\(/, "Date.now()"],
      [/\bnew\s+Date\s*\(\s*\)/, "new Date() sem argumento"],
      [/\bMath\.random\s*\(/, "Math.random()"],
      [/\bcrypto\.(randomUUID|getRandomValues)\b/, "aleatoriedade de crypto"],
      [/\bfetch\s*\(/, "fetch()"],
      [/\b(window|document|localStorage|sessionStorage|navigator)\b/, "API do navegador"],
    ];
    const violacoes = doMotor.flatMap((arquivo) => {
      const codigo = semComentarios(readFileSync(arquivo, "utf8"));
      return proibidos.filter(([re]) => re.test(codigo)).map(([, nome]) => `${rel(arquivo)} usa ${nome}`);
    });
    expect(violacoes).toEqual([]);
  });

  it("um contexto importa outro só pela interface (o index.ts do contexto)", () => {
    const violacoes = doMotor.flatMap((arquivo) => {
      const origem = contextoDe(arquivo);
      return importacoes(semComentarios(readFileSync(arquivo, "utf8")))
        .filter((alvo) => alvo.startsWith("."))
        .map((alvo) => resolve(dirname(arquivo), alvo))
        .filter((alvo) => alvo.startsWith(DOMINIO + sep))
        .filter((alvo) => {
          const destino = relative(DOMINIO, alvo).split(sep);
          const outroContexto = destino.length > 1 && destino[0] !== origem;
          const fundo = destino.length > 2 || (destino.length === 2 && !/^index(\.tsx?)?$/.test(destino[1]!));
          return outroContexto && fundo;
        })
        .map((alvo) => `${rel(arquivo)} entra em ${rel(alvo)}`);
    });
    expect(violacoes).toEqual([]);
  });

  it("as dependências entre contextos seguem as direções do mapa", () => {
    const violacoes = doMotor
      .filter((arquivo) => arquivo !== join(DOMINIO, "index.ts"))
      .flatMap((arquivo) => {
        const origem = contextoDe(arquivo)!;
        const permitidos = dependenciasPorContexto[origem] ?? [];
        return importacoes(semComentarios(readFileSync(arquivo, "utf8")))
          .filter((alvo) => alvo.startsWith("."))
          .map((alvo) => resolve(dirname(arquivo), alvo))
          .filter((alvo) => alvo === DOMINIO || alvo.startsWith(DOMINIO + sep))
          .map((alvo) => alvo === DOMINIO ? "index.ts do motor" : contextoDe(alvo)!)
          .filter((destino) => destino !== origem && !permitidos.includes(destino))
          .map((destino) => `${rel(arquivo)} depende de ${destino}`);
      });
    expect(violacoes).toEqual([]);
  });

  it("fora do motor, só se importa a interface pública do motor (dominio/index.ts)", () => {
    const violacoes = foraDoMotor.flatMap((arquivo) =>
      importacoes(semComentarios(readFileSync(arquivo, "utf8")))
        .filter((alvo) => alvo.startsWith("."))
        .map((alvo) => resolve(dirname(arquivo), alvo))
        .filter((alvo) => alvo.startsWith(DOMINIO + sep))
        .filter((alvo) => !/^index(\.tsx?)?$/.test(relative(DOMINIO, alvo)))
        .map((alvo) => `${rel(arquivo)} entra em ${rel(alvo)}`),
    );
    expect(violacoes).toEqual([]);
  });

  it("a conversa não grava, confirma, aprova nem paga: só lê (invariante 16)", () => {
    const daConversa = [
      "ui/Conversa.tsx",
      "ui/ColarTexto.tsx",
      "ui/contextoDaConversa.ts",
      "ui/ensaioDoCaso.ts",
      "adaptadores/entenderPergunta.ts",
      "adaptadores/leitorDeFamilia.ts",
      "adaptadores/redigirResposta.ts",
    ];
    const proibido =
      /^(transicionar|abrirCaso\w*|executar\w*|emitirParecer\w*|receberSinal|anexar|escolherSaida|adiantarDias|reiniciar\w*|versionar|iniciarHistorico|refazerHistorico|confirmar(Suspeita|\w*Evento)?|descartar\w*|aprovar\w*|recusarProposta|aplicarPropostas|guardar\w*|gravar|criarPlano|corrigirPlano|cadastrar(Familia)?|\* as .*)$/;
    const violacoes = daConversa.flatMap((arquivo) => {
      const codigo = semComentarios(readFileSync(join(SRC, arquivo), "utf8"));
      const nomes = [...codigo.matchAll(/import\s+(?:type\s+)?([\s\S]*?)\s+from\s*["']/g)].flatMap((m) =>
        m[1]!
          .replace(/[{}]/g, "")
          .split(",")
          .map((n) => n.trim().replace(/^type\s+/, "").replace(/(?<!^\*)\s+as\s+\w+$/, "")),
      );
      const ruins = nomes.filter((n) => proibido.test(n)).map((n) => `${arquivo} importa ${n}`);
      if (/\blocalStorage\b|\bsessionStorage\b/.test(codigo)) ruins.push(`${arquivo} usa o armazenamento`);
      return ruins;
    });
    expect(violacoes).toEqual([]);
  });

  it("nenhum texto do produto usa linguagem de recomendação (invariante 8, checagem estática)", () => {
    const proibidas = [/\brecomendamos\b/i, /\bvocê deveria\b/i, /\baconselhamos\b/i, /\bsugerimos\b/i, /\bo melhor investimento\b/i, /\bconvém\b/i, /\bvale a pena\b/i, /\bo ideal é\b/i];
    const violacoes = todos.flatMap((arquivo) => {
      const codigo = readFileSync(arquivo, "utf8");
      return proibidas.filter((re) => re.test(codigo)).map((re) => `${rel(arquivo)} contém ${re}`);
    });
    expect(violacoes).toEqual([]);
  });

  it("nenhum dado parece um CPF (os dados são FICTÍCIOS)", () => {
    const cpf = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/;
    const violacoes = todos.filter((arquivo) => cpf.test(readFileSync(arquivo, "utf8"))).map(rel);
    expect(violacoes).toEqual([]);
  });
});

describe("arquitetura: servidor e segredos (regra 5 do edital)", () => {
  const API = resolve(SRC, "..", "api");
  const doServidor = arquivos(API);

  it("a função do servidor (api/) não importa nada de src/", () => {
    expect(doServidor.length).toBeGreaterThan(0);
    const violacoes = doServidor.flatMap((arquivo) =>
      importacoes(semComentarios(readFileSync(arquivo, "utf8")))
        .filter((alvo) => !alvo.startsWith(".") || resolve(dirname(arquivo), alvo).startsWith(SRC + sep))
        .map((alvo) => `${relative(API, arquivo)} importa "${alvo}"`),
    );
    expect(violacoes).toEqual([]);
  });

  it("o navegador não lê segredo: nada de process.env, e nenhuma variável VITE_ com cara de chave", () => {
    const violacoes = todos.flatMap((arquivo) => {
      const codigo = semComentarios(readFileSync(arquivo, "utf8"));
      const ruins = [...codigo.matchAll(/import\.meta\.env\.(\w+)/g)].map((m) => m[1]!).filter((nome) => /KEY|CHAVE|SECRET|SEGREDO|TOKEN|DEEPSEEK/i.test(nome));
      if (/\bprocess\.env\b/.test(codigo)) ruins.push("process.env");
      return ruins.map((r) => `${rel(arquivo)} lê ${r}`);
    });
    expect(violacoes).toEqual([]);
  });
});
