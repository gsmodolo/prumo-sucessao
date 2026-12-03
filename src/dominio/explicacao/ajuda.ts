// A ajuda da Lina (invariante 16). A pergunta chega já entendida: tema, pessoa e regra por id. A resposta é sempre do
// time (as frases daqui) ou do motor (o ensaio e o texto da regra), e nunca escrita por uma IA. O contexto chega
// recortado pelo papel: o que a pessoa não pode ver nem entra nele.
import type { Familia } from "../cadastro";
import type { Alerta, Ensaio } from "../ensaio";
import { type Citacao, type Efeito, type Faixa, type Regra, regrasVigentes } from "../regras";
import { faixaDeReais, prazoPorExtenso, primeiroNome, reais } from "./texto";

export const TEMAS_DA_AJUDA = [
  "cadastrar-familia",
  "simulacao",
  "versao",
  "lei",
  "mudanca",
  "confirmacoes",
  "contestar",
  "portabilidade-resgate",
  "pagamento",
  "auditoria",
  "provas",
  "ficticio",
  "pessoa",
  "regra",
  "trocar-conta",
] as const;
export type TemaDaAjuda = (typeof TEMAS_DA_AJUDA)[number];

/** Conselho, ação e assunto de fora: o que a ajuda nunca responde nem faz. */
export const RECADOS_DA_AJUDA = ["conselho", "acao", "fora"] as const;
export type RecadoDaAjuda = (typeof RECADOS_DA_AJUDA)[number];

export type PapelNaAjuda = "assessor" | "titular" | "herdeiro" | "confirmador" | "analista";
/** As telas a que a ajuda leva. `parte` é a página do herdeiro. */
export type TelaDaAjuda = "carteira" | "leis" | "nova-familia" | "ensaio" | "sinais" | "familia" | "versoes" | "cartorio" | "auditoria" | "provas" | "parte";

/** A pergunta entendida: só ids. `null` no que ela não diz. */
export interface PedidoDeAjuda {
  tema: TemaDaAjuda | null;
  pessoaId: string | null;
  regraId: string | null;
  recado: RecadoDaAjuda | null;
}

export interface SugestaoDaAjuda {
  rotulo: string;
  pedido: PedidoDeAjuda;
}

export interface RespostaDaAjuda {
  texto: string;
  /** As regras citadas, em vigor, para ficarem à vista. */
  regras: Regra[];
  ir?: TelaDaAjuda;
  sugestoes: SugestaoDaAjuda[];
}

/** O que o motor diz da parte de um herdeiro, já nas palavras de quem pode ler. */
interface Parte {
  pessoaId: string;
  valor: number;
  ateMeses: number;
  custo: Faixa;
  atrasa: boolean;
  pendencias: string[];
  regras: Citacao[];
}

export interface DadosDaAjuda {
  papel: PapelNaAjuda;
  /** As telas que o papel abre. */
  telas: readonly TelaDaAjuda[];
  familia: Familia;
  /** O ensaio do cenário da família; para o herdeiro, o do plano travado no inventário. `null` se não há. */
  ensaio: Ensaio | null;
  regras: readonly Regra[];
  data: string;
  /** O primeiro nome de quem atende a família. */
  assessora: string;
  herdeiroId?: string;
  /** A pergunta vem de uma tela que não é a da família: a resposta diz de qual família fala. */
  dizerFamilia?: boolean;
}

export interface ContextoDaAjuda {
  papel: PapelNaAjuda;
  telas: readonly TelaDaAjuda[];
  /** Quem o papel pode citar na pergunta. */
  pessoas: { id: string; nome: string }[];
  partes: Parte[];
  titularId: string | null;
  semPlano: boolean;
  temSimulacao: boolean;
  familia: string | null;
  pais: string;
  regras: Regra[];
  assessora: string;
}

