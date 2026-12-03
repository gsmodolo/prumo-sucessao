// Textos do cartório: só descrevem o caso que o motor devolveu. Nada aqui decide nem recomenda.
import { type Canal, type Caso, type Decisao, type Ensaio, type EstadoCaso, type EventoCaso, type Papel, type Recebimento, type Regra, type Verificacao, parecerVigente } from "../dominio";
import { dataPorExtenso, faixaDeMeses, juntar, prazoDaUltimaParte, reais } from "./formato";

type NomeDe = (id: string) => string;

/** Igualdade de conteúdo, sem depender da ordem das chaves (o que volta do navegador pode vir em outra ordem). */
function mesmoConteudo(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => Object.hasOwn(b, k) && mesmoConteudo((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/**
 * O selo do pagamento: compara o que foi pago com a simulação guardada quando o inventário abriu (antes de o
 * caso existir), nunca com uma conta refeita agora. Sem a simulação guardada, não afirma nada. A lista de regras
 * vigentes fica de fora: uma lei nova que entra com o inventário aberto a aumenta sem mudar nenhuma parcela.
 */
export function pagoComoSimulado(pago: Ensaio, simulacaoNaAbertura: Ensaio | null): "igual" | "difere" | null {
  if (!simulacaoNaAbertura) return null;
  const semLista = ({ regrasVigentes: _, ...resto }: Ensaio) => resto;
  return mesmoConteudo(semLista(pago), semLista(simulacaoNaAbertura)) ? "igual" : "difere";
}

/*
 * O relógio da demonstração. O cartório paga pela mesma conta da simulação, mas o calendário é simulado: o
 * prazo que a simulação dá é o de um inventário de verdade, e aqui o dia anda num toque. Estas frases dizem
 * isso ao lado do pagamento, com o prazo e os documentos tirados da simulação, nunca escritos à mão.
 */

/** Quem recebe por último na simulação, e em que faixa: o maior teto entre as últimas partes de cada herdeiro. */
export function prazoDaSimulacao(ensaio: Ensaio, nomeDe: NomeDe): string | null {
  const ultimas = ensaio.recebimentos.map((r) => ({ id: r.herdeiroId, faixa: prazoDaUltimaParte(r) }));
  if (ultimas.length === 0) return null;
  const teto = Math.max(...ultimas.map((u) => u.faixa.max));
  const lentos = ultimas.filter((u) => u.faixa.max === teto);
  // Todos os lentos terminaram de receber entre o maior piso e o teto.
  const faixa = faixaDeMeses({ min: Math.max(...lentos.map((u) => u.faixa.min)), max: teto });
  const quem =
    lentos.length === 1
      ? `${nomeDe(lentos[0]!.id)} recebe`
      : lentos.length === ultimas.length
        ? "todos recebem"
        : `${juntar(lentos.map((u) => nomeDe(u.id)))} recebem`;
  return `Na simulação, ${quem} em ${faixa}, o prazo de um inventário de verdade. Aqui o tempo passa num toque.`;
}

const documentos = (r: Recebimento) => juntar(r.documentosFaltando.map((d) => `a ${minuscula(d)}`));

/** Uma frase por herdeiro a quem a simulação diz que falta documento: num inventário de verdade, a parte dele esperaria. */
export function partesParadas(ensaio: Ensaio, nomeDe: NomeDe, recebidos: readonly string[] = []): string[] {
  return ensaio.recebimentos
    .filter((r) => r.documentosFaltando.length > 0)
    .map((r) =>
      r.documentosFaltando.every((d) => recebidos.includes(d))
        ? `A parte de ${nomeDe(r.herdeiroId)} esperou ${documentos(r)}, que ${r.documentosFaltando.length === 1 ? "chegou" : "chegaram"} antes do pagamento.`
        : `A parte de ${nomeDe(r.herdeiroId)} ficaria parada até chegar ${documentos(r)}.`,
    );
}

/** O prazo na página do herdeiro. Depois de pago, ele deixa de ser "quando" e passa a ser o de um inventário de verdade. */
export function quandoParaOHerdeiro(r: Recebimento, pago: boolean): { rotulo: string; valor: string } {
  return { rotulo: pago ? "Num inventário de verdade" : "Quando", valor: faixaDeMeses(prazoDaUltimaParte(r)) };
}

/** O documento que falta ao herdeiro. Depois de pago, diz o que aconteceria num inventário de verdade. */
export function faltaParaOHerdeiro(r: Recebimento, pago: boolean): string | null {
  if (r.documentosFaltando.length === 0) return null;
  return pago ? `Num inventário de verdade, sua parte ficaria parada até chegar ${documentos(r)}.` : `Falta ${documentos(r)}.`;
}

/** Dias corridos de `de` até `ate` (datas ISO). */
export function diasEntre(de: string, ate: string): number {
  const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return Math.round((dia(ate) - dia(de)) / 86_400_000);
}

/** O nome de cada etapa do inventário na tela (trilho, auditoria). O domínio continua com os estados do caso. */
export const NOME_DO_ESTADO: Record<EstadoCaso, string> = {
  aberto: "Aberto",
  "em-verificacao": "Verificação",
  pendente: "Documento pedido",
  "em-contestacao": "Prazo para contestar",
  "em-decisao": "Pareceres",
  executado: "Pago",
  negado: "Negado",
  revogado: "Revogado",
};

/** A frase curta de quando o inventário entra numa etapa, no histórico. */
export const ENTRADA_NA_ETAPA: Record<EstadoCaso, string> = {
  aberto: "Inventário aberto",
  "em-verificacao": "Começa a verificação",
  pendente: "Aguarda o documento pedido",
  "em-contestacao": "Começa o prazo para contestar",
  "em-decisao": "Vai para os pareceres",
  executado: "Inventário pago",
  negado: "Inventário negado",
  revogado: "Inventário revogado",
};

/** Soma valores em reais sem erro de ponto flutuante: em centavos inteiros, e volta para reais. */
export const somarEmCentavos = (valores: readonly number[]) => valores.reduce((t, v) => t + Math.round(v * 100), 0) / 100;

const MOEDA = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
/** Valor exato da saída, com centavos: "R$ 18.000,00". O espaço do Intl vira espaço comum. */
export const dinheiro = (v: number) => MOEDA.format(v).replace(/\s/g, " ");

export const NOME_DA_DECISAO: Record<Decisao, string> = { aprova: "Aprova", nega: "Nega", "pede-documentos": "Pede documentos" };

export const NOME_DO_PAPEL: Record<Papel, string> = {
  titular: "Titular",
  solicitante: "Quem pediu",
  confirmador: "Pessoa de confiança",
  herdeiro: "Herdeiro",
  interessado: "Interessado",
  analista: "Analista",
  operacoes: "Operações",
  sistema: "Sistema",
};

/** O nome de cada evento de domínio, como aparece na trilha de auditoria. */
export const NOME_DA_ACAO: Record<EventoCaso["tipo"], string> = {
  CasoAberto: "Inventário aberto",
  HerdeiroAvisado: "Herdeiro avisado",
  HerdeiroIdentificado: "Identidade do herdeiro conferida",
  CertidaoConferida: "Certidão conferida no registro civil",
  CertidaoRecusada: "Certidão recusada pelo registro civil",
  DocumentoRecebido: "Documento recebido",
  BiometriaConfirmada: "Biometria conferida",
  ConfirmacaoRecebida: "Óbito confirmado",
  DocumentoPedido: "Documento pedido",
  VerificacaoConcluida: "Verificação concluída",
  ContestacaoAberta: "Contestação aberta",
  ContestacaoDecidida: "Contestação decidida",
  PrazoEncerrado: "Prazo encerrado",
  CasoRevogado: "Inventário revogado",
  ParecerEmitido: "Parecer emitido",
  SaidaExecutada: "Pagamento",
};

/** "à regra B-2" ou "às regras A-6 e A-2". */
const asRegras = (regras: readonly Regra[]) => `${regras.length === 1 ? "à regra" : "às regras"} ${juntar(regras.map((r) => r.id))}`;

/**
 * A justificativa do parecer, montada só das regras citadas: uma frase, com o id de cada regra. Título e versão
 * ficam na lista de regras citadas, embaixo do parecer. Afirma o que a regra diz; não recomenda nada.
 */
export function justificativaDoParecer(pais: string, decisao: Decisao, regras: readonly Regra[], documentos: readonly string[] = []): string {
  switch (decisao) {
    case "aprova":
      return `No país ${pais}, o inventário atende ${asRegras(regras)}.`;
    case "pede-documentos":
      return `No país ${pais}, falta ${juntar(documentos.map((d) => `a ${minuscula(d)}`))}, pedida ${regras.length === 1 ? "pela regra" : "pelas regras"} ${juntar(regras.map((r) => r.id))}.`;
    case "nega":
      return `No país ${pais}, o inventário não atende ${asRegras(regras)}.`;
  }
}

/** A frase da trilha de auditoria. */
export function resumoDaCadeia(v: Verificacao): string {
  if (!v.ok) return `Alteração encontrada no registro ${v.n}.`;
  if (v.registros === 0) return "Nenhum registro ainda.";
  return `${v.registros === 1 ? "1 registro conferido" : `${v.registros} registros conferidos`}. Nenhum foi alterado.`;
}

export const NOME_DO_CANAL: Record<Canal, string> = { whatsapp: "por WhatsApp", "e-mail": "por e-mail" };

const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const PESSOAS_POR_EXTENSO = ["nenhuma", "uma", "duas", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"];
const pessoasPorExtenso = (n: number) => PESSOAS_POR_EXTENSO[n] ?? String(n);
const comMaiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Quantas pessoas de confiança bastam, e o que acontece se alguma não puder confirmar. Os números vêm da regra. */
export function quantasBastam(exigidas: number, indicadas: number): string {
  if (exigidas >= indicadas) return `As ${pessoasPorExtenso(indicadas)} precisam confirmar.`;
  const faltam = indicadas - exigidas;
  const quem = faltam === 1 ? "uma pessoa não puder" : `${pessoasPorExtenso(faltam)} pessoas não puderem`;
  return `${comMaiuscula(pessoasPorExtenso(exigidas))} de ${pessoasPorExtenso(indicadas)} bastam: se ${quem} confirmar, o inventário segue com as outras ${pessoasPorExtenso(exigidas)}.`;
}

/** O que ainda falta para a verificação concluir, na ordem da regra. */
export function faltasDoCaso(caso: Caso, nomeDe: NomeDe): string[] {
  const faltas = caso.certidao ? [] : ["a certidão de óbito"];
  faltas.push(...caso.documentosExigidos.filter((d) => !caso.documentosRecebidos.includes(d)).map((d) => `a ${minuscula(d)}`));
  faltas.push(...caso.documentosPedidos.map((d) => `a ${minuscula(d)}, pedida pelo analista`));
  if (!caso.biometria) faltas.push(`a biometria de ${nomeDe(caso.solicitanteId)}`);
  const n = caso.confirmacoesExigidas - caso.confirmacoes.length;
  if (n > 0) faltas.push(n === 1 ? "1 confirmação" : `${n} confirmações`);
  return faltas;
}

/** A contestação por parentesco que o analista aceitou: ela encerra o inventário sem pagamento. */
export const contestacaoQueEncerrou = (caso: Caso): Caso["contestacoes"][number] | undefined =>
  caso.contestacoes.find((c) => c.fundamento === "parentesco" && c.decisao === "procedente");

/** A frase do inventário, uma por etapa. `dia`: o dia de hoje na simulação; depois do prazo, diz que ele acabou. */
export function resumoDoCaso(caso: Caso, nomeDe: NomeDe, dia?: string): string {
  switch (caso.estado) {
    case "aberto":
    case "em-verificacao":
    {
      const faltas = faltasDoCaso(caso, nomeDe);
      const plural = faltas.length > 1 || /^[2-9]|^\d{2}/.test(faltas[0] ?? "");
      return `${plural ? "Faltam" : "Falta"} ${juntar(faltas)}.`;
    }
    case "pendente":
      return `O analista pediu ${juntar(caso.documentosPedidos.map((d) => `a ${minuscula(d)}`))}.`;
    case "em-contestacao": {
      const aberta = caso.contestacoes.find((c) => c.decisao === "aberta");
      if (aberta?.fundamento === "parentesco") return `${nomeDe(aberta.pessoaId)} diz ter parte na herança. Nada é pago até o analista decidir.`;
      if (aberta) return `${nomeDe(aberta.pessoaId)} contestou. O prazo fica parado até o analista decidir.`;
      const prazo = caso.prazoContestacaoAte!;
      if (dia && dia > prazo) return `O prazo para contestar acabou em ${dataPorExtenso(prazo)}. Já pode ir para os pareceres.`;
      return `Qualquer interessado pode contestar até ${dataPorExtenso(prazo)}.`;
    }
    case "em-decisao": {
      const faltam = caso.jurisdicoes.filter((p) => parecerVigente(caso, p)?.decisao !== "aprova");
      if (faltam.length === 0) {
        const aprovaram = `${caso.jurisdicoes.length === 1 ? "O país" : "Os países"} ${juntar(caso.jurisdicoes)} ${caso.jurisdicoes.length === 1 ? "aprovou" : "aprovaram"}.`;
        const semProva = caso.herdeiros.filter((h) => !caso.identificados.includes(h)).map(nomeDe);
        if (semProva.length === 1) return `${aprovaram} Falta ${semProva[0]} provar quem é. Sem isso, ninguém recebe.`;
        if (semProva.length > 1) return `${aprovaram} Faltam ${juntar(semProva)} provarem quem são. Sem isso, ninguém recebe.`;
        return `${aprovaram} Falta Operações pagar.`;
      }
      if (caso.documentosPedidos.length > 0) return `O analista pediu ${juntar(caso.documentosPedidos.map((d) => `a ${minuscula(d)}`))}.`;
      return faltam.length === 1 ? `Falta o parecer do país ${faltam[0]}.` : `Faltam os pareceres dos países ${juntar(faltam)}.`;
    }
    case "executado": {
      const x = caso.execucao!;
      const total = somarEmCentavos(x.saidas.map((s) => s.liquido));
      const penalidade = somarEmCentavos(x.saidas.map((s) => s.penalidade));
      const pessoas = new Set(x.saidas.map((s) => s.herdeiroId)).size;
      return `Pago em ${dataPorExtenso(x.data)}. ${reais(total)} a ${pessoas === 1 ? "1 pessoa" : `${pessoas} pessoas`}${descontado(penalidade)}.`;
    }
    case "negado": {
      const c = contestacaoQueEncerrou(caso);
      if (c) return `O analista aceitou a contestação de ${nomeDe(c.pessoaId)} em ${dataPorExtenso(c.decididaEm ?? c.data)}. Nada foi pago. Quem é herdeiro, a Justiça decide.`;
      const p = caso.pareceres.at(-1)!;
      return `O país ${p.pais} negou em ${dataPorExtenso(p.data)}. Nada foi pago.`;
    }
    case "revogado": {
      const r = caso.revogacao!;
      return `${nomeDe(r.por)} revogou o inventário em ${dataPorExtenso(r.data)} ("${r.motivo}"). O plano pode mudar de novo.`;
    }
  }
}

const descontado = (penalidade: number) => (penalidade > 0 ? `, já descontado o custo de ${reais(penalidade)}` : "");

/**
 * O andamento na página do herdeiro: depois do pagamento, o que foi pago a ele (soma das saídas dele, já sem a
 * penalidade), nunca o total da família. Antes disso, a mesma frase que o assessor vê.
 */
export function andamentoParaOHerdeiro(caso: Caso, herdeiroId: string, nomeDe: NomeDe, dia?: string): string {
  if (caso.estado !== "executado" || !caso.execucao) return resumoDoCaso(caso, nomeDe, dia);
  const minhas = caso.execucao.saidas.filter((s) => s.herdeiroId === herdeiroId);
  const pago = `Pago em ${dataPorExtenso(caso.execucao.data)}.`;
  if (minhas.length === 0) return `${pago} Nada coube a você neste inventário.`;
  const recebido = somarEmCentavos(minhas.map((s) => s.liquido));
  return `${pago} Você recebeu ${reais(recebido)}${descontado(somarEmCentavos(minhas.map((s) => s.penalidade)))}.`;
}

/** A linha do histórico do inventário. Sem id de regra no meio da frase, exceto o custo de receber em dinheiro. */
export function eventoPorExtenso(e: EventoCaso, nomeDe: NomeDe): string {
  switch (e.tipo) {
    case "CasoAberto":
      return `${nomeDe(e.por)} abriu o inventário`;
    case "HerdeiroAvisado":
      return `Aviso a ${nomeDe(e.herdeiroId)} ${NOME_DO_CANAL[e.canal]}`;
    case "HerdeiroIdentificado":
      return `${nomeDe(e.por)} provou quem é`;
    case "CertidaoConferida":
      return `${nomeDe(e.por)} enviou a certidão de óbito, conferida no registro civil do país ${e.pais}`;
    case "CertidaoRecusada":
      return `${nomeDe(e.por)} enviou uma certidão que não vale. ${e.motivo}`;
    case "DocumentoRecebido":
      return `${nomeDe(e.por)} enviou a ${minuscula(e.documento)}`;
    case "BiometriaConfirmada":
      return `Biometria de ${nomeDe(e.por)} conferida`;
    case "ConfirmacaoRecebida":
      return `${nomeDe(e.por)} confirmou o óbito`;
    case "DocumentoPedido":
      return `O analista pediu a ${minuscula(e.documento)}`;
    case "VerificacaoConcluida":
      return `Verificação concluída. Prazo para contestar até ${dataPorExtenso(e.prazoContestacaoAte)}`;
    case "ContestacaoAberta":
      return `${nomeDe(e.por)} contestou: "${e.motivo}"`;
    case "ContestacaoDecidida":
      return `O analista ${e.procedente ? "aceitou" : "negou"} a contestação ${e.numero}`;
    case "PrazoEncerrado":
      return "Prazo para contestar encerrado";
    case "CasoRevogado":
      return `${nomeDe(e.por)} revogou o inventário: "${e.motivo}"`;
    case "ParecerEmitido":
      return e.decisao === "aprova"
        ? `O analista aprovou o país ${e.pais}`
        : e.decisao === "nega"
          ? `O analista negou o país ${e.pais}`
          : `O analista pediu documentos no país ${e.pais}`;
    case "SaidaExecutada":
      return `${nomeDe(e.por)} pagou os herdeiros${e.regras.length > 0 ? `, com custo pela regra ${juntar(e.regras.map((r) => r.id))}` : ""}`;
  }
}
