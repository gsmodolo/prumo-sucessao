// Cadastrar uma família nova: (rascunho, regras, data) → família ou recusas. Função pura.
// A validação fica aqui, e não na tela: o cadastro recusa tudo o que o motor não sabe ensaiar, com o motivo
// em português e o campo de onde ele vem. Assim, toda família aceita pode ser ensaiada sem plano
// (invariante 14), e a tela nunca chega a um ensaio impossível.
// O que o motor precisa vem das regras em vigor na data, nunca de um país escrito no código (invariante 11).
import { type Efeito, type Regra, type TipoBem, TIPOS_DE_BEM, regrasVigentes } from "../regras";
import type { Bem, Familia, Pessoa, Vinculo } from "./index";

export type TipoDeVinculo = Vinculo["tipo"];
export const TIPOS_DE_VINCULO: readonly TipoDeVinculo[] = ["conjuge", "companheiro", "filho", "neto", "outro"];

/** Uma pessoa da família como o assessor a preenche: os dados e o vínculo com o titular, juntos. */
export interface PessoaNoRascunho extends Pessoa {
  vinculo: TipoDeVinculo;
  /** Só para companheiro. */
  comEscritura?: boolean;
  /** Só para neto: o id do filho do titular de quem ele vem. */
  filhoDe?: string;
}

export interface RascunhoDeFamilia {
  id: string;
  /** Sobrenome ou apelido da família, para a carteira. */
  nome: string;
  titular: Pessoa;
  pessoas: PessoaNoRascunho[];
  bens: Bem[];
}

/** Um motivo de recusa e o campo de onde ele vem ("titular.nascimento", "pessoas.2.residencia", "bens"). */
export interface Recusa {
  campo: string;
  motivo: string;
}

export type ResultadoCadastro = { ok: true; familia: Familia } | { ok: false; recusas: Recusa[] };

const NOME_DO_BEM: Record<TipoBem, string> = {
  previdencia: "previdência",
  conta: "conta",
  investimento: "investimento",
  imovel: "imóvel",
};

export const aparar = (s: string) => s.trim().replace(/\s+/g, " ");
const primeiroNome = (nome: string) => aparar(nome).split(" ")[0] ?? "";

/** Data ISO que existe no calendário (sem relógio: só a aritmética do calendário). */
export function dataQueExiste(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  const dias = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
  return dias !== undefined && dia >= 1 && dia <= dias;
}

/** Anos completos de `de` até `ate` (datas ISO), sem relógio. */
function anosEntre(de: string, ate: string): number {
  const anos = Number(ate.slice(0, 4)) - Number(de.slice(0, 4));
  return ate.slice(5) < de.slice(5) ? anos - 1 : anos;
}

/** Idade máxima aceita no cadastro, e a diferença mínima entre pai ou mãe e filho. */
const IDADE_MAXIMA = 120;
const DIFERENCA_MINIMA = 12;

