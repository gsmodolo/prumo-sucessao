// Validador de regra: o único portão por onde uma regra (do JSON ou proposta pela LLM) entra no motor.
import { type Efeito, type Faixa, type Jurisdicao, type Regra, TIPOS_DE_BEM, type TipoBem } from "./tipos";

export type ResultadoRegra = { ok: true; regra: Regra } | { ok: false; erros: string[] };
export type ResultadoJurisdicao = { ok: true; jurisdicao: Jurisdicao } | { ok: false; erros: string[] };

type Bruto = Record<string, unknown>;

const ehObjeto = (v: unknown): v is Bruto => typeof v === "object" && v !== null && !Array.isArray(v);
const ehTexto = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const ehInteiroPositivo = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1;
const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function ehDataIso(v: unknown): v is string {
  if (typeof v !== "string") return false;
  const m = DATA_ISO.exec(v);
  if (!m) return false;
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  const diasNoMes = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
  return diasNoMes !== undefined && dia >= 1 && dia <= diasNoMes;
}

function faixa(v: unknown, campo: string, erros: string[], teto = Infinity): Faixa | undefined {
  if (!ehObjeto(v) || typeof v.min !== "number" || typeof v.max !== "number" || !Number.isFinite(v.min) || !Number.isFinite(v.max)) {
    erros.push(`efeito.${campo} deve ser uma faixa { min, max } numérica`);
    return undefined;
  }
  if (v.min < 0 || v.min > v.max || v.max > teto) {
    erros.push(`efeito.${campo} precisa de 0 ≤ min ≤ max${teto < Infinity ? ` ≤ ${teto}` : ""}`);
    return undefined;
  }
  return { min: v.min, max: v.max };
}

function tiposDeBem(tipos: unknown, erros: string[]): TipoBem[] {
  if (!Array.isArray(tipos) || tipos.length === 0 || !tipos.every((t) => TIPOS_DE_BEM.includes(t as TipoBem))) {
    erros.push(`efeito.tiposDeBem deve listar tipos entre ${TIPOS_DE_BEM.join(", ")}`);
  }
  return tipos as TipoBem[];
}

function efeito(v: unknown, erros: string[]): Efeito | undefined {
  if (!ehObjeto(v)) {
    erros.push("efeito ausente");
    return undefined;
  }
  const antes = erros.length;
  const documento = () => {
    if (!ehTexto(v.documento)) erros.push("efeito.documento é obrigatório");
    return ehTexto(v.documento) ? v.documento : "";
  };
  let e: Efeito | undefined;
  switch (v.tipo) {
    case "partilha-padrao": {
      const f = v.fracaoConjuge;
      if (typeof f !== "number" || !(f >= 0 && f <= 1)) erros.push("efeito.fracaoConjuge deve estar entre 0 e 1");
      e = { tipo: v.tipo, fracaoConjuge: f as number };
      break;
    }
    case "prazo-de-recebimento": {
      const tipos = tiposDeBem(v.tiposDeBem, erros);
      if (typeof v.comBeneficiarioDesignado !== "boolean") erros.push("efeito.comBeneficiarioDesignado deve ser true ou false");
      e = {
        tipo: v.tipo,
        tiposDeBem: tipos,
        comBeneficiarioDesignado: v.comBeneficiarioDesignado as boolean,
        prazoMeses: faixa(v.prazoMeses, "prazoMeses", erros)!,
        custoPercentual: faixa(v.custoPercentual, "custoPercentual", erros, 100)!,
      };
      break;
    }
    case "exige-representante-local":
    case "uniao-sem-escritura":
      e = {
        tipo: v.tipo,
        prazoExtraMeses: faixa(v.prazoExtraMeses, "prazoExtraMeses", erros)!,
        custoExtraPercentual: faixa(v.custoExtraPercentual, "custoExtraPercentual", erros, 100)!,
        documento: documento(),
      };
      break;
    case "imposto-de-entrada":
      e = { tipo: v.tipo, custoExtraPercentual: faixa(v.custoExtraPercentual, "custoExtraPercentual", erros, 100)! };
      break;
    case "menor-exige-tutor":
      if (!Number.isInteger(v.maioridade) || (v.maioridade as number) < 1) erros.push("efeito.maioridade deve ser um inteiro positivo");
      e = {
        tipo: v.tipo,
        maioridade: v.maioridade as number,
        prazoExtraSemTutorMeses: faixa(v.prazoExtraSemTutorMeses, "prazoExtraSemTutorMeses", erros)!,
      };
      break;
    case "verificacao-do-obito": {
      const { fonte, confirmacoesExigidas: exigidas, confirmadores, prazoContestacaoDias: prazo, documentos } = v;
      if (!ehTexto(fonte)) erros.push("efeito.fonte deve dizer o registro oficial que confere a certidão de óbito");
      if (!ehInteiroPositivo(confirmadores)) erros.push("efeito.confirmadores deve ser um inteiro ≥ 1");
      if (!ehInteiroPositivo(exigidas) || (ehInteiroPositivo(confirmadores) && exigidas > confirmadores)) {
        erros.push("efeito.confirmacoesExigidas deve ser um inteiro entre 1 e efeito.confirmadores");
      }
      if (!ehInteiroPositivo(prazo)) erros.push("efeito.prazoContestacaoDias deve ser um inteiro ≥ 1");
      if (!Array.isArray(documentos) || !documentos.every(ehTexto)) erros.push("efeito.documentos deve ser uma lista de documentos (pode ser vazia)");
      e = {
        tipo: v.tipo,
        fonte: fonte as string,
        confirmacoesExigidas: exigidas as number,
        confirmadores: confirmadores as number,
        prazoContestacaoDias: prazo as number,
        documentos: documentos as string[],
      };
      break;
    }
    case "penalidade-de-resgate": {
      const p = v.percentual;
      if (typeof p !== "number" || !(p >= 0 && p <= 100)) erros.push("efeito.percentual deve estar entre 0 e 100");
      e = { tipo: v.tipo, tiposDeBem: tiposDeBem(v.tiposDeBem, erros), percentual: p as number };
      break;
    }
    default:
      erros.push(`efeito.tipo desconhecido: ${typeof v.tipo === "string" ? v.tipo : typeof v.tipo}`);
      return undefined;
  }
  return erros.length === antes ? e : undefined;
}

