// "Como usar": um guia curto por tela, em balões presos aos elementos da própria tela. Só texto e seletores:
// quem desenha é `Guia.tsx`. O fim de cada guia aponta o próximo passo da história, e o botão leva até lá.
// Os seletores usam ids e classes que já existem. Um balão com alvo só aparece se o alvo estiver na tela (o
// inventário ainda fechado não mostra a verificação, por exemplo); sem alvo, o balão fica no meio da tela.
import type { Aba, Rota } from "./rota";

export interface PassoDoGuia {
  /** Seletores CSS, em ordem de preferência: vale o primeiro que estiver visível. Sem alvo, o balão fica no meio. */
  alvo?: string[];
  /** Só aparece se uma destas partes estiver à vista (ex.: o inventário ainda fechado). */
  soSe?: string[];
  /** Pede um toque: avança sozinho quando uma destas partes aparece (o resultado do toque). */
  esperar?: string[];
  titulo: string;
  texto: string;
  /** Linhas curtas numeradas, para um caminho. */
  lista?: string[];
}

/** O próximo passo da história: outra conta (endereço) ou outra aba da mesma ficha. */
export type Proximo = { rotulo: string; chave: string } & ({ href: string } | { aba: Aba });

export interface GuiaDaTela {
  passos: PassoDoGuia[];
  proximo?: Proximo;
}

/** A chave do guia da tela à vista. As outras famílias da carteira usam o guia da ficha da assessora. */
export function chaveDaTela(rota: Rota, aba: Aba): string {
  if (rota.tela === "familia") return `${rota.papel}:${aba}`;
  return rota.tela;
}

/** O guia de uma chave; uma aba sem guia próprio naquela conta usa o da assessora. */
export function guiaDe(chave: string): GuiaDaTela | null {
  if (GUIAS[chave]) return GUIAS[chave]!;
  const aba = chave.split(":")[1];
  return aba ? (GUIAS[`assessor:${aba}`] ?? null) : null;
}

const CARTORIO_VERIFICACAO: PassoDoGuia = {
  alvo: ["#caso-verificacao"],
  titulo: "Verificação",
  texto: "A certidão é conferida no registro civil, quem pede faz a biometria, e 2 de 3 pessoas de confiança confirmam. Nenhum herdeiro confirma, para ninguém liberar a própria herança.",
};

