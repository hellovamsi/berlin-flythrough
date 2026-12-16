// Package the offline player without changing the editable project.
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const html = read('index.html').replace(/<script src="([^"]+)"><\/script>/g, (_, file) =>
  '<script>\n' + read(file).replace(/<\/script/gi, '<\\/script') + '\n</script>');
const folder = path.join(__dirname, 'renders');
fs.mkdirSync(folder, {recursive:true});
fs.writeFileSync(path.join(folder, 'index.html'), html);
console.log('Saved renders/index.html');
