// Limite da rota da LLM: requisições por IP (janela de um minuto), por dia (todos os IPs) e custo em
// dólar por dia. O custo é reservado pelo pior caso antes da chamada e acertado pelo uso real depois,
// então nem chamadas simultâneas passam do orçamento. O relógio entra por parâmetro (testável).
//
// O estado fica na memória da instância da função. Na Vercel, instâncias paralelas não o dividem; por
// isso o teto final é o saldo pré-pago da conta da LLM, sem recarga automática (ver docs/arquitetura.md).

const MINUTO_MS = 60_000;
const DIA_MS = 24 * 60 * MINUTO_MS;

export interface ConfigDoLimite {
  porIpPorMinuto: number;
  porDia: number;
  orcamentoDiarioUsd: number;
}

export type Reserva =
  | { ok: true; /** Troca a reserva pelo custo real (0 se a chamada falhou). */ acertar: (custoRealUsd: number) => void }
  | { ok: false; motivo: "ip" | "dia" | "custo"; tenteEmS: number };

export interface Limite {
  reservar(ip: string, custoMaximoUsd: number, agoraMs: number): Reserva;
  gastoHoje(agoraMs: number): number;
}

export function criarLimite({ porIpPorMinuto, porDia, orcamentoDiarioUsd }: ConfigDoLimite): Limite {
  const porIp = new Map<string, number[]>();
  let dia = -1;
  let pedidosHoje = 0;
  let gasto = 0;

  const virarODia = (agoraMs: number) => {
    const hoje = Math.floor(agoraMs / DIA_MS);
    if (hoje !== dia) {
      dia = hoje;
      pedidosHoje = 0;
      gasto = 0;
      porIp.clear();
    }
  };
  const ateAmanha = (agoraMs: number) => Math.ceil(((dia + 1) * DIA_MS - agoraMs) / 1000);

  return {
    reservar(ip, custoMaximoUsd, agoraMs) {
      virarODia(agoraMs);
      const recentes = (porIp.get(ip) ?? []).filter((t) => agoraMs - t < MINUTO_MS);
      if (recentes.length >= porIpPorMinuto) {
        return { ok: false, motivo: "ip", tenteEmS: Math.max(1, Math.ceil((recentes[0]! + MINUTO_MS - agoraMs) / 1000)) };
      }
      if (pedidosHoje >= porDia) return { ok: false, motivo: "dia", tenteEmS: ateAmanha(agoraMs) };
      if (gasto + custoMaximoUsd > orcamentoDiarioUsd) return { ok: false, motivo: "custo", tenteEmS: ateAmanha(agoraMs) };

      // Só quem passou ocupa memória: recusas não acumulam IPs no mapa.
      porIp.set(ip, [...recentes, agoraMs]);
      pedidosHoje++;
      gasto += custoMaximoUsd;
      const diaDaReserva = dia;
      let acertada = false;
      return {
        ok: true,
        acertar(custoRealUsd) {
          if (acertada || diaDaReserva !== dia) return;
          acertada = true;
          gasto += Math.max(0, custoRealUsd) - custoMaximoUsd;
        },
      };
    },
    gastoHoje(agoraMs) {
      virarODia(agoraMs);
      return gasto;
    },
  };
}
