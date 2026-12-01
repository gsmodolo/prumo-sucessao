// A ficha da família: a árvore (pessoas e vínculos), os bens com o país de cada um e o plano vigente.
import type { Familia, Plano } from "../dominio";
import { Arvore } from "./Arvore";
import { IconeRisco } from "./Icones";
import { nomeNaFamilia, reais } from "./formato";

export function Ficha({ familia, plano, data }: { familia: Familia; plano: Plano | null; data: string }) {
  const nomeDe = (id: string) => nomeNaFamilia(familia, id);
  const total = familia.bens.reduce((s, b) => s + b.valor, 0);

  return (
    <div className="ficha">
      <section className="caixa" aria-labelledby="ficha-pessoas">
        <div className="caixa__topo">
          <h2 id="ficha-pessoas">Pessoas</h2>
        </div>
        <Arvore familia={familia} data={data} />
      </section>

      <div className="ficha__lado">
        <section className="caixa" aria-labelledby="ficha-bens">
          <div className="caixa__topo">
            <h2 id="ficha-bens">Bens</h2>
          </div>
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Bem</th>
                <th scope="col">País</th>
                <th scope="col" className="num">
                  Valor
                </th>
              </tr>
            </thead>
            <tbody>
              {familia.bens.map((b) => (
                <tr key={b.id}>
                  <th scope="row">
                    {b.descricao}
                    {b.beneficiarioDesignado && <span className="tabela__nota">Beneficiário designado: {nomeDe(b.beneficiarioDesignado)}</span>}
                  </th>
                  <td>{b.pais}</td>
                  <td className="num">{reais(b.valor)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>
                  Total
                </th>
                <td className="num">{reais(total)}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        <section className="caixa" aria-labelledby="ficha-plano">
          <div className="caixa__topo">
            <h2 id="ficha-plano">Plano</h2>
            {plano && <span className="caixa__nota">Versão {plano.versao}</span>}
          </div>
          {!plano ? (
            <p className="caixa__vazio">Ainda não há plano. O ensaio usa a partilha padrão do país {familia.titular.residencia}.</p>
          ) : (
            <>
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Beneficiário</th>
                    <th scope="col" className="num">
                      Percentual
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {plano.beneficiarios.map((b) => (
                    <tr key={b.pessoaId}>
                      <th scope="row">{nomeDe(b.pessoaId)}</th>
                      <td className="num">
                        <span className="parte">
                          <span className="parte__barra" aria-hidden="true">
                            <span style={{ width: `${b.percentual}%` }} />
                          </span>
                          {b.percentual}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="tabela__rodape">Percentuais sobre os bens sem beneficiário designado.</p>

              <dl className="dados">
                <div>
                  <dt>Tutores, em ordem</dt>
                  <dd>
                    {plano.tutores.length === 0 ? "Nenhum" : plano.tutores.map(nomeDe).join(", depois ")}
                    {plano.tutores.length === 1 && (
                      <span className="situacao situacao--media">
                        <IconeRisco /> Sem reserva
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Representante no exterior</dt>
                  <dd>{plano.representantes.length === 0 ? "Nenhum" : plano.representantes.map((r) => `${r.nome} (país ${r.pais})`).join(", ")}</dd>
                </div>
                {plano.instrucoes.map((t, i) => (
                  <div key={t}>
                    <dt>{i === 0 ? "Instruções do titular" : ""}</dt>
                    <dd className="dados__texto">{t}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
