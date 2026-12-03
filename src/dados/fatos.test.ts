// Pergunta livre (invariante 16): a ficha só tem o que o papel vê, e a resposta da IA só passa se todo número,
// número por extenso e nome dela estiver num fato citado, sem recomendação. Família Rivera e regras: FICTÍCIAS.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type DadosDaAjuda,
  type Fato,
  type PapelNaAjuda,
  type Regra,
  aplicarPropostas,
  aprovarProposta,
  avaliarCarteira,
  conferirRedacao,
  contextoDaAjuda,
  ensaiar,
  fatosDaAjuda,
  proporRegras,
} from "../dominio";
import { outrasFamiliasDaCarteira } from "./carteira";
import { dataPlanoRiveraV1, familiaRivera, planoRiveraV1, regrasDemo, sugestaoLeiC, textoLeiC } from "./index";

const HOJE = "2026-12-02";
const ensaio = ensaiar(familiaRivera, planoRiveraV1, regrasDemo, HOJE);
const ana = familiaRivera.pessoas.find((p) => p.nome.startsWith("Ana"))!;
const dados = (papel: PapelNaAjuda, extra: Partial<DadosDaAjuda> = {}): DadosDaAjuda => ({
  papel,
  telas: papel === "herdeiro" ? ["parte"] : papel === "assessor" ? ["carteira", "ensaio", "cartorio"] : ["cartorio"],
  familia: familiaRivera,
  ensaio,
  regras: regrasDemo,
  data: HOJE,
  assessora: "Renata",
  ...extra,
});
const ficha = (papel: PapelNaAjuda, extra: Partial<DadosDaAjuda> = {}) => fatosDaAjuda(contextoDaAjuda(dados(papel, extra)));
const tudo = (f: Fato[]) => f.map((x) => x.texto).join("\n");
const nomes = [familiaRivera.titular, ...familiaRivera.pessoas].map((p) => p.nome.split(" ")[0]!);

describe("ficha de fatos", () => {
  it("a assessora vê a família inteira: cada herdeiro, os bens e a soma", () => {
    const t = tudo(ficha("assessor"));
    for (const r of ensaio.recebimentos) expect(t).toContain(`${r.nome.split(" ")[0]}: vínculo com Carlos`);
    expect(t).toMatch(/Soma dos bens: R\$ 2,7 milhões/);
    expect(t).toContain("Recebem nesta simulação 4 pessoas");
  });

  it("a herdeira vê só a própria parte: nenhum outro herdeiro, nenhum bem da família", () => {
    const t = tudo(ficha("herdeiro", { herdeiroId: ana.id }));
    expect(t).toContain("Ana:");
    for (const r of ensaio.recebimentos.filter((x) => x.herdeiroId !== ana.id)) expect(t).not.toContain(`${r.nome.split(" ")[0]}:`);
    expect(t).not.toMatch(/Bens:|Soma dos bens|Recebem nesta simulação|Família Rivera/);
  });

  it("antes de provar quem é, a herdeira não vê valor nenhum da parte", () => {
    expect(tudo(ficha("herdeiro", { herdeiroId: ana.id, ensaio: null }))).not.toMatch(/Recebe R\$/);
  });

  it("pessoa de confiança e analista não veem valores de ninguém", () => {
    for (const papel of ["confirmador", "analista"] as const) expect(tudo(ficha(papel, { ensaio: null }))).not.toMatch(/Recebe R\$|Bens:|Soma dos bens/);
  });

  it("os ids seguem a ordem, e cada fato é uma linha curta", () => {
    const f = ficha("assessor");
    expect(f.map((x) => x.id)).toEqual(f.map((_, i) => `F${i + 1}`));
    for (const x of f) expect(x.texto.length).toBeLessThanOrEqual(900);
  });
});

function regrasComLeiC(): Regra[] {
  const p = proporRegras({ id: "lei-c", textoDaLei: textoLeiC, sugestao: sugestaoLeiC, origem: "exemplo", data: HOJE }, regrasDemo);
  if (!p.ok) throw new Error(p.erros.join("; "));
  const a = aprovarProposta(p.proposta, regrasDemo, { por: "assessor", data: HOJE });
  if (!a.ok) throw new Error(a.erros.join("; "));
  return aplicarPropostas(regrasDemo, [a.proposta]);
}
const linhas = avaliarCarteira(
  [{ familia: familiaRivera, plano: planoRiveraV1, planoDesde: dataPlanoRiveraV1, ultimoEvento: null, sinaisPendentes: 1 }, ...outrasFamiliasDaCarteira],
  regrasDemo,
  HOJE,
).linhas;
const carteira = { familias: linhas.map(({ nome, estado }) => ({ nome, estado })), patrimonio: 123_400_000 };
const atencao = linhas.filter((l) => l.estado !== "ok-ate-ultimo-evento");

