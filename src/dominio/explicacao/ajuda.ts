// A ajuda da Lina (invariante 16). A pergunta chega já entendida: tema, pessoa e regra por id. A resposta é sempre do
// time (as frases daqui) ou do motor (o ensaio e o texto da regra), e nunca escrita por uma IA. O contexto chega
// recortado pelo papel: o que a pessoa não pode ver nem entra nele.
import type { Familia } from "../cadastro";
import type { EstadoDoPlano } from "../carteira";
import type { Alerta, Ensaio } from "../ensaio";
import { type Citacao, type Efeito, type Faixa, type Regra, regrasVigentes } from "../regras";
import { faixaDeReais, prazoPorExtenso, primeiroNome, reais, vinculoCurto } from "./texto";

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
  "inventario",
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

/**
 * O que a ajuda lê do inventário: o recorte do Caso do cartório de que ela precisa. A explicação não depende do
 * contexto cartorio (mapa em arquitetura.test.ts); o Caso inteiro cabe aqui, pela forma.
 */
export interface InventarioDaAjuda {
  estado: "aberto" | "em-verificacao" | "pendente" | "em-contestacao" | "em-decisao" | "executado" | "negado" | "revogado";
  abertoEm: string;
  certidao: unknown;
  documentosExigidos: readonly string[];
  documentosRecebidos: readonly string[];
  documentosPedidos: readonly string[];
  biometria: boolean;
  confirmacoesExigidas: number;
  confirmacoes: readonly unknown[];
  prazoContestacaoAte: string | null;
  contestacoes: readonly { decisao: string }[];
  jurisdicoes: readonly string[];
  /** Na ordem em que saíram; vale o último de cada país. */
  pareceres: readonly { pais: string; decisao: string }[];
  herdeiros: readonly string[];
  identificados: readonly string[];
  execucao: { data: string; saidas: readonly { herdeiroId: string; liquido: number }[] } | null;
  revogacao: { data: string } | null;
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
  /** De que bem e de que país vem cada parcela (a própria parte, para o herdeiro). */
  parcelas: { descricao: string; pais: string; valor: number }[];
}

/** A carteira de famílias, só para a assessora: o nome e o estado de cada uma, e o patrimônio somado. */
export interface CarteiraDaAjuda {
  familias: readonly { nome: string; estado: EstadoDoPlano }[];
  patrimonio: number;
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
  /** A carteira inteira; só entra no contexto da assessora. */
  carteira?: CarteiraDaAjuda;
  /** O inventário aberto no cartório da demo, com o dia simulado e o nome da família. `null` se não há. */
  inventario?: { caso: InventarioDaAjuda; dia: string; familia: string } | null;
}

