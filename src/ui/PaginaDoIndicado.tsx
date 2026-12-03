// Página de entrada do herdeiro, aberta pelo link do aviso: sem conta, sem download, sem senha.
// O que a pessoa recebe vem do mesmo `ensaiar` que o assessor usa; o andamento vem do caso do motor.
import { familiaRivera } from "../dados";
import type { Regra } from "../dominio";
import { executar, nomeNoCaso, useCasoDemo } from "./casoDemo";
import { ensaioDoCaso, instrucoesDoCaso } from "./ensaioDoCaso";
import { Trilho } from "./Cartorio";
import { andamentoParaOHerdeiro, faltaParaOHerdeiro, NOME_DO_CANAL, quandoParaOHerdeiro } from "./formatoCartorio";
import { dataPorExtenso, faixaDeReais, reais } from "./formato";
import lina from "./imagens/lina-ola.png";
import { Barra } from "./Barra";

export function PaginaDoIndicado({ herdeiroId, regras }: { herdeiroId: string; regras: readonly Regra[] }) {
  const demo = useCasoDemo();
  const caso = demo?.caso;
  const aviso = caso?.avisos.find((a) => a.herdeiroId === herdeiroId);
  const titular = familiaRivera.titular.nome;

  return (
    <>
      <header className="mastro">
        <Barra papel="herdeiro" herdeiroId={herdeiroId} />
      </header>

      <main className="pagina indicado">
        {!demo || !caso || !aviso ? (
          <section className="indicado__vazio">
            <h1 className="caso__frase">Não há aviso para esta pessoa.</h1>
            <p className="caso__apoio">
              {demo ? "Esta pessoa não recebeu aviso deste inventário." : `O inventário de ${titular} ainda não foi aberto.`}
            </p>
            <a className="link-texto" href="#cartorio">
              Entrar como Renata, a assessora
            </a>
          </section>
        ) : !caso.identificados.includes(herdeiroId) ? (
          <SoOAviso herdeiroId={herdeiroId} titular={titular} encerrado={caso.estado === "revogado" || caso.estado === "negado"} />
        ) : (
          <Conteudo herdeiroId={herdeiroId} titular={titular} regras={regras} />
        )}
      </main>

      <footer className="rodape">
        <p>Esta página nunca pede senha nem dados bancários. Pessoas, países e regras são fictícios.</p>
      </footer>
    </>
  );
}

/** Antes de provar quem é, a pessoa vê só o aviso: nada de valor, prazo, andamento ou contestação (invariante 17). */
function SoOAviso({ herdeiroId, titular, encerrado }: { herdeiroId: string; titular: string; encerrado: boolean }) {
  const nome = nomeNoCaso(herdeiroId);
  return (
    <section className="indicado__abertura" aria-labelledby="indicado-titulo">
      <img className="indicado__lina" src={lina} alt="A Lina, mascote da Glina, acenando" width={110} height={137} />
      <div>
        <h1 id="indicado-titulo" className="indicado__titulo">
          {nome}, este aviso é para você.
        </h1>
        {encerrado ? (
          <p className="caso__apoio">Este inventário foi encerrado.</p>
        ) : (
          <>
            <p className="caso__apoio">
              O cartório recebeu a notícia do falecimento de {titular}. Você pode estar entre os herdeiros.
            </p>
            <p className="indicado__lina-fala">
              <b>Lina:</b> você não precisa decidir nada agora. Antes de mostrar qualquer valor, precisamos saber que é você.
            </p>
            <div className="alavancas" role="group" aria-label="Simular">
              <span className="alavancas__rotulo" aria-hidden="true">
                Simular
              </span>
              <button type="button" className="alavanca alavanca--forte" onClick={() => executar({ tipo: "identificar", por: herdeiroId, data: "" })}>
                {nome} prova quem é
              </button>
            </div>
            <p className="secao__nota">Documento e biometria são simulados.</p>
          </>
        )}
      </div>
    </section>
  );
}