describe("ficha de fatos: leis dos países e carteira", () => {
  it("resume as leis de cada país que a conta vê, com id e título, como FICTÍCIAS", () => {
    const t = tudo(ficha("assessor"));
    for (const pais of ["A", "B"]) {
      const resumo = ficha("assessor").find((f) => f.texto.startsWith(`Leis do país ${pais}`))!;
      expect(resumo.texto).toContain("FICTÍCIAS");
      for (const r of regrasDemo.filter((x) => x.pais === pais)) expect(resumo.texto).toContain(`${r.id} ${r.titulo}`);
    }
    expect(t).toContain("Regra B-3");
  });

  it("com a lei do país C aprovada, a assessora vê as regras de C, mesmo sem ninguém da família morar lá", () => {
    const t = tudo(ficha("assessor", { regras: regrasComLeiC() }));
    expect(t).toMatch(/Leis do país C/);
    expect(t).toContain("Regra C-1");
  });

  it("o resumo das leis só tem as regras que o papel vê", () => {
    for (const papel of ["herdeiro", "confirmador"] as const) {
      const c = contextoDaAjuda(dados(papel, { herdeiroId: ana.id }));
      const ids = new Set(c.regras.map((r) => r.id));
      const citados = tudo(fatosDaAjuda(c)).match(/\b[A-C]-\d+\b/g) ?? [];
      for (const id of citados) expect(ids).toContain(id);
    }
  });

  it("a carteira entra só na ficha da assessora: total, quantas pedem atenção, por quê e quais", () => {
    const t = tudo(ficha("assessor", { carteira }));
    expect(t).toContain(`A carteira da assessora tem ${linhas.length} famílias`);
    expect(t).toContain(`${atencao.length} de ${linhas.length} pedem atenção`);
    for (const l of atencao) expect(t).toContain(l.nome);
    if (!linhas.some((l) => l.estado === "sem-plano")) expect(t).toContain("Nenhuma está sem plano.");
    for (const papel of ["titular", "herdeiro", "confirmador", "analista"] as const) expect(tudo(ficha(papel, { carteira, herdeiroId: ana.id }))).not.toMatch(/carteira da assessora|Na carteira,/);
  });

  it("a ficha mais cheia (carteira e lei do país C) cabe nos limites da rota", () => {
    const f = ficha("assessor", { carteira, regras: regrasComLeiC() });
    expect(f.length).toBeLessThanOrEqual(80);
    expect(f.reduce((s, x) => s + x.texto.length, 0)).toBeLessThanOrEqual(24_000);
    for (const x of f) expect(x.texto.length).toBeLessThanOrEqual(900);
  });

  it("resposta sobre a carteira passa quando os números estão no fato citado", () => {
    const f = ficha("assessor", { carteira });
    const fato = f.find((x) => x.texto.startsWith("A carteira"))!;
    expect(conferirRedacao({ texto: `Você assessora ${linhas.length} famílias, e ${atencao.length} pedem atenção.`, fatos: [fato.id] }, f, nomes)).toMatchObject({ ok: true });
    expect(conferirRedacao({ texto: `Você assessora ${linhas.length + 1} famílias.`, fatos: [fato.id] }, f, nomes)).toMatchObject({ ok: false });
  });
});

describe("conferir a resposta da IA", () => {
  const f = ficha("assessor");
  const daAna = f.find((x) => x.texto.startsWith("Ana:"))!;
  const outro = f.find((x) => x.texto.startsWith("Bruno:"))!;
  const conferir = (json: unknown) => conferirRedacao(json, f, nomes);

  it("aceita texto com números e nomes escritos no fato citado, e devolve o fato", () => {
    const r = conferir({ texto: "Ana recebe R$ 525 mil, em até 18 meses. Falta um representante no país B.", fatos: [daAna.id] });
    expect(r).toEqual({ ok: true, texto: expect.stringContaining("525"), fatos: [daAna] });
  });

  it("recusa número que não está no fato citado, mesmo que esteja em outro fato da ficha", () => {
    expect(conferir({ texto: "Ana recebe R$ 525 mil em até 1 ano.", fatos: [daAna.id] })).toMatchObject({ ok: false, recado: "sem-fato" });
    expect(conferir({ texto: "Ana recebe R$ 600 mil.", fatos: [daAna.id] })).toMatchObject({ ok: false });
  });

  it("recusa conta feita pela IA, número por extenso e nome fora dos fatos citados", () => {
    expect(conferir({ texto: "Ana e Bruno recebem juntos R$ 1.050 mil.", fatos: [daAna.id, outro.id] })).toMatchObject({ ok: false });
    expect(conferir({ texto: "Ana recebe o dobro de Sofia.", fatos: [daAna.id] })).toMatchObject({ ok: false });
    expect(conferir({ texto: "Ana recebe como Bruno.", fatos: [daAna.id] })).toMatchObject({ ok: false, motivo: expect.stringContaining("Bruno") });
  });

  it("recusa fato inexistente, nenhum fato, formato errado, marcação, link e texto longo", () => {
    for (const json of [
      { texto: "Ana recebe.", fatos: ["F999"] },
      { texto: "Ana recebe.", fatos: [] },
      { texto: "Ana recebe.", fatos: [daAna.id, "F999"] },
      { texto: "Ana recebe.", fatos: daAna.id },
      { texto: "**Ana** recebe.", fatos: [daAna.id] },
      { texto: "Veja https://exemplo.test", fatos: [daAna.id] },
      { texto: "Ana recebe. ".repeat(60), fatos: [daAna.id] },
      "texto solto",
      null,
      [],
    ])
      expect(conferir(json)).toMatchObject({ ok: false, recado: "sem-fato" });
  });

  it("linguagem de recomendação vira recado de conselho; recados da IA passam como recado", () => {
    expect(conferir({ texto: "Eu recomendo manter o investimento.", fatos: [daAna.id] })).toMatchObject({ ok: false, recado: "conselho" });
    for (const recado of ["conselho", "acao", "fora", "sem-fato"]) expect(conferir({ texto: "", fatos: [], recado })).toMatchObject({ ok: false, recado });
  });

  it("propriedade: qualquer número que não está no fato citado derruba a resposta", () => {
    const daFonte = new Set(daAna.texto.match(/\d+(?:[.,]\d+)*/g));
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000_000 }), (n) => {
        fc.pre(!daFonte.has(String(n)));
        return !conferir({ texto: `Ana recebe ${n} reais.`, fatos: [daAna.id] }).ok;
      }),
    );
  });
});
