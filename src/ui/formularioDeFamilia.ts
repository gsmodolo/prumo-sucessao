// O formulário do cadastro de família nova, como a tela o guarda (texto em cada campo), e a conversão para o
// rascunho que o motor confere (`cadastrarFamilia`). Aqui não se valida nada: quem recusa é o motor.
import type { Bem, Familia, Pessoa, RascunhoDeFamilia, RascunhoDeTexto, Recusa, TipoBem, TipoDeVinculo, Vinculo } from "../dominio";

export interface PessoaNoFormulario {
  id: string;
  nome: string;
  nascimento: string;
  residencia: string;
  /** Vínculo e gênero juntos, como o assessor fala: "filho:feminino" é "Filha". Vazio: ainda não escolhido. */
  vinculo: string;
  comEscritura: boolean;
  filhoDe: string;
}

export interface BemNoFormulario {
  id: string;
  descricao: string;
  /** Vazio: o texto não disse, e a pessoa ainda não escolheu (o motor recusa). */
  tipo: TipoBem | "";
  pais: string;
  /** Como a pessoa digitou: "1.200.000" ou "450000,50". */
  valor: string;
  /** Previdência que vai direto para alguém; vazio: entra no plano. */
  designado: string;
}

export interface FormularioDeFamilia {
  nome: string;
  titular: { nome: string; nascimento: string; residencia: string };
  pessoas: PessoaNoFormulario[];
  bens: BemNoFormulario[];
}

/** As opções do vínculo, no gênero da pessoa (`docs/design.md`, "Voz"). */
export const VINCULOS: { valor: string; rotulo: string }[] = [
  { valor: "conjuge:feminino", rotulo: "Esposa" },
  { valor: "conjuge:masculino", rotulo: "Marido" },
  { valor: "companheiro:feminino", rotulo: "Companheira" },
  { valor: "companheiro:masculino", rotulo: "Companheiro" },
  { valor: "filho:feminino", rotulo: "Filha" },
  { valor: "filho:masculino", rotulo: "Filho" },
  { valor: "neto:feminino", rotulo: "Neta" },
  { valor: "neto:masculino", rotulo: "Neto" },
  { valor: "outro:", rotulo: "Outra pessoa" },
];

export const TIPOS: { valor: TipoBem; rotulo: string }[] = [
  { valor: "previdencia", rotulo: "Previdência" },
  { valor: "conta", rotulo: "Conta" },
  { valor: "investimento", rotulo: "Investimento" },
  { valor: "imovel", rotulo: "Imóvel" },
];

const separar = (vinculo: string) => {
  const [tipo = "", genero = ""] = vinculo.split(":");
  const g: Pessoa["genero"] = genero === "feminino" || genero === "masculino" ? genero : undefined;
  return { tipo: tipo as TipoDeVinculo, genero: g };
};

/** "1.200.000" → 1200000; "450000,50" → 450000.5; vazio ou texto → NaN (o motor recusa). */
export function lerValor(texto: string): number {
  const limpo = texto.replace(/[R$\s]/g, "");
  if (limpo === "") return Number.NaN;
  return Number(limpo.replace(/\./g, "").replace(",", "."));
}

/**
 * A data como o assessor digita ("02/12/1990", "2/3/1990") vira a data ISO do motor. O campo é texto, e não
 * `type="date"`, porque este mostra mm/dd/aaaa num navegador em inglês. Incompleta ou estranha, vai como está, e
 * o motor diz que a data não existe.
 */
export function dataDigitada(texto: string): string {
  const t = texto.trim();
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  return m ? `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}` : t;
}

