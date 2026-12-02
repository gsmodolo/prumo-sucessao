// Cadastrar uma família nova: (rascunho, regras, data) → família ou recusas, cada uma junto ao campo.
// A família aceita é a que o motor sabe ensaiar (invariante 14); o resto volta com o motivo em português.
// Regras mínimas e FICTÍCIAS, escritas aqui para o teste não depender do seed da demo.
import { describe, expect, it } from "vitest";
import { type RascunhoDeFamilia, type Regra, cadastrarFamilia, ensaiar } from "../index";

const fic = { ficticia: true } as const;
const REGRAS: Regra[] = [
  { ...fic, id: "A-1", pais: "A", versao: 1, vigenteDesde: "2020-01-01", titulo: "Partilha", texto: "Partilha.", efeito: { tipo: "partilha-padrao", fracaoConjuge: 0.5 } },
  { ...fic, id: "A-2", pais: "A", versao: 1, vigenteDesde: "2020-01-01", titulo: "Inventário", texto: "Inventário.", efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["conta", "investimento", "imovel", "previdencia"], comBeneficiarioDesignado: false, prazoMeses: { min: 6, max: 12 }, custoPercentual: { min: 6, max: 10 } } },
  { ...fic, id: "A-3", pais: "A", versao: 1, vigenteDesde: "2020-01-01", titulo: "Previdência", texto: "Previdência.", efeito: { tipo: "prazo-de-recebimento", tiposDeBem: ["previdencia"], comBeneficiarioDesignado: true, prazoMeses: { min: 1, max: 2 }, custoPercentual: { min: 0, max: 1 } } },
  // O país B só tem regra de quem mora lá: dá para morar, não para ter bem nem ser titular.
  { ...fic, id: "B-3", pais: "B", versao: 1, vigenteDesde: "2020-01-01", titulo: "Representante", texto: "Representante.", efeito: { tipo: "exige-representante-local", prazoExtraMeses: { min: 3, max: 6 }, custoExtraPercentual: { min: 1, max: 2 }, documento: "Procuração" } },
  // O país E só passa a valer em 2030.
  { ...fic, id: "E-1", pais: "E", versao: 1, vigenteDesde: "2030-01-01", titulo: "Partilha", texto: "Partilha.", efeito: { tipo: "partilha-padrao", fracaoConjuge: 0.5 } },
];
const HOJE = "2026-12-02";

/** Uma família de 4 pessoas e 2 bens que o motor sabe ensaiar. Cada teste estraga uma coisa. */
function rascunho(): RascunhoDeFamilia {
  return {
    id: "moura",
    nome: "Moura",
    titular: { id: "t", nome: "Jorge Moura", nascimento: "1955-04-10", residencia: "A", genero: "masculino" },
    pessoas: [
      { id: "p1", nome: "Lia Moura", nascimento: "1958-09-01", residencia: "A", genero: "feminino", vinculo: "conjuge" },
      { id: "p2", nome: "Davi Moura", nascimento: "1984-02-20", residencia: "B", genero: "masculino", vinculo: "filho" },
      { id: "p3", nome: "Rosa Moura", nascimento: "1988-07-15", residencia: "A", genero: "feminino", vinculo: "filho" },
      { id: "p4", nome: "Bia Moura", nascimento: "2017-03-03", residencia: "A", genero: "feminino", vinculo: "neto", filhoDe: "p3" },
    ],
    bens: [
      { id: "b1", descricao: "Previdência privada", tipo: "previdencia", pais: "A", valor: 300_000, beneficiarioDesignado: "p1" },
      { id: "b2", descricao: "Apartamento", tipo: "imovel", pais: "A", valor: 800_000 },
    ],
  };
}

function recusas(r: RascunhoDeFamilia) {
  const res = cadastrarFamilia(r, REGRAS, HOJE);
  if (res.ok) throw new Error("esperava recusa, e a família foi aceita");
  return res.recusas;
}

