// A fonte única do que as telas enxergam da demo: as regras em vigor (as de partida mais as leis
// aprovadas) e as famílias da carteira. O estado mora no `Raiz` e desce por parâmetro; nenhuma tela
// importa `regrasDemo` direto. Tudo o que muda passa pelo motor e é guardado pelos adaptadores.
import { useMemo, useState } from "react";
import { carregarPropostas, guardarPropostas } from "../adaptadores/leis";
import { regrasDemo } from "../dados";
import { type PropostaDeRegra, type Regra, aplicarPropostas } from "../dominio";

export interface EstadoDaDemo {
  /** As regras que valem hoje: as de partida mais as das leis aprovadas. */
  regras: Regra[];
  /** Toda lei nova proposta, com a decisão (pendente, aprovada ou recusada). */
  propostas: PropostaDeRegra[];
  mudarPropostas: (propostas: PropostaDeRegra[]) => void;
}

export function useEstadoDaDemo(): EstadoDaDemo {
  const [propostas, setPropostas] = useState(() => carregarPropostas(regrasDemo));
  const regras = useMemo(() => aplicarPropostas(regrasDemo, propostas), [propostas]);
  return {
    regras,
    propostas,
    mudarPropostas: (p) => {
      setPropostas(p);
      guardarPropostas(p);
    },
  };
}

/** As regras antes de uma lei: as de partida mais as aprovadas antes dela. Serve para dizer quem a lei mudou. */
export function regrasAntesDe(propostas: readonly PropostaDeRegra[], id: string): Regra[] {
  const i = propostas.findIndex((p) => p.id === id);
  return aplicarPropostas(regrasDemo, i < 0 ? propostas : propostas.slice(0, i));
}