export interface ContextoDaAjuda {
  papel: PapelNaAjuda;
  telas: readonly TelaDaAjuda[];
  /** Quem o papel pode citar na pergunta. */
  pessoas: { id: string; nome: string; vinculo: string; pais: string }[];
  partes: Parte[];
  /** O nome da família e os bens: só para a assessora e o titular. */
  nomeDaFamilia: string | null;
  bens: { descricao: string; pais: string; valor: number; foraDoInventario: boolean }[];
  titularId: string | null;
  semPlano: boolean;
  temSimulacao: boolean;
  familia: string | null;
  pais: string;
  regras: Regra[];
  assessora: string;
  /** Só para a assessora; `null` para os outros papéis. */
  carteira: CarteiraDaAjuda | null;
  /** O andamento do inventário, já recortado pelo papel (sem nome de ninguém); `null` se não há inventário aberto. */
  inventario: string | null;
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
        parcelas: r.parcelas.map(({ descricao, pais, valor }) => ({ descricao, pais, valor })),
      };
    });
  const pais = familia.titular.residencia;
  // Fora da família (assessora e titular), o vínculo vai sem o nome de mais ninguém: "neto(a)", não "filho(a) de Bruno".
  const vinculoDe = (id: string) => {
    const v = familia.vinculos.find((x) => x.pessoaId === id);
    if (!daFamilia && v?.tipo === "neto") return "neto(a)";
    return vinculoCurto(v, (outro) => familia.pessoas.find((x) => x.id === outro)?.nome ?? outro);
  };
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
    pessoas: [familia.titular, ...familia.pessoas]
      .filter((p) => vePessoa(p.id))
      .map((p) => ({
        id: p.id,
        nome: primeiroNome(p.nome),
        vinculo: p.id === familia.titular.id ? "titular" : vinculoDe(p.id),
        pais: p.residencia,
      })),
    partes,
    nomeDaFamilia: daFamilia ? familia.nome : null,
    bens: daFamilia ? familia.bens.map((b) => ({ descricao: b.descricao, pais: b.pais, valor: b.valor, foraDoInventario: b.beneficiarioDesignado !== undefined })) : [],
    titularId: daFamilia ? familia.titular.id : null,
    semPlano: ensaio?.modo === "sem-plano",
    temSimulacao: ensaio !== null,
    familia: daFamilia && d.dizerFamilia ? familia.nome : null,
    pais,
    regras: regrasVigentes(d.regras, d.data).filter(veRegra),
    assessora: d.assessora,
    carteira: papel === "assessor" ? (d.carteira ?? null) : null,
    inventario: andamentoDoInventario(d),
  };
}

