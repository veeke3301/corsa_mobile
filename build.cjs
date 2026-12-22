// Bundle the game as a single offline HTML file. Uses only Node built-ins.
const fs=require('node:fs'),path=require('node:path');
const src=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const data=f=>'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets',f)).toString('base64');
const assets={};
for(const name of fs.readdirSync(path.join(__dirname,'assets'))){
  if(name.endsWith('.webp')&&!['hero.webp','blue.webp'].includes(name))assets[name.slice(0,-5)]=data(name);
}
const css=src('style.css').replace(/url\(assets\/(\w+\.webp)\)/g,(_,name)=>'url('+data(name)+')');
const html=src('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('</head>',()=>'<script>window.APEX_ASSETS='+JSON.stringify(assets)+'</script></head>')
  .replace(/<script src="([\w.]+)"><\/script>/g,(_,file)=>'<script>\n'+src(file)+'\n</script>');
fs.writeFileSync(process.argv[2]||'APEX-Nightfall.html',html);
console.log('APEX offline build, '+Buffer.byteLength(html)+' bytes');
