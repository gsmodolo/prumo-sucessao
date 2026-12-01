// Trilha de auditoria do caso sucessório (família Rivera, FICTÍCIA). Mostra a cadeia como está gravada e a
// verifica de novo a cada vez que a tela desenha. O fio de prumo liga os registros: onde a cadeia quebra,
// ele fica tijolo e tracejado dali para baixo.
import { sha256 } from "../adaptadores/sha256";
import { type Registro, conferirEventos, verificar } from "../dominio";
import { type Adulteracao, SEGREDO, adulterarRegistro, restaurarCadeia, useCasoDemo } from "./casoDemo";
import { IconeAtencao, IconeOk } from "./Icones";
import { dataPorExtenso } from "./formato";
import { NOME_DA_ACAO, NOME_DO_ESTADO, NOME_DO_PAPEL, resumoDaCadeia } from "./formatoCartorio";
import "./decisao.css";

const curto = (hash: string) => hash.slice(0, 10);
const nomeDoEstado = (e: Registro["de"]) => (e === null ? "" : NOME_DO_ESTADO[e].toLowerCase());

const ADULTERACOES: { como: Adulteracao; rotulo: (n: number) => string }[] = [
  { como: "antedatar", rotulo: (n) => `alguém antedata o registro ${n} no banco` },
  { como: "antedatar-e-refazer-o-hash", rotulo: () => "antedata e refaz o hash dele" },
  { como: "antedatar-e-refazer-tudo", rotulo: () => "antedata e refaz todos os hashes até o fim" },
  { como: "apagar-o-ultimo", rotulo: () => "apaga o último registro" },
];

export function Auditoria() {
  const demo = useCasoDemo();
  if (!demo) {
    return (
      <section className="caso-vazio" aria-labelledby="auditoria-titulo">
        <h2 id="auditoria-titulo" className="caso__frase">
          A trilha de auditoria começa quando um caso sucessório abre.
        </h2>
        <p className="caso__apoio">
          Cada mudança no caso vira um registro que guarda o hash do anterior. Abra o caso na aba Cartório para ver a cadeia crescer.
        </p>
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
          <p className="caso__estado">Trilha de auditoria do caso, verificada agora</p>
          <h2 id="auditoria-titulo" className={`caso__frase${v.ok ? "" : " auditoria__quebrada"}`}>
            {resumoDaCadeia(v)}
          </h2>
          <p className="caso__apoio">
            O registro público guarda o papel e um pseudônimo de quem agiu, a ação, a data, o estado antes e depois e a regra com
            versão. Nome, documento e motivo escrito ficam fora.
          </p>
          <div className="alavancas">
            {ADULTERACOES.map((a) => (
              <button key={a.como} type="button" className="alavanca" onClick={() => adulterarRegistro(alvo, a.como)}>
                Simular: {a.rotulo(alvo)}
              </button>
            ))}
            {!v.ok && (
              <button type="button" className="alavanca alavanca--forte" onClick={restaurarCadeia}>
                Simular: restaurar a cópia íntegra
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="caso__secao" aria-labelledby="auditoria-cadeia">
        <div className="secao__topo">
          <h2 id="auditoria-cadeia">Cadeia de registros</h2>
          <p className="secao__nota">SHA-256, do registro 0 ao {cadeia.length - 1}</p>
        </div>
        <div className="rolavel">
          <table className="tabela cadeia">
            <caption className="so-leitor">Registros da trilha de auditoria, do primeiro ao último</caption>
            <thead>
              <tr>
                <th scope="col">Nº</th>
                <th scope="col">Data</th>
                <th scope="col">Ação</th>
                <th scope="col">Quem</th>
                <th scope="col">Estado</th>
                <th scope="col">Regra</th>
                <th scope="col" className="num">
                  Hashes
                </th>
              </tr>
            </thead>
            <tbody>
              {cadeia.map((r) => (
                <Linha key={r.n} r={r} situacao={quebra === null || r.n < quebra ? "ok" : r.n === quebra ? "quebra" : "depois"} />
              ))}
            </tbody>
          </table>
        </div>
        {!v.ok && (
          <p className="saida__prova saida__prova--difere">
            <IconeAtencao />
            {v.motivo} Os registros seguintes não podem ser confiados até a cópia íntegra voltar.
          </p>
        )}
        {v.ok && cadeia.length > 0 && (
          <p className="saida__prova">
            <IconeOk />
            Último hash: <span className="num">{curto(v.ultimo)}</span>, igual à âncora guardada fora do sistema. Os eventos guardados
            conferem com o hash de conteúdo de cada registro.
          </p>
        )}
        <p className="laudo">
          A âncora (quantos registros e o hash do último) avança a cada registro legítimo e fica fora da trilha: sem ela, quem
          apagasse o fim ou refizesse todos os hashes passaria na conferência. Na demonstração, ela fica no navegador, separada da
          trilha; o pseudônimo leva um segredo do cartório, que não vai para o registro.
        </p>
      </section>
    </div>
  );
}

function Linha({ r, situacao }: { r: Registro; situacao: "ok" | "quebra" | "depois" }) {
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
      <td>{r.de === null || r.de === r.para ? nomeDoEstado(r.para) : `de ${nomeDoEstado(r.de)} para ${nomeDoEstado(r.para)}`}</td>
      <td className="cadeia__regras">{r.regras.map((x) => x.replace("@", " v")).join(", ")}</td>
      <td className="num cadeia__hash">
        <span className="cadeia__anterior">{curto(r.hashAnterior)}</span>
        <span>{curto(r.hash)}</span>
      </td>
    </tr>
  );
}
