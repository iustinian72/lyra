// node build.js  ->  one self-contained file that opens with a double-click.
const fs = require('fs'), path = require('path'), src = f => path.join(__dirname, 'src', f), read = f => fs.readFileSync(src(f), 'utf8');
const font = f => 'data:font/woff2;base64,' + fs.readFileSync(src('fonts/' + f)).toString('base64');
const css = (read('style.css') + read('lyra.css')).replace('LATIN_EXT', font('latin-ext.woff2')).replace('LATIN', font('latin.woff2'));
const js = ['content.js', 'lyra.js', 'scenes.js', 'app.js'].map(read).join('\n');
const html = read('index.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync(path.join(__dirname, 'Lyra-macheta.html'), html);
console.log('Lyra-macheta.html', Math.round(html.length / 1024) + ' KB');
