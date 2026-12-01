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

export const IconeDocumento = () => (
  <svg {...base}>
    <path d="M4 1.75h5.5L12.25 4.5v9.75H4z" />
    <path d="M9.25 1.75V4.75h3" />
    <path d="M6 8h4M6 10.75h4" />
  </svg>
);

export const IconeSeta = () => (
  <svg {...base}>
    <path d="m6 3.75 4.25 4.25L6 12.25" />
  </svg>
);
