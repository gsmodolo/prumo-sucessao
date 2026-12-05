// Pergunta livre na ajuda da Lina (invariante 16): quando nenhum tema serve, a IA redige com a ficha de fatos, e
// a resposta só aparece se `conferirRedacao` aceitar. A ficha sai do contexto já recortado pelo papel (o que a
// conta não vê não entra nela), em frases do motor e do time; a IA não recebe mais nada além da pergunta.
// O verificador é determinístico: todo número, todo número por extenso e todo nome do texto têm de estar
// escritos num fato que a resposta cita, e não pode haver linguagem de recomendação. Se algo falha, a tela diz
// "não sei", como antes.
import type { EstadoDoPlano } from "../carteira";
import type { Regra } from "../regras";
import { type CarteiraDaAjuda, type ContextoDaAjuda, type PedidoDeAjuda, type TelaDaAjuda, type TemaDaAjuda, responder } from "./ajuda";
import { linguagemDeRecomendacao } from "./lina";
import { faixaDeReais, prazoPorExtenso, reais } from "./texto";

export interface Fato {
  /** "F1", "F2"… na ordem da ficha. */
  id: string;
  texto: string;
  /** A regra que o fato reproduz, para a tela mostrá-la inteira. */
  regras: Regra[];
}

const NOME_DA_TELA: Record<TelaDaAjuda, string> = {
  carteira: "Carteira",
  leis: "Leis",
  "nova-familia": "Nova família",
  ensaio: "E se fosse hoje?",
  sinais: "Mudanças",
  familia: "Família",
  versoes: "Plano",
  cartorio: "Cartório",
  auditoria: "Auditoria",
  provas: "Testes",
  parte: "a página do herdeiro",
};

const PAPEL: Record<ContextoDaAjuda["papel"], string> = {
  assessor: "da assessora",
  titular: "do titular do plano",
  herdeiro: "de uma herdeira ou herdeiro",
  confirmador: "de uma pessoa de confiança, que confirma o óbito",
  analista: "do analista de Operações, que decide contestações e libera o pagamento",
};

/** Os temas que viram fato, com a pergunta que cada um responde. `pessoa` e `regra` entram pelos dados. */
const TEMAS_NA_FICHA: [TemaDaAjuda, string][] = [
  ["ficticio", "Os dados são reais?"],
  ["simulacao", "A simulação"],
  ["versao", "O plano"],
  ["lei", "Lei nova"],
  ["mudanca", "Mudança na família"],
  ["cadastrar-familia", "Família nova"],
  ["confirmacoes", "Confirmação do óbito"],
  ["contestar", "Contestação"],
  ["portabilidade-resgate", "Manter o investimento ou receber em dinheiro"],
  ["pagamento", "Pagamento"],
  ["inventario", "Andamento do inventário"],
  ["auditoria", "Auditoria"],
  ["provas", "Testes"],
  ["trocar-conta", "Trocar de conta"],
];

const pedido = (tema: TemaDaAjuda): PedidoDeAjuda => ({ tema, pessoaId: null, regraId: null, recado: null });

/**
 * O que o Prumo é e garante, nas palavras do time (README e docs/tecnologia-x-lei.md). Vale para toda conta: não
 * tem nome nem valor de ninguém. Serve às perguntas de quem avalia: "o que é isto?", "por que confiar?", "e a LGPD?".
 */
