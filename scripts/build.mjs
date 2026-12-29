import { execFileSync } from 'node:child_process';
import { renameSync, rmSync } from 'node:fs';

const output = 'artifacts/publish';
rmSync(output, { recursive: true, force: true });
execFileSync('dotnet', ['publish', 'src', '-c', 'Release', '-o', output, '-v:q'], { stdio: 'inherit' });
rmSync('artifacts/site', { recursive: true, force: true });
renameSync(`${output}/wwwroot`, 'artifacts/site');