const PENDENCIA_DO_HERDEIRO: Record<Alerta["tipo"], string> = {
  "representante-local-ausente": "Falta um representante local no país onde você mora.",
  "uniao-sem-escritura": "Falta a escritura da união. A parte do inventário só sai depois que a Justiça a reconhecer.",
  "tutor-ausente": "Falta indicar um tutor. O juiz nomeia um, e a parte demora mais a sair.",
  "tutor-reserva-ausente": "Há um só tutor indicado. Se ele faltar, o juiz escolhe outro.",
};

/** O recorte do papel: a família para a assessora e o titular, a própria parte para o herdeiro, e só o processo para os outros. */
export function contextoDaAjuda(d: DadosDaAjuda): ContextoDaAjuda {
  const { papel, familia, ensaio } = d;
  const daFamilia = papel === "assessor" || papel === "titular";
  const vePessoa = (id: string) => daFamilia || (papel === "herdeiro" && id === d.herdeiroId);
  const partes: Parte[] = (ensaio?.recebimentos ?? [])
    .filter((r) => vePessoa(r.herdeiroId))
    .map((r) => {
      const alertas = ensaio!.alertas.filter((a) => a.herdeiroId === r.herdeiroId);
      return {
        pessoaId: r.herdeiroId,
        valor: r.valor,
        ateMeses: r.prazoMeses.max,
        custo: r.custo,
        atrasa: alertas.some((a) => a.gravidade === "alta"),
        pendencias: alertas.map((a) => (daFamilia ? a.explicacao : PENDENCIA_DO_HERDEIRO[a.tipo])),
        regras: alertas.map((a) => a.regra),
      };
    });
  const pais = familia.titular.residencia;
  const doHerdeiro = papel === "herdeiro" ? ensaio?.recebimentos.find((r) => r.herdeiroId === d.herdeiroId) : undefined;
  const citadas = new Set(doHerdeiro?.regras.map((r) => r.id));
  const paises = new Set(doHerdeiro?.parcelas.map((p) => p.pais));
  const veRegra = (r: Regra) => {
    if (papel === "assessor" || papel === "titular" || papel === "analista") return true;
    if (r.efeito.tipo === "verificacao-do-obito" && r.pais === pais) return true;
    return papel === "herdeiro" && (citadas.has(r.id) || (r.efeito.tipo === "penalidade-de-resgate" && paises.has(r.pais)));
  };
  return {
    papel,
    telas: d.telas,
    pessoas: [familia.titular, ...familia.pessoas].filter((p) => vePessoa(p.id)).map((p) => ({ id: p.id, nome: primeiroNome(p.nome) })),
    partes,
    titularId: daFamilia ? familia.titular.id : null,
    semPlano: ensaio?.modo === "sem-plano",
    temSimulacao: ensaio !== null,
    familia: daFamilia && d.dizerFamilia ? familia.nome : null,
    pais,
    regras: regrasVigentes(d.regras, d.data).filter(veRegra),
    assessora: d.assessora,
  };
}

type Corpo = { texto: string; regras?: Regra[]; ir?: TelaDaAjuda; sugestoes?: SugestaoDaAjuda[] };
type ComEfeito<T extends Efeito["tipo"]> = Regra & { efeito: Extract<Efeito, { tipo: T }> };

const doEfeito = <T extends Efeito["tipo"]>(c: ContextoDaAjuda, tipo: T): ComEfeito<T>[] =>
  c.regras.filter((r): r is ComEfeito<T> => r.efeito.tipo === tipo && r.pais === c.pais);

/** A regra como está em vigor; a que o contexto não tem não aparece (invariante 7). */
const emVigor = (c: ContextoDaAjuda, citacoes: readonly Citacao[]): Regra[] =>
  c.regras.filter((r) => citacoes.some((x) => x.id === r.id && x.versao === r.versao));

const pedir = (rotulo: string, tema: TemaDaAjuda, pessoaId: string | null = null): SugestaoDaAjuda => ({ rotulo, pedido: { tema, pessoaId, regraId: null, recado: null } });

const prazoECusto = (p: Parte) => `em até ${prazoPorExtenso(p.ateMeses)}, ${p.custo.max === 0 ? "sem custo" : `com custo de ${faixaDeReais(p.custo)}`}`;

