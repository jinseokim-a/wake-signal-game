// Build a single portable file from this game's static, local entry point.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const html = read('index.html')
  .replace(/<link\b[^>]*href=["']([\w./-]+\.css)["'][^>]*>/gi,
    (_, file) => '<style>\n'+read(file)+'\n</style>')
  .replace(/<script\b[^>]*src=["']([\w./-]+\.js)["'][^>]*>\s*<\/script>/gi,
    (_, file) => '<script>\n'+read(file).replace(/<\/script/gi,'<\\/script')+'\n</script>');
if (/<script\b[^>]*\bsrc=|<link\b[^>]*\.css/i.test(html)) {
  throw new Error('An external script or stylesheet could not be bundled.');
}
const output = path.resolve(process.argv[2] || path.join(root, 'Wake-Signal.html'));
fs.writeFileSync(output, html);
console.log('Saved', output);
