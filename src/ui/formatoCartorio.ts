// Textos do cartório: só descrevem o caso que o motor devolveu. Nada aqui decide nem recomenda.
import type { Canal, Caso, EstadoCaso, EventoCaso } from "../dominio";
import { juntar } from "./formato";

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
  revogado: "Revogado",
};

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
    case "em-decisao":
      return "Prazo de contestação encerrado. O caso aguarda o parecer.";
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
  }
}
