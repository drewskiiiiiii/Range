// Concatenates src/ into the single self-contained index.html:  node build.js
const fs = require('fs'), path = require('path');
const src = p => path.join(__dirname, 'src', p);
const js = fs.readdirSync(src('js')).filter(f => f.endsWith('.js')).sort().map(f => `/* ---- ${f} ---- */\n` + fs.readFileSync(src('js/' + f), 'utf8')).join('\n');
const css = fs.readFileSync(src('style.css'), 'utf8') + '\n' + fs.readFileSync(src('fig.css'), 'utf8');
if (js.includes('</script')) throw new Error('JS contains </script');
const out = fs.readFileSync(src('template.html'), 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
console.log('index.html', (out.length / 1024).toFixed(0) + ' KB');
