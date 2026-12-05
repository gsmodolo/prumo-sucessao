// A ajuda da Lina (invariante 16): só texto do time ou do motor, e só do que o papel pode ver.
// Família Rivera e regras A e B: FICTÍCIAS. Valores calculados à mão a partir de src/dados/regras/*.json.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type ContextoDaAjuda,
  type DadosDaAjuda,
  type PapelNaAjuda,
  type PedidoDeAjuda,
  type TelaDaAjuda,
  RECADOS_DA_AJUDA,
  TEMAS_DA_AJUDA,
  abrirCaso,
  contextoDaAjuda,
  ensaiar,
  fatosDaAjuda,
  linguagemDeRecomendacao,
  primeiroNome,
  regrasVigentes,
  responder,
  sugestoesDaAjuda,
} from "../dominio";
import { familiaRivera, planoRiveraV1, regrasDemo } from "./index";

const HOJE = "2026-12-02";
const PAPEIS: PapelNaAjuda[] = ["assessor", "titular", "herdeiro", "confirmador", "analista"];
const TELAS: Record<PapelNaAjuda, TelaDaAjuda[]> = {
  assessor: ["carteira", "leis", "nova-familia", "ensaio", "sinais", "familia", "versoes", "cartorio", "auditoria", "provas"],
  titular: ["ensaio", "familia", "versoes"],
  herdeiro: ["parte"],
  confirmador: ["cartorio"],
  analista: ["cartorio", "auditoria"],
};
const ensaio = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, HOJE);
const dados = (papel: PapelNaAjuda, extra: Partial<DadosDaAjuda> = {}): DadosDaAjuda => ({
  papel,
  telas: TELAS[papel],
  familia: familiaRivera,
  ensaio,
  regras: regrasDemo,
  data: HOJE,
  assessora: "Renata",
  ...(papel === "herdeiro" ? { herdeiroId: "ana" } : {}),
  ...extra,
});
const ctx = (papel: PapelNaAjuda, extra: Partial<DadosDaAjuda> = {}): ContextoDaAjuda => contextoDaAjuda(dados(papel, extra));
const pedido = (p: Partial<PedidoDeAjuda>): PedidoDeAjuda => ({ tema: null, pessoaId: null, regraId: null, recado: null, ...p });

describe("a ajuda responde pela pessoa, com a conta do motor", () => {
  it("quanto, quando e por que atrasa, com a regra à vista", () => {
    const r = responder(pedido({ tema: "pessoa", pessoaId: "ana" }), ctx("assessor"));
    expect(r.texto).toBe(
      "Ana recebe R$ 525 mil, mas só em até 18 meses. Ana mora no país B e não tem representante local. Sem ele, essa parte da herança fica parada. Os impostos e as custas somam de R$ 47 mil a R$ 79 mil.",
    );
    expect(r.regras.map((x) => x.id)).toEqual(["B-3"]);
    expect(r.ir).toBe("ensaio");
  });

  it("quem não tem pendência, o titular e quem fica sem receber", () => {
    expect(responder(pedido({ tema: "pessoa", pessoaId: "bruno" }), ctx("assessor")).texto).toMatch(/^Bruno recebe R\$ 525 mil em até 1 ano\. Os impostos e as custas somam de .* Não há pendência\.$/);
    expect(responder(pedido({ tema: "pessoa", pessoaId: "carlos" }), ctx("titular")).texto).toBe("Carlos é titular, quem deixa a herança. A simulação mostra o que cada herdeiro receberia.");
    const semPlano = ensaiar(familiaRivera, null, regrasDemo, HOJE);
    expect(responder(pedido({ tema: "pessoa", pessoaId: "sofia" }), ctx("assessor", { ensaio: semPlano })).texto).toBe("Sem plano, Sofia não recebe nada.");
  });

  it("sem dizer quem, pergunta de quem e oferece os herdeiros", () => {
    const r = responder(pedido({ tema: "pessoa" }), ctx("assessor"));
    expect(r.texto).toBe("De quem você quer saber?");
    expect(r.sugestoes.map((s) => s.pedido.pessoaId)).toEqual(expect.arrayContaining(["helena", "ana", "bruno", "sofia"]));
  });

  it("fora da tela da família, diz de qual família está falando", () => {
    expect(responder(pedido({ tema: "pessoa", pessoaId: "bruno" }), ctx("assessor", { dizerFamilia: true })).texto).toMatch(/^Na família Rivera, Bruno recebe/);
  });

  it("a herdeira lê a própria parte; sobre outra pessoa, só a dela", () => {
    const r = responder(pedido({ tema: "pessoa", pessoaId: "ana" }), ctx("herdeiro"));
    expect(r.texto).toBe(
      "Pelo plano, a sua parte é de R$ 525 mil. Num inventário de verdade, ela chega em até 18 meses. Os impostos e as custas somam de R$ 47 mil a R$ 79 mil. Falta um representante local no país onde você mora.",
    );
    expect(r.regras.map((x) => x.id)).toEqual(["B-3"]);
    expect(responder(pedido({ tema: "pessoa", pessoaId: "bruno" }), ctx("herdeiro")).texto).toBe(`A parte dos outros herdeiros eu não mostro, só a sua. ${r.texto}`);
    // A conta dela nem conhece o id de outra pessoa: a pergunta chega sem ninguém, e a resposta diz que é a parte dela.
    expect(responder(pedido({ tema: "pessoa" }), ctx("herdeiro")).texto).toBe(`A parte dos outros herdeiros eu não mostro, só a sua. ${r.texto}`);
    expect(responder(sugestoesDaAjuda(ctx("herdeiro"), "parte")[0]!.pedido, ctx("herdeiro")).texto).toBe(r.texto);
    expect(responder(pedido({ tema: "pessoa" }), ctx("herdeiro", { ensaio: null })).texto).toBe("A sua parte aparece aqui depois que você provar quem é.");
  });
});