function Conteudo({ herdeiroId, titular, regras }: { herdeiroId: string; titular: string; regras: readonly Regra[] }) {
  const { caso, eventos, dia } = useCasoDemo()!;
  const aviso = caso.avisos.find((a) => a.herdeiroId === herdeiroId)!;
  const nome = nomeNoCaso(herdeiroId);
  const genero = familiaRivera.pessoas.find((p) => p.id === herdeiroId)?.genero;
  const r = ensaioDoCaso(caso, regras)?.recebimentos.find((x) => x.herdeiroId === herdeiroId);
  const prazo = caso.prazoContestacaoAte;
  const minhas = caso.contestacoes.filter((c) => c.pessoaId === herdeiroId);
  // Depois de pago, o prazo da simulação não pode parecer o desta página: é o de um inventário de verdade.
  const pago = caso.estado === "executado";
  const falta = r && faltaParaOHerdeiro(r, pago);
  const instrucoes = instrucoesDoCaso(caso, regras);
  const primeiro = titular.split(" ")[0];

  return (
    <>
      <section className="indicado__abertura" aria-labelledby="indicado-titulo">
        <img className="indicado__lina" src={lina} alt="A Lina, mascote da Glina, acenando" width={110} height={137} />
        <div>
          <h1 id="indicado-titulo" className="indicado__titulo">
            {nome}, {genero === "masculino" ? "você é herdeiro" : genero === "feminino" ? "você é herdeira" : "você está entre os herdeiros"} de {titular}.
          </h1>
          <p className="caso__apoio">
            A assessoria enviou este aviso em {dataPorExtenso(aviso.data)}
            {aviso.canal === "assessor" ? "" : `, ${NOME_DO_CANAL[aviso.canal]}`}. Você não precisa de conta nem de senha.
          </p>
          <p className="indicado__lina-fala">
            <b>Lina:</b> eu explico cada passo. Quem confere os documentos e decide é o cartório.
          </p>
        </div>
      </section>

      {r && (
        <section className="caso__secao" aria-labelledby="indicado-recebe">
          <div className="secao__topo">
            <h2 id="indicado-recebe">O que você recebe</h2>
            <p className="secao__nota">Pelo plano versão {caso.planoVersao}, que não muda durante o inventário</p>
          </div>
          <dl className="indicado__numeros">
            <div>
              <dt>Valor</dt>
              <dd className="num">{reais(r.valor)}</dd>
            </div>
            <div>
              <dt>{quandoParaOHerdeiro(r, pago).rotulo}</dt>
              <dd className="num">{quandoParaOHerdeiro(r, pago).valor}</dd>
            </div>
            <div>
              <dt>Custo estimado</dt>
              <dd className="num">{faixaDeReais(r.custo)}</dd>
            </div>
          </dl>
          {falta && <p className="falta">{falta}</p>}
        </section>
      )}

      {instrucoes.length > 0 && (
        <section className="caso__secao" aria-labelledby="indicado-escrito">
          <div className="secao__topo">
            <h2 id="indicado-escrito">O que {primeiro} deixou escrito</h2>
          </div>
          <ul className="indicado__escrito">
            {instrucoes.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="caso__secao" aria-labelledby="indicado-andamento">
        <div className="secao__topo">
          <h2 id="indicado-andamento">Andamento</h2>
        </div>
        <p className="caso__texto">{andamentoParaOHerdeiro(caso, herdeiroId, nomeNoCaso, dia)}</p>
        <Trilho caso={caso} eventos={eventos} />
      </section>

      <section className="caso__secao" aria-labelledby="indicado-errado">
        <div className="secao__topo">
          <h2 id="indicado-errado">Se você discordar</h2>
        </div>
        {caso.estado === "em-contestacao" && prazo ? (
          minhas.length === 0 ? (
            <>
              <p className="caso__texto">
                Você pode contestar até {dataPorExtenso(prazo)}. O inventário fica parado até o analista decidir.
              </p>
              <div className="alavancas" role="group" aria-label="Simular">
                <span className="alavancas__rotulo" aria-hidden="true">
                  Simular
                </span>
                <button
                  type="button"
                  className="alavanca"
                  onClick={() => executar({ tipo: "contestar", motivo: "Quero conferir a certidão de óbito", por: herdeiroId, data: "" })}
                >
                  {nome} contesta
                </button>
              </div>
            </>
          ) : (
            <p className="caso__texto">A sua contestação está com o analista.</p>
          )
        ) : (
          <p className="caso__texto">
            {["revogado", "em-decisao", "executado", "negado"].includes(caso.estado)
              ? "O prazo para contestar já acabou."
              : `Depois da verificação, você terá ${caso.prazoContestacaoDias} dias para contestar.`}
          </p>
        )}
      </section>
    </>
  );
}
