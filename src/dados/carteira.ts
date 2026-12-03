// A carteira da demonstração: 49 famílias FICTÍCIAS além da Rivera. Nomes, datas, valores e países são
// inventados. Cada família é montada por um perfil (o que tem de diferente), e o estado do plano na tela
// sai do motor, não daqui: o perfil só monta os fatos. Três famílias têm um filho no país C, que ainda não
// tem regras (a lei nova da fatia 9 as alcança). A Ibiapina mora no país B: é a segunda família da demo em outro
// país, com a regra local que impede o recebimento direto (B-3) resolvida no plano por representantes.
import type { FamiliaNaCarteira, Familia, Plano, Vinculo } from "../dominio";

type Perfil =
  | "ok" // casal com escritura, dois filhos adultos no país A
  | "atencao" // neta menor com um só tutor: ponto de atenção, não quebra
  | "velho" // sinal de reunião ou de suitability que ninguém conferiu
  | "uniao" // união sem escritura: quebra
  | "exterior" // filho no país B sem representante local: quebra
  | "tutor" // neta menor sem tutor: quebra
  | "pais-c" // filho no país C, ainda sem regras
  | "pais-b"; // titular, cônjuge e um filho no país B; a outra filha no país A; plano com representantes locais (B-3)

/** sobrenome, titular, cônjuge, filhos, perfil, plano desde, último evento confirmado, sinais pendentes */
type Linha = [string, string, string, [string, string], Perfil, string, string | null, number?];

const LINHAS: Linha[] = [
  ["Albuquerque", "Rui", "Dalva", ["Caio", "Lívia"], "ok", "2025-06-12", "2025-11-03"],
  ["Barreto", "Irene", "Osvaldo", ["Tales", "Nina"], "velho", "2025-05-20", null, 2],
  ["Cardoso", "Haroldo", "Vera", ["Igor", "Paula"], "ok", "2026-02-14", null],
  ["Damasceno", "Lúcia", "Afonso", ["Rafael", "Clara"], "atencao", "2025-09-01", "2026-04-18"],
  ["Esteves", "Mário", "Celina", ["Diego", "Júlia"], "ok", "2026-07-30", "2026-07-30"],
  ["Falcão", "Teresa", "Gilberto", ["Henrique", "Bia"], "uniao", "2024-11-05", null],
  ["Guedes", "Otávio", "Marisa", ["Lucas", "Sara"], "ok", "2025-12-09", "2026-01-22"],
  ["Holanda", "Cecília", "Raul", ["Mateus", "Elisa"], "pais-c", "2026-03-03", null],
  ["Ibiapina", "Fausto", "Noêmia", ["Vítor", "Alice"], "pais-b", "2025-08-17", null],
  ["Jardim", "Neusa", "Edgar", ["Pedro", "Laís"], "velho", "2025-10-02", "2026-02-11", 1],
  ["Kuster", "Álvaro", "Ilda", ["Fábio", "Marina"], "ok", "2026-05-06", null],
  ["Leme", "Rosa", "Aurélio", ["Gustavo", "Íris"], "exterior", "2025-04-23", "2025-04-23"],
  ["Macedo", "Benedito", "Zélia", ["André", "Sílvia"], "ok", "2026-09-15", "2026-10-01"],
  ["Nogueira", "Glória", "Ítalo", ["Renan", "Lara"], "atencao", "2026-01-08", null],
  ["Orsini", "Wagner", "Ester", ["Murilo", "Bruna"], "ok", "2025-07-28", null],
  ["Paiva", "Dirce", "Leopoldo", ["Samuel", "Yara"], "ok", "2026-06-19", "2026-08-02"],
  ["Queiroz", "Antero", "Lourdes", ["Danilo", "Carla"], "velho", "2025-11-14", null, 1],
  ["Rangel", "Silvana", "Moacir", ["Tiago", "Helô"], "ok", "2026-04-01", null],
  ["Siqueira", "Ernesto", "Judite", ["Felipe", "Olga"], "ok", "2025-10-30", "2026-05-12"],
  ["Toledo", "Marlene", "Hugo", ["Ciro", "Vânia"], "pais-c", "2026-08-21", null],
  ["Uchoa", "Plínio", "Rute", ["Leandro", "Mel"], "ok", "2026-02-27", null],
  ["Valadares", "Ivone", "Jaime", ["Otto", "Rita"], "tutor", "2025-03-18", null],
  ["Werneck", "Cândido", "Selma", ["Breno", "Gal"], "ok", "2026-10-10", "2026-10-10"],
  ["Xavier", "Nair", "Rubens", ["Davi", "Lia"], "atencao", "2025-12-15", "2026-06-03"],
  ["Ypiranga", "Sebastião", "Edite", ["Joel", "Ana Luísa"], "ok", "2025-09-25", null],
  ["Zanetti", "Aurora", "Valdir", ["Enzo", "Lorena"], "velho", "2025-08-08", "2025-12-19", 1],
  ["Amaral", "Joaquim", "Telma", ["Heitor", "Cora"], "ok", "2026-03-30", null],
  ["Bastos", "Heloísa", "Nestor", ["Ícaro", "Luana"], "ok", "2026-07-11", null],
  ["Coutinho", "Rodolfo", "Angélica", ["Marcos", "Tainá"], "exterior", "2026-01-20", null],
  ["Diniz", "Olívia", "Saulo", ["Nícolas", "Betina"], "ok", "2025-11-26", "2026-03-15"],
  ["Ferraz", "Valter", "Iracema", ["Gael", "Duda"], "ok", "2026-05-22", null],
  ["Gouveia", "Sônia", "Arlindo", ["Rodrigo", "Stela"], "atencao", "2026-09-02", null],
  ["Henriques", "Leônidas", "Mirtes", ["Alan", "Joana"], "ok", "2025-06-30", "2026-01-09"],
  ["Junqueira", "Berenice", "Elias", ["Paulo", "Ingrid"], "velho", "2026-04-16", null, 2],
  ["Lacerda", "Osmar", "Diva", ["Téo", "Melissa"], "ok", "2026-08-08", null],
  ["Medeiros", "Eunice", "Ronaldo", ["Bento", "Ágata"], "ok", "2025-10-14", null],
  ["Novaes", "Geraldo", "Cleusa", ["Ivo", "Raquel"], "pais-c", "2025-12-01", "2026-06-25"],
  ["Pacheco", "Zilda", "Nelson", ["Vicente", "Lina"], "ok", "2026-02-05", null],
  ["Resende", "Armando", "Rosângela", ["Iago", "Valéria"], "ok", "2026-06-07", "2026-09-18"],
  ["Sampaio", "Matilde", "Josué", ["Emanuel", "Ceci"], "atencao", "2025-07-09", null],
  ["Tavares", "Clóvis", "Hilda", ["Lauro", "Débora"], "ok", "2026-10-28", null],
  ["Vasconcelos", "Marta", "Firmino", ["Caetano", "Lúcia Helena"], "velho", "2026-01-31", null, 1],
  ["Andrade", "Expedito", "Norma", ["Wesley", "Aline"], "ok", "2025-09-12", null],
  ["Brandão", "Jandira", "Celso", ["Abel", "Kátia"], "ok", "2026-04-27", "2026-07-05"],
  ["Campelo", "Inácio", "Leda", ["Simão", "Priscila"], "ok", "2026-08-30", null],
  ["Dutra", "Laura", "Reinaldo", ["Ulisses", "Mirela"], "ok", "2025-05-05", "2025-12-12"],
  ["Fontes", "Silvério", "Graça", ["Edu", "Tâmara"], "ok", "2026-03-12", null],
  ["Garcez", "Adélia", "Tomás", ["Nuno", "Cíntia"], "ok", "2026-09-26", null],
  ["Lobato", "Evaristo", "Penha", ["Jonas", "Rebeca"], "ok", "2025-11-02", "2026-02-20"],
];

