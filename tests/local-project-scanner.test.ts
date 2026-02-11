import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { LocalProjectScanner } from '../src/engines/local-project-scanner';

const tempDirs: string[] = [];

async function createTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'faf-scan-'));
  tempDirs.push(dir);
  return dir;
}

async function writeFile(filePath: string, content: string = 'x'): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, 'utf-8');
}

async function cleanupTempDir(dir: string): Promise<void> {
  await fs.rm(dir, { recursive: true, force: true });
}

describe('LocalProjectScanner', () => {
  afterEach(async () => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        await cleanupTempDir(dir);
      }
    }
  });

  describe('walkDirectory', () => {
    it('should skip symlinks', async () => {
      const tmpDir = await createTempDir();
      try {
        const realDir = path.join(tmpDir, 'src');
        await writeFile(path.join(realDir, 'index.ts'), 'const x = 1;');
        await fs.symlink(realDir, path.join(tmpDir, 'src-link'));

        const scanner = new LocalProjectScanner(tmpDir);
        const result = await scanner.scan();

        expect(result.totalFiles).toBe(1);
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });

    it('should respect MAX_FILES limit', async () => {
      const tmpDir = await createTempDir();
      try {
        await writeFile(path.join(tmpDir, 'a.js'), 'console.log(1);');

        const scanner = new LocalProjectScanner(tmpDir) as any;
        const callback = jest.fn();
        await scanner.walkDirectory(tmpDir, callback, 0, { count: 50000 });

        expect(callback).not.toHaveBeenCalled();
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });

    it('should respect MAX_DEPTH limit', async () => {
      const tmpDir = await createTempDir();
      try {
        let current = tmpDir;
        for (let i = 0; i < 21; i++) {
          current = path.join(current, `level-${i}`);
          await fs.mkdir(current);
        }
        await writeFile(path.join(current, 'too-deep.ts'), 'const x = 1;');
        await writeFile(path.join(path.dirname(current), 'allowed.ts'), 'const y = 2;');

        const scanner = new LocalProjectScanner(tmpDir) as any;
        const seen: string[] = [];
        await scanner.walkDirectory(tmpDir, (filePath: string) => {
          seen.push(filePath);
        });

        expect(seen.some(p => p.endsWith('allowed.ts'))).toBe(true);
        expect(seen.some(p => p.endsWith('too-deep.ts'))).toBe(false);
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });

    it('should skip directories in SKIP_DIRS', async () => {
      const tmpDir = await createTempDir();
      try {
        await writeFile(path.join(tmpDir, 'node_modules', 'skip.js'), 'console.log(1);');
        await writeFile(path.join(tmpDir, 'src', 'app.js'), 'console.log(2);');

        const scanner = new LocalProjectScanner(tmpDir);
        const result = await scanner.scan();

        expect(result.totalFiles).toBe(1);
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });
  });

  describe('language detection', () => {
    it('should detect .ts files as TypeScript', async () => {
      const tmpDir = await createTempDir();
      try {
        await writeFile(path.join(tmpDir, 'src', 'app.ts'), 'const x: number = 1;');

        const scanner = new LocalProjectScanner(tmpDir);
        const result = await scanner.scan();
        const languages = result.languages.map(l => l.language);

        expect(languages).toContain('TypeScript');
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });

    it('should skip .min.js files', async () => {
      const tmpDir = await createTempDir();
      try {
        await writeFile(path.join(tmpDir, 'app.min.js'), 'minified');
        await writeFile(path.join(tmpDir, 'app.js'), 'console.log(1);');

        const scanner = new LocalProjectScanner(tmpDir);
        const result = await scanner.scan();

        expect(result.totalFiles).toBe(1);
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });

    it('should attribute .h to C++ when .cpp files exist', async () => {
      const tmpDir = await createTempDir();
      try {
        await writeFile(path.join(tmpDir, 'src', 'main.cpp'), 'int main() { return 0; }');
        await writeFile(path.join(tmpDir, 'src', 'main.h'), 'void foo();');

        const scanner = new LocalProjectScanner(tmpDir);
        const result = await scanner.scan();
        const languages = result.languages.map(l => l.language);

        expect(languages).toContain('C++');
        expect(languages).not.toContain('C');
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });
  });

  describe('scanTopLevelStructure', () => {
    it('should skip __pycache__ directories', async () => {
      const tmpDir = await createTempDir();
      try {
        await writeFile(path.join(tmpDir, '__pycache__', 'file.pyc'), '');
        await writeFile(path.join(tmpDir, 'src', 'index.js'), 'console.log(1);');

        const scanner = new LocalProjectScanner(tmpDir);
        const result = await scanner.scan();
        const names = result.topLevelStructure.map(entry => entry.path);

        expect(names).not.toContain('__pycache__');
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });

    it('should skip .bak files', async () => {
      const tmpDir = await createTempDir();
      try {
        await writeFile(path.join(tmpDir, 'notes.bak'), 'backup');
        await writeFile(path.join(tmpDir, 'readme.md'), '# README');

        const scanner = new LocalProjectScanner(tmpDir);
        const result = await scanner.scan();
        const names = result.topLevelStructure.map(entry => entry.path);

        expect(names).toContain('readme.md');
        expect(names).not.toContain('notes.bak');
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });

    it('should skip files over 1MB', async () => {
      const tmpDir = await createTempDir();
      try {
        await writeFile(path.join(tmpDir, 'small.txt'), 'ok');
        await fs.writeFile(path.join(tmpDir, 'big.bin'), Buffer.alloc(1_000_001));

        const scanner = new LocalProjectScanner(tmpDir);
        const result = await scanner.scan();
        const names = result.topLevelStructure.map(entry => entry.path);

        expect(names).toContain('small.txt');
        expect(names).not.toContain('big.bin');
      } finally {
        await cleanupTempDir(tmpDir);
      }
    });
  });
});
