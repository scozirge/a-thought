'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const source = name => fs.readFileSync(path.join(__dirname, name));
const type = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.svg':'image/svg+xml'};
function bundle(){
  const cssAsset = (_, file) => 'url("data:' + type[path.extname(file)] + ';base64,' + source(file).toString('base64') + '")';
  return source('index.html').toString()
    .replace(/<link rel="stylesheet" href="([\w.-]+)">/g, (_, file) =>
      '<style>\n'+source(file).toString().replace(/url\("([\w.-]+)"\)/g, cssAsset)+'\n</style>')
    .replace(/<script src="([\w.-]+)"><\/script>/g, (_, file) => '<script>\n' + source(file) + '\n</script>');
}
const files = ['index.html','app.js','village.js','art.js','levels.js','village.css','style.css','meadow.webp'];
function build() {
  const dir=path.join(__dirname,'dist');
  const student=path.join(dir,'動物村莊設計師.html');
  const teacher=path.join(dir,'動物村莊設計師-老師版.html');
  const html=bundle();
  fs.mkdirSync(path.join(dir,'h5'),{recursive:true});
  for(const f of files) fs.copyFileSync(path.join(__dirname,f),path.join(dir,'h5',f));
  fs.writeFileSync(student,html);
  fs.writeFileSync(teacher,html.replace('<body>','<body data-teacher>'));
  return {student,teacher};
}
function serve(port) {
  return http.createServer((req, res) => {
    const file = req.url.split('?')[0].slice(1) || 'index.html';
    const mime = type[path.extname(file)];
    if(!files.includes(file)) return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});
    res.end(source(file));
  }).listen(port,'127.0.0.1');
}
if(require.main === module){
  if(process.argv[2]==='build'){
    build();
    console.log('已輸出學生版和老師版到 dist/');
  } else {
    const server=serve(Number(process.argv[2] || 18137));
    server.on('listening',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
  }
}
module.exports={build,serve};
