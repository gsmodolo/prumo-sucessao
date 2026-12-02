// Conferir o que a IA leu no texto do assessor: (json, texto, data) → rascunho parcial. Função pura que nunca lança
// erro. A IA só aponta; entra o que está copiado no texto, conferido campo a campo, e data e valor quem lê é o
// código. O resto fica em branco e por conferir. O rascunho nunca entra sozinho na carteira (invariante 15): ele só
// preenche o formulário, e quem aceita a família é `cadastrarFamilia`, depois que uma pessoa conferiu.
import { type TipoBem, TIPOS_DE_BEM } from "../regras";
import { type TipoDeVinculo, TIPOS_DE_VINCULO, aparar, dataQueExiste } from "./cadastrar";

/** Uma pessoa como o texto a descreve. O vazio é o que o texto não diz. */
export interface PessoaNoTexto {
  id: string;
  nome: string;
  nascimento: string;
  residencia: string;
  genero?: "feminino" | "masculino";
  vinculo: TipoDeVinculo | "";
  comEscritura?: boolean;
  filhoDe?: string;
}

export interface BemNoTexto {
  id: string;
  descricao: string;
  tipo: TipoBem | "";
  pais: string;
  valor: number | null;
  beneficiarioDesignado?: string;
}

/** O rascunho com lacunas. Um `RascunhoDeFamilia` completo também cabe aqui. */
export interface RascunhoDeTexto {
  nome: string;
  titular: { id: string; nome: string; nascimento: string; residencia: string };
  pessoas: PessoaNoTexto[];
  bens: BemNoTexto[];
}

/** Um campo que a pessoa precisa conferir: o alvo é o id ("titular", "pessoa-2", "bem-1", "familia"). */
export interface CampoAConferir {
  alvo: string;
  campo: string;
  motivo: string;
}

/** O que o texto diz e não é cadastro: vontade do titular (`plano`), outro assunto, ou acima do limite. */
export interface ForaDoRascunho {
  trecho: string;
  motivo: "plano" | "outro" | "limite";
}

export interface LeituraConferida {
  rascunho: RascunhoDeTexto;
  aConferir: CampoAConferir[];
  fora: ForaDoRascunho[];
}

const MAXIMO = 20;
const NAO_DIZ = "O texto não diz.";
const NAO_ESTA = "A leitura não está no texto.";
const MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const semAcento = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const emTexto = (v: unknown) => (typeof v === "string" ? aparar(v).slice(0, 200) : "");
const objeto = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A cópia está no texto, inteira: nem dentro de outra palavra ou número, nem cortada antes do que muda o valor
 * ("800" em "800 mil", "1 milhão" em "1 milhão e 200 mil").
 */
