// A ficha de uma família cadastrada na demo: "E se fosse hoje?", Família e Plano, com o mesmo cabeçalho e as
// mesmas telas da Rivera. Sem plano, a simulação usa a regra do país do titular; o plano nasce na aba Plano
// (versão 1) e depois se corrige como o da Rivera (o histórico só cresce). Mudanças, cartório e auditoria
// seguem só na família da história. Tudo vem do adaptador `familias.ts`, que passa pelo motor ao carregar.
import { useMemo, useState } from "react";
import {
  type FamiliaCadastrada,
  carregarFamilias,
  corrigirPlano,
  criarPlano,
  guardarFamilias,
} from "../adaptadores/familias";
import { hoje } from "../adaptadores/relogio";
import type { Mudanca, Plano, Regra } from "../dominio";
import { type Resultado, tentar } from "./simulacao";
import { CabecalhoDaFamilia } from "./CabecalhoDaFamilia";
import { EnsaioDaFamilia, type Modo } from "./Ensaio";
import { Ficha } from "./Ficha";
import { dataPorExtenso } from "./formato";
import { Marca } from "./Marca";
import { MenuDaConta } from "./MenuDaConta";
import { PrimeiroPlano } from "./PrimeiroPlano";
import { Rodape } from "./Rodape";
import type { Aba } from "./rota";
import { Versoes } from "./Versoes";

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "ensaio", rotulo: "E se fosse hoje?" },
  { id: "familia", rotulo: "Família" },
  { id: "versoes", rotulo: "Plano" },
];

/** Troca uma família cadastrada na lista guardada, mantendo as outras. */
function guardar(regras: readonly Regra[], nova: FamiliaCadastrada) {
  const todas = carregarFamilias(regras);
  guardarFamilias(
    todas.some((c) => c.familia.id === nova.familia.id) ? todas.map((c) => (c.familia.id === nova.familia.id ? nova : c)) : [...todas, nova],
  );
}

export function FichaCadastrada({ familiaId, regras }: { familiaId: string; regras: Regra[] }) {
  const data = useMemo(hoje, []);
  const [cadastrada, setCadastrada] = useState(() => carregarFamilias(regras).find((c) => c.familia.id === familiaId) ?? null);
  const [aba, setAba] = useState<Aba>("ensaio");
  const atual = cadastrada?.historico?.at(-1) ?? null;
  const familia = atual?.familia ?? cadastrada?.familia ?? null;
  const plano = atual?.plano ?? null;
  const [modo, setModo] = useState<Modo>(plano ? "com-plano" : "sem-plano");

  const resultados = useMemo<Record<Modo, Resultado> | null>(() => {
    if (!familia) return null;
    const semPlano = tentar(familia, null, regras, data);
    return { "com-plano": plano ? tentar(familia, plano, regras, data) : { ok: false, motivo: "A família ainda não tem plano." }, "sem-plano": semPlano };
  }, [familia, plano, regras, data]);

  if (!cadastrada || !familia || !resultados) return <FamiliaAusente />;

  const mudar = (c: FamiliaCadastrada) => {
    setCadastrada(c);
    guardar(regras, c);
  };
  const aoCriarPlano = (p: Plano): string[] => {
    const r = criarPlano(cadastrada, p, data);
    if (!r.ok) return r.motivos;
    mudar(r.cadastrada);
    setModo("com-plano");
    return [];
  };
  const aoVersionar = (mudancas: Mudanca[]): string[] => {
    const r = corrigirPlano(cadastrada, mudancas, data);
    if (!r.ok) return r.motivos;
    mudar(r.cadastrada);
    return [];
  };
  const semPlano = resultados["sem-plano"];
  const herdeiros = plano ? plano.beneficiarios.length : semPlano.ok ? semPlano.ensaio.recebimentos.length : null;

  return (
    <>
      <CabecalhoDaFamilia
        familia={familia}
        planoVersao={plano?.versao ?? null}
        herdeiros={herdeiros}
        ultimaMudanca={
          <>
            Cadastro em <time dateTime={cadastrada.cadastradaEm}>{dataPorExtenso(cadastrada.cadastradaEm)}</time>
          </>
        }
        data={data}
        papel="assessor"
        abas={ABAS}
        aba={aba}
        aoTrocarAba={setAba}
      />

      <main className="pagina">
        <section id="painel-ensaio" role="tabpanel" tabIndex={0} aria-labelledby="aba-ensaio" hidden={aba !== "ensaio"}>
          <EnsaioDaFamilia
            resultados={resultados}
            modo={plano ? modo : "sem-plano"}
            aoTrocarModo={setModo}
            familia={familia}
            planoVersao={plano?.versao ?? null}
            regras={regras}
            data={data}
          />
        </section>

        <section id="painel-familia" role="tabpanel" tabIndex={0} aria-labelledby="aba-familia" hidden={aba !== "familia"}>
          <Ficha familia={familia} plano={plano} data={data} />
        </section>

        <section id="painel-versoes" role="tabpanel" tabIndex={0} aria-labelledby="aba-versoes" hidden={aba !== "versoes"}>
          {cadastrada.historico ? (
            <Versoes
              historico={cadastrada.historico}
              regras={regras}
              data={data}
              aoVersionar={aoVersionar}
              aoReiniciar={() => mudar({ ...cadastrada, historico: cadastrada.historico!.slice(0, 1) })}
            />
          ) : (
            <section className="secao-versoes" aria-labelledby="titulo-primeiro-plano">
              <div className="secao__topo">
                <h2 id="titulo-primeiro-plano">Primeiro plano</h2>
                <p className="secao__nota">Sem plano, vale a regra do país {familia.titular.residencia}. Gravar cria a versão 1.</p>
              </div>
              <PrimeiroPlano familia={familia} data={data} rotuloGravar="Gravar a versão 1" aoGravar={aoCriarPlano} />
            </section>
          )}
        </section>
      </main>

      <footer className="rodape">
        <Rodape />
      </footer>
    </>
  );
}

/** O endereço aponta para uma família que não está (apagada pelo reinício, ou link de outro navegador). */
function FamiliaAusente() {
  return (
    <>
      <header className="mastro">
        <div className="mastro__dentro">
          <div className="mastro__barra">
            <Marca />
            <nav className="trilha" aria-label="Você está em">
              <a href="#/carteira">Carteira</a>
            </nav>
            <p className="ficticio">Demonstração, dados FICTÍCIOS</p>
            <MenuDaConta papel="assessor" />
          </div>
          <h1 className="mastro__titulo mastro__titulo--fim">Família não encontrada</h1>
        </div>
      </header>
      <main className="pagina">
        <p className="vazio">Esta família não está na carteira deste navegador. O reinício da demonstração apaga as famílias cadastradas.</p>
        <p className="versoes__acoes">
          <a className="botao botao--link" href="#/carteira">
            Voltar à carteira
          </a>
        </p>
      </main>
    </>
  );
}
