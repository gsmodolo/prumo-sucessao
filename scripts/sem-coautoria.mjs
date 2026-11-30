// Guarda do CI: falha se algum commit novo traz coautoria ("Co-Authored-By")
// ou o rodapé "Generated with". BASE é o commit de antes do push ou a base do PR.
import { execFileSync } from 'node:child_process';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const base = process.env.BASE ?? '';
const semBase = !base || /^0+$/.test(base);
const intervalo = semBase ? ['-1', 'HEAD'] : [`${base}..HEAD`];

const registros = git('log', '--format=%h%x00%B%x1e', ...intervalo)
  .split('\x1e')
  .map((r) => r.trim())
  .filter(Boolean);

const proibido = /^\s*co-authored-by:|^[\t ]*generated with[\t ]+\S/im;
const ruins = registros
  .map((r) => r.split('\x00'))
  .filter(([, corpo]) => proibido.test(corpo ?? ''))
  .map(([hash]) => hash);

if (ruins.length > 0) {
  console.error(`Commits com coautoria (proibido neste projeto): ${ruins.join(', ')}`);
  console.error('Reescreva as mensagens sem "Co-Authored-By" e sem "Generated with".');
  process.exit(1);
}
console.log(`Sem coautoria em ${registros.length} commit(s).`);