function copiado(copia: string, texto: string): boolean {
  if (copia === "") return false;
  const depois = ["[\\p{L}\\p{N}]", "[.,/-]\\p{N}"];
  if (/\p{N}$/u.test(copia)) depois.push("\\s*(?:mil|mi|bi)", "\\s*%");
  if (/(?:milhão|milhao|milhões|milhoes|mi)$/i.test(copia)) depois.push("\\s+e\\s+(?:meio|\\p{N}+\\s*mil)");
  const corpo = copia.split(" ").map(escapar).join("\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}]|\\p{N}[.,/-])${corpo}(?!${depois.join("|")})`, "iu").test(texto);
}

/** "12/03/1958", "20 de fevereiro de 1984", "10/4/56" → data ISO que existe; senão, vazio. */
export function lerDataEscrita(escrita: string, hoje: string): string {
  const t = semAcento(aparar(escrita));
  const numeros = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(t);
  const extenso = /^(\d{1,2})[ºo°]? de ([a-z]+) (?:de )?(\d{4})$/.exec(t);
  const dia = numeros?.[1] ?? extenso?.[1];
  const mes = numeros ? Number(numeros[2]) : extenso ? MESES.indexOf(extenso[2]!) + 1 : 0;
  let ano = numeros?.[3] ?? extenso?.[3];
  if (!dia || !mes || !ano) return "";
  // Dois dígitos: acima do ano atual só pode ser 19xx; até ele, tanto pode ser 19xx como 20xx.
  if (ano.length === 2) {
    if (Number(ano) <= Number(hoje.slice(2, 4))) return "";
    ano = `19${ano}`;
  }
  const iso = `${ano}-${String(mes).padStart(2, "0")}-${dia.padStart(2, "0")}`;
  return dataQueExiste(iso) ? iso : "";
}

const UNIDADE: [RegExp, number][] = [
  [/^mil$/, 1e3],
  [/^(mi|milhao|milhoes)$/, 1e6],
];

/** "450 mil", "1,2 milhão", "1 milhão e 200 mil", "R$ 800.000" → número; senão, null. */
export function lerValorEscrito(escrito: string): number | null {
  const t = semAcento(aparar(escrito)).replace(/^r\$\s*/, "").replace(/\s*reais$/, "").replace(/\s+de$/, "");
  const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(?:\s*(mil|mi|milhao|milhoes))?(?:\s+e\s+(?:(meio)|(\d{1,3})\s*mil))?$/.exec(t);
  if (!m) return null;
  const [, inteiro, decimais, unidade, meio, mil] = m;
  const fator = unidade ? UNIDADE.find(([re]) => re.test(unidade))![1] : 1;
  if ((meio || mil) && fator !== 1e6) return null;
  const numero = Number(`${inteiro!.replace(/\./g, "")}.${decimais ?? "0"}`) * fator + (meio ? fator / 2 : 0) + Number(mil ?? 0) * 1e3;
  const valor = Math.round(numero * 100) / 100;
  return valor > 0 && valor < 1e12 ? valor : null;
}

/** O país precisa estar dito: "país B", "no A", "países A e B". Um "A" solto pode ser o artigo. */
function paisNoTexto(pais: string, texto: string): boolean {
  if (!/^[A-Z]$/.test(pais)) return false;
  return new RegExp(`(?<!\\p{L})(?:[Pp][Aa][IiÍí][Ss](?:[Ee][Ss])?\\s+[${pais}${pais.toLowerCase()}]|(?:no|do|ao|em|e|ou|pro)\\s+${pais})(?!\\p{L})`, "u").test(texto);
}

const MINUSCULAS = new Set(["da", "das", "de", "do", "dos", "e"]);
/** Nome todo em minúsculas ganha maiúscula: "jorge de lima" → "Jorge de Lima". */
function comMaiuscula(nome: string): string {
  if (nome !== nome.toLowerCase()) return nome;
  return nome
    .split(" ")
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}

/**
 * CPF, e-mail ou telefone no texto: ele não sai do navegador. Cópia em `api/_familias/rota.ts`, porque a função do
 * servidor não importa do `src/`; um teste da rota confere as duas com os mesmos exemplos.
 */
export function dadoPessoalNoTexto(texto: string): "CPF" | "e-mail" | "telefone" | null {
  if (/(?<![\d.,])\d{3}[.\s]?\d{3}[.\s]?\d{3}[-\s]?\d{2}(?![\d.,]\d|\d)/.test(texto)) return "CPF";
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(texto)) return "e-mail";
  if (/(?<![\d.,/])(?:\(?\d{2}\)?\s?)?9?\d{4}-\d{4}(?!\d)|(?<![\d.,/])\(\d{2}\)\s?9?\d{4}\s?\d{4}(?!\d)/.test(texto)) return "telefone";
  return null;
}