const dataCurta = (iso: string) => iso.split("-").reverse().join("/");
const lista = (xs: readonly string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} e ${xs.at(-1)}`);
const vezes = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const somar = (valores: readonly number[]) => valores.reduce((t, v) => t + Math.round(v * 100), 0) / 100;

/**
 * Como anda o inventário, numa frase por etapa. Nunca diz nome de pessoa (quem lê pode ser a herdeira, a pessoa de
 * confiança ou o analista). Valor, só o total pago para a assessora e o titular, e só a própria parte para o herdeiro.
 */
function andamentoDoInventario(d: DadosDaAjuda): string | null {
  if (!d.inventario) return null;
  const { caso, dia, familia } = d.inventario;
  const daFamilia = d.papel === "assessor" || d.papel === "titular";
  const quem = daFamilia ? `O inventário da família ${familia}` : "O inventário";
  const aberto = `${quem} foi aberto em ${dataCurta(caso.abertoEm)}`;
  switch (caso.estado) {
    case "aberto":
    case "em-verificacao": {
      const faltas = caso.certidao ? [] : ["a certidão de óbito, conferida no registro civil"];
      const docs = new Set([...caso.documentosExigidos.filter((x) => !caso.documentosRecebidos.includes(x)), ...caso.documentosPedidos]).size;
      if (docs > 0) faltas.push(vezes(docs, "documento", "documentos"));
      if (!caso.biometria) faltas.push("a biometria de quem pediu a abertura");
      const n = caso.confirmacoesExigidas - caso.confirmacoes.length;
      if (n > 0) faltas.push(`${vezes(n, "confirmação", "confirmações")} de pessoas de confiança`);
      const resto = faltas.length > 0 ? `Ainda falta: ${lista(faltas)}.` : "A verificação está terminando.";
      return `${aberto} e está na primeira etapa, a verificação do falecimento. ${resto} Nada é pago antes disso.`;
    }
    case "pendente":
      return `${aberto} e está parado: o analista pediu ${vezes(caso.documentosPedidos.length, "documento", "documentos")}, e ele só anda quando chegar.`;
    case "em-contestacao": {
      if (caso.contestacoes.some((c) => c.decisao === "aberta")) return `${aberto}. O falecimento foi confirmado, mas há uma contestação aberta. Nada é pago até o analista decidir.`;
      const prazo = caso.prazoContestacaoAte;
      if (prazo && dia > prazo) return `${aberto}. O falecimento foi confirmado, e o prazo para contestar acabou em ${dataCurta(prazo)}. Falta o cartório encerrar o prazo, e depois vêm os pareceres de cada país.`;
      return `${aberto}. O falecimento foi confirmado, e qualquer interessado pode contestar${prazo ? ` até ${dataCurta(prazo)}` : ""}. Depois vêm os pareceres de cada país.`;
    }
    case "em-decisao": {
      if (caso.documentosPedidos.length > 0) return `${aberto} e está nos pareceres, à espera de ${vezes(caso.documentosPedidos.length, "documento que o analista pediu", "documentos que o analista pediu")}.`;
      const faltam = caso.jurisdicoes.filter((p) => caso.pareceres.filter((x) => x.pais === p).at(-1)?.decisao !== "aprova");
      if (faltam.length > 0) return `${aberto} e está nos pareceres: ${faltam.length === 1 ? `falta o do país ${faltam[0]}` : `faltam os dos países ${lista(faltam)}`}. Cada país confere o caso pelas próprias regras.`;
      const semProva = caso.herdeiros.filter((h) => !caso.identificados.includes(h)).length;
      if (semProva > 0) return `${aberto}, e todos os países aprovaram. ${semProva === 1 ? "Falta 1 herdeiro provar quem é" : `Faltam ${semProva} herdeiros provarem quem são`}, e sem isso ninguém recebe.`;
      return `${aberto}, todos os países aprovaram e todos os herdeiros provaram quem são. Falta só a equipe de Operações pagar.`;
    }
    case "executado": {
      const x = caso.execucao!;
      const pago = `${quem} foi pago em ${dataCurta(x.data)}, pelo plano travado na abertura.`;
      if (daFamilia) return `${pago} Foram ${reais(somar(x.saidas.map((s) => s.liquido)))} para ${vezes(new Set(x.saidas.map((s) => s.herdeiroId)).size, "pessoa", "pessoas")}, já descontadas as taxas.`;
      if (d.papel === "herdeiro") {
        const minhas = x.saidas.filter((s) => s.herdeiroId === d.herdeiroId);
        return minhas.length > 0 ? `${pago} Você recebeu ${reais(somar(minhas.map((s) => s.liquido)))}.` : `${pago} Nada coube a você.`;
      }
      return pago;
    }
    case "negado":
      return `${quem} foi negado. Nada foi pago.`;
    case "revogado":
      return `${quem} foi revogado${caso.revogacao ? ` em ${dataCurta(caso.revogacao.data)}` : ""}. Nada foi pago, e o plano pode mudar de novo.`;
  }
}

type Corpo = { texto: string; regras?: Regra[]; ir?: TelaDaAjuda; sugestoes?: SugestaoDaAjuda[] };
type ComEfeito<T extends Efeito["tipo"]> = Regra & { efeito: Extract<Efeito, { tipo: T }> };

const doEfeito = <T extends Efeito["tipo"]>(c: ContextoDaAjuda, tipo: T): ComEfeito<T>[] =>
  c.regras.filter((r): r is ComEfeito<T> => r.efeito.tipo === tipo && r.pais === c.pais);

/** A regra como está em vigor; a que o contexto não tem não aparece (invariante 7). */
const emVigor = (c: ContextoDaAjuda, citacoes: readonly Citacao[]): Regra[] =>
  c.regras.filter((r) => citacoes.some((x) => x.id === r.id && x.versao === r.versao));

const pedir = (rotulo: string, tema: TemaDaAjuda, pessoaId: string | null = null): SugestaoDaAjuda => ({ rotulo, pedido: { tema, pessoaId, regraId: null, recado: null } });

/** O custo da simulação é imposto de transmissão e custas do inventário (regra A-2): a tela diz o que ele é. */
const custos = (p: Parte) => (p.custo.max === 0 ? "Não há impostos nem custas." : `Os impostos e as custas somam de ${faixaDeReais(p.custo)}.`);

function daPessoa(c: ContextoDaAjuda, pessoaId: string | null): Corpo {
  if (c.papel === "confirmador" || c.papel === "analista") return { texto: "Quanto cada um recebe fica só com a família e a assessora. Por aqui, eu explico como o inventário anda." };
  if (c.papel === "herdeiro") {
    const p = c.partes[0];
    if (!p) return { texto: c.temSimulacao ? "Neste inventário, não há uma parte para você." : "A sua parte aparece aqui depois que você provar quem é.", ir: "parte" };
    const corpo = `Pelo plano, a sua parte é de ${reais(p.valor)}. Num inventário de verdade, ela chega em até ${prazoPorExtenso(p.ateMeses)}. ${custos(p)} ${p.pendencias.join(" ")}`.trim();
    return { texto: pessoaId !== p.pessoaId ? `A parte dos outros herdeiros eu não mostro, só a sua. ${corpo}` : corpo, regras: emVigor(c, p.regras), ir: "parte" };
  }
  const pessoa = c.pessoas.find((p) => p.id === pessoaId);
  if (!pessoa) {
    return { texto: "De quem você quer saber?", sugestoes: c.pessoas.filter((p) => p.id !== c.titularId).map((p) => pedir(p.nome, "pessoa", p.id)) };
  }
  if (pessoa.id === c.titularId) return { texto: `${pessoa.nome} é titular, quem deixa a herança. A simulação mostra o que cada herdeiro receberia.`, ir: "ensaio" };
  if (!c.temSimulacao) return { texto: "Ainda não dá para simular esta família. A aba E se fosse hoje? diz o que falta preencher.", ir: "ensaio" };
  const p = c.partes.find((x) => x.pessoaId === pessoa.id);
  const onde = c.familia ? `Na família ${c.familia}, ` : "";
  const condicao = c.semPlano ? (onde ? "sem plano, " : "Sem plano, ") : "";
  if (!p) return { texto: `${onde}${condicao}${pessoa.nome} não recebe nada.`, ir: "ensaio" };
  // Quem atrasa pergunta "por quê": o motivo vem logo depois do valor, antes do custo.
  const prazo = `${p.atrasa ? ", mas só" : ""} em até ${prazoPorExtenso(p.ateMeses)}`;
  const pendencias = p.pendencias.length > 0 ? p.pendencias.join(" ") : "Não há pendência.";
  const frases = p.atrasa ? [pendencias, custos(p)] : [custos(p), pendencias];
  return { texto: `${onde}${condicao}${pessoa.nome} recebe ${reais(p.valor)}${prazo}. ${frases.join(" ")}`, regras: emVigor(c, p.regras), ir: "ensaio" };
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
        ? { texto: "Em Nova família, cole as suas anotações sobre o cliente ou preencha à mão. Você confere pessoas e bens antes de salvar. O plano pode ficar para depois.", ir: "nova-familia" }
        : { texto: `Quem cadastra uma família é ${quem}.` };
    case "simulacao":
      if (daFamilia) {
        const titular = c.pessoas.find((x) => x.id === c.titularId)?.nome;
        const quem = c.papel === "titular" ? "você faltasse" : `${titular ?? "quem deixa a herança"} faltasse`;
        return { texto: `Mostra o que cada herdeiro receberia se ${quem} hoje, em quanto tempo e com que custo. A conta junta a família, o plano e as regras de cada país.`, ir: "ensaio" };
      }
      return c.papel === "herdeiro"
        ? { texto: "A simulação calcula o que cada herdeiro recebe e em quanto tempo. O valor da sua página sai dela, e o pagamento segue a mesma conta.", ir: "parte" }
        : { texto: "A simulação calcula o que cada herdeiro recebe e em quanto tempo. Só a assessora e o titular a veem." };
    case "versao":
      return daFamilia
        ? { texto: "Na aba Plano, resolva o que falta e salve uma versão nova. A anterior fica guardada. Depois que o inventário abre, o plano fica travado.", ir: "versoes" }
        : { texto: "Quem mexe no plano são a assessora e o titular. Depois que o inventário abre, o plano fica travado." };
    case "lei":
      return assessora
        ? { texto: "Na aba Leis, cole o texto da lei nova. Antes de aprovar, você vê quais herdeiros passam a demorar ou pagar mais. Nada muda até alguém aprovar.", ir: "leis" }
        : { texto: `Quem confere e aprova uma lei nova é ${quem}.` };
    case "mudanca":
      if (assessora) return { texto: "Na aba Mudanças, cole a anotação da reunião. A IA aponta o que pode ter mudado na família, e a simulação só muda quando você confirma.", ir: "sinais" };
      return { texto: c.papel === "titular" ? `Conte a ${quem}. Quando ela confirmar, a simulação já mostra a mudança.` : `Quem confirma uma mudança na família é ${quem}.` };
    case "confirmacoes": {
      if (!verificacao) return { texto: "Pessoas de confiança confirmam o falecimento. Quantas precisam confirmar depende da regra do país.", ir: processo };
      const { confirmacoesExigidas: n, confirmadores: de } = verificacao.efeito;
      const exigidas = n === de ? `Depois, as ${de} pessoas de confiança confirmam o falecimento.` : `Depois, ${n} das ${de} pessoas de confiança confirmam o falecimento.`;
      const certidao = `Primeiro, a certidão de óbito é conferida no ${verificacao.efeito.fonte}.`;
      return { texto: `${certidao} ${exigidas} Quem pediu o inventário não confirma, e ninguém confirma duas vezes. Assim, ninguém abre um inventário sozinho.`, regras: [verificacao], ir: processo };
    }
    case "contestar": {
      const prazo = verificacao ? `, por ${verificacao.efeito.prazoContestacaoDias} dias` : "";
      return { texto: `Depois que o falecimento é confirmado, quem se achar prejudicado pode contestar${prazo}, inclusive quem não foi avisado. Enquanto houver pedido aberto, nada é pago, e o analista do cartório decide.`, regras: verificacao ? [verificacao] : [], ir: processo };
    }
    case "portabilidade-resgate":
      return {
        texto: "Há dois jeitos de receber. Mantendo o investimento, a parte continua aplicada, só que no nome do herdeiro, e não paga taxa. Recebendo em dinheiro, o investimento é vendido, e o país onde ele está cobra uma taxa pela venda.",
        regras: c.papel === "herdeiro" ? c.regras.filter((r) => r.efeito.tipo === "penalidade-de-resgate") : doEfeito(c, "penalidade-de-resgate"),
        ir: processo,
      };
    case "pagamento":
      return { texto: "O pagamento sai depois que o falecimento é confirmado, o prazo para contestar acaba, cada país dá o seu parecer e cada herdeiro prova quem é. Cada um escolhe na própria página como receber. Quem paga é a equipe de Operações, uma única vez por inventário.", ir: processo };
    case "inventario":
      return {
        texto: c.inventario ?? (assessora ? "Nenhum inventário está aberto agora. Ele começa na aba Cartório, quando a família informa o falecimento." : "Nenhum inventário está aberto agora."),
        ir: processo,
      };
    case "auditoria":
      return c.telas.includes("auditoria")
        ? { texto: "A aba Auditoria guarda cada passo do inventário, com quem fez e quando. Se alguém mexer num registro antigo, a conferência acusa na hora.", ir: "auditoria" }
        : { texto: "Cada passo do inventário fica registrado, com quem fez e quando. Se alguém mexer num registro antigo, a conferência acusa." };
    case "provas":
      return c.telas.includes("provas")
        ? { texto: "A aba Testes cria 1.000 inventários com armadilhas, como certidão falsa e pagamento pedido duas vezes, e confere que nenhum pagamento sai errado.", ir: "provas" }
        : { texto: "O teste cria 1.000 inventários com armadilhas, como certidão falsa e pagamento pedido duas vezes, e confere que nenhum pagamento sai errado. Ele fica na conta da assessora." };
    case "ficticio":
      return { texto: "São fictícias, como o desafio pede. A lógica segue o direito de verdade, mas os países, os números e as pessoas são inventados. Em cada regra, De onde vem mostra o que a inspirou." };
    case "pessoa":
      return daPessoa(c, p.pessoaId);
    case "regra": {
      const r = c.regras.find((x) => x.id === p.regraId);
      return r ? { texto: `${r.titulo}, regra do país ${r.pais}.`, regras: [r] } : { texto: "Não achei essa regra entre as que esta conta mostra." };
    }
    case "trocar-conta":
      return { texto: "Toque no nome da conta, no alto da tela. Ali você troca de conta ou recomeça a demonstração." };
  }
}

/** A resposta da Lina. Nunca inventa: o que não sabe, diz que não sabe e chama a assessora. */
export function responder(p: PedidoDeAjuda, c: ContextoDaAjuda): RespostaDaAjuda {
  const montar = ({ texto, regras = [], ir, sugestoes = [] }: Corpo): RespostaDaAjuda => ({ texto, regras, ir: ir && c.telas.includes(ir) ? ir : undefined, sugestoes });
  if (p.recado === "conselho") {
    const ir = c.telas.includes("ensaio") ? "ensaio" : c.telas.includes("parte") ? "parte" : undefined;
    const decide = c.papel === "assessor" ? "" : ": a decisão é de vocês, com a assessora";
    return montar({ texto: ir ? `Conselho eu não dou${decide}. Posso mostrar o que a simulação diz.` : `Conselho eu não dou${decide}. Posso explicar como o inventário anda.`, ir });
  }
  if (p.recado === "acao") {
    const ir = p.tema ? montar(doTema(p.tema, p, c)).ir : undefined;
    return montar({ texto: ir ? "Isso eu não faço por você: só a pessoa responsável pode. Posso abrir a tela onde isso acontece." : "Isso eu não faço por você: só a pessoa responsável pode.", ir });
  }
  if (p.recado === "fora" || p.tema === null) {
    const ajuda = c.papel === "assessor" ? "Sei explicar a simulação, as regras e cada tela." : `Para isso, fale com ${c.assessora}, a assessora.`;
    return montar({ texto: `Essa eu não sei, e não vou inventar. ${ajuda}`, sugestoes: sugestoesDaAjuda(c, c.telas[0]!) });
  }
  return montar(doTema(p.tema, p, c));
}

const gerais = (c: ContextoDaAjuda): Record<PapelNaAjuda, SugestaoDaAjuda[]> => ({
  assessor: [pedir("Como anda o inventário?", "inventario"), pedir("Como entra uma lei nova?", "lei"), pedir("Onde anoto uma mudança?", "mudanca"), pedir("As leis são reais?", "ficticio")],
  titular: [pedir("O que esta simulação mostra?", "simulacao"), pedir("Como ajusto o plano?", "versao"), pedir("As leis são reais?", "ficticio")],
  herdeiro: [pedir("Quanto eu recebo?", "pessoa", c.pessoas[0]?.id), pedir("E se eu discordar?", "contestar"), pedir("Manter o investimento ou receber em dinheiro?", "portabilidade-resgate")],
  confirmador: [pedir("Como anda o inventário?", "inventario"), pedir("Quantas pessoas confirmam?", "confirmacoes"), pedir("E se alguém discordar?", "contestar"), pedir("Quando sai o pagamento?", "pagamento")],
  analista: [pedir("Como anda o inventário?", "inventario"), pedir("Quantas pessoas confirmam?", "confirmacoes"), pedir("E se alguém discordar?", "contestar"), pedir("Quando sai o pagamento?", "pagamento")],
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