function daPessoa(c: ContextoDaAjuda, pessoaId: string | null): Corpo {
  if (c.papel === "confirmador" || c.papel === "analista") return { texto: "Esta conta não mostra o que cada um recebe." };
  if (c.papel === "herdeiro") {
    const p = c.partes[0];
    if (!p) return { texto: c.temSimulacao ? "Nada cabe a você neste inventário." : "A sua parte aparece depois do aviso e de você provar quem é.", ir: "parte" };
    const corpo = `Pelo plano, a sua parte é de ${reais(p.valor)}. Num inventário de verdade, chega ${prazoECusto(p)}. ${p.pendencias.join(" ")}`.trim();
    return { texto: pessoaId !== p.pessoaId ? `Aqui eu mostro só a sua parte. ${corpo}` : corpo, regras: emVigor(c, p.regras), ir: "parte" };
  }
  const pessoa = c.pessoas.find((p) => p.id === pessoaId);
  if (!pessoa) {
    return { texto: "De quem você quer saber?", sugestoes: c.pessoas.filter((p) => p.id !== c.titularId).map((p) => pedir(p.nome, "pessoa", p.id)) };
  }
  if (pessoa.id === c.titularId) return { texto: `${pessoa.nome} é titular. A simulação mostra o que os herdeiros receberiam.`, ir: "ensaio" };
  if (!c.temSimulacao) return { texto: "Não deu para simular esta família. A aba E se fosse hoje? diz o que falta.", ir: "ensaio" };
  const p = c.partes.find((x) => x.pessoaId === pessoa.id);
  const onde = c.familia ? `Na família ${c.familia}, ` : "";
  const condicao = c.semPlano ? (onde ? "sem plano, " : "Sem plano, ") : "";
  if (!p) return { texto: `${onde}${condicao}${pessoa.nome} não recebe.`, ir: "ensaio" };
  const pendencias = p.pendencias.length > 0 ? p.pendencias.join(" ") : "Nenhuma pendência.";
  return { texto: `${onde}${condicao}${pessoa.nome} recebe ${reais(p.valor)} ${prazoECusto(p)}. ${pendencias}`, regras: emVigor(c, p.regras), ir: "ensaio" };
}

