// Ícones de linha de uma só família (traço 1,5 px, cantos redondos). Decorativos: o texto ao lado diz tudo.
const base = {
  width: 16,
  height: 16,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
};

export const IconeAtencao = () => (
  <svg {...base}>
    <path d="M8 1.75 14.5 13.5h-13z" />
    <path d="M8 6v3.5" />
    <path d="M8 11.75v.01" />
  </svg>
);

export const IconeRisco = () => (
  <svg {...base}>
    <circle cx="8" cy="8" r="6.25" />
    <path d="M8 4.75v3.5" />
    <path d="M8 11v.01" />
  </svg>
);

export const IconeOk = () => (
  <svg {...base}>
    <circle cx="8" cy="8" r="6.25" />
    <path d="m5.25 8.25 1.9 1.9 3.6-3.9" />
  </svg>
);


// A seta de abrir e fechar (gira 90° quando abre). Nunca em fim de link.
export const IconeSeta = () => (
  <svg {...base}>
    <path d="m6 3.75 4.25 4.25L6 12.25" />
  </svg>
);

// "Pode estar velho": o tempo passou e alguém precisa conferir.
export const IconeRelogio = () => (
  <svg {...base}>
    <circle cx="8" cy="8" r="6.25" />
    <path d="M8 4.5V8l2.25 1.5" />
  </svg>
);

// "Sem plano": o círculo ainda vazio, tracejado. A família está cadastrada, o plano não.
export const IconeSemPlano = () => (
  <svg {...base}>
    <circle cx="8" cy="8" r="6.25" strokeDasharray="2.6 2.3" />
    <path d="M5.5 8h5" />
  </svg>
);
