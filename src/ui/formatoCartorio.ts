// Textos do cartório: só descrevem o caso que o motor devolveu. Nada aqui decide nem recomenda.
import { type Canal, type Caso, type Decisao, type EstadoCaso, type EventoCaso, type Papel, type Regra, type Verificacao, parecerVigente } from "../dominio";
import { juntar, reais } from "./formato";

type NomeDe = (id: string) => string;

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "2 de janeiro de 2027". */
export function dataLonga(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

/** Dias corridos de `de` até `ate` (datas ISO). */
export function diasEntre(de: string, ate: string): number {
  const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return Math.round((dia(ate) - dia(de)) / 86_400_000);
}

export const NOME_DO_ESTADO: Record<EstadoCaso, string> = {
  aberto: "Aberto",
  "em-verificacao": "Em verificação",
  pendente: "Pendente",
  "em-contestacao": "Em contestação",
  "em-decisao": "Em decisão",
  executado: "Executado",
  negado: "Negado",
  revogado: "Revogado",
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
  CasoAberto: "Caso aberto",
  HerdeiroAvisado: "Herdeiro avisado",
  DocumentoRecebido: "Documento recebido",
  BiometriaConfirmada: "Biometria conferida",
  ConfirmacaoRecebida: "Óbito confirmado",
  DocumentoPedido: "Documento pedido",
  VerificacaoConcluida: "Verificação concluída",
  ContestacaoAberta: "Contestação aberta",
  ContestacaoDecidida: "Contestação decidida",
  PrazoEncerrado: "Prazo encerrado",
  CasoRevogado: "Caso revogado",
  ParecerEmitido: "Parecer emitido",
  SaidaExecutada: "Saída executada",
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
  if (v.ok) return v.registros === 1 ? "Cadeia íntegra: 1 registro conferido." : `Cadeia íntegra: ${v.registros} registros conferidos, do primeiro ao último hash.`;
  return `Cadeia quebrada no registro ${v.n}. ${v.motivo}`;
}

export const NOME_DO_CANAL: Record<Canal, string> = { assessor: "pela assessoria", "e-mail": "por e-mail", app: "pelo app" };

const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** O que ainda falta para a verificação concluir, na ordem da regra. */
export function faltasDoCaso(caso: Caso, nomeDe: NomeDe): string[] {
  const faltas = caso.documentosExigidos.filter((d) => !caso.documentosRecebidos.includes(d)).map((d) => `a ${minuscula(d)}`);
  faltas.push(...caso.documentosPedidos.map((d) => `${minuscula(d)} (pedido pelo analista)`));
  if (!caso.biometria) faltas.push(`a biometria de ${nomeDe(caso.solicitanteId)}`);
  const n = caso.confirmacoesExigidas - caso.confirmacoes.length;
  if (n > 0) faltas.push(n === 1 ? "1 confirmação" : `${n} confirmações`);
  return faltas;
}

/** `dia`: o dia de hoje no caso; depois do prazo, a frase diz que ele venceu. */
export function resumoDoCaso(caso: Caso, nomeDe: NomeDe, dia?: string): string {
  switch (caso.estado) {
    case "aberto":
    case "em-verificacao":
      return `${NOME_DO_ESTADO[caso.estado]}. Faltam ${juntar(faltasDoCaso(caso, nomeDe))}.`;
    case "pendente":
      return `Pendente: o analista pediu ${juntar(caso.documentosPedidos.map(minuscula))}.`;
    case "em-contestacao": {
      const aberta = caso.contestacoes.find((c) => c.decisao === "aberta");
      if (aberta) return `Suspenso: a contestação de ${nomeDe(aberta.pessoaId)} está com o analista.`;
      const prazo = caso.prazoContestacaoAte!;
      if (dia && dia > prazo) return `O prazo de contestação venceu em ${dataLonga(prazo)}. O caso pode seguir para decisão.`;
      return `Verificação concluída. Até ${dataLonga(prazo)}, qualquer interessado pode contestar.`;
    }
    case "em-decisao": {
      const faltam = caso.jurisdicoes.filter((p) => parecerVigente(caso, p)?.decisao !== "aprova");
      if (faltam.length === 0) return `Pareceres aprovados ${juntar(caso.jurisdicoes.map((p) => `em ${p}`))}. A saída aguarda Operações.`;
      if (caso.documentosPedidos.length > 0) return `Em decisão. O analista pediu ${juntar(caso.documentosPedidos.map(minuscula))}.`;
      return `Prazo de contestação encerrado. Falta o parecer ${juntar(faltam.map((p) => `do país ${p}`))}.`;
    }
    case "executado": {
      const x = caso.execucao!;
      const total = somarEmCentavos(x.saidas.map((s) => s.liquido));
      const penalidade = somarEmCentavos(x.saidas.map((s) => s.penalidade));
      const pessoas = new Set(x.saidas.map((s) => s.herdeiroId)).size;
      return `Executado em ${dataLonga(x.data)}: ${reais(total)} a ${pessoas} pessoas${penalidade > 0 ? `, depois de ${reais(penalidade)} de penalidade de resgate` : ", tudo por portabilidade"}.`;
    }
    case "negado": {
      const p = caso.pareceres.at(-1)!;
      return `Negado no parecer do país ${p.pais}, em ${dataLonga(p.data)}. Nada foi executado.`;
    }
    case "revogado": {
      const r = caso.revogacao!;
      return `Caso revogado em ${dataLonga(r.data)} por ${nomeDe(r.por)}: ${r.motivo}. O plano volta a poder mudar.`;
    }
  }
}

export function eventoPorExtenso(e: EventoCaso, nomeDe: NomeDe): string {
  switch (e.tipo) {
    case "CasoAberto":
      return `${nomeDe(e.por)} pediu a abertura do caso (regra ${e.regra.id})`;
    case "HerdeiroAvisado":
      return `Aviso enviado a ${nomeDe(e.herdeiroId)}, ${NOME_DO_CANAL[e.canal]}`;
    case "DocumentoRecebido":
      return `Documento recebido de ${nomeDe(e.por)}: ${minuscula(e.documento)}`;
    case "BiometriaConfirmada":
      return `Biometria de ${nomeDe(e.por)} conferida`;
    case "ConfirmacaoRecebida":
      return `${nomeDe(e.por)} confirmou o óbito`;
    case "DocumentoPedido":
      return `O analista pediu: ${minuscula(e.documento)}`;
    case "VerificacaoConcluida":
      return `Verificação concluída; prazo de contestação até ${dataLonga(e.prazoContestacaoAte)}`;
    case "ContestacaoAberta":
      return `${nomeDe(e.por)} contestou: ${e.motivo}`;
    case "ContestacaoDecidida":
      return `Contestação ${e.numero} ${e.procedente ? "aceita" : "negada"} pelo analista`;
    case "PrazoEncerrado":
      return "Prazo de contestação encerrado";
    case "CasoRevogado":
      return `Caso revogado por ${nomeDe(e.por)}: ${e.motivo}`;
    case "ParecerEmitido":
      return `Parecer do país ${e.pais}: ${NOME_DA_DECISAO[e.decisao].toLowerCase()} (${juntar(e.regras.map((r) => r.id))})`;
    case "SaidaExecutada":
      return `Saída executada por ${nomeDe(e.por)}${e.regras.length > 0 ? `, com resgate pela regra ${juntar(e.regras.map((r) => r.id))}` : ", tudo por portabilidade"}`;
  }
}
