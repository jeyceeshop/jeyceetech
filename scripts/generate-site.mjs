import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {renderSite} from '../server/site-render.js';
import {staticPaths,indexablePaths,site} from '../src/seo.js';
const destination='dist',template=await readFile(join(destination,'index.html'),'utf8');
await mkdir('server/generated',{recursive:true});await writeFile('server/generated/site-template.html',template);
for(const marker of ['SEO_HEAD','APP_NAV','APP_MAIN','APP_FOOTER'])if(!template.includes('<!--'+marker+'-->'))throw Error('Missing HTML marker: '+marker);
for(const path of [...staticPaths,'/404']){
 const html=renderSite(template,path);
 const file=join(destination,path==='/'?'index.html':path.slice(1)+'.html');await mkdir(dirname(file),{recursive:true});await writeFile(file,html);
}
const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+indexablePaths.map(path=>'  <url><loc>'+site.origin+(path==='/'?'/':path)+'</loc></url>').join('\n')+'\n</urlset>\n';
await writeFile(join(destination,'sitemap.xml'),sitemap);
await writeFile(join(destination,'robots.txt'),'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: '+site.origin+'/sitemap.xml\n');
console.log(`Generated ${staticPaths.length+1} complete HTML documents and a sitemap with ${indexablePaths.length} public URLs.`);
