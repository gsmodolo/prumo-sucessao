// A ficha da família: a árvore (pessoas e vínculos), os bens com o país de cada um e o plano vigente.
import type { Familia, Plano } from "../dominio";
import { Arvore } from "./Arvore";
import { IconeRisco } from "./Icones";
import { nomeNaFamilia, reais } from "./formato";

export function Ficha({ familia, plano, data }: { familia: Familia; plano: Plano | null; data: string }) {
  const nomeDe = (id: string) => nomeNaFamilia(familia, id);
  const primeiro = (id: string) => nomeDe(id).split(" ")[0];
  const total = familia.bens.reduce((s, b) => s + b.valor, 0);
  const maior = Math.max(...familia.bens.map((b) => b.valor));

  return (
    <div className="ficha">
      <section className="ficha__pessoas" aria-labelledby="ficha-pessoas">
        <h3 id="ficha-pessoas">Pessoas</h3>
        <Arvore familia={familia} data={data} />
      </section>

      <div className="ficha__lado">
        <section aria-labelledby="ficha-bens">
          <h3 id="ficha-bens">
            Bens <span className="h3__total">{reais(total)}</span>
          </h3>
          <ul className="bens">
            {familia.bens.map((b) => (
              <li key={b.id}>
                <span className="bens__nome">
                  {b.descricao}
                  <span className="pais-selo" title={`País ${b.pais}`}>
                    <span className="so-leitor">país </span>
                    {b.pais}
                  </span>
                </span>
                <span className="bens__valor num">{reais(b.valor)}</span>
                <span className="bens__barra" aria-hidden="true">
                  <span style={{ width: `${(b.valor / maior) * 100}%` }} />
                </span>
                {b.beneficiarioDesignado && <span className="bens__nota">Vai direto para {primeiro(b.beneficiarioDesignado)}, fora do inventário</span>}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ficha-plano">
          <h3 id="ficha-plano">{plano ? `Plano, versão ${plano.versao}` : "Plano"}</h3>
          {!plano ? (
            <p className="vazio">Ainda não há plano. O ensaio usa a partilha padrão do país {familia.titular.residencia}.</p>
          ) : (
            <>
              <ul className="partes" aria-label="Percentuais do plano sobre os bens sem beneficiário designado">
                {plano.beneficiarios.map((b) => (
                  <li key={b.pessoaId}>
                    <span className="partes__nome">{primeiro(b.pessoaId)}</span>
                    <span className="partes__barra" aria-hidden="true">
                      <span style={{ width: `${b.percentual}%` }} />
                    </span>
                    <span className="num">{b.percentual}%</span>
                  </li>
                ))}
              </ul>

              <dl className="plano">
                <div>
                  <dt>Tutor</dt>
                  <dd>
                    {plano.tutores.length === 0 ? "nenhum" : plano.tutores.map(primeiro).join(", depois ")}
                    {plano.tutores.length === 1 && (
                      <span className="etiqueta etiqueta--media">
                        <IconeRisco /> sem reserva
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Representante no exterior</dt>
                  <dd>{plano.representantes.length === 0 ? "nenhum" : plano.representantes.map((r) => `${r.nome} (país ${r.pais})`).join(", ")}</dd>
                </div>
              </dl>

              {plano.instrucoes.length > 0 && (
                <details className="instrucoes">
                  <summary>
                    {plano.instrucoes.length} {plano.instrucoes.length === 1 ? "instrução" : "instruções"} do titular
                  </summary>
                  <ul>
                    {plano.instrucoes.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
