import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Raiz } from "./ui/Raiz";
import "./ui/estilo.css";

const raiz = document.getElementById("raiz");
if (!raiz) throw new Error("Elemento #raiz não encontrado em index.html");

createRoot(raiz).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
);

// O bundle carregou e executou (o React ainda vai montar): apaga a trava do script de recarga do index.html.
try {
  sessionStorage.removeItem("prumo-recarga");
} catch {
  // sem sessionStorage, o script de recarga também não age
}