const NETA = { nome: "Maria", nascimento: "2019-09-14" };

function montar([sobrenome, titular, conjuge, [f1, f2], perfil, planoDesde, ultimoEvento, sinais = 0]: Linha, i: number): FamiliaNaCarteira {
  const id = sobrenome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  const nasc = (ano: number) => `${ano}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`;
  const temNeta = perfil === "atencao" || perfil === "tutor";
  const noB = perfil === "pais-b";
  const paisF1 = perfil === "exterior" || noB ? "B" : perfil === "pais-c" ? "C" : "A";
  const casa = noB ? "B" : "A";
  const familia: Familia = {
    id,
    nome: sobrenome,
    titular: { id: "t", nome: `${titular} ${sobrenome}`, nascimento: nasc(1948 + (i % 14)), residencia: casa },
    pessoas: [
      { id: "c", nome: `${conjuge} ${sobrenome}`, nascimento: nasc(1950 + (i % 12)), residencia: casa },
      { id: "f1", nome: `${f1} ${sobrenome}`, nascimento: nasc(1978 + (i % 10)), residencia: paisF1 },
      { id: "f2", nome: `${f2} ${sobrenome}`, nascimento: nasc(1981 + (i % 9)), residencia: "A" },
      ...(temNeta ? [{ id: "n", nome: `${NETA.nome} ${sobrenome}`, nascimento: NETA.nascimento, residencia: "A" }] : []),
    ],
    vinculos: [
      perfil === "uniao" ? { pessoaId: "c", tipo: "companheiro", comEscritura: false } : { pessoaId: "c", tipo: "conjuge" },
      { pessoaId: "f1", tipo: "filho" },
      { pessoaId: "f2", tipo: "filho" },
      ...(temNeta ? [{ pessoaId: "n", tipo: "neto", filhoDe: "f2" } satisfies Vinculo] : []),
    ],
    bens: [
      { id: "investimentos", descricao: "Carteira de investimentos", tipo: "investimento", pais: "A", valor: 400_000 + ((i * 137_000) % 2_600_000) },
      { id: "imovel", descricao: "Imóvel da família", tipo: "imovel", pais: casa, valor: 350_000 + ((i * 91_000) % 1_400_000) },
    ],
  };
  const plano: Plano = {
    versao: 1,
    beneficiarios: temNeta
      ? [
          { pessoaId: "c", percentual: 40 },
          { pessoaId: "f1", percentual: 25 },
          { pessoaId: "f2", percentual: 25 },
          { pessoaId: "n", percentual: 10 },
        ]
      : [
          { pessoaId: "c", percentual: 50 },
          { pessoaId: "f1", percentual: 25 },
          { pessoaId: "f2", percentual: 25 },
        ],
    tutores: perfil === "atencao" ? ["f2"] : [],
    // No país B, quem recebe bens de fora só recebe por representante local (B-3): o plano já os nomeia.
    representantes: noB
      ? [
          { herdeiroId: "c", pais: "B", nome: "Teodoro Lago" },
          { herdeiroId: "f1", pais: "B", nome: "Teodoro Lago" },
        ]
      : [],
    instrucoes: [],
  };
  return { familia, plano, planoDesde, ultimoEvento, sinaisPendentes: perfil === "velho" ? sinais : 0 };
}

/** As outras famílias da carteira (FICTÍCIAS). A Rivera entra pela tela, com o estado vivo da demo. */
export const outrasFamiliasDaCarteira: FamiliaNaCarteira[] = LINHAS.map(montar);
