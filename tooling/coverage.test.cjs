const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { comparison, changedLines, score } = require('./coverage.cjs');

function single(report, code, changed) {
    return score(report, { 'index.js': code }, () => changed);
}

function fixture(lines, misses = [], file = path.resolve('index.js')) {
    const entry = { path: file, statementMap: {}, s: {}, fnMap: {}, f: {}, branchMap: {}, b: {} };
    for (let i = 0; i < lines; i++) {
        const start = { line: i + 1, column: 0 };
        entry.statementMap[i] = { start, end: start };
        entry.s[i] = misses.includes(i + 1) ? 0 : 1;
    }
    return { [file]: entry };
}

test('changed and overall floors are independent and use exact counts', () => {
    const code = 'work();\n'.repeat(360);
    const changed = new Set([1, 2, 3, 4, 5]);
    for (const [misses, overallPass, changedPass] of [
        [[1, 2], true, false],
        [[1, ...Array.from({ length: 3 }, (_, i) => 6 + i)], true, true],
        [Array.from({ length: 5 }, (_, i) => 6 + i), false, true]
    ]) {
        const result = single(fixture(360, misses), code, changed);
        assert.equal(result.overallPass, overallPass);
        assert.equal(result.changedPass, changedPass);
        assert.deepEqual(result.missed, misses.filter(n => changed.has(n)).map(n => 'index.js:' + n));
    }
    const misses = Array.from({ length: 20 }, (_, i) => i + 1);
    const all = new Set(Array.from({ length: 99 }, (_, i) => i + 1));
    assert.equal(single(fixture(99, misses), 'work();\n'.repeat(99), all).changedPass, false);
});

test('ignore blank lines, comments and delimiters but keep code beside comments', () => {
    const code = '// a\n\n/* b\n*/\n{\nwork(); // c\n}\n';
    const result = single(fixture(7, [6]), code, new Set([1, 2, 3, 4, 5, 7]));
    assert.equal(result.changedPass, null);
    assert.equal(result.overallPass, false);
    assert.deepEqual(single(fixture(7, [6]), code, new Set([6])).missed, ['index.js:6']);
});

test('unimported source stays uncovered and invalid data fails closed', () => {
    const code = 'work();';
    const check = report => single(report, code, new Set([1]));
    assert.equal(check(fixture(1, [1])).changedPass, false);
    for (const report of [{}, fixture(0), fixture(2), { foreign: {} }]) {
        assert.throws(() => check(report));
    }
    for (const s of [{}, { 0: -1 }, { 0: null }, { 0: 0.5 }]) {
        const report = fixture(1);
        report[path.resolve('index.js')].s = s;
        assert.throws(() => check(report));
    }
});

test('Git history covers roots, pushes, divergent PRs, renames and deletions', t => {
    const original = process.cwd();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coverage history '));
    t.after(() => {
        process.chdir(original);
        fs.rmSync(dir, { recursive: true, force: true });
    });
    process.chdir(dir);
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    git('init', '-q', '-b', 'main');
    const commit = () => {
        git('add', '.');
        git('-c', 'user.name=Fixture', '-c', 'user.email=tests@example.org', '-c', 'commit.gpgsign=false',
            'commit', '-qm', 'fixture');
        return git('rev-parse', 'HEAD');
    };
    fs.writeFileSync('old name.js', 'one();\ntwo();\nthree();\nfour();\n');
    const root = commit();
    assert.equal(comparison('workflow_dispatch'), null);
    assert.deepEqual([...changedLines(null, 'old name.js', 4)], [1, 2, 3, 4]);
    git('checkout', '-qb', 'target');
    fs.writeFileSync('readme', 'target only');
    const target = commit();
    git('checkout', '-q', 'main');
    git('mv', 'old name.js', 'index.js');
    fs.writeFileSync('index.js', 'one();\nchanged();\nthree();\nfour();\n');
    const previous = commit();
    fs.appendFileSync('index.js', 'last();\n');
    const head = commit();
    assert.equal(comparison('workflow_dispatch'), previous);
    assert.equal(comparison('pull_request', { pull_request: { base: { sha: target } } }), root);
    assert.equal(comparison('push', { before: '0'.repeat(40), after: head }), null);
    const base = comparison('push', { before: root, after: head });
    assert.deepEqual([...changedLines(base, 'index.js')], [2, 5]);
    assert.throws(() => comparison('push', { before: 'f'.repeat(40), after: head }));
    assert.throws(() => comparison('push', { before: root, after: previous }));
    assert.throws(() => comparison('local', {}, previous));
    fs.writeFileSync('index.js', 'one();\nchanged();\nthree();\nfour();\n');
    assert.equal(changedLines(head, 'index.js').size, 0);
    fs.writeFileSync('new file.js', 'one();\ntwo();\n');
    assert.deepEqual([...changedLines(head, 'new file.js', 2)], [1, 2]);
    git('add', 'new file.js');
    assert.deepEqual([...changedLines(head, 'new file.js')], [1, 2]);
});

test('aggregate the changed denominator across files and reject an omitted module', () => {
    const sources = { 'index.js': 'a();', 'lib/with space.js': 'b();\n'.repeat(4) };
    const changes = name => name === 'index.js' ? new Set([1]) : new Set([1, 2, 3, 4]);
    const report = fixture(1, [1]);
    assert.throws(() => score(report, sources, changes), /Missing/);
    Object.assign(report, fixture(4, [], path.resolve('lib/with space.js')));
    const result = score(report, sources, changes);
    assert.equal(result.total, 5);
    assert.equal(result.covered, 4);
    assert.equal(result.changedPass, true);
    assert.deepEqual(result.missed, ['index.js:1']);
});
