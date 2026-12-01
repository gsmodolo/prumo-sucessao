// Bloco "família e vida" da revisão periódica do suitability (Res. CVM 30): 4 perguntas fechadas.
// Sem LLM: cada "sim" vira uma suspeita cujo trecho é a própria resposta registrada.
import type { Familia } from "../cadastro";
import type { SuspeitaExtraida } from "./sinais";

export type PerguntaFamiliaEVida = "mudanca-de-pais" | "uniao-ou-separacao" | "nascimento" | "obito";

export const PERGUNTAS_FAMILIA_E_VIDA: readonly { id: PerguntaFamiliaEVida; texto: string }[] = [
  { id: "mudanca-de-pais", texto: "Alguém da família mudou ou vai mudar de país?" },
  { id: "uniao-ou-separacao", texto: "Houve casamento, união, separação ou divórcio na família?" },
  { id: "nascimento", texto: "Nasceu ou vai nascer um filho ou neto?" },
  { id: "obito", texto: "Alguém indicado no plano faleceu?" },
];

/** Uma resposta "sim". As perguntas sem resposta valem "não". */
export type RespostaSuitability =
  | { pergunta: "mudanca-de-pais"; pessoaId: string; pais: string }
  | { pergunta: "uniao-ou-separacao"; pessoaId: string; tipo: "uniao" | "separacao" }
  | { pergunta: "nascimento" | "obito"; pessoaId: string };

/** O texto registrado do bloco (o sinal) e as suspeitas que ele sustenta. */
export function lerSuitability(respostas: readonly RespostaSuitability[], familia: Familia): { texto: string; extraidas: SuspeitaExtraida[] } {
  const nome = (id: string) => [familia.titular, ...familia.pessoas].find((p) => p.id === id)?.nome ?? id;
  const linhas: string[] = [];
  const extraidas: SuspeitaExtraida[] = [];
  for (const p of PERGUNTAS_FAMILIA_E_VIDA) {
    const doBloco = respostas.filter((r) => r.pergunta === p.id);
    if (doBloco.length === 0) linhas.push(`${p.texto} Não.`);
    for (const r of doBloco) {
      const trecho =
        r.pergunta === "mudanca-de-pais"
          ? `${p.texto} Sim: ${nome(r.pessoaId)}, para o país ${r.pais}.`
          : r.pergunta === "uniao-ou-separacao"
            ? `${p.texto} Sim: ${nome(r.pessoaId)}, ${r.tipo === "uniao" ? "união" : "separação"}.`
            : `${p.texto} Sim: ${nome(r.pessoaId)}.`;
      linhas.push(trecho);
      const tipo = r.pergunta === "uniao-ou-separacao" ? r.tipo : r.pergunta;
      extraidas.push({ tipo, pessoaId: r.pessoaId, ...(r.pergunta === "mudanca-de-pais" ? { pais: r.pais } : {}), trecho });
    }
  }
  return { texto: linhas.join("\n"), extraidas };
}
