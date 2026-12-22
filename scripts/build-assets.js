/**
 * Builds assets/dist/{css,js}/bundle.min.* (same file lists the gulpfile uses).
 * Run automatically before `npm start` and before packaging; no gulp needed.
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const cssOut = path.join(root, 'assets/dist/css');
const jsOut = path.join(root, 'assets/dist/js');

const css = [
  'assets/css/bootstrap.min.css',
  'assets/css/icons.css',
  'assets/plugins/chosen/chosen.min.css',
  'assets/plugins/daterangepicker/daterangepicker.css',
  'assets/plugins/dataTables/jquery.dataTables.min.css',
  'assets/plugins/dataTables/dataTables.bootstrap.min.css',
  'assets/css/dispensary.css',
];
const js = [
  'renderer.js',
  'assets/plugins/bootstrap/bootstrap.min.js',
  'assets/plugins/chosen/chosen.jquery.min.js',
  'assets/plugins/jquery-ui/jquery.form.min.js',
  'assets/plugins/daterangepicker/daterangepicker.min.js',
  'assets/plugins/dataTables/jquery.dataTables.min.js',
  'assets/plugins/dataTables/dataTables.bootstrap.min.js',
  'assets/plugins/dataTables/dataTables.buttons.min.js',
  'assets/plugins/dataTables/buttons.html5.min.js',
  'assets/plugins/dataTables/pdfmake.min.js',
  'assets/plugins/dataTables/vfs_fonts.js',
];

fs.mkdirSync(cssOut, { recursive: true });
fs.mkdirSync(jsOut, { recursive: true });

// CSS: minify and rewrite url()s so fonts and images still resolve from dist/css
let cssText;
try {
  const CleanCSS = require('clean-css');
  const out = new CleanCSS({ level: 1, rebase: true, rebaseTo: cssOut }).minify(css.map((f) => path.join(root, f)));
  if (out.errors.length) console.warn(out.errors.join('\n'));
  cssText = out.styles;
} catch (e) {
  console.warn('clean-css not installed; concatenating CSS without minifying.');
  cssText = css.map((f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/url\((['"]?)\.\.\/(fonts|images)\//g, 'url($1../../$2/').replace(/url\((['"]?)(?!data:|https?:|\.\.\/|\/)/g, (m, q) => m)).join('\n');
}
fs.writeFileSync(path.join(cssOut, 'bundle.min.css'), cssText);

// JS: concatenate (and minify when uglify-js is available)
let jsText = js.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join(';\n');
try {
  const U = require('uglify-js');
  const r = U.minify(jsText, { compress: { dead_code: true }, mangle: true });
  if (r.error) throw r.error;
  jsText = r.code;
} catch (e) {
  console.warn('JS not minified (' + e.message + ').');
}
fs.writeFileSync(path.join(jsOut, 'bundle.min.js'), jsText);
console.log('assets built: ' + (cssText.length / 1024).toFixed(0) + ' KB css, ' + (jsText.length / 1024).toFixed(0) + ' KB js');