export function validarRegra(dado: unknown): ResultadoRegra {
  if (!ehObjeto(dado)) return { ok: false, erros: ["a regra deve ser um objeto"] };
  const erros: string[] = [];
  const { id, pais, versao, vigenteDesde, titulo, texto, ficticia, fonte, inspiracao } = dado;

  if (!ehTexto(pais) || !/^[A-Z]{1,3}$/.test(pais)) erros.push("pais deve ser um código de 1 a 3 letras maiúsculas");
  if (typeof id !== "string" || !/^[A-Z]{1,3}-\d+$/.test(id)) erros.push("id deve ter o formato PAIS-número (ex.: B-3)");
  else if (ehTexto(pais) && !id.startsWith(`${pais}-`)) erros.push(`id ${id} não começa pelo país ${pais}`);
  if (!ehInteiroPositivo(versao)) erros.push("versao deve ser um inteiro ≥ 1");
  if (!ehDataIso(vigenteDesde)) erros.push("vigenteDesde deve ser uma data AAAA-MM-DD");
  if (!ehTexto(titulo)) erros.push("titulo é obrigatório");
  if (!ehTexto(texto)) erros.push("texto é obrigatório");
  if (typeof ficticia !== "boolean") erros.push("ficticia deve ser true ou false");
  if (ficticia === false && !(ehObjeto(fonte) && ehTexto(fonte.artigo) && ehTexto(fonte.link) && /^https:\/\//.test(fonte.link))) {
    erros.push("regra não fictícia precisa de fonte { artigo, link https }");
  }
  if (inspiracao !== undefined && !ehTexto(inspiracao)) erros.push("inspiracao, quando existe, deve ser um texto");
  const e = efeito(dado.efeito, erros);

  if (erros.length > 0 || !e) return { ok: false, erros };
  const regra: Regra = {
    id: id as string,
    pais: pais as string,
    versao: versao as number,
    vigenteDesde: vigenteDesde as string,
    titulo: titulo as string,
    texto: texto as string,
    ficticia: ficticia as boolean,
    efeito: e,
  };
  const texto_ = (x: unknown) => (typeof x === "string" ? x : "");
  if (ehObjeto(fonte)) regra.fonte = { artigo: texto_(fonte.artigo), link: texto_(fonte.link) };
  if (ehTexto(inspiracao)) regra.inspiracao = inspiracao;
  return { ok: true, regra };
}

export function validarJurisdicao(dado: unknown): ResultadoJurisdicao {
  if (!ehObjeto(dado)) return { ok: false, erros: ["a jurisdição deve ser um objeto"] };
  const erros: string[] = [];
  const { pais, nome, regras } = dado;
  if (!ehTexto(pais) || !/^[A-Z]{1,3}$/.test(pais)) erros.push("pais deve ser um código de 1 a 3 letras maiúsculas");
  if (!ehTexto(nome)) erros.push("nome é obrigatório");
  if (!Array.isArray(regras)) return { ok: false, erros: [...erros, "regras deve ser uma lista"] };

  const validas: Regra[] = [];
  const vistas = new Set<string>();
  regras.forEach((bruta, i) => {
    const r = validarRegra(bruta);
    if (!r.ok) {
      erros.push(...r.erros.map((e) => `regras[${i}]: ${e}`));
      return;
    }
    if (r.regra.pais !== pais) erros.push(`regras[${i}]: ${r.regra.id} é do país ${r.regra.pais}, não de ${typeof pais === "string" ? pais : typeof pais}`);
    const chave = `${r.regra.id}@${r.regra.versao}`;
    if (vistas.has(chave)) erros.push(`regras[${i}]: ${r.regra.id} versão ${r.regra.versao} repetida`);
    vistas.add(chave);
    validas.push(r.regra);
  });

  if (erros.length > 0) return { ok: false, erros };
  return { ok: true, jurisdicao: { pais: pais as string, nome: nome as string, regras: validas } };
}
