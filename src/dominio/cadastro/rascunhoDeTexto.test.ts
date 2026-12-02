// O texto do assessor vira um rascunho para conferir (invariante 15): a IA aponta, e o motor só aceita o que está
// copiado no texto. Data e valor quem lê é o código. Textos e famílias FICTÍCIOS.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { conferirRascunho, dadoPessoalNoTexto, lerDataEscrita, lerValorEscrito } from "./rascunhoDeTexto";

const HOJE = "2026-12-02";
const texto =
  "Cliente novo, família Souza. A titular é a Irene Souza, nascida em 12/03/1958, mora no país A. Casada com Paulo Souza, " +
  "20/07/1956, também no país A. Filhos: Lia Souza, 2 de novembro de 1988, país A, e Davi Souza, 35 anos, que foi morar no país B. " +
  "Bens: um apartamento no país A de R$ 800 mil e uma previdência de 1,2 milhão no país A, que vai para o Davi. Ela quer deixar 70% para a Lia.";
const lido = {
  sobrenome: "Souza",
  titular: { nome: "Irene Souza", nascimento: "12/03/1958", pais: "A" },
  pessoas: [
    { ref: "p1", nome: "Paulo Souza", vinculo: "conjuge", genero: "masculino", nascimento: "20/07/1956", pais: "A" },
    { ref: "p2", nome: "Lia Souza", vinculo: "filho", genero: "feminino", nascimento: "2 de novembro de 1988", pais: "A" },
    { ref: "p3", nome: "Davi Souza", vinculo: "filho", genero: "masculino", pais: "B" },
  ],
  bens: [
    { descricao: "apartamento", tipo: "imovel", pais: "A", valor: "R$ 800 mil" },
    { descricao: "previdência", tipo: "previdencia", pais: "A", valor: "1,2 milhão", paraQuem: "p3" },
  ],
  fora: [{ trecho: "70% para a Lia", motivo: "plano" }],
};
const ler = (json: unknown, t = texto) => conferirRascunho(json, t, HOJE);
const comPessoa = (p: object, t = texto) => ler({ ...lido, pessoas: [p] }, t);