function doTema(tema: TemaDaAjuda, p: PedidoDeAjuda, c: ContextoDaAjuda): Corpo {
  const assessora = c.papel === "assessor";
  const daFamilia = assessora || c.papel === "titular";
  const quem = `${c.assessora}, a assessora`;
  const verificacao = doEfeito(c, "verificacao-do-obito")[0];
  // Onde cada papel acompanha o inventário.
  const processo: TelaDaAjuda = c.papel === "herdeiro" ? "parte" : "cartorio";
  switch (tema) {
    case "cadastrar-familia":
      return assessora
        ? { texto: "Em Nova família, cole o que você anotou ou preencha à mão. Confira pessoas e bens. O plano pode ficar para depois.", ir: "nova-familia" }
        : { texto: `Quem cadastra uma família é ${quem}.` };
    case "simulacao":
      if (daFamilia) return { texto: "A aba E se fosse hoje? mostra o que cada herdeiro receberia e em quanto tempo. A conta usa a família, o plano e as regras em vigor.", ir: "ensaio" };
      return c.papel === "herdeiro"
        ? { texto: "A simulação diz o que cada herdeiro receberia e em quanto tempo. O valor da sua página vem dela.", ir: "parte" }
        : { texto: "A simulação diz o que cada herdeiro receberia e em quanto tempo. Ela fica com a assessora e o titular." };
    case "versao":
      return daFamilia
        ? { texto: "Na aba Plano, faça o ajuste e salve uma versão nova. A anterior continua guardada. Com o inventário aberto, o plano não muda.", ir: "versoes" }
        : { texto: "O plano fica com a assessora e o titular. Com o inventário aberto, ele não muda." };
    case "lei":
      return assessora
        ? { texto: "Na aba Leis da carteira, cole o texto da lei. Você vê quem muda, e nada vale antes de alguém aprovar.", ir: "leis" }
        : { texto: `Quem confere e aprova uma lei nova é ${quem}.` };
    case "mudanca":
      if (assessora) return { texto: "Na aba Mudanças, cole a anotação da reunião. A simulação só muda depois que você confirma.", ir: "sinais" };
      return { texto: c.papel === "titular" ? `Conte a ${quem}. A simulação muda quando ela confirmar.` : `Quem confirma uma mudança na família é ${quem}.` };
    case "confirmacoes": {
      if (!verificacao) return { texto: "Pessoas de confiança confirmam o óbito. O número sai da regra do país.", ir: processo };
      const { confirmacoesExigidas: n, confirmadores: de } = verificacao.efeito;
      const exigidas = n === de ? `As ${de} pessoas de confiança precisam confirmar o óbito.` : `${n} das ${de} pessoas de confiança precisam confirmar o óbito.`;
      const certidao = `A certidão de óbito é conferida no ${verificacao.efeito.fonte}.`;
      return { texto: `${certidao} ${exigidas} A mesma pessoa conta uma vez, e quem abriu o inventário não confirma.`, regras: [verificacao], ir: processo };
    }
    case "contestar": {
      const prazo = verificacao ? `, por ${verificacao.efeito.prazoContestacaoDias} dias` : "";
      return { texto: `Depois da verificação, qualquer interessado pode contestar${prazo}. O pagamento para até o analista decidir.`, regras: verificacao ? [verificacao] : [], ir: processo };
    }
    case "portabilidade-resgate":
      return {
        texto: "Manter o investimento: a parte continua aplicada, agora no nome do herdeiro, sem custo. Receber em dinheiro: o investimento é vendido, e o país onde ele está cobra um custo, conforme a regra.",
        regras: c.papel === "herdeiro" ? c.regras.filter((r) => r.efeito.tipo === "penalidade-de-resgate") : doEfeito(c, "penalidade-de-resgate"),
        ir: processo,
      };
    case "pagamento":
      return { texto: "Operações paga depois da verificação, do prazo para contestar e dos pareceres. Cada inventário paga uma vez só.", ir: processo };
    case "auditoria":
      return c.telas.includes("auditoria")
        ? { texto: "A aba Auditoria mostra quem fez cada ação e quando. Um registro alterado aparece na conferência.", ir: "auditoria" }
        : { texto: "Cada ação do inventário fica registrada, com quem fez e quando. O analista confere." };
    case "provas":
      return c.telas.includes("provas")
        ? { texto: "A aba Testes inventa 1.000 inventários, com erros de propósito, e confere que nenhum pagamento sai errado.", ir: "provas" }
        : { texto: "O teste inventa 1.000 inventários, com erros de propósito, e confere que nenhum pagamento sai errado. Ele abre na conta da assessora." };
    case "ficticio":
      return { texto: "Pessoas, valores, países e leis são fictícios. Nenhuma regra daqui descreve a lei de um país real." };
    case "pessoa":
      return daPessoa(c, p.pessoaId);
    case "regra": {
      const r = c.regras.find((x) => x.id === p.regraId);
      return r ? { texto: `${r.titulo}, regra do país ${r.pais}.`, regras: [r] } : { texto: "Não achei essa regra entre as que esta conta mostra." };
    }
    case "trocar-conta":
      return { texto: "O menu com o nome da conta, no alto da tela, troca de conta, reinicia a demonstração e sai." };
  }
}

