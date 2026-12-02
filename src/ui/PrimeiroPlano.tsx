// O primeiro plano de uma família cadastrada: percentuais, tutores em ordem e instruções. Gravar faz nascer a
// versão 1 (`iniciarHistorico`); quem recusa é o motor (soma 100%, ninguém repetido). Serve ao 3º passo do
// cadastro e à aba Plano de uma família que ainda está sem plano. Mesmos campos da correção do plano.
import { type FormEvent, type ReactNode, useId, useState } from "react";
import type { Familia, Plano } from "../dominio";
import { IconeAtencao, IconeOk } from "./Icones";
import { idadeEm } from "./formato";
import "./versoes.css";

interface Props {
  familia: Familia;
  data: string;
  rotuloGravar: string;
  /** Tenta gravar; devolve os motivos da recusa, ou nada quando a versão 1 nasceu. */
  aoGravar: (plano: Plano) => string[];
  /** Ações a mais ao lado do botão (no cadastro, "Cadastrar sem plano"). */
  outrasAcoes?: ReactNode;
}

const numero = (s: string) => (s.trim() === "" ? 0 : Number(s.replace(",", ".")));

export function PrimeiroPlano({ familia, data, rotuloGravar, aoGravar, outrasAcoes }: Props) {
  const base = useId();
  const [percentuais, setPercentuais] = useState<Record<string, string>>({});
  const [tutor, setTutor] = useState("");
  const [reserva, setReserva] = useState("");
  const [instrucoes, setInstrucoes] = useState("");
  const [motivos, setMotivos] = useState<string[]>([]);

  const soma = familia.pessoas.reduce((s, p) => s + numero(percentuais[p.id] ?? ""), 0);
  const somaCerta = Math.abs(soma - 100) < 1e-6;
  const temMenor = familia.pessoas.some((p) => idadeEm(p.nascimento, data) < 18);
  const adultos = familia.pessoas.filter((p) => idadeEm(p.nascimento, data) >= 18);

  const gravar = (e: FormEvent) => {
    e.preventDefault();
    const plano: Plano = {
      versao: 1,
      beneficiarios: familia.pessoas
        .filter((p) => (percentuais[p.id] ?? "").trim() !== "")
        .map((p) => ({ pessoaId: p.id, percentual: numero(percentuais[p.id]!) })),
      tutores: [tutor, reserva].filter((t) => t !== ""),
      representantes: [],
      instrucoes: instrucoes
        .split("\n")
        .map((t) => t.trim())
        .filter((t) => t !== ""),
    };
    setMotivos(aoGravar(plano));
  };

  return (
    <div className="correcao">
    <form onSubmit={gravar} noValidate>
      <fieldset className="correcao__grupo">
        <legend>Quanto cada um recebe dos bens que não vão direto para alguém</legend>
        <div className="percentuais">
          {familia.pessoas.map((p) => (
            <div key={p.id} className="campo campo--pct">
              <label htmlFor={`${base}-pct-${p.id}`}>{p.nome}</label>
              <span className="campo__unidade">
                <input
                  id={`${base}-pct-${p.id}`}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={percentuais[p.id] ?? ""}
                  onChange={(e) => setPercentuais({ ...percentuais, [p.id]: e.target.value })}
                />
                <span aria-hidden="true">%</span>
              </span>
            </div>
          ))}
        </div>
        <p className={`percentuais__soma${somaCerta ? "" : " percentuais__soma--errada"}`} aria-live="polite">
          {somaCerta ? <IconeOk /> : <IconeAtencao />} Soma: {Number.isFinite(soma) ? soma.toLocaleString("pt-BR") : "inválida"}%
          {!somaCerta && ", e precisa dar 100%"}
        </p>
      </fieldset>

      {temMenor && (
        <fieldset className="correcao__grupo">
          <legend>Tutores de quem é menor de idade, em ordem</legend>
          <div className="cadastro__linha">
            <div className="campo">
              <label htmlFor={`${base}-tutor`}>Tutor</label>
              <select id={`${base}-tutor`} value={tutor} onChange={(e) => setTutor(e.target.value)}>
                <option value="">Nenhum indicado</option>
                {adultos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="campo">
              <label htmlFor={`${base}-reserva`}>Tutor reserva</label>
              <select id={`${base}-reserva`} value={reserva} onChange={(e) => setReserva(e.target.value)}>
                <option value="">Nenhum indicado</option>
                {adultos
                  .filter((p) => p.id !== tutor)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </fieldset>
      )}

      <div className="campo campo--largo">
        <label htmlFor={`${base}-instrucoes`}>Instruções do titular, uma por linha</label>
        <textarea id={`${base}-instrucoes`} rows={3} value={instrucoes} onChange={(e) => setInstrucoes(e.target.value)} />
      </div>

      {motivos.length > 0 && (
        <div className="erro" role="alert">
          <p>
            <b>O plano não foi gravado.</b>
          </p>
          <ul>
            {motivos.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="versoes__acoes">
        <button type="submit" className="botao botao--principal">
          {rotuloGravar}
        </button>
        {outrasAcoes}
      </p>
    </form>
    </div>
  );
}