export const GUIAS: Record<string, GuiaDaTela> = {
  entrada: {
    passos: [
      {
        alvo: [".contas"],
        titulo: "Uma herança, seis pessoas",
        texto: "Cada nome é uma conta da mesma história, na ordem em que ela acontece. Entrar não pede senha.",
      },
      {
        alvo: [".contas .principal"],
        titulo: "Comece pela Renata",
        texto: "Ela é a assessora de investimentos. Vê a carteira de clientes e simula hoje a herança de cada família.",
      },
      {
        titulo: "O caminho da demonstração",
        texto: "Carlos Rivera é o cliente. A história vai do plano ao pagamento.",
        lista: [
          "Renata simula a herança e ajusta o plano.",
          "Carlos falece, e o filho Bruno abre o inventário.",
          "Marta confirma o falecimento. Renato pede uma parte pelo edital.",
          "O analista do cartório confere tudo e aprova o pagamento.",
          "Ana, a herdeira, prova quem é e vê a parte dela.",
        ],
      },
      {
        titulo: "Ajuda em toda tela",
        texto: "No alto de cada tela, toque no nome da conta e em Como usar esta tela. A Lina, no canto de baixo, responde perguntas.",
      },
    ],
    proximo: { rotulo: "Entrar como Renata", href: "#/carteira", chave: "carteira" },
  },

  carteira: {
    passos: [
      {
        alvo: ["#carteira-resumo"],
        titulo: "A carteira em uma frase",
        texto: "Quantas famílias pedem atenção hoje. Uma família pede atenção quando a vida mudou e o plano ficou para trás.",
      },
      {
        alvo: [".carteira__tabela"],
        titulo: "Uma linha por família",
        texto: "Situação e motivo dizem o que conferir primeiro. Toque no nome para abrir a família.",
      },
      {
        alvo: ['.abas a[href="#/leis"]'],
        titulo: "Leis",
        texto: "Quando um país muda a lei, a assessora cola o texto e vê quem é afetado antes de aprovar.",
      },
      {
        alvo: ['a[href="#/nova-familia"]'],
        titulo: "Cliente novo",
        texto: "Cadastra uma família em três passos, ou a partir de um texto colado.",
      },
    ],
    proximo: { rotulo: "Abrir a família Rivera", href: "#/familia", chave: "assessor:ensaio" },
  },

  leis: {
    passos: [
      {
        alvo: ["#titulo-paises"],
        titulo: "As regras de cada país",
        texto: "São as regras que a simulação usa, com a versão e de onde vêm.",
      },
      {
        alvo: [".leis__entrada", ".leis__proposta"],
        titulo: "Lei nova",
        texto: "Cole o texto da lei ou use o exemplo do país C. A IA transforma o texto em regras, e só aceita o que está escrito na lei.",
      },
      {
        alvo: [".leis__muda"],
        titulo: "Quem muda",
        texto: "Antes de aprovar, a tela mostra o prazo e o custo de cada herdeiro, hoje e com a lei.",
      },
      {
        alvo: [".leis__decisao"],
        titulo: "Aprovar ou recusar",
        texto: "A lei só vale depois que uma pessoa aprova. A carteira muda na hora.",
      },
    ],
  },

  "nova-familia": {
    passos: [
      { alvo: [".passos"], titulo: "Três passos", texto: "Pessoas, bens e plano. O plano pode ficar para depois." },
      {
        alvo: [".cadastro__atalhos", ".colar"],
        titulo: "Atalhos",
        texto: "Cole o que você anotou do cliente, e a IA monta um rascunho para conferir. Ou preencha com um exemplo.",
      },
      {
        alvo: [".cadastro__arvore"],
        titulo: "A árvore",
        texto: "Cresce enquanto você preenche. Quem ainda não tem vínculo aparece embaixo.",
      },
      {
        alvo: [".cadastro__acoes .botao--principal"],
        titulo: "Continuar",
        texto: "Nada é cadastrado antes do último passo. Use só dados FICTÍCIOS.",
      },
    ],
  },

  "assessor:ensaio": {
    passos: [
      {
        alvo: [".mastro__dados"],
        titulo: "A família",
        texto: "Quem é o titular, quanto há de patrimônio e qual versão do plano vale hoje.",
      },
      {
        alvo: ["#painel-ensaio .veredito__resumo"],
        titulo: "E se fosse hoje?",
        texto: "Quanto chegaria aos herdeiros e em quanto tempo, se o titular faltasse hoje.",
      },
      {
        alvo: ["#painel-ensaio .cenarios"],
        titulo: "Com o plano e sem plano",
        texto: "Troque o cenário para ver a diferença que o plano faz no prazo e no custo.",
      },
      {
        alvo: ["#titulo-regua"],
        titulo: "Quem recebe e quando",
        texto: "Uma linha por herdeiro. O fio vertical marca quando o último termina de receber.",
      },
      {
        alvo: ["#titulo-pendencias"],
        titulo: "Pendências",
        texto: "O que atrasa ou põe em risco cada herdeiro. Ver regra abre o texto que explica.",
      },
    ],
    proximo: { rotulo: "Ver as mudanças", aba: "sinais", chave: "assessor:sinais" },
  },

  "assessor:sinais": {
    passos: [
      {
        alvo: ["#aba-sinais"],
        titulo: "Mudanças",
        texto: "A vida muda entre uma reunião e outra. O número na aba conta as mudanças por conferir.",
      },
      {
        alvo: ["#titulo-reuniao"],
        titulo: "Anotação da reunião",
        texto: "A IA lê a anotação e aponta o que pode ter mudado. Ela só suspeita. Quem confirma é a assessora.",
      },
      {
        alvo: ["#titulo-suspeitas"],
        titulo: "Para conferir",
        texto: "Confirmar refaz a simulação com o fato novo. Descartar não muda nada.",
      },
      {
        alvo: ["#titulo-base"],
        titulo: "Base de óbitos",
        texto: "Quando alguém da família morre, a base avisa sozinha. É a única mudança que chega sem ninguém digitar.",
      },
    ],
    proximo: { rotulo: "Ajustar o plano", aba: "versoes", chave: "assessor:versoes" },
  },

  "assessor:familia": {
    passos: [
      {
        alvo: ["#ficha-pessoas"],
        titulo: "Quem é quem",
        texto: "Idade e país de cada pessoa. A união sem escritura aparece tracejada.",
      },
      { alvo: ["#ficha-bens"], titulo: "Bens", texto: "Cada bem, com o país e o valor. A previdência pode ir direto para uma pessoa." },
      { alvo: ["#ficha-plano"], titulo: "O plano de hoje", texto: "Quem recebe quanto, com os tutores e os representantes." },
    ],
    proximo: { rotulo: "Ver o plano", aba: "versoes", chave: "assessor:versoes" },
  },

  "assessor:versoes": {
    passos: [
      {
        alvo: ["#titulo-correcao"],
        titulo: "Ajustar o plano",
        texto: "Resolva as pendências e salve uma versão nova. A versão anterior fica guardada.",
      },
      {
        alvo: ["#titulo-comparacao", "#titulo-historico"],
        titulo: "Antes e depois",
        texto: "Com duas versões, a tela compara o que cada herdeiro recebe em cada uma.",
      },
      { alvo: ["#titulo-historico"], titulo: "Versões do plano", texto: "Toda versão fica com data e motivo. Nada é apagado." },
    ],
    proximo: { rotulo: "Ir para o cartório", aba: "cartorio", chave: "assessor:cartorio" },
  },

  "assessor:cartorio": {
    passos: [
      {
        alvo: ["#caso-titulo"],
        titulo: "O inventário",
        texto: "Quando o titular falece, o inventário anda por esta aba. No fim, cada herdeiro recebe o que a assessora simulou.",
      },
      {
        alvo: ["#painel-cartorio .caso-vazio .alavanca--forte"],
        esperar: ["#caso-verificacao"],
        titulo: "Abra o inventário",
        texto: "Toque no botão destacado. Ele faz o papel de Bruno, filho de Carlos, que pede a abertura.",
      },
      {
        alvo: ["#painel-cartorio .alavancas .alavanca--forte", "#painel-cartorio .alavanca--forte"],
        titulo: "Os botões Simular",
        texto: "Cada botão faz o papel de uma pessoa da história. O destacado é sempre o próximo passo.",
      },
      CARTORIO_VERIFICACAO,
      {
        alvo: ["#caso-avisos"],
        titulo: "Avisos",
        texto: "Cada herdeiro recebe uma mensagem pronta, que pode seguir pelo WhatsApp.",
      },
    ],
    proximo: { rotulo: "Entrar como Marta", href: "#/confirmador", chave: "confirmador:cartorio" },
  },

  "confirmador:cartorio": {
    passos: [
      {
        alvo: [".caso-vazio"],
        titulo: "Nenhum inventário aberto",
        texto: "O inventário abre na conta da Renata, aba Cartório, com o botão Bruno abre o inventário de Carlos.",
      },
      {
        alvo: [".mastro"],
        titulo: "Pessoa de confiança",
        texto: "Marta não vê patrimônio, herdeiros nem plano. Ela só confirma o falecimento de Carlos.",
      },
      {
        alvo: ["#caso-confirmacoes"],
        titulo: "Confirmar",
        texto: "Bastam 2 de 3 pessoas de confiança. Uma sozinha não libera o pagamento.",
      },
      { alvo: ["#painel-cartorio .trilho"], titulo: "Andamento", texto: "Marta vê em que etapa o inventário está." },
    ],
    proximo: { rotulo: "Ver o edital, como Renato", href: "#/edital", chave: "edital" },
  },

  edital: {
    passos: [
      {
        alvo: ["#edital-titulo"],
        titulo: "Edital público",
        texto: "Quem não foi avisado e acha que tem direito encontra o inventário sem precisar de conta.",
      },
      {
        alvo: [".edital__vazio"],
        titulo: "Ainda sem inventário no edital",
        texto: "O inventário de Carlos entra no edital quando a certidão de óbito é conferida, na conta da Renata.",
      },
      {
        alvo: ["#edital-pedido"],
        titulo: "O pedido de Renato",
        texto: "Renato diz ser filho de Carlos. O pedido trava o pagamento até o analista decidir.",
      },
    ],
    proximo: { rotulo: "Entrar como analista", href: "#/analista", chave: "analista:cartorio" },
  },

  "analista:cartorio": {
    passos: [
      {
        alvo: [".caso-vazio"],
        titulo: "Nenhum inventário aberto",
        texto: "O inventário abre na conta da Renata, aba Cartório, com o botão Bruno abre o inventário de Carlos.",
      },
      CARTORIO_VERIFICACAO,
      {
        alvo: ["#caso-contestacao"],
        titulo: "Contestação",
        texto: "Durante o prazo, quem discorda pode contestar. O analista decide cada pedido.",
      },
      {
        alvo: ["#caso-parecer"],
        titulo: "Um parecer por país",
        texto: "As regras de cada país dão o parecer: pedem o documento que falta ou aprovam. O analista confere e assina. Sem todos os pareceres, nada é pago.",
      },
      {
        alvo: ["#caso-saida"],
        titulo: "Pagamento",
        texto: "Cada herdeiro prova quem é e escolhe como receber. Só então Operações paga, uma única vez, exatamente como na simulação do dia do óbito.",
      },
    ],
    proximo: { rotulo: "Ver a auditoria", aba: "auditoria", chave: "analista:auditoria" },
  },

  "assessor:auditoria": {
    passos: [
      {
        alvo: ["#auditoria-titulo"],
        titulo: "Auditoria do inventário",
        texto: "Cada ação fica registrada, com quem fez e quando. Ninguém apaga um registro sem que a conferência acuse.",
      },
      {
        alvo: ["#auditoria-cadeia"],
        titulo: "Registros",
        texto: "Mudar um registro antigo quebra a conferência, e a tela mostra onde.",
      },
      {
        alvo: ["#painel-auditoria .alavancas"],
        titulo: "Testar adulteração",
        texto: "Apague ou altere um registro e veja a auditoria acusar. Depois, restaure a cópia íntegra.",
      },
    ],
    proximo: { rotulo: "Entrar como Ana, a herdeira", href: "#/indicado/ana", chave: "indicado" },
  },

  indicado: {
    passos: [
      {
        alvo: [".indicado__vazio"],
        titulo: "Ainda sem aviso",
        texto: "Ana só recebe o aviso depois que o inventário de Carlos abre, na conta da Renata.",
      },
      {
        alvo: ["#indicado-titulo"],
        titulo: "O aviso da herdeira",
        texto: "Ana recebe o link por mensagem. Antes de ver qualquer valor, ela prova quem é.",
      },
      {
        alvo: [".indicado__abertura .alavanca--forte"],
        esperar: ["#indicado-recebe"],
        titulo: "Ana prova quem é",
        texto: "Toque no botão destacado. Só depois a página mostra a parte dela.",
      },
      {
        alvo: ["#indicado-recebe"],
        titulo: "O que Ana recebe",
        texto: "Só a parte dela, com prazo e custo, e o que Carlos deixou escrito para ela. Nunca o total da família.",
      },
      {
        alvo: ["#indicado-como"],
        titulo: "Como Ana quer receber",
        texto: "Ela escolhe manter o investimento ou receber em dinheiro, e vê a taxa antes de escolher. Ninguém recebe sem provar quem é.",
      },
    ],
    proximo: { rotulo: "Ver o teste do cartório", href: "#provas", chave: "assessor:provas" },
  },

  "assessor:provas": {
    passos: [
      {
        alvo: [".provas__frase"],
        titulo: "O resultado",
        texto: "O computador cria 1.000 inventários com armadilhas, como certidão falsa, e confere cada pagamento.",
      },
      {
        alvo: [".tapete"],
        titulo: "Um traço por inventário",
        texto: "Traço alto é inventário pago. Traço baixo parou antes, como devia: pedido negado, contestação ou etapa faltando.",
      },
      {
        alvo: ["#provas-garantias"],
        titulo: "O que nunca pode acontecer",
        texto: "Cada linha é um erro de pagamento que o teste procura, com quantas vezes ele aconteceu.",
      },
    ],
  },

  "titular:ensaio": {
    passos: [
      {
        alvo: ["#painel-ensaio .veredito__resumo"],
        titulo: "O plano de Carlos, hoje",
        texto: "Carlos vê o que cada herdeiro receberia se ele faltasse hoje, em uma frase.",
      },
      {
        alvo: ["#titulo-regua"],
        titulo: "Quem recebe e quando",
        texto: "Uma linha por herdeiro. O fio vertical marca quando o último termina de receber.",
      },
      {
        alvo: ["#aba-versoes"],
        titulo: "O plano",
        texto: "Carlos vê as versões do próprio plano e o que cada mudança fez.",
      },
    ],
  },
};
