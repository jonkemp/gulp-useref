# [gulp](https://github.com/gulpjs/gulp)-useref ![Build Status](https://github.com/jonkemp/gulp-useref/actions/workflows/main.yml/badge.svg?branch=master)

[![NPM](https://nodei.co/npm/gulp-useref.png?downloads=true)](https://nodei.co/npm/gulp-useref/)

> Parse build blocks in HTML files to replace references to non-optimized scripts or stylesheets with [useref](https://github.com/jonkemp/useref)

Inspired by the grunt plugin [grunt-useref](https://github.com/pajtai/grunt-useref). It can handle file concatenation but not minification. Files are then passed down the stream. For minification of assets or other modifications, use [gulp-if](https://github.com/robrich/gulp-if) to conditionally handle specific types of assets.


## What's new in 3.0?

Changes under the hood have made the code more efficient and simplified the API. Since the API has changed, please observe the usage examples below.

If you get errors like

    TypeError: useref.assets is not a function

or

    TypeError: $.useref.assets is not a function

please read the Migration Notes below.

## Testing version 6

Version 6 requires Node.js 22.13.0 or later. If you cannot upgrade Node.js yet, keep your project on gulp-useref 5.

The plugin still uses CommonJS. Version 6 loads the ES module exported by through2 v5 via `require()`. Node.js 22.11 fails to load it, and 22.12 emits an experimental warning. The 22.13 minimum also matches the development tools.

To test the release candidate from a local checkout, run `npm pack` in this repository. Install the resulting tarball in a test project.

```sh
npm install --save-dev /path/to/gulp-useref-6.0.0-rc.2.tgz
```

Run your usual Gulp build and check the generated HTML, script order, stylesheet paths and any additional streams. To return to version 5, run `npm install --save-dev gulp-useref@5`.

## Install the stable release

Install with [npm](https://npmjs.org/package/gulp-useref)

```
npm install --save-dev gulp-useref
```


## Usage

The following example will parse the build blocks in the HTML, replace them and pass those files through. Assets inside the build blocks will be concatenated and passed through in a stream as well.

```js
var gulp = require('gulp'),
    useref = require('gulp-useref');

gulp.task('default', function () {
    return gulp.src('app/*.html')
        .pipe(useref())
        .pipe(gulp.dest('dist'));
});
```

With options:

```js
var gulp = require('gulp'),
    useref = require('gulp-useref');

gulp.task('default', function () {
    return gulp.src('app/*.html')
        .pipe(useref({ searchPath: '.tmp' }))
        .pipe(gulp.dest('dist'));
});
```

If you want to minify your assets or perform some other modification, you can use [gulp-if](https://github.com/robrich/gulp-if) to conditionally handle specific types of assets.

```js
var gulp = require('gulp'),
    useref = require('gulp-useref'),
    gulpif = require('gulp-if'),
    uglify = require('gulp-uglify'),
    minifyCss = require('gulp-clean-css');

gulp.task('html', function () {
    return gulp.src('app/*.html')
        .pipe(useref())
        .pipe(gulpif('*.js', uglify()))
        .pipe(gulpif('*.css', minifyCss()))
        .pipe(gulp.dest('dist'));
});
```

Blocks are expressed as:

```html
<!-- build:<type>(alternate search path) <path> <parameters> -->
... HTML Markup, list of script / link tags.
<!-- endbuild -->
```

- **type**: either `js`, `css` or `remove`; `remove` will remove the build block entirely without generating a file
- **alternate search path**: (optional) By default the input files are relative to the treated file. Alternate search path allows one to change that. The path can also contain a sequence of paths processed from right to left, using JSON brace array notation e.g `<!-- build:js({path1,path2}) js/lib.js -->`.
- **path**: the file path of the optimized file, the target output
- **parameters**: extra parameters that should be added to the tag

An example of this in completed form can be seen below:

```html
<html>
<head>
    <!-- build:css css/combined.css -->
    <link href="css/one.css" rel="stylesheet">
    <link href="css/two.css" rel="stylesheet">
    <!-- endbuild -->
</head>
<body>
    <!-- build:js scripts/combined.js -->
    <script type="text/javascript" src="scripts/one.js"></script>
    <script type="text/javascript" src="scripts/two.js"></script>
    <!-- endbuild -->
</body>
</html>
```

The resulting HTML would be:

```html
<html>
<head>
    <link rel="stylesheet" href="css/combined.css"/>
</head>
<body>
    <script src="scripts/combined.js"></script>
</body>
</html>
```

Extra parameters on the build block are copied onto the replacement tag. For example, to keep `defer` on the bundled script:

```html
<!-- build:js scripts/vendor.js defer -->
<script src="scripts/one.js"></script>
<script src="scripts/two.js"></script>
<!-- endbuild -->
```

becomes:

```html
<script src="scripts/vendor.js" defer></script>
```

See [useref](https://github.com/jonkemp/useref) for more information.

### CSS imports

gulp-useref bundles the stylesheets listed in the HTML build block. It leaves CSS `@import` rules in place without copying the files they reference. Browsers ignore an `@import` that comes after an ordinary style rule, which can happen when you concatenate stylesheets.

If `css/main.css` starts with `@import url("./fontawesome.css");`, remove that unconditional import and list the files in the same order in your HTML.

```html
<!-- build:css css/site.css -->
<link rel="stylesheet" href="css/fontawesome.css">
<link rel="stylesheet" href="css/main.css">
<!-- endbuild -->
```

Copy any referenced fonts or images to the paths their URLs resolve to relative to `css/site.css`. If you need to keep imports in the source CSS, use a CSS preprocessor to resolve them before concatenation.

## API

### useref(options [, transformStream1 [, transformStream2 [, ... ]]])

Returns a stream with the asset replaced resulting HTML files as well as the concatenated asset files from the build blocks inside the HTML. Supports all options from [useref](https://github.com/jonkemp/useref).

### Transform Streams

Type: `Stream`  
Default: `none`

Transform assets before concat. For example, to integrate source maps:

```js
var gulp = require('gulp'),
    sourcemaps = require('gulp-sourcemaps'),
    useref = require('gulp-useref'),
    lazypipe = require('lazypipe');

gulp.task('default', function () {
    return gulp.src('index.html')
        .pipe(useref({}, lazypipe().pipe(sourcemaps.init, { loadMaps: true })))
        .pipe(sourcemaps.write('maps'))
        .pipe(gulp.dest('dist'));
});
```

### Options

#### options.searchPath

Type: `String` or `Array`  
Default: `none`  

Specify the location to search for asset files, relative to the current working directory. Can be a string or array of strings.

#### options.base

Type: `String`  
Default: `process.cwd()`  

Set the base path for emitted asset files: the asset's `file.path` becomes
`path.join(options.base, <build block target>)` and `file.base` is set to
`options.base` (so `file.relative` stays the build block target).

`options.base` does **not** override `gulp.dest()`: the final output directory
is determined by `gulp.dest()`. If you want assets written under a specific
folder, pass that folder to `gulp.dest()` (and, if you use `options.base`, set
it to the same path):

```js
gulp.task('default', function () {
    return gulp.src('src/*.html')
        .pipe(useref({ searchPath: 'static', base: 'dist/some/other/directory' }))
        .pipe(gulp.dest('dist/some/other/directory'));
});
```

The `href`/`src` written into the HTML comes from the build block target; see
`options.transformTargetPath` to prefix it without moving the emitted files.

#### options.noAssets

Type: `Boolean`  
Default: `false`  

Skip assets and only process the HTML files.

#### options.noconcat

Type: `Boolean`  
Default: `false`  

Skip concatenation and add all assets to the stream instead.

#### options.newLine

Type: `String`  
Default: `none`

Add a string that should separate the concatenated files.

#### options.additionalStreams

Type: `Array<Stream>`  
Default: `none`

Use additional streams as sources of assets. Useful for combining gulp-useref with preprocessing tools. For example, to use with TypeScript:

```javascript
var ts = require('gulp-typescript');

// create stream of virtual files
var tsStream = gulp.src('src/**/*.ts')
        .pipe(ts());

gulp.task('default', function () {
    // use gulp-useref normally
    return gulp.src('src/index.html')
        .pipe(useref({ additionalStreams: [tsStream] }))
        .pipe(gulp.dest('dist'));
});
```

#### options.transformTargetPath

Type: `Function` (`(targetPath, type) => string`)  
Default: `none`

Modify the `href`/`src` written into the HTML for a build block, without
changing where the generated asset file is emitted. Useful when templates are
deployed under a different URL prefix (for example a CMS or PHP theme):

```js
var gulp = require('gulp'),
    useref = require('gulp-useref');

gulp.task('default', function () {
    return gulp.src('app/*.html')
        .pipe(useref({
            transformTargetPath: function (targetPath, type) {
                return '<?php bloginfo("template_directory"); ?>/' + targetPath;
            }
        }))
        .pipe(gulp.dest('dist'));
});
```

#### options.transformPath

Type: `Function`  
Default: `none`

Add a transformPath function in case the path needs to be modified before search happens.

```js
var gulp = require('gulp'),
    useref = require('gulp-useref');

gulp.task('default', function () {
    return gulp.src('app/*.html')
        .pipe(useref({
            transformPath: function(filePath) {
                return filePath.replace('/rootpath','')
            }
        }))
        .pipe(gulp.dest('dist'));
});
```

## Migration from v2 API

If you upgrade gulp-useref from v2 without changing your gulpfile,
you will get errors like this:

    TypeError: $.useref.assets is not a function

or

    TypeError: useref.assets is not a function

For a simple configuration, you can replace this V2 code:

```js
var gulp = require('gulp'),
    useref = require('gulp-useref');

gulp.task('default', function () {
    var assets = useref.assets();

    return gulp.src('app/*.html')
        .pipe(assets)
        .pipe(assets.restore())
        .pipe(useref())
        .pipe(gulp.dest('dist'));
});
```

with this V3 code:

```js
var gulp = require('gulp'),
    useref = require('gulp-useref');

gulp.task('default', function () {
    return gulp.src('app/*.html')
        .pipe(useref())
        .pipe(gulp.dest('dist'));
});
```

If you were previously using useref in a multi-stage pipe,
you may need to rewrite the pipe, since the simplified V3 API
may not allow for its previous usage.

If the gulpfile you are using came from a generator, (for example,
in JohnPapa's excellent "opinionated" HotTowel generator), it may
be more practical to go back to that generator project to see
whether they have upgraded to the V3 gulp-useref API, rather than
trying to understand their pipe.


## Notes

* [ClosureCompiler.js](https://github.com/dcodeIO/ClosureCompiler.js) doesn't support Buffers, which means if you want to use [gulp-closure-compiler](https://github.com/sindresorhus/gulp-closure-compiler) you'll have to first write out the `combined.js` to disk. See [this](https://github.com/dcodeIO/ClosureCompiler.js/issues/11) for more information.


## Contributing

See the [CONTRIBUTING Guidelines](https://github.com/jonkemp/gulp-useref/blob/master/CONTRIBUTING.md)


## License

MIT © [Jonathan Kemp](http://jonkemp.com)

## Coverage

Use Node 24 with full Git history. Run `npm run coverage:gate` for a fresh
suite and both checks, `npm run coverage` for reports alone, or
`npm run test:coverage-gate` for policy fixtures.

The inventory covers `index.js` and all JavaScript in `lib/`.
The c8 line floor is 356/360, measured using the tests from `c3daeb6`.
The old nyc count was 167/169. The providers count lines differently.
At least 80% of changed code lines must have hits. Blanks, comments and
lines containing only grouping delimiters, commas or semicolons are excluded
from this comparison. Zero eligible lines is N/A. Branches, statements
and functions are informational.

The Linux Node 24 job reports missed lines in the Actions summary and keeps
`gate.json`, `coverage-final.json` and `lcov.info` for seven days.
PRs compare with the merge base and pushes with the previous tip.
Clean local and manual runs use the first parent. A root commit counts all
production lines. Local edits compare with HEAD.
