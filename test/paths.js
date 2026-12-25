/* eslint-disable */
/* global describe, it, beforeEach, afterEach */
const should = require('should');
const path = require('path');
const through = require('through2');
const getPattern = require('../lib/getPattern');
const getGlobs = require('../lib/getGlobs');
const reorderTheStream = require('../lib/reorderTheStream');

const globId = require.resolve('glob');
const getGlobsId = require.resolve('../lib/getGlobs');

describe('path resolution', () => {
    it('should resolve nested relative asset paths', () => {
        const basePath = path.join(__dirname, 'fixtures', 'relative', 'child');
        const paths = {
            name: 'bundle.css',
            cwd: __dirname,
            basePath,
            filepath: '../../css/one.css'
        };
        const expected = path.normalize(path.join(__dirname, 'fixtures', 'css', 'one.css'));
        const pattern = getPattern({ 'bundle.css': {} }, {
            destPath: 'bundle.css',
            cwd: __dirname,
            basePath,
            srcPath: '../../css/one.css'
        });

        pattern.should.endWith(path.sep + '..' + path.sep + '..' + path.sep + 'css' + path.sep + 'one.css');
        path.normalize(getGlobs(paths, { 'bundle.css': {} })).should.equal(expected);
    });

    describe('windows paths', () => {
        const originalSep = path.sep;
        const originalNormalize = path.normalize;
        const originalPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
        let originalGlobCache;
        let originalGetGlobsCache;

        beforeEach(() => {
            originalGlobCache = require.cache[globId];
            originalGetGlobsCache = require.cache[getGlobsId];
            Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
            path.sep = '\\';
        });

        afterEach(() => {
            require.cache[globId] = originalGlobCache;
            require.cache[getGlobsId] = originalGetGlobsCache;
            path.sep = originalSep;
            path.normalize = originalNormalize;
            Object.defineProperty(process, 'platform', originalPlatform);
        });

        it('should pass windowsPathsNoEscape and return forward-slash patterns', () => {
            let options;

            require.cache[globId] = {
                id: globId,
                filename: globId,
                loaded: true,
                exports: {
                    sync(pattern, opts) {
                        options = opts;
                        return [];
                    }
                }
            };
            delete require.cache[getGlobsId];

            const result = require('../lib/getGlobs')({
                name: 'combined.css',
                cwd: 'C:\\proj\\html',
                basePath: 'C:\\proj\\html\\main\\customer\\E238',
                filepath: '..\\..\\..\\..\\js\\plugin\\swiper\\swiper.min.css',
                transformPath: p => p.replace(/\//g, '\\')
            }, { 'combined.css': {} });

            options.should.have.property('windowsPathsNoEscape', true);
            result.should.equal('C:/proj/html/main/customer/E238/../../../../js/plugin/swiper/swiper.min.css');
        });

        it('should match forward-slash globs against backslash source paths', done => {
            path.normalize = path.win32.normalize;
            const globs = [ 'C:/proj/js/this.js', 'C:/proj/js/renamedthat.js' ];
            const src = through.objectTransform();

            src.write({ path: 'C:\\proj\\js\\renamedthat.js' });
            src.write({ path: 'C:\\proj\\js\\this.js' });
            src.end();

            const out = [];
            const self = through.objectTransform();

            self.on('data', file => {
                out.push(path.win32.basename(file.path));
            });
            self.on('end', () => {
                out.should.eql([ 'this.js', 'renamedthat.js' ]);
                done();
            });

            reorderTheStream.call(self, globs, src).on('end', () => self.end()).resume();
        });
    });
});