describe("cadastrar uma família nova", () => {
  it("aceita a família de 4 pessoas e 2 bens, com os vínculos do rascunho, e ela pode ser ensaiada sem plano", () => {
    const res = cadastrarFamilia(rascunho(), REGRAS, HOJE);
    if (!res.ok) throw new Error(res.recusas.map((x) => x.motivo).join("; "));
    expect(res.familia.titular.nome).toBe("Jorge Moura");
    expect(res.familia.pessoas.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(res.familia.vinculos).toEqual([
      { pessoaId: "p1", tipo: "conjuge" },
      { pessoaId: "p2", tipo: "filho" },
      { pessoaId: "p3", tipo: "filho" },
      { pessoaId: "p4", tipo: "neto", filhoDe: "p3" },
    ]);
    const ensaio = ensaiar(res.familia, null, REGRAS, HOJE);
    expect(ensaio.modo).toBe("sem-plano");
    expect(ensaio.recebimentos.map((r) => r.herdeiroId).sort()).toEqual(["p1", "p2", "p3"]);
  });

  it("companheiro guarda se a união tem escritura", () => {
    const r = rascunho();
    r.pessoas[0] = { ...r.pessoas[0]!, vinculo: "companheiro", comEscritura: false };
    const res = cadastrarFamilia(r, REGRAS, HOJE);
    expect(res.ok && res.familia.vinculos[0]).toEqual({ pessoaId: "p1", tipo: "companheiro", comEscritura: false });
  });

  it("recusa país de residência sem regra em vigor, junto ao campo da pessoa", () => {
    const r = rascunho();
    r.pessoas[1]!.residencia = "D";
    expect(recusas(r)).toContainEqual({ campo: "pessoas.1.residencia", motivo: "Ainda não há regras do país D." });
  });

  it("regra que só vale no futuro não conta", () => {
    const r = rascunho();
    r.pessoas[1]!.residencia = "E";
    expect(recusas(r)).toContainEqual({ campo: "pessoas.1.residencia", motivo: "Ainda não há regras do país E." });
  });

  it("o titular precisa morar num país com regra de partilha, porque sem plano é ela que vale", () => {
    const r = rascunho();
    r.titular.residencia = "B";
    expect(recusas(r)).toContainEqual({ campo: "titular.residencia", motivo: "O país B ainda não tem regra de herança sem plano." });
  });

  it("recusa bem num país sem regra de prazo para aquele tipo de bem", () => {
    const r = rascunho();
    r.bens[1]!.pais = "B";
    expect(recusas(r)).toContainEqual({ campo: "bens.1.pais", motivo: "O país B ainda não tem regra para receber imóvel." });
  });

  it("sem cônjuge, companheiro ou filho, a regra sem plano não tem a quem destinar", () => {
    const r = rascunho();
    r.pessoas = [{ id: "p1", nome: "Lia Moura", nascimento: "1958-09-01", residencia: "A", vinculo: "outro" }];
    r.bens = [r.bens[1]!];
    expect(recusas(r)).toContainEqual({
      campo: "pessoas",
      motivo: "Sem plano, a regra do país A divide entre cônjuge, companheiro e filhos. Cadastre ao menos um deles.",
    });
  });

  it("recusa neto sem um filho cadastrado de quem ele venha", () => {
    const semPai = rascunho();
    delete semPai.pessoas[3]!.filhoDe;
    expect(recusas(semPai)).toContainEqual({ campo: "pessoas.3.filhoDe", motivo: "Escolha de qual filho Bia é neta." });
    const deQuemNaoEhFilho = rascunho();
    deQuemNaoEhFilho.pessoas[3]!.filhoDe = "p1";
    expect(recusas(deQuemNaoEhFilho)).toContainEqual({ campo: "pessoas.3.filhoDe", motivo: "Escolha de qual filho Bia é neta." });
  });

  it("recusa beneficiário designado de previdência fora da família, e designação em bem que não é previdência", () => {
    const fora = rascunho();
    fora.bens[0]!.beneficiarioDesignado = "alguem-de-fora";
    expect(recusas(fora)).toContainEqual({ campo: "bens.0.beneficiarioDesignado", motivo: "Quem recebe direto precisa ser alguém da família." });
    const titular = rascunho();
    titular.bens[0]!.beneficiarioDesignado = "t";
    expect(recusas(titular)).toContainEqual({ campo: "bens.0.beneficiarioDesignado", motivo: "Quem recebe direto precisa ser alguém da família." });
    const imovel = rascunho();
    imovel.bens[1]!.beneficiarioDesignado = "p2";
    expect(recusas(imovel)).toContainEqual({ campo: "bens.1.beneficiarioDesignado", motivo: "Só a previdência vai direto para alguém." });
  });

  it("recusa ids repetidos de pessoa e de bem", () => {
    const r = rascunho();
    r.pessoas[2]!.id = "p1";
    r.bens[1]!.id = "b1";
    const x = recusas(r);
    expect(x).toContainEqual({ campo: "pessoas.2.id", motivo: "Esta pessoa já está cadastrada." });
    expect(x).toContainEqual({ campo: "bens.1.id", motivo: "Este bem já está cadastrado." });
    const comoTitular = rascunho();
    comoTitular.pessoas[0]!.id = "t";
    expect(recusas(comoTitular)).toContainEqual({ campo: "pessoas.0.id", motivo: "Esta pessoa já está cadastrada." });
  });

  it("recusa nascimento no futuro ou data que não existe", () => {
    const futuro = rascunho();
    futuro.pessoas[3]!.nascimento = "2027-01-01";
    expect(recusas(futuro)).toContainEqual({ campo: "pessoas.3.nascimento", motivo: "A data de nascimento está depois de hoje." });
    const inexistente = rascunho();
    inexistente.titular.nascimento = "1955-02-30";
    expect(recusas(inexistente)).toContainEqual({ campo: "titular.nascimento", motivo: "Esta data não existe." });
    const vazia = rascunho();
    vazia.pessoas[0]!.nascimento = "";
    expect(recusas(vazia)).toContainEqual({ campo: "pessoas.0.nascimento", motivo: "Falta a data de nascimento." });
  });

  it("recusa idade acima de 120 anos", () => {
    const r = rascunho();
    r.titular.nascimento = "1900-01-01";
    expect(recusas(r)).toContainEqual({ campo: "titular.nascimento", motivo: "Por esta data, Jorge teria mais de 120 anos." });
  });

  it("recusa filho com menos de 12 anos de diferença para o titular, junto à data do filho", () => {
    const r = rascunho();
    r.titular.nascimento = "2020-01-01"; // Jorge com 6 anos e filhos de 42 e 38
    const motivos = recusas(r);
    expect(motivos).toContainEqual({ campo: "pessoas.1.nascimento", motivo: "Jorge teria menos de 12 anos quando Davi nasceu." });
    expect(motivos).toContainEqual({ campo: "pessoas.2.nascimento", motivo: "Jorge teria menos de 12 anos quando Rosa nasceu." });
  });

  it("recusa neto com menos de 12 anos de diferença para o filho de quem vem", () => {
    const r = rascunho();
    r.pessoas[3]!.nascimento = "1995-03-03"; // Rosa, a mãe, tinha 6 anos
    expect(recusas(r)).toContainEqual({ campo: "pessoas.3.nascimento", motivo: "Rosa teria menos de 12 anos quando Bia nasceu." });
  });

  it("aceita exatamente 12 anos de diferença entre pai e filho", () => {
    const r = rascunho();
    r.pessoas[3]!.nascimento = "2000-07-15"; // Rosa nasceu em 15/07/1988
    expect(cadastrarFamilia(r, REGRAS, HOJE).ok).toBe(true);
  });

  it("recusa valor zero, negativo ou que não é número", () => {
    for (const valor of [0, -10, Number.NaN]) {
      const r = rascunho();
      r.bens[1]!.valor = valor;
      expect(recusas(r)).toContainEqual({ campo: "bens.1.valor", motivo: "O valor precisa ser maior que zero." });
    }
  });

  it("recusa nome vazio, mais de um cônjuge e família sem bem", () => {
    const r = rascunho();
    r.nome = "  ";
    r.titular.nome = "";
    r.pessoas[1]!.nome = " ";
    r.pessoas[2]!.vinculo = "companheiro";
    r.pessoas[2]!.comEscritura = true;
    const x = recusas(r);
    expect(x).toContainEqual({ campo: "nome", motivo: "Falta o sobrenome da família." });
    expect(x).toContainEqual({ campo: "titular.nome", motivo: "Falta o nome." });
    expect(x).toContainEqual({ campo: "pessoas.1.nome", motivo: "Falta o nome." });
    expect(x).toContainEqual({ campo: "pessoas.2.vinculo", motivo: "Só cabe um cônjuge ou companheiro." });
    const semBem = rascunho();
    semBem.bens = [];
    expect(recusas(semBem)).toContainEqual({ campo: "bens", motivo: "Cadastre ao menos um bem." });
  });

  it("apara os espaços dos nomes e descrições, e o bem sem designação fica sem o campo", () => {
    const r = rascunho();
    r.titular.nome = "  Jorge   Moura ";
    r.bens[1]!.descricao = " Apartamento ";
    r.bens[1]!.beneficiarioDesignado = "";
    const res = cadastrarFamilia(r, REGRAS, HOJE);
    if (!res.ok) throw new Error(res.recusas.map((x) => x.motivo).join("; "));
    expect(res.familia.titular.nome).toBe("Jorge Moura");
    expect(res.familia.bens[1]).toEqual({ id: "b2", descricao: "Apartamento", tipo: "imovel", pais: "A", valor: 800_000 });
  });
});