describe("a ajuda explica o processo com a regra em vigor", () => {
  it("confirmações e prazo para contestar saem da regra, não de um texto fixo", () => {
    const r = responder(pedido({ tema: "confirmacoes" }), ctx("confirmador"));
    expect(r.texto).toMatch(/2 das 3 pessoas de confiança/);
    expect(r.texto).toMatch(/^Primeiro, a certidão de óbito é conferida no registro civil do país A\./);
    expect(r.regras.map((x) => x.id)).toEqual(["A-6"]);
    expect(responder(pedido({ tema: "contestar" }), ctx("analista")).texto).toMatch(/30 dias/);
    const deB = { ...familiaRivera, titular: { ...familiaRivera.titular, residencia: "B" } };
    const b = responder(pedido({ tema: "confirmacoes" }), ctx("analista", { familia: deB }));
    expect(b.texto).toMatch(/as 3 pessoas de confiança/);
    expect(b.texto).toMatch(/registro civil do país B/);
    expect(b.regras.map((x) => x.id)).toEqual(["B-6"]);
  });

  it("a regra perguntada aparece com o texto dela; a que não existe, não", () => {
    const r = responder(pedido({ tema: "regra", regraId: "A-5" }), ctx("assessor"));
    expect(r.texto).toBe("União estável sem escritura, regra do país A.");
    expect(r.regras[0]).toBe(regrasDemo.find((x) => x.id === "A-5"));
    expect(responder(pedido({ tema: "regra", regraId: "Z-9" }), ctx("assessor")).regras).toEqual([]);
  });

  it("conselho, ação e assunto de fora têm resposta própria", () => {
    expect(responder(pedido({ recado: "conselho" }), ctx("assessor"))).toMatchObject({ texto: "Conselho eu não dou. Posso mostrar o que a simulação diz.", ir: "ensaio" });
    expect(responder(pedido({ recado: "acao", tema: "pagamento" }), ctx("assessor"))).toMatchObject({ texto: "Isso eu não faço por você: só a pessoa responsável pode. Posso abrir a tela onde isso acontece.", ir: "cartorio" });
    expect(responder(pedido({ recado: "acao", tema: "auditoria" }), ctx("confirmador")).texto).toBe("Isso eu não faço por você: só a pessoa responsável pode.");
    const fora = responder(pedido({ recado: "fora" }), ctx("titular"));
    expect(fora.texto).toBe("Essa eu não sei, e não vou inventar. Para isso, fale com Renata, a assessora.");
    expect(fora.sugestoes).toHaveLength(3);
    expect(responder(pedido({}), ctx("assessor")).texto).toBe("Essa eu não sei, e não vou inventar. Sei explicar a simulação, as regras e cada tela.");
  });
});

