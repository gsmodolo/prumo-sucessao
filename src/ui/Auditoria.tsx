// Auditoria do inventário (no domínio, o caso sucessório; família Rivera, FICTÍCIA). Mostra a cadeia como está gravada e a
// verifica de novo a cada vez que a tela desenha. O fio de prumo liga os registros: onde a cadeia quebra,
// ele fica tijolo e tracejado dali para baixo.
import { useState } from "react";
import { sha256 } from "../adaptadores/sha256";
import { type Registro, conferirEventos, verificar } from "../dominio";
import { type Adulteracao, SEGREDO, adulterarRegistro, restaurarCadeia, useCasoDemo } from "./casoDemo";
import { Alavancas } from "./Decisao";
import { IconeAtencao, IconeOk } from "./Icones";
import { dataPorExtenso } from "./formato";
import { NOME_DA_ACAO, NOME_DO_ESTADO, NOME_DO_PAPEL, resumoDaCadeia } from "./formatoCartorio";
import "./decisao.css";

const curto = (hash: string) => hash.slice(0, 10);

const ADULTERACOES: { como: Adulteracao; rotulo: (n: number) => string }[] = [
  { como: "antedatar", rotulo: (n) => `Voltar a data do registro ${n}` },
  { como: "antedatar-e-refazer-o-hash", rotulo: () => "Voltar a data e refazer o hash" },
  { como: "antedatar-e-refazer-tudo", rotulo: () => "Voltar a data e refazer todos os hashes" },
  { como: "apagar-o-ultimo", rotulo: () => "Apagar o último registro" },
];

