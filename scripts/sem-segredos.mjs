// Guarda do CI (regra 5 do edital): falha se algum arquivo versionado parece conter uma chave ou um
// segredo, ou se um .env (fora o .env.example) entrou no git. Roda em `npm run check` e no CI.
// Uso: node scripts/sem-segredos.mjs [arquivo ...]  (sem argumentos, confere todo o `git ls-files`).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PADROES = [
  ['chave no formato sk- (DeepSeek, OpenAI)', /\bsk-[A-Za-z0-9_-]{20,}/],
  ['chave da Anthropic', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['token do GitHub', /\b(ghp|gho|ghs|ghu|ghr)_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{30,}/],
  ['token da Vercel', /\bvercel_[A-Za-z0-9]{20,}/i],
  ['chave da AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['chave do Google', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['token do Slack', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['chave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['atribuição de segredo', /\b[A-Z0-9_]*(API_KEY|SECRET|TOKEN|PASSWORD|SENHA|CHAVE)[A-Z0-9_]*\s*[:=]\s*["']?[A-Za-z0-9_\-+/]{24,}/],
];

const arquivos = process.argv.length > 2
  ? process.argv.slice(2)
  : execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);

const achados = [];
for (const arquivo of arquivos) {
  if (/(^|\/)\.env(\..+)?$/.test(arquivo) && !arquivo.endsWith('.env.example')) {
    achados.push(`${arquivo}: arquivo .env versionado`);
    continue;
  }
  if (/\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|pdf|zip)$/i.test(arquivo) || arquivo.endsWith('package-lock.json')) continue;
  let texto;
  try {
    texto = readFileSync(arquivo, 'utf8');
  } catch {
    continue; // apagado na árvore de trabalho
  }
  texto.split('\n').forEach((linha, i) => {
    for (const [nome, re] of PADROES) if (re.test(linha)) achados.push(`${arquivo}:${i + 1}: ${nome}`);
  });
}

if (achados.length > 0) {
  console.error('Possíveis segredos em arquivos versionados (o valor não é mostrado):');
  for (const a of achados) console.error(`  ${a}`);
  console.error('Tire o segredo do arquivo e guarde-o só em variável de ambiente (.env local ou Vercel).');
  process.exit(1);
}
console.log(`Sem segredos em ${arquivos.length} arquivo(s) versionado(s).`);
