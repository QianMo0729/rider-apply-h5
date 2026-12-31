import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Path of the Python that runs the mock. Its environment, mock/.venv, is created on first use with Python 3.12. */
export async function python() {
  const en = process.env.REPORT_LANG === 'en';
  const venv = join(root, 'mock/.venv');
  const bin = join(venv, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  const installed = join(venv, 'installed'); // written last, so that a download cut off halfway starts over
  if (!existsSync(installed)) {
    console.log(en ? 'Installing Python dependencies for the mock…' : '第一次运行：安装 mock 的 Python 依赖…');
    const run = async (command, args, problem) => {
      const [code] = await once(spawn(command, args, { cwd: root, stdio: 'inherit' }), 'close').catch(() => [1]); // not found
      if (code !== 0) throw new Error(`${problem}${en ? '. You can run docker compose run --rm tests instead.' : '。不想在本机装，就用 docker compose run --rm tests'}`);
    };
    await run(process.env.PYTHON ?? 'python3.12', ['-m', 'venv', '--clear', venv], en ? 'Python 3.12 was not found. Set PYTHON to its absolute path' : '没找到 Python 3.12。装在别处就在命令前加 PYTHON=它的路径');
    const pip = ['-m', 'pip', 'install', '-q', '--disable-pip-version-check', '--require-hashes', '-r', 'mock/requirements.txt'];
    await run(bin, pip, en ? 'Dependency installation failed. Check the output above or see the mirror instructions in README.en.md' : '依赖没装上，原因见上面。网络断了就再运行一次，网慢就换源，见 README');
    await writeFile(installed, '');
  }
  return bin;
}
