// Local development server that mirrors the Vercel layout: index.html at the root
// and Node functions under /api. Production deploys use Vercel directly.
const http=require('http');
const fs=require('fs');
const path=require('path');

const root=path.join(__dirname,'..');
const port=Number(process.env.PORT)||3000;

const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);
  const apiMatch=url.pathname.match(/^\/api\/([a-z0-9-]+)\/?$/i);
  if(apiMatch&&!apiMatch[1].startsWith('_')){
    const file=path.join(root,'api',`${apiMatch[1]}.js`);
    if(!fs.existsSync(file)){res.statusCode=404;return res.end('Not found');}
    try{
      delete require.cache[require.resolve(file)];
      req.query=Object.fromEntries(url.searchParams);
      await require(file)(req,res);
    }catch(e){
      console.error(`[dev-server] /api/${apiMatch[1]} failed:`,e);
      if(!res.headersSent){res.statusCode=500;res.setHeader('Content-Type','application/json');}
      res.end(JSON.stringify({error:e.message}));
    }
    return;
  }
  if(url.pathname==='/'||url.pathname==='/index.html'){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return fs.createReadStream(path.join(root,'index.html')).pipe(res);
  }
  res.statusCode=404;res.end('Not found');
});

server.listen(port,'0.0.0.0',()=>console.log(`Western Trout Intelligence dev server on http://localhost:${port}`));
