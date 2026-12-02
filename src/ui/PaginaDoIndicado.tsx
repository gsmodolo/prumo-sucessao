// Página de entrada do herdeiro, aberta pelo link do aviso: sem conta, sem download, sem senha.
// O que a pessoa recebe vem do mesmo `ensaiar` que o assessor usa; o andamento vem do caso do motor.
import { carregarHistorico } from "../adaptadores/historico";
import { carregarSinais } from "../adaptadores/sinais";
import { dataPlanoRiveraV1, familiaRivera, familiaRiveraCadastrada, planoRiveraV1 } from "../dados";
import { EnsaioImpossivel, aplicarEventos, ensaiar, type Recebimento, type Regra } from "../dominio";
import { executar, nomeNoCaso, useCasoDemo } from "./casoDemo";
import { Trilho } from "./Cartorio";
import { andamentoParaOHerdeiro, faltaParaOHerdeiro, NOME_DO_CANAL, quandoParaOHerdeiro } from "./formatoCartorio";
import { dataPorExtenso, faixaDeReais, reais } from "./formato";
import lina from "./imagens/lina-ola.png";
import { Marca } from "./Marca";
import { MenuDaConta } from "./MenuDaConta";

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
            <MenuDaConta papel="herdeiro" herdeiroId={herdeiroId} />
          </div>
        </div>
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

function Conteudo({ herdeiroId, titular, regras }: { herdeiroId: string; titular: string; regras: readonly Regra[] }) {
  const { caso, eventos, dia } = useCasoDemo()!;
  const aviso = caso.avisos.find((a) => a.herdeiroId === herdeiroId)!;
  const nome = nomeNoCaso(herdeiroId);
  const genero = familiaRivera.pessoas.find((p) => p.id === herdeiroId)?.genero;
  const r = recebimentoDe(herdeiroId, caso.planoVersao, regras, caso.abertoEm);
  const prazo = caso.prazoContestacaoAte;
  const minhas = caso.contestacoes.filter((c) => c.pessoaId === herdeiroId);
  // Depois de pago, o prazo da simulação não pode parecer o desta página: é o de um inventário de verdade.
  const pago = caso.estado === "executado";
  const falta = r && faltaParaOHerdeiro(r, pago);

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