describe("rascunho lido de um texto", () => {
  it("o que está copiado no texto entra, com a data e o valor lidos pelo código", () => {
    const { rascunho, aConferir, fora } = ler(lido);
    expect(rascunho.nome).toBe("Souza");
    expect(rascunho.titular).toEqual({ id: "titular", nome: "Irene Souza", nascimento: "1958-03-12", residencia: "A" });
    expect(rascunho.pessoas).toEqual([
      { id: "pessoa-1", nome: "Paulo Souza", nascimento: "1956-07-20", residencia: "A", genero: "masculino", vinculo: "conjuge" },
      { id: "pessoa-2", nome: "Lia Souza", nascimento: "1988-11-02", residencia: "A", genero: "feminino", vinculo: "filho" },
      { id: "pessoa-3", nome: "Davi Souza", nascimento: "", residencia: "B", genero: "masculino", vinculo: "filho" },
    ]);
    expect(rascunho.bens).toEqual([
      { id: "bem-1", descricao: "Apartamento", tipo: "imovel", pais: "A", valor: 800_000 },
      { id: "bem-2", descricao: "Previdência", tipo: "previdencia", pais: "A", valor: 1_200_000, beneficiarioDesignado: "pessoa-3" },
    ]);
    expect(aConferir).toEqual([{ alvo: "pessoa-3", campo: "nascimento", motivo: "O texto não diz." }]);
    expect(fora).toEqual([{ trecho: "70% para a Lia", motivo: "plano" }]);
  });

  it("nome, data e valor que não estão no texto ficam em branco e por conferir", () => {
    const { rascunho, aConferir } = ler({
      ...lido,
      titular: { nome: "Vera Nunes", nascimento: "01/01/1950", pais: "A" },
      bens: [{ descricao: "iate", tipo: "imovel", pais: "A", valor: "R$ 900 mil" }],
    });
    expect(rascunho.titular).toMatchObject({ nome: "", nascimento: "" });
    expect(rascunho.bens[0]).toMatchObject({ descricao: "", valor: null });
    expect(aConferir.map((c) => `${c.alvo}.${c.campo}`)).toEqual(
      expect.arrayContaining(["titular.nome", "titular.nascimento", "bem-1.descricao", "bem-1.valor"]),
    );
    expect(aConferir.find((c) => c.alvo === "titular" && c.campo === "nome")?.motivo).toBe("A leitura não está no texto.");
  });

  it("um pedaço do nome, da data ou do valor não vale como cópia", () => {
    expect(comPessoa({ nome: "Iren", vinculo: "outro" }).rascunho.pessoas[0]!.nome).toBe("");
    expect(comPessoa({ nome: "Lia Souza", nascimento: "2/03/1958" }).rascunho.pessoas[0]!.nascimento).toBe("");
    const bem = (valor: string, t = texto) => ler({ ...lido, bens: [{ descricao: "apartamento", tipo: "imovel", pais: "A", valor }] }, t).rascunho.bens[0]!.valor;
    expect(bem("800")).toBeNull(); // o texto diz 800 mil
    expect(bem("1,2")).toBeNull(); // o texto diz 1,2 milhão
    expect(bem("2 milhão")).toBeNull();
    expect(bem("1 milhão", "apartamento de 1 milhão e 200 mil")).toBeNull();
    expect(bem("1 milhão e 200 mil", "apartamento de 1 milhão e 200 mil")).toBe(1_200_000);
  });

  it("o valor não serve de descrição do bem", () => {
    const { rascunho, aConferir } = ler({ ...lido, bens: [{ descricao: "800 mil", tipo: "conta", pais: "A" }] });
    expect(rascunho.bens[0]).toMatchObject({ descricao: "", valor: null });
    expect(aConferir).toContainEqual({ alvo: "bem-1", campo: "descricao", motivo: "A leitura não está no texto." });
  });

  it("sobrenome que a leitura completou: fica só o que o texto diz, por conferir", () => {
    const { rascunho, aConferir } = comPessoa({ nome: "Bia Rocha", vinculo: "filho", genero: "feminino", pais: "A" }, "Filha: Bia, no país A. Titular Irene Souza.");
    expect(rascunho.pessoas[0]!.nome).toBe("Bia");
    expect(aConferir).toContainEqual({ alvo: "pessoa-1", campo: "nome", motivo: "O texto só diz “Bia”." });
  });

  it("nome em minúsculas ganha maiúscula; sem sobrenome lido, vale o do titular", () => {
    const r = ler({ titular: { nome: "jorge de lima", pais: "B" } }, "conversei hj c o jorge de lima, pais B").rascunho;
    expect(r.titular.nome).toBe("Jorge de Lima");
    expect(r.nome).toBe("Lima");
  });

  it("país só entra se o texto o diz; o artigo A não é o país A", () => {
    const residencia = (pais: string, t: string) => ler({ titular: { nome: "Irene Souza", pais } }, t).rascunho.titular.residencia;
    expect(residencia("A", "A titular é a Irene Souza.")).toBe("");
    expect(residencia("A", "Irene Souza mora no A")).toBe("A");
    expect(residencia("B", "Irene Souza, pais b")).toBe("B");
    expect(residencia("B", "Irene Souza, países A e B")).toBe("B");
    expect(residencia("C", "Irene Souza, país A")).toBe("");
    expect(residencia("Brasil", "Irene Souza, Brasil")).toBe("");
  });

  it("vínculo desconhecido e gênero que o texto não dá ficam por escolher", () => {
    expect(comPessoa({ nome: "Lia Souza", vinculo: "sobrinha" }).rascunho.pessoas[0]).toMatchObject({ vinculo: "" });
    const semGenero = comPessoa({ nome: "Lia Souza", vinculo: "filho", genero: "" });
    expect(semGenero.rascunho.pessoas[0]).not.toHaveProperty("genero");
    expect(semGenero.aConferir).toContainEqual({ alvo: "pessoa-1", campo: "vinculo", motivo: "O texto não diz." });
  });

  it("a escritura só entra se o texto fala dela", () => {
    const companheira = { nome: "Teresa Prado", vinculo: "companheiro", genero: "feminino", escritura: true };
    const comTexto = (t: string) => comPessoa(companheira, t);
    expect(comTexto("vive com a Teresa Prado, com escritura").rascunho.pessoas[0]!.comEscritura).toBe(true);
    const sem = comTexto("vive com a Teresa Prado");
    expect(sem.rascunho.pessoas[0]!.comEscritura).toBe(false);
    expect(sem.aConferir).toContainEqual({ alvo: "pessoa-1", campo: "comEscritura", motivo: "O texto não diz." });
  });

  it("ano com dois dígitos: acima do atual é 19xx, por conferir; até o atual, fica em branco", () => {
    expect(lerDataEscrita("10/4/56", HOJE)).toBe("1956-04-10");
    expect(lerDataEscrita("10/4/20", HOJE)).toBe("");
    const { rascunho, aConferir } = comPessoa({ nome: "Lia Souza", vinculo: "filho", genero: "feminino", nascimento: "10/4/56", pais: "A" }, "Lia Souza, 10/4/56, país A");
    expect(rascunho.pessoas[0]!.nascimento).toBe("1956-04-10");
    expect(aConferir).toContainEqual({ alvo: "pessoa-1", campo: "nascimento", motivo: "O texto traz o ano com dois dígitos." });
  });

  it("lê a data como se escreve", () => {
    expect(lerDataEscrita("12/03/1958", HOJE)).toBe("1958-03-12");
    expect(lerDataEscrita("20 de fevereiro de 1984", HOJE)).toBe("1984-02-20");
    expect(lerDataEscrita("1º de março de 1990", HOJE)).toBe("1990-03-01");
    expect(lerDataEscrita("31/02/1990", HOJE)).toBe("");
    expect(lerDataEscrita("71 anos", HOJE)).toBe("");
  });

  it("lê o valor como se escreve", () => {
    expect(lerValorEscrito("450 mil")).toBe(450_000);
    expect(lerValorEscrito("1,2 milhão")).toBe(1_200_000);
    expect(lerValorEscrito("2 milhoes")).toBe(2_000_000);
    expect(lerValorEscrito("R$ 800.000")).toBe(800_000);
    expect(lerValorEscrito("R$ 1.200.000,50")).toBe(1_200_000.5);
    expect(lerValorEscrito("1 milhão e meio")).toBe(1_500_000);
    expect(lerValorEscrito("450000 reais")).toBe(450_000);
    expect(lerValorEscrito("uns imóveis")).toBeNull();
    expect(lerValorEscrito("0")).toBeNull();
  });

  it("acima de 20 pessoas ou 20 bens, o resto fica de fora, dito", () => {
    const nomes = Array.from({ length: 22 }, (_, i) => `Pessoa${String.fromCharCode(97 + i)}`);
    const r = ler({ pessoas: nomes.map((nome) => ({ nome, vinculo: "outro" })) }, nomes.join(", "));
    expect(r.rascunho.pessoas.length).toBe(20);
    expect(r.fora).toEqual([
      { trecho: "Pessoau", motivo: "limite" },
      { trecho: "Pessoav", motivo: "limite" },
    ]);
  });

  it("trecho emendado com reticências vale só até onde o texto o confirma; inventado, some", () => {
    expect(ler({ ...lido, fora: [{ trecho: "70% para a Lia ... e o resto", motivo: "plano" }] }).fora).toEqual([{ trecho: "70% para a Lia", motivo: "plano" }]);
    expect(ler({ ...lido, fora: [{ trecho: "frase inventada", motivo: "outro" }] }).fora).toEqual([]);
  });

  it("CPF, e-mail e telefone são achados no texto; data e valor não se confundem com eles", () => {
    expect(dadoPessoalNoTexto("CPF 000.000.000-00")).toBe("CPF");
    expect(dadoPessoalNoTexto("cpf 00000000000")).toBe("CPF");
    expect(dadoPessoalNoTexto("fale com irene@exemplo.com")).toBe("e-mail");
    expect(dadoPessoalNoTexto("ligar (16) 90000-0000")).toBe("telefone");
    expect(dadoPessoalNoTexto("ligar 16 90000-0000")).toBe("telefone");
    expect(dadoPessoalNoTexto(`${texto} R$ 1.200.000.000,00 e 450000 em 02/12/1990`)).toBeNull();
  });
});

