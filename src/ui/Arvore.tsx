// A família desenhada como árvore genealógica: placas com nome e idade, o casal no alto, os filhos embaixo
// e os netos sob o pai ou a mãe. União sem escritura em tracejado, com o nome do problema escrito na linha.
// "Outra pessoa" fica ao lado do casal, sem linha: não descende do titular. Quem mora em outro país leva o país na
// placa. O desenho é decorativo para leitor de tela: a lista escondida diz o mesmo.
import type { Familia, Pessoa } from "../dominio";
import { idadePorExtenso, nomeNaFamilia, vinculoPorExtenso } from "./formato";

const LARG = 172;
const ALT = 58;
const COL = 196;
const LINHA = 118;
const TOPO = 20;
const MARGEM = 12;
const VAO_UNIAO = 128; // espaço entre as placas do casal, para a linha da união e o seu rótulo
const VAO_OUTROS = 24; // afasta "Outra pessoa" do casal

interface No {
  pessoa: Pessoa;
  x: number; // centro
  y: number; // topo da placa
  titular?: boolean;
}

const moraEm = (p: Pessoa) => (p.residencia === "" ? "" : `, mora no país ${p.residencia}`);

export function Arvore({ familia, data }: { familia: Familia; data: string }) {
  const { titular, vinculos } = familia;
  const pessoa = (id: string) => familia.pessoas.find((p) => p.id === id);
  const parceiroV = vinculos.find((v) => v.tipo === "conjuge" || v.tipo === "companheiro");
  const semEscritura = parceiroV?.tipo === "companheiro" && !parceiroV.comEscritura;
  const filhosV = vinculos.filter((v) => v.tipo === "filho");
  const outros = vinculos.filter((v) => v.tipo === "outro").map((v) => pessoa(v.pessoaId)).filter((p): p is Pessoa => Boolean(p));
  const netosV = vinculos.filter((v): v is Extract<typeof v, { tipo: "neto" }> => v.tipo === "neto");
  const netosDe = (id: string) => netosV.filter((n) => n.filhoDe === id);

  const unidades = filhosV.map((f) => Math.max(1, netosDe(f.pessoaId).length));
  const total = Math.max(2, unidades.reduce((s, u) => s + u, 0));
  const tronco = Math.max(total * COL, LARG * 2 + VAO_UNIAO) + MARGEM * 2;
  const meio = tronco / 2;
  const inicio = meio - (total * COL) / 2; // a linha dos filhos fica centrada sob o casal
  const temNetos = netosV.length > 0;
  const altura = TOPO + LINHA * (temNetos ? 2 : filhosV.length > 0 ? 1 : 0) + ALT + MARGEM;

  const nos: No[] = [];
  const parceiro = parceiroV && pessoa(parceiroV.pessoaId);
  const xTitular = parceiro ? meio - (LARG + VAO_UNIAO) / 2 : meio;
  const xParceiro = meio + (LARG + VAO_UNIAO) / 2;
  nos.push({ pessoa: titular, x: xTitular, y: TOPO, titular: true });
  if (parceiro) nos.push({ pessoa: parceiro, x: xParceiro, y: TOPO });
  const ladoDireito = (parceiro ? xParceiro : xTitular) + COL + VAO_OUTROS;
  outros.forEach((p, i) => nos.push({ pessoa: p, x: ladoDireito + i * COL, y: TOPO }));
  const largura = outros.length > 0 ? Math.max(tronco, ladoDireito + (outros.length - 1) * COL + LARG / 2 + MARGEM) : tronco;

  const yFilhos = TOPO + LINHA;
  const yNetos = TOPO + LINHA * 2;
  const xFilhos: number[] = [];
  const ligacoesNetos: { de: number; para: number[] }[] = [];
  let cursor = (total - unidades.reduce((s, u) => s + u, 0)) / 2;
  filhosV.forEach((f, i) => {
    const u = unidades[i]!;
    const x = inicio + (cursor + u / 2) * COL;
    const p = pessoa(f.pessoaId);
    if (p) {
      nos.push({ pessoa: p, x, y: yFilhos });
      xFilhos.push(x);
    }
    const netos = netosDe(f.pessoaId)
      .map((n, j) => ({ p: pessoa(n.pessoaId), x: inicio + (cursor + j + 0.5) * COL }))
      .filter((n): n is { p: Pessoa; x: number } => Boolean(n.p));
    for (const n of netos) nos.push({ pessoa: n.p, x: n.x, y: yNetos });
    if (netos.length) ligacoesNetos.push({ de: x, para: netos.map((n) => n.x) });
    cursor += u;
  });

  const yUniao = TOPO + ALT / 2;
  const barramento = yFilhos - (LINHA - ALT) / 2;

  return (
    <figure className="arvore">
      <div className="rolavel" tabIndex={0} role="region" aria-label="Árvore da família">
        <svg viewBox={`0 0 ${largura} ${altura}`} width={largura} height={altura} aria-hidden="true" focusable="false">
          {parceiro && (
            <g>
              <line
                x1={xTitular + LARG / 2}
                x2={xParceiro - LARG / 2}
                y1={yUniao}
                y2={yUniao}
                className={semEscritura ? "arvore__uniao arvore__uniao--sem" : "arvore__uniao"}
              />
              {semEscritura && (
                <text x={meio} y={yUniao - 8} className="arvore__aviso">
                  sem escritura
                </text>
              )}
            </g>
          )}
          {xFilhos.length > 0 && (
            <g className="arvore__ligacao">
              <line x1={meio} x2={meio} y1={parceiro ? yUniao : TOPO + ALT} y2={barramento} />
              <line x1={Math.min(meio, ...xFilhos)} x2={Math.max(meio, ...xFilhos)} y1={barramento} y2={barramento} />
              {xFilhos.map((x) => (
                <line key={x} x1={x} x2={x} y1={barramento} y2={yFilhos} />
              ))}
            </g>
          )}
          {ligacoesNetos.map(({ de, para }) => {
            const yb = yNetos - (LINHA - ALT) / 2;
            return (
              <g key={de} className="arvore__ligacao">
                <line x1={de} x2={de} y1={yFilhos + ALT} y2={yb} />
                <line x1={Math.min(de, ...para)} x2={Math.max(de, ...para)} y1={yb} y2={yb} />
                {para.map((x) => (
                  <line key={x} x1={x} x2={x} y1={yb} y2={yNetos} />
                ))}
              </g>
            );
          })}
          {nos.map(({ pessoa: p, x, y, titular: ehTitular }) => {
            const fora = p.residencia !== "" && titular.residencia !== "" && p.residencia !== titular.residencia;
            const idade = idadePorExtenso(p.nascimento, data);
            return (
              <g key={p.id} className={ehTitular ? "placa placa--titular" : "placa"}>
                <rect x={x - LARG / 2} y={y} width={LARG} height={ALT} rx={6} />
                <text x={x - LARG / 2 + 14} y={y + 24} className="placa__nome">
                  {p.nome}
                </text>
                <text x={x - LARG / 2 + 14} y={y + 43} className="placa__dados">
                  {ehTitular ? `Titular, ${idade}` : `${idade.charAt(0).toUpperCase()}${idade.slice(1)}`}
                  {fora && <tspan className="placa__fora">{`, ${/^\d/.test(idade) ? "mora no país" : "país"} ${p.residencia}`}</tspan>}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="so-leitor">
        <li>
          {titular.nome}, titular, {idadePorExtenso(titular.nascimento, data)}{moraEm(titular)}.
        </li>
        {familia.pessoas.map((p) => (
          <li key={p.id}>
            {p.nome}, {vinculoPorExtenso(vinculos.find((v) => v.pessoaId === p.id), (id) => nomeNaFamilia(familia, id), p.genero).replace(/^./, (c) => c.toLowerCase())},{" "}
            {idadePorExtenso(p.nascimento, data)}{moraEm(p)}.
          </li>
        ))}
      </ul>
    </figure>
  );
}
