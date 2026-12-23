import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { collectExternalPublicImports } from './public-imports.mjs';

test('resolves named, dynamic and re-exported public imports while ignoring local and test usage', () => {
	const root = mkdtempSync(path.join(os.tmpdir(), 'poetry-public-imports-'));
	const files = {
		'tsconfig.app.json': JSON.stringify({
			compilerOptions: { module: 'ESNext', moduleResolution: 'bundler', skipLibCheck: true },
			include: ['src'],
		}),
		'src/core/store.ts': 'export const store = 1;',
		'src/features/a/public/store.ts': "export { store } from '../../../core/store';",
		'src/features/a/public/widget.ts': 'export const widget = 2;',
		'src/features/a/public/local.ts': 'export const local = 3;',
		'src/features/a/public/index.ts':
			"export * from './store'; export * from './widget'; export * from './local';",
		'src/features/a/internal/use.ts':
			"import { local } from '../public/local'; export const x = local;",
		'src/features/b/use.ts':
			"import { store } from '../a/public'; export const load = () => import('../a/public/widget'); export const x = store;",
		'src/features/b/use.test.ts':
			"import { local } from '../a/public/local'; export const x = local;",
	};
	try {
		for (const [file, content] of Object.entries(files)) {
			const target = path.join(root, file);
			mkdirSync(path.dirname(target), { recursive: true });
			writeFileSync(target, content);
		}
		const used = collectExternalPublicImports(
			Object.keys(files).map((source) => ({ source })),
			root,
		);
		assert.ok(used.has('src/features/a/public/store.ts'));
		assert.ok(used.has('src/features/a/public/widget.ts'));
		assert.ok(!used.has('src/features/a/public/local.ts'));
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