export function cadastrarFamilia(rascunho: RascunhoDeFamilia, regras: readonly Regra[], data: string): ResultadoCadastro {
  const vigentes = regrasVigentes(regras, data);
  const temRegra = (pais: string) => vigentes.some((r) => r.pais === pais);
  const doPais = <T extends Efeito["tipo"]>(pais: string, tipo: T) =>
    vigentes.filter((r): r is Regra & { efeito: Extract<Efeito, { tipo: T }> } => r.pais === pais && r.efeito.tipo === tipo);
  const recusas: Recusa[] = [];
  const recusar = (campo: string, motivo: string) => recusas.push({ campo, motivo });

  const conferirPessoa = (p: Pessoa, campo: string) => {
    if (aparar(p.nome ?? "") === "") recusar(`${campo}.nome`, "Falta o nome.");
    if (!p.nascimento) recusar(`${campo}.nascimento`, "Falta a data de nascimento.");
    else if (!dataQueExiste(p.nascimento)) recusar(`${campo}.nascimento`, "Esta data não existe.");
    else if (p.nascimento > data) recusar(`${campo}.nascimento`, "A data de nascimento está depois de hoje.");
    else if (anosEntre(p.nascimento, data) > IDADE_MAXIMA) {
      recusar(`${campo}.nascimento`, `Por esta data, ${primeiroNome(p.nome ?? "") || "esta pessoa"} teria mais de ${IDADE_MAXIMA} anos.`);
    }
    if (!p.residencia) recusar(`${campo}.residencia`, "Escolha o país.");
    else if (!temRegra(p.residencia)) recusar(`${campo}.residencia`, `Ainda não há regras do país ${p.residencia}.`);
  };

  if (aparar(rascunho.nome ?? "") === "") recusar("nome", "Falta o sobrenome da família.");
  if (aparar(rascunho.id ?? "") === "") recusar("id", "A família precisa de um código.");

  // Titular: sem plano, vale a regra de partilha do país onde ele mora.
  const { titular } = rascunho;
  conferirPessoa(titular, "titular");
  if (temRegra(titular.residencia) && doPais(titular.residencia, "partilha-padrao").length === 0) {
    recusar("titular.residencia", `O país ${titular.residencia} ainda não tem regra de herança sem plano.`);
  }

  // Pessoas e vínculos.
  const ids = new Set<string>([titular.id]);
  const filhos = new Set(rascunho.pessoas.filter((p) => p.vinculo === "filho").map((p) => p.id));
  let conjuges = 0;
  rascunho.pessoas.forEach((p, i) => {
    const campo = `pessoas.${i}`;
    if (ids.has(p.id) || aparar(p.id ?? "") === "") recusar(`${campo}.id`, "Esta pessoa já está cadastrada.");
    ids.add(p.id);
    conferirPessoa(p, campo);
    if (!TIPOS_DE_VINCULO.includes(p.vinculo)) recusar(`${campo}.vinculo`, "Escolha o vínculo com o titular.");
    if (p.vinculo === "conjuge" || p.vinculo === "companheiro") {
      conjuges += 1;
      if (conjuges > 1) recusar(`${campo}.vinculo`, "Só cabe um cônjuge ou companheiro.");
    }
    if (p.vinculo === "neto" && !(p.filhoDe && p.filhoDe !== p.id && filhos.has(p.filhoDe))) {
      const nome = primeiroNome(p.nome ?? "") || "esta pessoa";
      recusar(`${campo}.filhoDe`, `Escolha de qual filho ${nome} é ${p.genero === "feminino" ? "neta" : "neto"}.`);
    }
  });
  // Pai ou mãe pelo menos 12 anos mais velho: titular → filho e filho → neto. A recusa fica na data de quem nasceu depois.
  const valida = (iso: string | undefined) => Boolean(iso && dataQueExiste(iso) && iso <= data);
  rascunho.pessoas.forEach((p, i) => {
    const pai = p.vinculo === "filho" ? titular : p.vinculo === "neto" ? rascunho.pessoas.find((x) => x.id === p.filhoDe && filhos.has(x.id)) : undefined;
    if (!pai || !valida(pai.nascimento) || !valida(p.nascimento)) return;
    if (anosEntre(pai.nascimento, p.nascimento) < DIFERENCA_MINIMA) {
      const nomeDoPai = primeiroNome(pai.nome ?? "") || (pai === titular ? "O titular" : "Quem é pai ou mãe");
      recusar(`pessoas.${i}.nascimento`, `${nomeDoPai} teria menos de ${DIFERENCA_MINIMA} anos quando ${primeiroNome(p.nome ?? "") || "esta pessoa"} nasceu.`);
    }
  });

  const partilha = doPais(titular.residencia, "partilha-padrao").length > 0;
  if (partilha && conjuges === 0 && filhos.size === 0) {
    recusar(
      "pessoas",
      `Sem plano, a regra do país ${titular.residencia} divide entre cônjuge, companheiro e filhos. Cadastre ao menos um deles.`,
    );
  }

  // Bens: cada um precisa de regra de prazo no país onde está, para o tipo dele.
  const herdeiros = new Set(rascunho.pessoas.map((p) => p.id));
  const idsDeBem = new Set<string>();
  if (rascunho.bens.length === 0) recusar("bens", "Cadastre ao menos um bem.");
  rascunho.bens.forEach((b, i) => {
    const campo = `bens.${i}`;
    if (idsDeBem.has(b.id) || aparar(b.id ?? "") === "") recusar(`${campo}.id`, "Este bem já está cadastrado.");
    idsDeBem.add(b.id);
    if (aparar(b.descricao ?? "") === "") recusar(`${campo}.descricao`, "Falta a descrição do bem.");
    if (!TIPOS_DE_BEM.includes(b.tipo)) recusar(`${campo}.tipo`, "Escolha o tipo do bem.");
    if (!(Number.isFinite(b.valor) && b.valor > 0)) recusar(`${campo}.valor`, "O valor precisa ser maior que zero.");
    const designado = Boolean(b.beneficiarioDesignado);
    if (designado && b.tipo !== "previdencia") recusar(`${campo}.beneficiarioDesignado`, "Só a previdência vai direto para alguém.");
    else if (designado && !herdeiros.has(b.beneficiarioDesignado!)) {
      recusar(`${campo}.beneficiarioDesignado`, "Quem recebe direto precisa ser alguém da família.");
    }
    // Com designação, o bem também precisa da regra do inventário: se a pessoa designada faltar, ele entra lá.
    const precisa = designado && b.tipo === "previdencia" ? [true, false] : [false];
    const temPrazo = precisa.every((comDesignado) =>
      doPais(b.pais, "prazo-de-recebimento").some(
        (r) => r.efeito.tiposDeBem.includes(b.tipo) && r.efeito.comBeneficiarioDesignado === comDesignado,
      ),
    );
    if (!b.pais) recusar(`${campo}.pais`, "Escolha o país.");
    else if (TIPOS_DE_BEM.includes(b.tipo) && !temPrazo) {
      recusar(`${campo}.pais`, `O país ${b.pais} ainda não tem regra para receber ${NOME_DO_BEM[b.tipo]}.`);
    }
  });

  if (recusas.length > 0) return { ok: false, recusas };

  const pessoa = ({ id, nome, nascimento, residencia, genero }: Pessoa): Pessoa => ({
    id,
    nome: aparar(nome),
    nascimento,
    residencia,
    ...(genero ? { genero } : {}),
  });
  const vinculo = (p: PessoaNoRascunho): Vinculo => {
    switch (p.vinculo) {
      case "companheiro":
        return { pessoaId: p.id, tipo: "companheiro", comEscritura: Boolean(p.comEscritura) };
      case "neto":
        return { pessoaId: p.id, tipo: "neto", filhoDe: p.filhoDe! };
      default:
        return { pessoaId: p.id, tipo: p.vinculo };
    }
  };
  return {
    ok: true,
    familia: {
      id: aparar(rascunho.id),
      nome: aparar(rascunho.nome),
      titular: pessoa(titular),
      pessoas: rascunho.pessoas.map(pessoa),
      vinculos: rascunho.pessoas.map(vinculo),
      bens: rascunho.bens.map(({ id, descricao, tipo, pais, valor, beneficiarioDesignado }) => ({
        id,
        descricao: aparar(descricao),
        tipo,
        pais,
        valor,
        ...(beneficiarioDesignado ? { beneficiarioDesignado } : {}),
      })),
    },
  };
}
