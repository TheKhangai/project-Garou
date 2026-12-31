// Operator only: whoever may write to the D1 database may create users, so there is no public endpoint to guard.
//   node create-user.mjs --remote                 new user, prints the app token once
//   node create-user.mjs --remote --user <id>     lost token: a new one for the same user, the old app token stops working
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

const args = process.argv.slice(2), at = args.indexOf('--user'), old = at >= 0 ? args.splice(at, 2)[1] : null;
if (args.includes('--local') === args.includes('--remote')) throw new Error('Give either --local or --remote.');
if (at >= 0 && !/^[0-9a-f-]{36}$/.test(old)) throw new Error('--user needs a user id.');
const user = old || randomUUID(), token = randomBytes(32).toString('base64url'), hash = createHash('sha256').update(token).digest('hex'), now = Date.now();
const sql = (old ? `DELETE FROM tokens WHERE user_id = '${user}' AND scope = 'app'; ` : `INSERT INTO users (id, created) VALUES ('${user}', ${now}); `)
  + `INSERT INTO tokens (hash, user_id, scope, created) VALUES ('${hash}', '${user}', 'app', ${now});`;
execFileSync('npx', ['--yes', 'wrangler', 'd1', 'execute', 'garou', ...args, '--yes', '--command', sql], { cwd: import.meta.dirname, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
console.log(`user:  ${user}\ntoken: ${token}`);
