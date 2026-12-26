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
  'node_modules/jquery/dist/jquery.min.js',
  'node_modules/moment/min/moment.min.js',
  'node_modules/lodash/lodash.min.js',
  'node_modules/validator/validator.min.js',
  'node_modules/notiflix/build/notiflix-aio.js',
  'node_modules/dompurify/dist/purify.min.js',
  'node_modules/jsbarcode/dist/JsBarcode.all.min.js',
  'node_modules/html2canvas/dist/html2canvas.min.js',
  'node_modules/print-js/dist/print.js',
  'node_modules/chart.js/dist/chart.umd.js',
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

// Keep vendor UMD browser globals and wrap the old CommonJS modules locally.
let jsText=js.map(f=>fs.readFileSync(path.join(root,f),'utf8')).join(';\n');
for(const [file,global] of [['shared/sales-report.js','POSSalesReport'],['shared/workspace-state.js','POSWorkspace'],['shared/payment-methods.js','POSPaymentMethods']]){
  jsText+=';\n(function(){var module={exports:{}};'+fs.readFileSync(path.join(root,file),'utf8')+'\nwindow.'+global+'=module.exports;})();\n';
}
for(const file of ['assets/js/renderer-utils.js','assets/js/pos.js','assets/js/product-filter.js','assets/js/checkout.js']){
  jsText+=';\n(function(){'+fs.readFileSync(path.join(root,file),'utf8')+'\n})();\n';
}
fs.writeFileSync(path.join(jsOut,'bundle.min.js'),jsText);
console.log('assets built: '+(cssText.length/1024).toFixed(0)+' KB css, '+(jsText.length/1024).toFixed(0)+' KB js');
