// Barra licença fora da lista permitida pelo edital (permissivas; copyleft é proibido).
// Uso: npm run licencas  ·  --tabela imprime a tabela das dependências diretas para o README.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PERMITIDAS = /^(MIT|ISC|Apache-2\.0|BSD-2-Clause|BSD-3-Clause|0BSD|BlueOak-1\.0\.0|CC0-1\.0|CC-BY-4\.0)$/;

const pacotes = new Map();
function varrer(dir) {
  if (!existsSync(dir)) return;
  for (const nome of readdirSync(dir)) {
    if (nome.startsWith(".")) continue;
    const caminho = join(dir, nome);
    if (nome.startsWith("@")) { varrer(caminho); continue; }
    const pj = join(caminho, "package.json");
    if (existsSync(pj)) {
      const { name, version, license } = JSON.parse(readFileSync(pj, "utf8"));
      pacotes.set(`${name}@${version}`, typeof license === "string" ? license : "DESCONHECIDA");
    }
    varrer(join(caminho, "node_modules"));
  }
}
varrer("node_modules");

const proibidos = [...pacotes].filter(([, licenca]) => !PERMITIDAS.test(licenca));
if (process.argv.includes("--tabela")) {
  const raiz = JSON.parse(readFileSync("package.json", "utf8"));
  const diretas = { ...raiz.dependencies, ...raiz.devDependencies };
  console.log("| Componente | Versão | Licença |\n|---|---|---|");
  for (const nome of Object.keys(diretas).sort()) {
    const { version, license } = JSON.parse(readFileSync(join("node_modules", nome, "package.json"), "utf8"));
    console.log(`| ${nome} | ${version} | ${license} |`);
  }
}
if (proibidos.length) {
  console.error("Licenças fora da lista permitida:\n" + proibidos.map(([p, l]) => `  ${p}: ${l}`).join("\n"));
  process.exit(1);
}
console.error(`Licenças OK: ${pacotes.size} pacotes, todos permissivos.`);
