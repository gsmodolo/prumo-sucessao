// A família desenhada: o casal no alto, os filhos embaixo e os netos sob o pai ou a mãe.
// União sem escritura em tracejado; quem mora em outro país leva o selo do país.
// O desenho é decorativo para leitor de tela: a lista escondida ao lado diz o mesmo em texto.
import type { Familia, Pessoa } from "../dominio";
import { idadeEm, iniciais, nomeNaFamilia, vinculoPorExtenso } from "./formato";

const COL = 92;
const R = 21;
const LINHA = 104;
const TOPO = 34;

interface No {
  pessoa: Pessoa;
  x: number;
  y: number;
  titular?: boolean;
}

export function Arvore({ familia, data }: { familia: Familia; data: string }) {
  const { titular, vinculos } = familia;
  const pessoa = (id: string) => familia.pessoas.find((p) => p.id === id);
  const parceiroV = vinculos.find((v) => v.tipo === "conjuge" || v.tipo === "companheiro");
  const semEscritura = parceiroV?.tipo === "companheiro" && !parceiroV.comEscritura;
  const filhosV = vinculos.filter((v) => v.tipo === "filho" || v.tipo === "outro");
  const netosV = vinculos.filter((v): v is Extract<typeof v, { tipo: "neto" }> => v.tipo === "neto");
  const netosDe = (id: string) => netosV.filter((n) => n.filhoDe === id);

  const unidades = filhosV.map((f) => Math.max(1, netosDe(f.pessoaId).length));
  const total = Math.max(3, unidades.reduce((s, u) => s + u, 0));
  const largura = total * COL;
  const meio = largura / 2;
  const temNetos = netosV.length > 0;
  const altura = TOPO + LINHA * (temNetos ? 2 : 1) + 62;

  const nos: No[] = [];
  const parceiro = parceiroV && pessoa(parceiroV.pessoaId);
  const xTitular = parceiro ? meio - COL / 2 - 6 : meio;
  nos.push({ pessoa: titular, x: xTitular, y: TOPO, titular: true });
  if (parceiro) nos.push({ pessoa: parceiro, x: meio + COL / 2 + 6, y: TOPO });

  const yFilhos = TOPO + LINHA;
  const yNetos = TOPO + LINHA * 2;
  const xFilhos: number[] = [];
  const ligacoesNetos: { de: number; para: number[] }[] = [];
  let cursor = (total - unidades.reduce((s, u) => s + u, 0)) / 2;
  filhosV.forEach((f, i) => {
    const u = unidades[i]!;
    const x = (cursor + u / 2) * COL;
    const p = pessoa(f.pessoaId);
    if (p) {
      nos.push({ pessoa: p, x, y: yFilhos });
      xFilhos.push(x);
    }
    const netos = netosDe(f.pessoaId)
      .map((n, j) => ({ p: pessoa(n.pessoaId), x: (cursor + j + 0.5) * COL }))
      .filter((n): n is { p: Pessoa; x: number } => Boolean(n.p));
    for (const n of netos) nos.push({ pessoa: n.p, x: n.x, y: yNetos });
    if (netos.length) ligacoesNetos.push({ de: x, para: netos.map((n) => n.x) });
    cursor += u;
  });

  const paisFora = familia.pessoas.find((p) => p.residencia !== titular.residencia)?.residencia;
  const barramento = yFilhos - LINHA / 2 + 6;
  const baixoDoNome = (y: number) => y + R + 38;

  return (
    <figure className="arvore">
      <svg viewBox={`0 0 ${largura} ${altura}`} width={largura} height={altura} aria-hidden="true" focusable="false">
        {parceiro && (
          <line
            x1={xTitular + R}
            x2={meio + COL / 2 + 6 - R}
            y1={TOPO}
            y2={TOPO}
            className={semEscritura ? "arvore__uniao arvore__uniao--sem" : "arvore__uniao"}
          />
        )}
        {xFilhos.length > 0 && (
          <g className="arvore__ligacao">
            <line x1={meio} x2={meio} y1={parceiro ? TOPO : baixoDoNome(TOPO)} y2={barramento} />
            <line x1={Math.min(meio, ...xFilhos)} x2={Math.max(meio, ...xFilhos)} y1={barramento} y2={barramento} />
            {xFilhos.map((x) => (
              <line key={x} x1={x} x2={x} y1={barramento} y2={yFilhos - R} />
            ))}
          </g>
        )}
        {ligacoesNetos.map(({ de, para }) => {
          const yb = baixoDoNome(yFilhos) + 8;
          return (
            <g key={de} className="arvore__ligacao">
              <line x1={de} x2={de} y1={baixoDoNome(yFilhos)} y2={yb} />
              <line x1={Math.min(de, ...para)} x2={Math.max(de, ...para)} y1={yb} y2={yb} />
              {para.map((x) => (
                <line key={x} x1={x} x2={x} y1={yb} y2={yNetos - R} />
              ))}
            </g>
          );
        })}
        {nos.map(({ pessoa: p, x, y, titular: ehTitular }) => {
          const fora = p.residencia !== titular.residencia;
          return (
            <g key={p.id} className={ehTitular ? "arvore__no arvore__no--titular" : "arvore__no"}>
              <circle cx={x} cy={y} r={R} />
              <text x={x} y={y + 4.5} className="arvore__iniciais">
                {iniciais(p.nome)}
              </text>
              <text x={x} y={y + R + 16} className="arvore__nome">
                {p.nome.split(" ")[0]}
              </text>
              <text x={x} y={y + R + 30} className="arvore__idade">
                {idadeEm(p.nascimento, data)} anos
              </text>
              {fora && (
                <g className="arvore__pais">
                  <rect x={x + R - 12} y={y - R - 4} width={24} height={16} rx={3} />
                  <text x={x + R} y={y - R + 8}>
                    {p.residencia}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="arvore__legenda">
        {semEscritura && (
          <span>
            <svg width="28" height="8" aria-hidden="true" focusable="false">
              <line x1="0" x2="28" y1="4" y2="4" className="arvore__uniao arvore__uniao--sem" />
            </svg>
            União sem escritura
          </span>
        )}
        {paisFora && (
          <span>
            <span className="arvore__pais-amostra" aria-hidden="true">
              {paisFora}
            </span>
            Mora fora do país {titular.residencia}
          </span>
        )}
      </figcaption>
      <ul className="so-leitor">
        <li>
          {titular.nome}, titular, {idadeEm(titular.nascimento, data)} anos, mora no país {titular.residencia}.
        </li>
        {familia.pessoas.map((p) => (
          <li key={p.id}>
            {p.nome}: {vinculoPorExtenso(vinculos.find((v) => v.pessoaId === p.id), (id) => nomeNaFamilia(familia, id))},{" "}
            {idadeEm(p.nascimento, data)} anos, mora no país {p.residencia}.
          </li>
        ))}
      </ul>
    </figure>
  );
}