export const FATOS_DO_PRUMO: readonly string[] = [
  "Sobre o Prumo: é uma estrutura única para a herança. A assessora ensaia o plano com a família em vida, e, no óbito, um cartório digital executa exatamente o plano ensaiado, com as regras da data de abertura. Nada é pago fora das regras, ninguém recebe duas vezes, e cada passo fica numa trilha auditável.",
  "Quem faz o quê: a IA suspeita e explica, mas quem decide são sempre as pessoas. O motor calcula: é uma função pura, sem rede, relógio ou sorteio, então a mesma família, o mesmo plano e as mesmas regras dão sempre o mesmo resultado. As pessoas decidem: a assessora confirma a mudança na família, a lei nova só vale depois de aprovada, o analista assina o parecer de cada país e Operações paga.",
  "Funções separadas, contra fraude: quem pede a abertura do inventário não confirma o óbito, e quem decide não pede, não confirma e não paga. O inventário recusa a abertura que misture os papéis. As pessoas de confiança que confirmam o óbito não herdam pelo plano.",
  "Quem vê o quê: o herdeiro só vê a própria parte, e só depois de provar quem é. A pessoa de confiança só confirma o óbito. O analista pede documento, decide contestação e assina os pareceres, mas não paga. Operações paga uma única vez, depois de todos os pareceres e de todos os herdeiros provarem quem são. A autorização é conferida no motor a cada comando.",
  "Segurança da auditoria: cada passo do inventário vira um registro encadeado por hash SHA-256, com um ponto de controle guardado fora da trilha. Mudar qualquer registro antigo quebra a cadeia exatamente nele, e a conferência acusa. Não é blockchain: é um registro convencional, verificável.",
  "Garantias testadas: o que se paga é o que se ensaiou, há uma única execução por inventário e nada sai antes da certidão, da biometria, das confirmações, do prazo de contestação e do parecer de cada país. A aba Testes roda mil inventários novos no navegador a cada clique para conferir isso.",
  "País novo e lei nova: um país entra como dado, sem mudar o código. A lei nova é colada, a IA a lê, a tela mostra quem passa a demorar ou pagar mais, e ela só vale depois que uma pessoa aprova. Numa versão real, cada regra cita a fonte e passa por revisão de advogado.",
  "O que a demo simula: o óbito, o registro civil que confere a certidão, a biometria, as confirmações e o pagamento. Nenhum dinheiro se move. O motor não calcula imposto real: os custos são faixas fictícias. O aviso ao herdeiro abre o WhatsApp de quem usa com o texto pronto, sem envio automático.",
  "Privacidade e LGPD: a demo usa só dados fictícios, guardados no navegador de quem usa. Cada conta vê só o que o papel dela permite, e a Lina recebe só esse recorte. Com dados reais, seria preciso base legal na LGPD, consentimento e sigilo entre os papéis.",
  "A Lina: explica com frases do time e números do motor. Não dá conselho de investimento, não aprova, não paga e não muda nada. Quando os fatos não bastam, diz que não sabe em vez de inventar. Cada número que ela escreve é conferido contra estes fatos antes de aparecer.",
  "O que a tecnologia não substitui: a decisão de qual lei vale para um óbito real, a disputa entre herdeiros, que é da Justiça, e a transferência de verdade, que depende de alvará, escritura ou ordem da instituição.",
];