export function Auditoria() {
  const demo = useCasoDemo();
  const [hashes, setHashes] = useState(false);
  if (!demo) {
    return (
      <section className="caso-vazio" aria-labelledby="auditoria-titulo">
        <h2 id="auditoria-titulo" className="caso__frase">
          Nada registrado ainda.
        </h2>
        <p className="caso__apoio">Os registros começam quando o inventário é aberto, na aba Cartório.</p>
      </section>
    );
  }
  const { cadeia, ancora, caso, eventos } = demo;
  const naCadeia = verificar(cadeia, sha256, ancora);
  // Com a cadeia íntegra, os eventos guardados (com valores e motivos) ainda precisam bater com ela.
  const v = naCadeia.ok ? ((c) => (c.ok ? naCadeia : c))(conferirEventos(cadeia, caso, eventos, sha256, SEGREDO)) : naCadeia;
  const quebra = v.ok ? null : v.n;
  const alvo = Math.min(5, cadeia.length - 1);

  return (
    <div className="auditoria">
      <section className="caso__topo" aria-labelledby="auditoria-titulo">
        <div>
          <p className="caso__estado">Auditoria do inventário, conferida agora</p>
          <h2 id="auditoria-titulo" className={`caso__frase${v.ok ? "" : " auditoria__quebrada"}`}>
            {resumoDaCadeia(v)}
          </h2>
          <p className="caso__apoio">Cada registro guarda quem agiu, por pseudônimo, o que fez e quando. Nome e documento ficam fora.</p>
          <Alavancas
            rotulo="Testar adulteração"
            principal={
              v.ok ? (
                ADULTERACOES.map((a, i) => (
                  <button key={a.como} type="button" className={`alavanca${i === 0 ? " alavanca--forte" : ""}`} onClick={() => adulterarRegistro(alvo, a.como)}>
                    {a.rotulo(alvo)}
                  </button>
                ))
              ) : (
                <button type="button" className="alavanca alavanca--forte" onClick={restaurarCadeia}>
                  Restaurar a cópia íntegra
                </button>
              )
            }
          />
        </div>
      </section>

      <section className="caso__secao" aria-labelledby="auditoria-cadeia">
        <div className="secao__topo">
          <h2 id="auditoria-cadeia">Registros</h2>
          <p className="secao__nota">
            {cadeia.length === 1 ? "1 registro." : `${cadeia.length} registros. Mudar um quebra os seguintes.`}{" "}
            {hashes && "Cada um leva o hash SHA-256 do anterior. "}
            <button type="button" className="auditoria__hashes" aria-pressed={hashes} onClick={() => setHashes(!hashes)}>
              {hashes ? "Esconder os hashes" : "Mostrar os hashes"}
            </button>
          </p>
        </div>
        <div className="rolavel">
          <table className={`tabela cadeia${hashes ? "" : " cadeia--sem-hash"}`}>
            <caption className="so-leitor">Registros da trilha de auditoria, do primeiro ao último</caption>
            <thead>
              <tr>
                <th scope="col">Nº</th>
                <th scope="col">Data</th>
                <th scope="col">Ação</th>
                <th scope="col">Quem</th>
                <th scope="col">Etapa</th>
                <th scope="col">Regra</th>
                {hashes && (
                  <th scope="col" className="num">
                    Hashes
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {cadeia.map((r) => (
                <Linha key={r.n} r={r} hashes={hashes} situacao={quebra === null || r.n < quebra ? "ok" : r.n === quebra ? "quebra" : "depois"} />
              ))}
            </tbody>
          </table>
        </div>
        {!v.ok && (
          <p className="saida__prova saida__prova--difere">
            <IconeAtencao />
            {v.motivo} Não dá para confiar nos registros seguintes.
          </p>
        )}
        {v.ok && cadeia.length > 0 && (
          <p className="saida__prova">
            <IconeOk />
            O último registro bate com o ponto de controle guardado fora do sistema.
          </p>
        )}
        <details className="recolhido laudo">
          <summary>Como a conferência funciona</summary>
          <p>
            Cada registro guarda o hash do anterior. Mudar um registro quebra a corrente dali em diante. O ponto de controle guarda
            quantos registros existem e o hash do último{v.ok && cadeia.length > 0 ? ` (${curto(v.ultimo)})` : ""}. Ele fica fora
            da trilha e só avança com registro legítimo. Sem ele, quem apagasse o fim ou refizesse todos os hashes passaria na
            conferência.
          </p>
          <p>Na demonstração, ele fica no navegador. O pseudônimo leva um segredo do cartório, que não vai para o registro.</p>
        </details>
      </section>
    </div>
  );
}

const nomeDaEtapa = (e: Registro["para"]) => NOME_DO_ESTADO[e];

function Linha({ r, situacao, hashes }: { r: Registro; situacao: "ok" | "quebra" | "depois"; hashes: boolean }) {
  const papel = NOME_DO_PAPEL[r.papel];
  return (
    <tr className={`cadeia__registro cadeia__registro--${situacao}`} aria-current={situacao === "quebra" ? "true" : undefined}>
      <th scope="row" className="cadeia__n">
        <span className="cadeia__marco" aria-hidden="true" />
        <span className="num">{r.n}</span>
        {situacao === "quebra" && <span className="so-leitor"> (a cadeia quebra aqui)</span>}
        {situacao === "depois" && <span className="so-leitor"> (não confiável)</span>}
      </th>
      <td className="num cadeia__data">{dataPorExtenso(r.instante)}</td>
      <td>{NOME_DA_ACAO[r.acao]}</td>
      <td>
        {papel}
        {r.ator !== "sistema" && <span className="saida__motivo">{r.ator}</span>}
      </td>
      <td>
        {nomeDaEtapa(r.para)}
        {r.de !== null && r.de !== r.para && <span className="saida__motivo">antes, {nomeDaEtapa(r.de).toLowerCase()}</span>}
      </td>
      <td className="cadeia__regras">{r.regras.map((x) => x.replace("@", " v")).join(", ")}</td>
      {hashes && (
        <td className="num cadeia__hash">
          <span className="cadeia__anterior">{curto(r.hashAnterior)}</span>
          <span>{curto(r.hash)}</span>
        </td>
      )}
    </tr>
  );
}