export function conferirRascunho(json: unknown, texto: string, hoje: string): LeituraConferida {
  const j = objeto(json);
  const aConferir: CampoAConferir[] = [];
  const fora: ForaDoRascunho[] = [];
  const conferir = (alvo: string, campo: string, motivo: string) => aConferir.push({ alvo, campo, motivo });
  /** O campo em branco entra na lista, com o motivo certo. */
  const branco = (alvo: string, campo: string, veio: string) => {
    conferir(alvo, campo, veio === "" ? NAO_DIZ : NAO_ESTA);
    return "" as const;
  };

  const nomeDe = (v: unknown, alvo: string): string => {
    const nome = emTexto(v);
    const palavras = nome.split(" ");
    for (let n = palavras.length; n > 0; n--) {
      const parte = palavras.slice(0, n).join(" ");
      if (!/\p{L}/u.test(parte) || MINUSCULAS.has(semAcento(parte)) || !copiado(parte, texto)) continue;
      if (n < palavras.length) conferir(alvo, "nome", `O texto só diz “${comMaiuscula(parte)}”.`);
      return comMaiuscula(parte);
    }
    return branco(alvo, "nome", nome);
  };
  const dataDe = (v: unknown, alvo: string): string => {
    const escrita = emTexto(v);
    const iso = copiado(escrita, texto) ? lerDataEscrita(escrita, hoje) : "";
    if (iso === "") return branco(alvo, "nascimento", escrita);
    if (/\D\d{2}$/.test(escrita)) conferir(alvo, "nascimento", "O texto traz o ano com dois dígitos.");
    return iso;
  };
  const paisDe = (v: unknown, alvo: string, campo: string): string => {
    const pais = emTexto(v).toUpperCase();
    return paisNoTexto(pais, texto) ? pais : branco(alvo, campo, pais);
  };

  const t = objeto(j.titular);
  const titular = { id: "titular", nome: nomeDe(t.nome, "titular"), nascimento: dataDe(t.nascimento, "titular"), residencia: paisDe(t.pais, "titular", "residencia") };
  const sobrenome = emTexto(j.sobrenome);
  const doTitular = titular.nome.includes(" ") ? titular.nome.split(" ").at(-1)! : "";
  const nome = /\p{L}/u.test(sobrenome) && copiado(sobrenome, texto) ? comMaiuscula(sobrenome) : doTitular || branco("familia", "nome", sobrenome);

  /** Os itens até o limite; o resto vai para fora, se o texto o confirma. */
  const ate20 = (itens: unknown[], chave: string): Record<string, unknown>[] => {
    const todos = itens.map(objeto);
    for (const x of todos.slice(MAXIMO)) {
      const trecho = emTexto(x[chave]);
      if (copiado(trecho, texto)) fora.push({ trecho, motivo: "limite" });
    }
    return todos.slice(0, MAXIMO);
  };

  const lidas = ate20(lista(j.pessoas), "nome");
  const idDaRef = new Map<string, string>();
  lidas.forEach((p, i) => {
    const ref = emTexto(p.ref);
    if (ref !== "" && !idDaRef.has(ref)) idDaRef.set(ref, `pessoa-${i + 1}`);
  });
  const pessoas = lidas.map((p, i): PessoaNoTexto => {
    const id = `pessoa-${i + 1}`;
    const escrito = emTexto(p.vinculo);
    const vinculo = TIPOS_DE_VINCULO.find((v) => v === escrito) ?? "";
    const genero = p.genero === "feminino" || p.genero === "masculino" ? p.genero : undefined;
    const pessoa: PessoaNoTexto = {
      id,
      nome: nomeDe(p.nome, id),
      nascimento: dataDe(p.nascimento, id),
      residencia: paisDe(p.pais, id, "residencia"),
      ...(genero ? { genero } : {}),
      vinculo,
    };
    if (vinculo === "" || (vinculo !== "outro" && !genero)) conferir(id, "vinculo", NAO_DIZ);
    if (vinculo === "companheiro") {
      const dito = typeof p.escritura === "boolean" && /escritura/i.test(texto);
      pessoa.comEscritura = dito && p.escritura === true;
      if (!dito) conferir(id, "comEscritura", NAO_DIZ);
    }
    if (vinculo === "neto") {
      const pai = idDaRef.get(emTexto(p.filhoDe));
      if (pai && pai !== id) pessoa.filhoDe = pai;
      else conferir(id, "filhoDe", NAO_DIZ);
    }
    return pessoa;
  });

  const bens = ate20(lista(j.bens), "descricao").map((b, i): BemNoTexto => {
    const id = `bem-${i + 1}`;
    const descricao = emTexto(b.descricao);
    const tipo = TIPOS_DE_BEM.find((x) => x === emTexto(b.tipo)) ?? "";
    const escrito = emTexto(b.valor);
    const valor = copiado(escrito, texto) ? lerValorEscrito(escrito) : null;
    if (valor === null) branco(id, "valor", escrito);
    if (tipo === "") conferir(id, "tipo", NAO_DIZ);
    const designado = tipo === "previdencia" ? idDaRef.get(emTexto(b.paraQuem)) : undefined;
    return {
      id,
      descricao: /\p{L}/u.test(descricao) && lerValorEscrito(descricao) === null && copiado(descricao, texto) ? descricao.charAt(0).toUpperCase() + descricao.slice(1) : branco(id, "descricao", descricao),
      tipo,
      pais: paisDe(b.pais, id, "pais"),
      valor,
      ...(designado ? { beneficiarioDesignado: designado } : {}),
    };
  });

  for (const f of lista(j.fora).map(objeto).slice(0, MAXIMO)) {
    // A IA às vezes emenda dois trechos com reticências: vale o primeiro que o texto confirma.
    const trecho = emTexto(f.trecho)
      .split(/\.\.\.|…/)
      .map(aparar)
      .find((x) => /\p{L}/u.test(x) && copiado(x, texto));
    if (trecho) fora.push({ trecho, motivo: f.motivo === "plano" ? "plano" : "outro" });
  }

  return { rascunho: { nome, titular, pessoas, bens }, aConferir, fora };
}