/** A resposta da Lina. Nunca inventa: o que não sabe, diz que não sabe e chama a assessora. */
export function responder(p: PedidoDeAjuda, c: ContextoDaAjuda): RespostaDaAjuda {
  const montar = ({ texto, regras = [], ir, sugestoes = [] }: Corpo): RespostaDaAjuda => ({ texto, regras, ir: ir && c.telas.includes(ir) ? ir : undefined, sugestoes });
  if (p.recado === "conselho") {
    const ir = c.telas.includes("ensaio") ? "ensaio" : c.telas.includes("parte") ? "parte" : undefined;
    return montar({ texto: ir ? "Não dou conselho. Posso mostrar o que a simulação diz." : "Não dou conselho. Posso explicar como o inventário anda.", ir });
  }
  if (p.recado === "acao") {
    const ir = p.tema ? montar(doTema(p.tema, p, c)).ir : undefined;
    return montar({ texto: ir ? "Isso só a pessoa responsável faz. Abro a tela para você?" : "Isso só a pessoa responsável faz.", ir });
  }
  if (p.recado === "fora" || p.tema === null) {
    const ajuda = c.papel === "assessor" ? "Posso explicar a simulação, as regras e as telas." : `${c.assessora}, a assessora, pode ajudar.`;
    return montar({ texto: `Essa eu não sei. ${ajuda}`, sugestoes: sugestoesDaAjuda(c, c.telas[0]!) });
  }
  return montar(doTema(p.tema, p, c));
}

const gerais = (c: ContextoDaAjuda): Record<PapelNaAjuda, SugestaoDaAjuda[]> => ({
  assessor: [pedir("Como entra uma lei nova?", "lei"), pedir("Onde anoto uma mudança?", "mudanca"), pedir("As leis são reais?", "ficticio")],
  titular: [pedir("O que esta simulação mostra?", "simulacao"), pedir("Como ajusto o plano?", "versao"), pedir("As leis são reais?", "ficticio")],
  herdeiro: [pedir("Quanto eu recebo?", "pessoa", c.pessoas[0]?.id), pedir("E se eu discordar?", "contestar"), pedir("Manter o investimento ou receber em dinheiro?", "portabilidade-resgate")],
  confirmador: [pedir("Quantas pessoas confirmam?", "confirmacoes"), pedir("E se alguém discordar?", "contestar"), pedir("Quando sai o pagamento?", "pagamento")],
  analista: [pedir("Quantas pessoas confirmam?", "confirmacoes"), pedir("E se alguém discordar?", "contestar"), pedir("Quando sai o pagamento?", "pagamento")],
});

/** As três perguntas prontas da tela: respondem na hora, sem IA. */
export function sugestoesDaAjuda(c: ContextoDaAjuda, tela: TelaDaAjuda): SugestaoDaAjuda[] {
  const daTela: SugestaoDaAjuda[] = [];
  const pior = c.papel === "herdeiro" ? undefined : (c.partes.find((p) => p.atrasa) ?? c.partes[0]);
  const nome = c.pessoas.find((p) => p.id === pior?.pessoaId)?.nome;
  const sobrePessoa = pior && nome ? [pedir(pior.atrasa ? `Por que ${nome} atrasa?` : `Quanto ${nome} recebe?`, "pessoa", pior.pessoaId)] : [];
  if (tela === "ensaio") daTela.push(...sobrePessoa, pedir("O que esta simulação mostra?", "simulacao"));
  if (tela === "carteira" || tela === "familia") daTela.push(...sobrePessoa);
  if (tela === "leis") daTela.push(pedir("Como entra uma lei nova?", "lei"), pedir("As leis são reais?", "ficticio"));
  if (tela === "nova-familia") daTela.push(pedir("Como cadastro uma família?", "cadastrar-familia"));
  if (tela === "sinais") daTela.push(pedir("Onde anoto uma mudança?", "mudanca"), ...sobrePessoa);
  if (tela === "versoes") daTela.push(pedir("Como ajusto o plano?", "versao"), ...sobrePessoa);
  if (tela === "cartorio") daTela.push(...gerais(c).analista);
  if (tela === "auditoria") daTela.push(pedir("O que a auditoria guarda?", "auditoria"), pedir("Quando sai o pagamento?", "pagamento"));
  if (tela === "provas") daTela.push(pedir("O que este teste confere?", "provas"), pedir("Quando sai o pagamento?", "pagamento"));
  const vistas = new Set<string>();
  return [...daTela, ...gerais(c)[c.papel]].filter((s) => !vistas.has(s.rotulo) && vistas.add(s.rotulo)).slice(0, 3);
}