/** O contrário: a data ISO para o campo ("1990-12-02" → "02/12/1990"). */
export function dataParaDigitar(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export function paraRascunho(f: FormularioDeFamilia, id: string): RascunhoDeFamilia {
  return {
    id,
    nome: f.nome,
    titular: { id: "titular", ...f.titular, nascimento: dataDigitada(f.titular.nascimento) },
    pessoas: f.pessoas.map((p) => {
      const { tipo, genero } = separar(p.vinculo);
      const pessoa: Pessoa = { id: p.id, nome: p.nome, nascimento: dataDigitada(p.nascimento), residencia: p.residencia, ...(genero ? { genero } : {}) };
      return {
        ...pessoa,
        vinculo: tipo,
        ...(tipo === "companheiro" ? { comEscritura: p.comEscritura } : {}),
        ...(tipo === "neto" && p.filhoDe ? { filhoDe: p.filhoDe } : {}),
      };
    }),
    bens: f.bens.map(
      (b): Bem => ({
        id: b.id,
        descricao: b.descricao,
        tipo: b.tipo as TipoBem,
        pais: b.pais,
        valor: lerValor(b.valor),
        ...(b.tipo === "previdencia" && b.designado ? { beneficiarioDesignado: b.designado } : {}),
      }),
    ),
  };
}

/**
 * O contrário, para o botão "Preencher com exemplo" e para o texto lido, que tem lacunas. Vínculo sem gênero fica por
 * escolher: gênero ausente nunca vira masculino.
 */
export function doRascunho(r: RascunhoDeTexto): FormularioDeFamilia {
  return {
    nome: r.nome,
    titular: { nome: r.titular.nome, nascimento: dataParaDigitar(r.titular.nascimento), residencia: r.titular.residencia },
    pessoas: r.pessoas.map((p) => ({
      id: p.id,
      nome: p.nome,
      nascimento: dataParaDigitar(p.nascimento),
      residencia: p.residencia,
      vinculo: p.vinculo === "outro" ? "outro:" : p.vinculo && p.genero ? `${p.vinculo}:${p.genero}` : "",
      comEscritura: Boolean(p.comEscritura),
      filhoDe: p.filhoDe ?? "",
    })),
    bens: r.bens.map((b) => ({
      id: b.id,
      descricao: b.descricao,
      tipo: b.tipo,
      pais: b.pais,
      valor: b.valor === null ? "" : b.valor.toLocaleString("pt-BR"),
      designado: b.beneficiarioDesignado ?? "",
    })),
  };
}

/** Alguém já escreveu alguma coisa? Trocar o formulário por uma leitura nova pede confirmação. */
export function temAlgoEscrito(f: FormularioDeFamilia): boolean {
  const textos = [f.nome, f.titular.nome, f.titular.nascimento, ...f.pessoas.flatMap((p) => [p.nome, p.nascimento, p.vinculo]), ...f.bens.flatMap((b) => [b.descricao, b.valor])];
  return textos.some((t) => t.trim() !== "");
}

/**
 * A família do formulário para a árvore, mesmo incompleta: só quem já tem lugar no desenho. Quem tem nome e ainda não
 * tem vínculo (ou é neto sem o filho de quem vem) volta em `semLugar`, pelo nome.
 */
export function paraDesenhar(f: FormularioDeFamilia): { familia: Familia; semLugar: string[] } {
  const r = paraRascunho(f, "");
  const filhos = new Set(r.pessoas.filter((p) => p.vinculo === "filho").map((p) => p.id));
  const casal = r.pessoas.find((p) => p.vinculo === "conjuge" || p.vinculo === "companheiro");
  const vinculos: Vinculo[] = [];
  const semLugar: string[] = [];
  for (const p of r.pessoas) {
    if (p.vinculo === "filho" || p.vinculo === "outro") vinculos.push({ pessoaId: p.id, tipo: p.vinculo });
    else if (p === casal && p.vinculo === "conjuge") vinculos.push({ pessoaId: p.id, tipo: "conjuge" });
    else if (p === casal) vinculos.push({ pessoaId: p.id, tipo: "companheiro", comEscritura: Boolean(p.comEscritura) });
    else if (p.vinculo === "neto" && p.filhoDe && filhos.has(p.filhoDe)) vinculos.push({ pessoaId: p.id, tipo: "neto", filhoDe: p.filhoDe });
    else if (p.nome.trim() !== "") semLugar.push(p.nome.trim());
  }
  const nomeada = <T extends Pessoa>(p: T): Pessoa => ({ id: p.id, nome: p.nome.trim() || "Sem nome", nascimento: p.nascimento, residencia: p.residencia, ...(p.genero ? { genero: p.genero } : {}) });
  const noDesenho = new Set(vinculos.map((v) => v.pessoaId));
  return { familia: { id: "", nome: r.nome, titular: nomeada(r.titular), pessoas: r.pessoas.filter((p) => noDesenho.has(p.id)).map(nomeada), vinculos, bens: [] }, semLugar };
}

/** O passo onde cada recusa aparece: 1 (família e pessoas) ou 2 (bens). */
export const passoDaRecusa = (r: Recusa): 1 | 2 => (r.campo === "bens" || r.campo.startsWith("bens.") ? 2 : 1);

/** O próximo id livre com o prefixo ("pessoa-4", "bem-3"). */
export function proximoId(prefixo: string, usados: readonly { id: string }[]): string {
  const n = Math.max(0, ...usados.map((x) => Number(x.id.slice(prefixo.length + 1)) || 0)) + 1;
  return `${prefixo}-${n}`;
}
