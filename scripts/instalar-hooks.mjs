// Liga os hooks versionados em .githooks/ (roda no `npm install`, via "prepare").
// Fora de um clone git (build da Vercel, por exemplo) não faz nada.
import { execFileSync } from 'node:child_process';

try {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
} catch {
  // sem git ou sem repositório: nada a ligar
}
