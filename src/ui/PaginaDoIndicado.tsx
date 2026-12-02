// Página de entrada do herdeiro, aberta pelo link do aviso: sem conta, sem download, sem senha.
// O que a pessoa recebe vem do mesmo `ensaiar` que o assessor usa; o andamento vem do caso do motor.
import { carregarHistorico } from "../adaptadores/historico";
import { carregarSinais } from "../adaptadores/sinais";
import { dataPlanoRiveraV1, familiaRivera, familiaRiveraCadastrada, planoRiveraV1 } from "../dados";
import { EnsaioImpossivel, aplicarEventos, ensaiar, type Recebimento, type Regra } from "../dominio";
import { executar, nomeNoCaso, useCasoDemo } from "./casoDemo";
import { Trilho } from "./Cartorio";
import { dataLonga, NOME_DO_CANAL, resumoDoCaso } from "./formatoCartorio";
import { faixaDeMeses, faixaDeReais, reais } from "./formato";
import lina from "./imagens/lina-ola.png";
import { Marca } from "./Marca";

/** O que o herdeiro recebe pela versão do plano travada no caso (a mesma conta do ensaio do assessor). */
function recebimentoDe(herdeiroId: string, planoVersao: number | null, regras: readonly Regra[], data: string): Recebimento | undefined {
  // A mesma família que o assessor vê: o cadastro mais os eventos de vida confirmados.
  const familia = aplicarEventos(familiaRiveraCadastrada, carregarSinais().eventos);
  const versao = carregarHistorico(familia, planoRiveraV1, dataPlanoRiveraV1).find((v) => v.plano.versao === planoVersao);
  if (!versao) return undefined;
  try {
    return ensaiar(versao.familia, versao.plano, regras, data).recebimentos.find((r) => r.herdeiroId === herdeiroId);
  } catch (erro) {
    if (erro instanceof EnsaioImpossivel) return undefined;
    throw erro;
  }
}

export function PaginaDoIndicado({ herdeiroId, regras }: { herdeiroId: string; regras: readonly Regra[] }) {
  const demo = useCasoDemo();
  const caso = demo?.caso;
  const aviso = caso?.avisos.find((a) => a.herdeiroId === herdeiroId);
  const titular = familiaRivera.titular.nome;

  return (
    <>
      <header className="mastro mastro--fino">
        <div className="mastro__dentro">
          <div className="mastro__barra">
            <Marca />
            <p className="ficticio">Demonstração, dados FICTÍCIOS</p>
          </div>
        </div>
      </header>

      <main className="pagina indicado">
        {!demo || !caso || !aviso ? (
          <section className="indicado__vazio">
            <h1 className="caso__frase">Não há aviso para esta pessoa.</h1>
            <p className="caso__apoio">
              {demo
                ? "Esta pessoa não está entre os herdeiros avisados neste caso."
                : "O caso sucessório da família Rivera ainda não foi aberto. Na demonstração, ele se abre na aba Cartório da ficha da família, e o aviso chega aqui."}
            </p>
            <a className="link-texto" href="#cartorio">
              Abrir o caso na aba Cartório
            </a>
          </section>
        ) : (
          <Conteudo herdeiroId={herdeiroId} titular={titular} regras={regras} />
        )}
      </main>

      <footer className="rodape">
        <p>
          Nada nesta página pede senha, pagamento ou dados bancários. Pessoas, países e regras são inventados. O Prumo explica as
          regras; quem decide o caso é o cartório. Hacklab Glina 2026.
        </p>
      </footer>
    </>
  );
}

function Conteudo({ herdeiroId, titular, regras }: { herdeiroId: string; titular: string; regras: readonly Regra[] }) {
  const { caso, eventos, dia } = useCasoDemo()!;
  const aviso = caso.avisos.find((a) => a.herdeiroId === herdeiroId)!;
  const nome = nomeNoCaso(herdeiroId);
  const r = recebimentoDe(herdeiroId, caso.planoVersao, regras, caso.abertoEm);
  const prazo = caso.prazoContestacaoAte;
  const minhas = caso.contestacoes.filter((c) => c.pessoaId === herdeiroId);

  return (
    <>
      <section className="indicado__abertura" aria-labelledby="indicado-titulo">
        <img className="indicado__lina" src={lina} alt="A Lina, mascote da Glina, acenando" width={110} height={137} />
        <div>
          <h1 id="indicado-titulo" className="indicado__titulo">
            {nome}, o seu nome está entre os herdeiros de {titular}.
          </h1>
          <p className="caso__apoio">
            Este aviso chegou {NOME_DO_CANAL[aviso.canal]} em {dataLonga(aviso.data)}. Você não precisa criar conta nem baixar nada:
            esta página mostra o que acontece agora e o que depende de você.
          </p>
          <p className="indicado__lina-fala">
            <b>Lina:</b> eu explico cada passo. Quem confere os documentos e decide o caso é o cartório, pela regra {caso.regra.id}.
          </p>
        </div>
      </section>

      {r && (
        <section className="caso__secao" aria-labelledby="indicado-recebe">
          <div className="secao__topo">
            <h2 id="indicado-recebe">O que o plano reserva para você</h2>
            <p className="secao__nota">Plano versão {caso.planoVersao}, travado durante o caso</p>
          </div>
          <dl className="indicado__numeros">
            <div>
              <dt>Valor</dt>
              <dd className="num">{reais(r.valor)}</dd>
            </div>
            <div>
              <dt>Quando</dt>
              <dd className="num">{faixaDeMeses(r.prazoMeses)}</dd>
            </div>
            <div>
              <dt>Custo estimado</dt>
              <dd className="num">{faixaDeReais(r.custo)}</dd>
            </div>
          </dl>
          {r.documentosFaltando.length > 0 && (
            <p className="falta">
              <b>Depende de você:</b> {r.documentosFaltando.join("; ")}.
            </p>
          )}
        </section>
      )}

      <section className="caso__secao" aria-labelledby="indicado-andamento">
        <div className="secao__topo">
          <h2 id="indicado-andamento">Em que pé está o caso</h2>
        </div>
        <p className="caso__texto">{resumoDoCaso(caso, nomeNoCaso, dia)}</p>
        <Trilho caso={caso} eventos={eventos} />
      </section>

      <section className="caso__secao" aria-labelledby="indicado-errado">
        <div className="secao__topo">
          <h2 id="indicado-errado">Se algo estiver errado</h2>
        </div>
        {caso.estado === "em-contestacao" && prazo ? (
          <>
            <p className="caso__texto">
              Você pode contestar até {dataLonga(prazo)}. Uma contestação suspende o caso até o analista decidir.
            </p>
            {minhas.length === 0 ? (
              <div className="alavancas">
                <button
                  type="button"
                  className="alavanca"
                  onClick={() => executar({ tipo: "contestar", motivo: "Quero conferir a certidão de óbito", por: herdeiroId, data: "" })}
                >
                  Simular: {nome} contesta
                </button>
              </div>
            ) : (
              <p className="caso__texto">A sua contestação foi registrada e está com o analista.</p>
            )}
          </>
        ) : (
          <p className="caso__texto">
            {["revogado", "em-decisao", "executado", "negado"].includes(caso.estado)
              ? "O prazo de contestação já se encerrou."
              : `Quando a verificação terminar, abre um prazo de ${caso.prazoContestacaoDias} dias para qualquer interessado contestar.`}
          </p>
        )}
        <a className="link-texto" href="#cartorio">
          Voltar para a tela do assessor
        </a>
      </section>
    </>
  );
}