/** A ficha da conta, em frases curtas: só o que o papel pode ver. */
export function fatosDaAjuda(c: ContextoDaAjuda): Fato[] {
  const linhas: { texto: string; regras?: Regra[] }[] = [];
  const nome = (id: string) => c.pessoas.find((p) => p.id === id)?.nome ?? "";
  linhas.push(...FATOS_DO_PRUMO.map((texto) => ({ texto })));
  linhas.push({ texto: `Esta conta é ${PAPEL[c.papel]}. Ela abre: ${c.telas.map((t) => NOME_DA_TELA[t]).join(", ")}. Quem atende a família é ${c.assessora}, a assessora.` });

  if (c.nomeDaFamilia) {
    const titular = c.pessoas.find((p) => p.id === c.titularId);
    const modo = !c.temSimulacao ? "Não deu para simular esta família." : c.semPlano ? "A família está sem plano: a divisão segue a regra padrão do país." : "A simulação segue o plano da família.";
    linhas.push({ texto: `Família ${c.nomeDaFamilia}. Titular: ${titular?.nome ?? "sem nome"}, mora no país ${c.pais}. ${modo}` });
  }
  if (c.carteira) linhas.push(...fatosDaCarteira(c.carteira));
  const titular = c.pessoas.find((p) => p.id === c.titularId)?.nome;
  for (const p of c.pessoas) {
    if (p.id === c.titularId) continue;
    const parte = c.partes.find((x) => x.pessoaId === p.id);
    const quem = titular ? `${p.nome}: vínculo com ${titular}, o titular: ${p.vinculo}. Mora no país ${p.pais}.` : `${p.nome}: ${p.vinculo}, mora no país ${p.pais}.`;
    if (!parte) {
      linhas.push({ texto: c.temSimulacao ? `${quem} Não recebe nesta simulação.` : quem });
      continue;
    }
    const custo = parte.custo.max === 0 ? "sem custo" : `com custo de ${faixaDeReais(parte.custo)}`;
    const deOnde = parte.parcelas.map((x) => `${x.descricao} (país ${x.pais}), ${reais(x.valor)}`).join("; ");
    const pendencias = parte.pendencias.length > 0 ? ` Pendências: ${parte.pendencias.join(" ")}` : " Nenhuma pendência.";
    const regras = c.regras.filter((r) => parte.regras.some((x) => x.id === r.id && x.versao === r.versao));
    linhas.push({ texto: `${quem} Recebe ${reais(parte.valor)}, em até ${prazoPorExtenso(parte.ateMeses)}, ${custo}. Vem de: ${deOnde}.${pendencias}`, regras });
  }
  if (c.nomeDaFamilia && c.temSimulacao) {
    const recebem = c.partes.map((x) => nome(x.pessoaId)).filter(Boolean);
    linhas.push({ texto: `Recebem nesta simulação ${recebem.length} pessoas: ${recebem.join(", ")}.` });
  }
  if (c.bens.length > 0) {
    const total = c.bens.reduce((s, b) => s + b.valor, 0);
    const bens = c.bens.map((b) => `${b.descricao} (país ${b.pais}), ${reais(b.valor)}${b.foraDoInventario ? ", com beneficiário designado, fora do inventário" : ""}`);
    linhas.push({ texto: `Bens: ${bens.join("; ")}. Soma dos bens: ${reais(total)}.` });
  }
  for (const [tema, titulo] of TEMAS_NA_FICHA) {
    const r = responder(pedido(tema), c);
    if (r.texto) linhas.push({ texto: `${titulo}: ${r.texto}`, regras: r.regras });
  }
  // As regras que a conta vê (o contexto já vem recortado pelo papel), país a país: primeiro a lista, para a
  // pergunta "qual é a lei do país A?", depois cada regra inteira.
  for (const pais of [...new Set(c.regras.map((r) => r.pais))].sort()) {
    const doPais = c.regras.filter((r) => r.pais === pais);
    const todas = doPais.every((r) => r.ficticia) ? ", todas FICTÍCIAS" : "";
    linhas.push({ texto: `Leis do país ${pais}${todas}, ${doPais.length} regras em vigor: ${doPais.map((r) => `${r.id} ${r.titulo}`).join("; ")}.`, regras: doPais });
    for (const r of doPais) {
      const origem = r.inspiracao ? ` De onde vem: ${r.inspiracao}` : "";
      linhas.push({ texto: `Regra ${r.id} (país ${r.pais}, versão ${r.versao}${r.ficticia ? ", FICTÍCIA" : ""}): ${r.titulo}. ${r.texto}${origem}`, regras: [r] });
    }
  }
  return linhas.map((l, i) => ({ id: `F${i + 1}`, texto: l.texto.replace(/\s+/g, " ").trim(), regras: l.regras ?? [] }));
}

const ESTADO_NA_CARTEIRA: Record<Exclude<EstadoDoPlano, "ok-ate-ultimo-evento">, [um: string, varios: string]> = {
  "sem-plano": ["está sem plano", "estão sem plano"],
  "pode-estar-velho": ["tem mudança por conferir", "têm mudança por conferir"],
  quebrado: ["tem pendência grave", "têm pendência grave"],
};
const NOMES_POR_FATO = 60;

/** A carteira em frases: o total, quantas pedem atenção e por quê, e os nomes de cada grupo. */
function fatosDaCarteira(k: CarteiraDaAjuda): { texto: string }[] {
  const total = k.familias.length;
  const grupos = (Object.keys(ESTADO_NA_CARTEIRA) as (keyof typeof ESTADO_NA_CARTEIRA)[])
    .map((estado) => ({ estado, nomes: k.familias.filter((f) => f.estado === estado).map((f) => f.nome) }))
    .filter((g) => g.nomes.length > 0);
  const atencao = grupos.reduce((s, g) => s + g.nomes.length, 0);
  const verbo = (n: number, [um, varios]: [string, string]) => `${n} ${n === 1 ? um : varios}`;
  const porque = grupos.map((g) => verbo(g.nomes.length, ESTADO_NA_CARTEIRA[g.estado])).join(", ");
  const resumo =
    atencao === 0
      ? "Nenhuma pede atenção."
      : `${atencao} de ${total} ${atencao === 1 ? "pede" : "pedem"} atenção: ${porque}. As outras ${total - atencao} estão em dia até a última mudança.`;
  const nenhuma = (Object.keys(ESTADO_NA_CARTEIRA) as (keyof typeof ESTADO_NA_CARTEIRA)[])
    .filter((e) => !grupos.some((g) => g.estado === e))
    .map((e) => `Nenhuma ${ESTADO_NA_CARTEIRA[e][0]}.`)
    .join(" ");
  const fatos = [{ texto: `A carteira da assessora tem ${total} famílias, todas FICTÍCIAS, com patrimônio somado de ${reais(k.patrimonio)}. ${resumo} ${nenhuma} A lista fica na tela Carteira.` }];
  for (const g of grupos) {
    const mais = g.nomes.length > NOMES_POR_FATO ? `, e mais ${g.nomes.length - NOMES_POR_FATO}` : "";
    const [um, varios] = ESTADO_NA_CARTEIRA[g.estado];
    fatos.push({ texto: `Na carteira, ${g.nomes.length === 1 ? `a família que ${um}` : `as famílias que ${varios}`}: ${g.nomes.slice(0, NOMES_POR_FATO).join(", ")}${mais}.` });
  }
  return fatos;
}