describe("invariante 16: só o que o papel pode ver", () => {
  const todos = (): PedidoDeAjuda[] => [
    ...[null, ...RECADOS_DA_AJUDA].flatMap((recado) =>
      [null, ...TEMAS_DA_AJUDA].flatMap((tema) =>
        [null, "ana", "helena", "carlos", "ninguem"].flatMap((pessoaId) => [null, "A-5", "B-3", "Z-9"].map((regraId) => ({ tema, pessoaId, regraId, recado }))),
      ),
    ),
  ];

  it("toda combinação tema × papel responde, sem recomendação, com regra em vigor e só telas do papel", () => {
    const vigentes = regrasVigentes(regrasDemo, HOJE);
    for (const papel of PAPEIS) {
      for (const semEnsaio of [false, true]) {
        const c = ctx(papel, semEnsaio ? { ensaio: null } : {});
        for (const p of todos()) {
          const r = responder(p, c);
          expect(r.texto.trim().length).toBeGreaterThan(5);
          expect(linguagemDeRecomendacao(r.texto)).toEqual([]);
          expect(r.texto).not.toMatch(/\b[A-Z]-\d+\b|undefined|NaN|null/);
          for (const g of r.regras) expect(vigentes).toContain(g);
          if (r.ir) expect(TELAS[papel]).toContain(r.ir);
        }
      }
    }
  });

  it("a herdeira nunca recebe nome nem valor de outra pessoa; a pessoa de confiança e o analista, de ninguém", () => {
    const pessoas = [familiaRivera.titular, ...familiaRivera.pessoas];
    const valores = ensaio.recebimentos.filter((r) => r.valor !== 525_000).map((r) => r.valor.toLocaleString("pt-BR"));
    for (const papel of ["herdeiro", "confirmador", "analista"] as const) {
      const c = ctx(papel);
      const proibidos = pessoas.filter((p) => !(papel === "herdeiro" && p.id === "ana")).map((p) => primeiroNome(p.nome));
      const visto = JSON.stringify([c.pessoas, c.partes, ...todos().map((p) => responder(p, c)), ...sugestoesDaAjuda(c, TELAS[papel][0]!)]);
      for (const nome of proibidos) expect(visto).not.toContain(nome);
      for (const v of valores) expect(visto).not.toContain(v);
      if (papel !== "herdeiro") expect(visto).not.toMatch(/R\$/);
    }
  });

  it("qualquer herdeiro da Rivera, com qualquer plano válido, só vê o próprio nome (propriedade)", () => {
    const ids = familiaRivera.pessoas.map((p) => p.id);
    fc.assert(
      fc.property(fc.constantFrom(...ids), fc.integer({ min: 1, max: 97 }), fc.constantFrom(...TEMAS_DA_AJUDA), fc.constantFrom(null, ...ids), (herdeiroId, x, tema, pessoaId) => {
        const plano = { ...planoRiveraV1, beneficiarios: [{ pessoaId: "helena", percentual: x }, { pessoaId: "ana", percentual: 1 }, { pessoaId: "bruno", percentual: 1 }, { pessoaId: "sofia", percentual: 98 - x }] };
        const c = ctx("herdeiro", { herdeiroId, ensaio: ensaiar(familiaRivera, plano, regrasDemo, HOJE) });
        const visto = JSON.stringify([c.pessoas, c.partes, responder(pedido({ tema, pessoaId }), c)]);
        for (const p of familiaRivera.pessoas) if (p.id !== herdeiroId) expect(visto).not.toContain(primeiroNome(p.nome));
      }),
      { numRuns: 100 },
    );
  });

  it("a pessoa de confiança vê só a regra da verificação; o cadastro de família é só da assessora", () => {
    expect(ctx("confirmador").regras.map((r) => r.id)).toEqual(["A-6"]);
    expect(ctx("herdeiro").regras.map((r) => r.id)).toEqual(expect.arrayContaining(["A-6", "B-3"]));
    expect(ctx("herdeiro").regras.map((r) => r.id)).not.toContain("A-5");
    expect(responder(pedido({ tema: "cadastrar-familia" }), ctx("assessor")).ir).toBe("nova-familia");
    expect(responder(pedido({ tema: "cadastrar-familia" }), ctx("titular"))).toMatchObject({ texto: "Quem cadastra uma família é Renata, a assessora.", ir: undefined });
  });

  it("as sugestões de cada tela têm resposta, sem passar pela IA", () => {
    for (const papel of PAPEIS) {
      const c = ctx(papel);
      for (const tela of TELAS[papel]) {
        const s = sugestoesDaAjuda(c, tela);
        expect(s.length).toBe(3);
        for (const x of s) expect(responder(x.pedido, c).texto).not.toMatch(/Essa eu não sei/);
      }
    }
  });
});

