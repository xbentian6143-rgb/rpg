import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const task = process.argv[2];
if (task !== 'assembleDebug') throw new Error('Only a debug-signed offline preview build is allowed.');
const cwd = fileURLToPath(new URL('../android/', import.meta.url));
const win = process.platform === 'win32';
const result = spawnSync(win ? 'gradlew.bat' : './gradlew', [task, '--no-daemon'], {cwd, stdio:'inherit', shell:win});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