export const RECADOS_DA_REDACAO = ["conselho", "acao", "fora", "sem-fato"] as const;
export type RecadoDaRedacao = (typeof RECADOS_DA_REDACAO)[number];
export const REDACAO_MAX = 640;

export type Redacao = { ok: true; texto: string; fatos: Fato[] } | { ok: false; recado: RecadoDaRedacao; motivo: string };

const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
/** "R$ 1,44 milhão" → ["1,44"]; "A-5" → ["5"]. */
const numeros = (s: string) => s.match(/\d+(?:[.,]\d+)*/g) ?? [];
const POR_EXTENSO = /\b(dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|vinte|trinta|quarenta|cinquenta|cem|cento|mil|milhao|milhoes|bilhao|bilhoes|metade|dobro|triplo|terco|quarto|quinto|decimo|centesimo|porcento|por cento)\b|%/g;

/**
 * Confere a resposta da IA contra a ficha. Aceita só se: cita ao menos um fato que existe; todo número e todo
 * número por extenso do texto aparece num fato citado; todo nome de pessoa da conta que o texto diz está num fato
 * citado; não há linguagem de recomendação. Recado da IA ("conselho", "acao", "fora", "sem-fato") passa como recado.
 */
export function conferirRedacao(json: unknown, fatos: readonly Fato[], nomes: readonly string[]): Redacao {
  const nao = (recado: RecadoDaRedacao, motivo: string): Redacao => ({ ok: false, recado, motivo });
  if (typeof json !== "object" || json === null || Array.isArray(json)) return nao("sem-fato", "fora do formato");
  const { texto, fatos: ids, recado } = json as Record<string, unknown>;
  const dado = RECADOS_DA_REDACAO.find((r) => r === recado);
  if (dado) return nao(dado, "recado da IA");
  if (typeof texto !== "string" || texto.trim() === "") return nao("sem-fato", "sem texto");
  const t = texto.replace(/\s+/g, " ").trim();
  if (t.length > REDACAO_MAX) return nao("sem-fato", "texto longo demais");
  if (/[<>*#`|]|https?:/i.test(t)) return nao("sem-fato", "marcação ou link");
  if (!Array.isArray(ids)) return nao("sem-fato", "sem fatos citados");
  const citados = fatos.filter((f) => ids.includes(f.id));
  if (citados.length === 0 || citados.length !== new Set(ids).size) return nao("sem-fato", "fato citado não existe");
  if (linguagemDeRecomendacao(t).length > 0) return nao("conselho", "linguagem de recomendação");
  const fonte = normal(citados.map((f) => f.texto).join(" "));
  const daFonte = new Set(numeros(fonte));
  const solto = numeros(t).find((n) => !daFonte.has(n));
  if (solto) return nao("sem-fato", `número fora da ficha: ${solto}`);
  const extenso = [...normal(t).matchAll(POR_EXTENSO)].map((m) => m[0]).find((w) => !fonte.includes(w));
  if (extenso) return nao("sem-fato", `número por extenso fora da ficha: ${extenso}`);
  const nome = nomes.find((n) => n.length > 1 && new RegExp(`\\b${normal(n)}\\b`).test(normal(t)) && !new RegExp(`\\b${normal(n)}\\b`).test(fonte));
  if (nome) return nao("sem-fato", `nome fora dos fatos citados: ${nome}`);
  return { ok: true, texto: t, fatos: citados };
}