describe("como anda o inventário (tema e ficha)", () => {
  const aberto = abrirCaso({
    id: "caso-1",
    familia: familiaRivera,
    plano: planoRiveraV1,
    regras: regrasDemo,
    data: HOJE,
    solicitanteId: "bruno",
    confirmadores: ["marta", "jorge", "paulo"],
    analistaId: "analista",
    executorId: "operacoes",
    canal: "whatsapp",
  });
  if (!aberto.ok) throw new Error(aberto.motivo);
  const caso = aberto.caso;
  const com = (papel: PapelNaAjuda, c = caso, dia = HOJE) => ctx(papel, { herdeiroId: "ana", inventario: { caso: c, dia, familia: familiaRivera.nome } });
  const inventario = pedido({ tema: "inventario" });

  it("sem inventário aberto, diz isso e onde ele começa", () => {
    expect(responder(inventario, ctx("assessor")).texto).toBe("Nenhum inventário está aberto agora. Ele começa na aba Cartório, quando a família informa o falecimento.");
    expect(responder(inventario, ctx("confirmador")).texto).toBe("Nenhum inventário está aberto agora.");
  });

  it("aberto, diz a etapa e o que falta; a assessora ouve o nome da família", () => {
    const r = responder(inventario, com("assessor"));
    expect(r.texto).toMatch(/^O inventário da família Rivera foi aberto em 02\/12\/2026 e está na primeira etapa/);
    expect(r.texto).toContain("confirmações de pessoas de confiança");
    expect(r.ir).toBe("cartorio");
  });

  it("cada etapa tem frase própria", () => {
    expect(responder(inventario, com("analista", { ...caso, estado: "em-contestacao", prazoContestacaoAte: "2027-01-02" }, "2027-02-01")).texto).toContain("acabou em 02/01/2027");
    expect(responder(inventario, com("analista", { ...caso, estado: "em-decisao", pareceres: [] })).texto).toContain("está nos pareceres");
    expect(responder(inventario, com("analista", { ...caso, estado: "em-decisao", documentosPedidos: ["Escritura da união"] })).texto).toContain("à espera de 1 documento que o analista pediu");
    expect(responder(inventario, com("analista", { ...caso, estado: "negado" })).texto).toBe("O inventário foi negado. Nada foi pago.");
  });

  it("herdeira, pessoa de confiança e analista não ouvem nome de ninguém nem valor", () => {
    const nomes = [familiaRivera.titular, ...familiaRivera.pessoas].map((p) => primeiroNome(p.nome));
    for (const papel of ["herdeiro", "confirmador", "analista"] as const) {
      const t = responder(inventario, com(papel)).texto;
      for (const n of nomes) expect(t).not.toContain(n);
      expect(t).not.toMatch(/R\$|Rivera/);
    }
  });

  it("a ficha da pergunta livre traz o andamento e os fatos do Prumo", () => {
    const ficha = fatosDaAjuda(com("assessor")).map((f) => f.texto);
    expect(ficha.some((t) => t.startsWith("Andamento do inventário: O inventário da família Rivera"))).toBe(true);
    expect(ficha.some((t) => t.startsWith("Sobre o Prumo:"))).toBe(true);
    expect(ficha.length).toBeLessThanOrEqual(120);
  });
});