describe("propriedades (invariante 15)", () => {
  // Oráculo independente do código: o texto partido em palavras, datas e números.
  const palavras = (s: string) => ` ${s.toLowerCase().replace(/\s+/g, " ")} `;
  const meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const grafias = (iso: string) => {
    const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
    const dois = (n: number) => String(n).padStart(2, "0");
    return [`${d}/${m}/${a}`, `${dois(d)}/${dois(m)}/${a}`, `${d}/${m}/${a % 100}`, `${d} de ${meses[m - 1]} de ${a}`];
  };
  const pedaco = fc.constantFrom("Irene Souza", "Lia", "Davi Souza", "12/03/1958", "10/4/56", "20 de fevereiro de 1984", "450 mil", "1,2 milhão", "800.000", "apartamento", "país A", "A", "xpto", "");
  const campo = fc.oneof(pedaco, fc.string({ maxLength: 12 }), fc.constantFrom(null, 7, true));
  // Metade das vezes, o campo recebe algo do seu próprio tipo, para a conferência ter o que aceitar.
  const de = (...certos: string[]) => fc.oneof(campo, fc.constantFrom(...certos));
  const nome = de("Irene Souza", "Lia", "Davi Souza");
  const data = de("12/03/1958", "10/4/56", "20 de fevereiro de 1984");
  const pessoa = fc.record({ ref: campo, nome, vinculo: de("filho", "neto", "conjuge"), genero: de("feminino"), filhoDe: campo, escritura: campo, nascimento: data, pais: de("A") });
  const bem = fc.record({ descricao: de("apartamento"), tipo: de("conta"), pais: de("A"), valor: de("450 mil", "1,2 milhão", "800.000"), paraQuem: campo });
  const json = fc.record({ sobrenome: nome, titular: pessoa, pessoas: fc.array(pessoa, { maxLength: 4 }), bens: fc.array(bem, { maxLength: 3 }), fora: fc.array(fc.record({ trecho: campo, motivo: campo }), { maxLength: 2 }) });
  const textos = fc.array(pedaco, { maxLength: 14 }).map((p) => p.join(", "));
  const VALOR: Record<string, number> = { "450 mil": 450_000, "1,2 milhão": 1_200_000, "800.000": 800_000 };

  it("nada que não esteja no texto entra como nome, data, valor ou descrição (1000 casos)", () => {
    let nomes = 0;
    let datas = 0;
    let valores = 0;
    fc.assert(
      fc.property(json, textos, (j, t) => {
        const { rascunho: r, fora } = conferirRascunho(j, t, HOJE);
        const p = palavras(t);
        for (const n of [r.nome, r.titular.nome, ...r.pessoas.map((x) => x.nome), ...r.bens.map((b) => b.descricao), ...fora.map((f) => f.trecho)]) {
          if (n) nomes++;
          expect(p).toContain(n.toLowerCase());
        }
        for (const d of [r.titular.nascimento, ...r.pessoas.map((x) => x.nascimento)]) {
          if (d === "") continue;
          datas++;
          expect(grafias(d).some((g) => p.includes(g))).toBe(true);
        }
        const escritos = Object.entries(VALOR).filter(([g]) => t.includes(g)).map(([, v]) => v);
        for (const b of r.bens) {
          if (b.valor === null) continue;
          // Um número solto do texto ("7", "12") também é cópia; as grafias da lista têm de bater no valor inteiro.
          if (escritos.includes(b.valor)) valores++;
          else expect(p).toMatch(new RegExp(`(^|[^\\d.,])${String(b.valor).replace(".", ",")}([^\\d]|$)`));
        }
      }),
      { numRuns: 1000 },
    );
    expect(Math.min(nomes, datas, valores)).toBeGreaterThan(100);
  });

  it("JSON qualquer e texto qualquer nunca lançam erro (1000 casos)", () => {
    fc.assert(
      fc.property(fc.oneof(fc.jsonValue(), json), fc.string({ maxLength: 200 }), (j, t) => {
        conferirRascunho(j, t, HOJE);
      }),
      { numRuns: 1000 },
    );
  });
});
