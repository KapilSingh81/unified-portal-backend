import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const catalog = JSON.parse(readFileSync(new URL('./menu-queries.json', import.meta.url), 'utf8'));
const ui = new URL('../../unified-portal/src/app/features/shared/CONSTANT/API_CONSTANT.ts', import.meta.url);

test('Reference entries have stable menus, unique titles and explicit SQL types', () => {
    assert.equal(new Set(catalog.map(menu => menu.id)).size, catalog.length);
    for (const menu of catalog) {
        assert.ok(menu.id && menu.name && menu.events.length);
        assert.equal(new Set(menu.events.map(e => e.title)).size, menu.events.length, menu.id);
        for (const e of menu.events) {
            const label = menu.id + ' / ' + e.title;
            assert.ok(e.title && e.endpoint && e.query.trim(), label);
            assert.ok(['check', 'write', 'note'].includes(e.kind), label);
            const sql = e.query.replace(/--.*$/gm, '').trim();
            if (e.kind === 'note') assert.equal(sql, '', label);
            if (e.kind === 'check') {
                assert.match(sql, /^(SELECT|;?WITH|DECLARE)\b/i, label);
                assert.doesNotMatch(sql, /\b(INSERT|UPDATE|DELETE|DROP|ALTER|MERGE|EXEC|TRUNCATE|INTO)\b/i, label);
            }
        }
    }
});

test('Every UI API constant has a matching reference event', { skip: !existsSync(ui) }, () => {
    const source = readFileSync(ui, 'utf8').split('export const STORAGE_KEYS')[0];
    const endpoints = new Map([...source.matchAll(/^\s*(\w+):\s*['"]([^'"]+)['"]/gm)]
        .map(([, key, url]) => [key, url]));
    assert.ok(endpoints.size);
    const covered = new Set();
    for (const event of catalog.flatMap(menu => menu.events)) {
        if (!event.apiKey) continue;
        assert.equal(event.endpoint, endpoints.get(event.apiKey), event.apiKey);
        covered.add(event.apiKey);
    }
    assert.deepEqual([...endpoints.keys()].filter(key => !covered.has(key)), []);
});
