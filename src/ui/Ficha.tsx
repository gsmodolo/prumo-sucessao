// A ficha da família: pessoas e vínculos, bens com o país de cada um e o plano vigente.
import type { Familia, Plano } from "../dominio";
import { iniciais, idadeEm, nomeNaFamilia, reais, vinculoPorExtenso } from "./formato";

export function Ficha({ familia, plano, data }: { familia: Familia; plano: Plano | null; data: string }) {
  const nomeDe = (id: string) => nomeNaFamilia(familia, id);
  const total = familia.bens.reduce((s, b) => s + b.valor, 0);

  return (
    <div className="ficha">
      <h2 id="titulo-ficha">Ficha da família</h2>

      <section aria-labelledby="ficha-pessoas">
        <h3 id="ficha-pessoas">Pessoas</h3>
        <ul className="pessoas">
          <li className="pessoa">
            <span className="avatar avatar--pequeno avatar--titular" aria-hidden="true">
              {iniciais(familia.titular.nome)}
            </span>
            <div>
              <p className="pessoa__nome">{familia.titular.nome}</p>
              <p className="pessoa__vinculo">Titular</p>
              <p className="pessoa__dados">
                {idadeEm(familia.titular.nascimento, data)} anos, mora no país {familia.titular.residencia}
              </p>
            </div>
          </li>
          {familia.pessoas.map((p) => {
            const v = familia.vinculos.find((x) => x.pessoaId === p.id);
            const semEscritura = v?.tipo === "companheiro" && !v.comEscritura;
            return (
              <li key={p.id} className="pessoa">
                <span className="avatar avatar--pequeno" aria-hidden="true">
                  {iniciais(p.nome)}
                </span>
                <div>
                  <p className="pessoa__nome">{p.nome}</p>
                  <p className={semEscritura ? "pessoa__vinculo pessoa__vinculo--atencao" : "pessoa__vinculo"}>{vinculoPorExtenso(v, nomeDe)}</p>
                  <p className="pessoa__dados">
                    {idadeEm(p.nascimento, data)} anos, mora no país {p.residencia}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="ficha-bens">
        <h3 id="ficha-bens">Bens</h3>
        <table className="bens">
          <caption className="so-leitor">Bens do titular, com país e valor</caption>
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
                  {b.beneficiarioDesignado && <span className="bens__nota">Beneficiário designado: {nomeDe(b.beneficiarioDesignado)}</span>}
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

      <section aria-labelledby="ficha-plano">
        <h3 id="ficha-plano">{plano ? `Plano vigente, versão ${plano.versao}` : "Plano"}</h3>
        {!plano ? (
          <p className="vazio">A família ainda não tem plano. O ensaio usa a partilha padrão do país {familia.titular.residencia}.</p>
        ) : (
          <>
            <p className="plano__nota">Percentuais sobre os bens sem beneficiário designado.</p>
            <ul className="partes">
              {plano.beneficiarios.map((b) => (
                <li key={b.pessoaId}>
                  <span className="partes__nome">{nomeDe(b.pessoaId)}</span>
                  <span className="partes__barra" aria-hidden="true">
                    <span style={{ width: `${b.percentual}%` }} />
                  </span>
                  <span className="num">{b.percentual}%</span>
                </li>
              ))}
            </ul>

            <h4>Tutores dos menores, em ordem</h4>
            {plano.tutores.length === 0 ? (
              <p className="vazio">Nenhum tutor indicado.</p>
            ) : (
              <ol className="tutores">
                {plano.tutores.map((t, i) => (
                  <li key={t}>
                    {nomeDe(t)} <span className="tutores__papel">{i === 0 ? "assume primeiro" : "reserva"}</span>
                  </li>
                ))}
              </ol>
            )}
            {plano.tutores.length === 1 && <p className="vazio">Sem tutor reserva.</p>}

            <h4>Representantes no exterior</h4>
            {plano.representantes.length === 0 ? (
              <p className="vazio">Nenhum representante constituído.</p>
            ) : (
              <ul>
                {plano.representantes.map((r) => (
                  <li key={`${r.herdeiroId}-${r.pais}`}>
                    {r.nome}, por {nomeDe(r.herdeiroId)} no país {r.pais}
                  </li>
                ))}
              </ul>
            )}

            <h4>Instruções</h4>
            <ul className="instrucoes">
              {plano.instrucoes.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
