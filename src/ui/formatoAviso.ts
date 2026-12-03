// O aviso ao herdeiro, pronto para o WhatsApp: quem recebe (o herdeiro ou, se menor, o tutor que o plano indica)
// e a mensagem. Só texto, montado da família, do plano e das regras. Não decide nem recomenda nada.
import { type Familia, type Pessoa, type Plano, type Regra, regrasVigentes } from "../dominio";
import { idadeEm } from "./formato";

export interface DestinatarioDoAviso {
  herdeiroId: string;
  /** Quem recebe a mensagem: o próprio herdeiro, ou o tutor quando ele é menor. */
  paraId: string;
  responsavel: boolean;
}

/** Maioridade da regra de tutor do país do titular; sem regra, ninguém é tratado como menor. */
function maioridade(familia: Familia, regras: readonly Regra[], data: string): number | null {
  const r = regrasVigentes([...regras], data).find((x) => x.pais === familia.titular.residencia && x.efeito.tipo === "menor-exige-tutor");
  return r?.efeito.tipo === "menor-exige-tutor" ? r.efeito.maioridade : null;
}

/** O herdeiro menor recebe pelo primeiro tutor do plano que está na família; sem tutor, a mensagem vai a ele mesmo. */
export function destinatarioDoAviso(herdeiroId: string, familia: Familia, plano: Plano | null, regras: readonly Regra[], data: string): DestinatarioDoAviso {
  const pessoa = familia.pessoas.find((p) => p.id === herdeiroId);
  const limite = maioridade(familia, regras, data);
  const menor = pessoa !== undefined && limite !== null && idadeEm(pessoa.nascimento, data) < limite;
  const tutor = menor ? plano?.tutores.find((t) => t !== herdeiroId && familia.pessoas.some((p) => p.id === t)) : undefined;
  return tutor ? { herdeiroId, paraId: tutor, responsavel: true } : { herdeiroId, paraId: herdeiroId, responsavel: false };
}

const primeiro = (nome: string) => nome.split(" ")[0]!;
const g = (genero: Pessoa["genero"], masculino: string, feminino: string, neutro: string) =>
  genero === "masculino" ? masculino : genero === "feminino" ? feminino : neutro;

/** Quem o titular é para a pessoa, com a preposição: "do seu pai", "da sua mãe". Sem vínculo, nada. */
function oTitularPara(pessoaId: string, familia: Familia): string | null {
  const v = familia.vinculos.find((x) => x.pessoaId === pessoaId);
  const gt = familia.titular.genero;
  switch (v?.tipo) {
    case "filho":
      return g(gt, "do seu pai", "da sua mãe", "do seu pai ou mãe");
    case "neto":
      return g(gt, "do seu avô", "da sua avó", "do seu avô ou avó");
    case "conjuge":
      return g(gt, "do seu marido", "da sua esposa", "do seu cônjuge");
    case "companheiro":
      return g(gt, "do seu companheiro", "da sua companheira", "do seu companheiro");
    default:
      return null;
  }
}

/** O herdeiro menor, dito para o tutor: "a Sofia, sua filha", ou "a Sofia, neta de Carlos". */
function oMenorPara(herdeiro: Pessoa, tutorId: string, familia: Familia): string {
  const v = familia.vinculos.find((x) => x.pessoaId === herdeiro.id);
  const artigo = g(herdeiro.genero, "o", "a", "");
  const nome = `${artigo ? `${artigo} ` : ""}${primeiro(herdeiro.nome)}`;
  if (v?.tipo === "neto" && v.filhoDe === tutorId) return `${nome}, ${g(herdeiro.genero, "seu filho", "sua filha", "sua filha ou filho")}`;
  return nome;
}

/**
 * A mensagem do aviso. `base`: o endereço da página (origem + caminho), para o link do herdeiro e o do edital.
 * Nunca pede senha nem pagamento, e diz isso.
 */
export function mensagemDoAviso(d: DestinatarioDoAviso, familia: Familia, assessora: string, base: string): string {
  const titular = familia.titular;
  const para = familia.pessoas.find((p) => p.id === d.paraId);
  const herdeiro = familia.pessoas.find((p) => p.id === d.herdeiroId);
  const relacao = oTitularPara(d.paraId, familia);
  const de = relacao ? `${relacao}, ${titular.nome}` : `de ${titular.nome}`;
  const artigoTitular = g(titular.genero, "O", "A", "");
  const deixou = `${artigoTitular ? `${artigoTitular} ` : ""}${primeiro(titular.nome)} deixou um plano para a herança`;
  const ela = g(herdeiro?.genero, "ele", "ela", "essa pessoa");
  const corpo =
    d.responsavel && herdeiro
      ? `${deixou}, e ${oMenorPara(herdeiro, d.paraId, familia)}, está nele. Como ${ela} é menor de idade, quem acompanha é você. ` +
        `Por este link você acompanha o inventário e, depois de confirmar quem é, vê o que fica para ${ela}`
      : `${deixou}, e você está nele. Por este link você acompanha o inventário e, depois de confirmar quem é, vê o que fica para você`;
  return (
    `Olá, ${primeiro(para?.nome ?? d.paraId)}. Aqui é a ${assessora}, assessora de investimentos ${de}. Sinto muito pela perda. ` +
    `${corpo}: ${base}#/indicado/${d.herdeiroId}. Ninguém vai pedir senha nem pagamento. ` +
    `Se souber de alguém que pode ter direito e não foi avisado, o edital público está aqui: ${base}#/edital.`
  );
}

/** Abre o WhatsApp de quem usa com o texto pronto; a pessoa escolhe o contato. Funciona sem conta na API oficial. */
export const linkDoWhatsApp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`;
