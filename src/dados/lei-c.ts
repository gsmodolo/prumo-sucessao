// A lei nova da demonstração: o país C (FICTÍCIO) passa a exigir representante local e a cobrar imposto
// de entrada de quem mora lá e herda bens de fora. `sugestao` é a proposta de exemplo, gravada: a mesma
// forma que a LLM devolve, e passa pelo mesmo validador. Nenhuma destas regras descreve um país real.

export const textoLeiC = `Lei 14/2026 do país C (FICTÍCIA)
Art. 1º Quem mora no país C e herda bens que estão em outro país só os recebe por meio de um representante local, nomeado por procuração. Sem representante, o recebimento atrasa de 4 a 8 meses e custa de 1% a 3% a mais.
Art. 2º A herança de bens que estão em outro país paga ao país C um imposto de entrada de 4% a 6%.
Art. 3º Esta lei vale desde 1º de dezembro de 2026.`;

export const sugestaoLeiC: unknown = {
  pais: "C",
  nome: "País C (FICTÍCIO)",
  regras: [
    {
      id: "C-1",
      pais: "C",
      versao: 1,
      vigenteDesde: "2026-12-01",
      ficticia: true,
      titulo: "Representante local",
      texto:
        "Quem mora no país C só recebe bens vindos de outro país por meio de um representante local, nomeado por procuração. Sem representante, o recebimento atrasa de 4 a 8 meses e custa de 1% a 3% a mais.",
      efeito: {
        tipo: "exige-representante-local",
        prazoExtraMeses: { min: 4, max: 8 },
        custoExtraPercentual: { min: 1, max: 3 },
        documento: "Procuração para representante local no país C",
      },
    },
    {
      id: "C-2",
      pais: "C",
      versao: 1,
      vigenteDesde: "2026-12-01",
      ficticia: true,
      titulo: "Imposto de entrada",
      texto: "Quem mora no país C e recebe herança de bens que estão em outro país paga de 4% a 6% de imposto de entrada.",
      efeito: { tipo: "imposto-de-entrada", custoExtraPercentual: { min: 4, max: 6 } },
    },
  ],
};
