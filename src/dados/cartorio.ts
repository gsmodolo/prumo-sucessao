// Quem participa do caso sucessório da família Rivera: FICTÍCIO. Marta é amiga da família, fora do plano.
export const cartorioRivera = {
  solicitanteId: "bruno",
  /** Pessoas de confiança que o Carlos indicou para confirmar o óbito (a regra A-6 pede 3). */
  confirmadores: ["helena", "ana", "marta"],
  analistaId: "analista",
  /** Operações da custódia: executa a saída depois do parecer. Quem decide não executa. */
  executorId: "operacoes",
  canal: "assessor" as const,
  /** Pessoas do caso que não estão na família. */
  deFora: [
    { id: "marta", nome: "Marta Lins", papel: "amiga da família" },
    { id: "renato", nome: "Renato Lopes", papel: "diz ser filho de Carlos" },
    { id: "analista", nome: "Analista do cartório", papel: "decide o caso" },
    { id: "operacoes", nome: "Operações da custódia", papel: "executa a saída" },
  ],
};
