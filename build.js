/* Builds site/ from original/index.html (the previous single-file site). Run: node build.js */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const Turndown=require('turndown');const {parse}=require('node-html-parser');
const SITE='https://homatico.com',OUT=path.join(__dirname,'site');
const TODAY=new Date().toISOString().slice(0,10);
const src=fs.readFileSync(path.join(__dirname,'original/index.html'),'utf8');
const lines=src.split('\n');
const must=(c,m)=>{if(!c)throw new Error(m)};
const swap=(s,a,b)=>{must(s.split(a).length===2,'expected exactly one: '+a.slice(0,80));return s.replace(a,()=>b)};

/* ---------- read the old page ---------- */
const css=[...src.slice(0,src.indexOf('<body>')).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1].trim()).join('\n\n')
  // page titles are now <h1>, so h2-only title rules must match h1 as well
  .replace('[style*="background-image"] h2{width:100%!important','[style*="background-image"] :is(h1,h2){width:100%!important')
  .replace(/\.section-title h2\{/g,'.section-title :is(h1,h2){');
let js=[...src.slice(src.indexOf('<body>')).matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1].trim()).join('\n\n');
const pl=lines.find(l=>l.startsWith('const PAGES='));
const PAGES=JSON.parse(pl.slice(pl.indexOf('{'),pl.lastIndexOf('}')+1));
js=swap(js,pl,'');
const al=lines.find(l=>l.startsWith('const ALIASES='));
const ALIASES=JSON.parse(al.slice(al.indexOf('{'),al.lastIndexOf('}')+1));
js=swap(js,al,'');
for(const re of [/PAGES\.homepage=\{title:'[^']*',html:`[\s\S]*?`\};/,/PAGES\.forms=\{title:'[^']*',html:`[\s\S]*?`\};/,/PAGES\.blogs=\{title:'[^']*',html:`[\s\S]*?`\};/,/PAGES\['blog-article'\]=\{title:'[^']*',html:`[\s\S]*?`\};/]){
  const m=js.match(re);must(m,'page definition '+re);must(!m[0].includes('${'),'dynamic page');
  new Function('PAGES',m[0])(PAGES);js=js.replace(m[0],'');
}
delete PAGES['refund_returns-2']; // WooCommerce sample text, never linked

/* ---------- routes ---------- */
const pathOf=k=>k==='homepage'?'/':k==='forms'?'/contact/':'/'+k+'/';
const ROUTES={contact:'/contact/'};
for(const k in PAGES)ROUTES[k]=pathOf(k);
for(const a in ALIASES){must(PAGES[ALIASES[a]],'alias '+a);ROUTES[a]=pathOf(ALIASES[a])}
const fixHtml=h=>h.replace(/href="#([^"]*)"/g,(m,r)=>{must(ROUTES[r],'unknown link #'+r);return `href="${ROUTES[r]}"`})
  .replace(/(src|poster)="images\//g,'$1="/images/').replace(/url\((['"]?)images\//g,'url($1/images/').replace(/&(?=igsi=)/g,'&amp;');

/* ---------- JavaScript ---------- */
js=swap(js,js.match(/function normalizeRoute\(\)\{.*\n/)[0],"function normalizeRoute(){return document.querySelector('.page-view').dataset.slug;}\n");
js=swap(js,js.match(/function renderRoute\(\)\{.*\n/)[0],'');
js=swap(js,js.match(/function wireInternalLinks\(\)\{.*\n/)[0],'');
js=swap(js,"window.addEventListener('hashchange',renderRoute);renderRoute();","initPageEnhancements(normalizeRoute());");
js=swap(js,"const app=document.getElementById('app');\nlet current='';\n",'');
js=swap(js,js.match(/  \/\/ If the user opens a new dynamic route directly.*\n.*\n/)[0],'');
js=swap(js,"location.hash='forms'","location.href='/contact/'");
js=swap(js,"else{location.hash='contact';}","else{location.href='/contact/';}");
js=swap(js,"setAttribute('href','#enquiry')","setAttribute('href','/contact/')");
js=swap(js,"href=\"#blog-article?slug=","href=\"/blog-article/?slug=");
js=swap(js,"(location.hash.split('?')[1]||'')","location.search");
js=swap(js,"if(provided)return provided;","if(provided)return provided.replace(/^images\\//,'/images/');");
js=swap(js,"document.title=(b.metaTitle||b.title)+' | Homatico';","document.title=(b.metaTitle||b.title)+' | Homatico';const canon=document.createElement('link');canon.rel='canonical';canon.href=location.origin+'/blog-article/?slug='+encodeURIComponent(slug);document.head.appendChild(canon);");
js=swap(js,"if(!page||!box)return;\n","if(!page||!box)return;\n    if(box.querySelector('.blog-card')){wireBlogFilters(box);return}\n");
js=swap(js,"  async function initBlogArchive(){",`  function wireBlogFilters(box){const filters=document.getElementById('blogFilters');if(filters.dataset.wired)return;filters.dataset.wired='1';filters.addEventListener('click',e=>{const btn=e.target.closest('.blog-filter');if(!btn)return;filters.querySelectorAll('.blog-filter').forEach(x=>x.classList.toggle('active',x===btn));const cat=btn.dataset.cat;box.querySelectorAll('.blog-card').forEach(card=>card.style.display=(cat==='All'||card.dataset.category===cat)?'flex':'none')})}\n  async function initBlogArchive(){`);
js=swap(js,`[data-slug="blog-article"]');if(!page)return;`,`[data-slug="blog-article"]');if(!page||page.querySelector('#blogArticleHead h1'))return;`);
js=js.replace(/(['"`(])images\//g,'$1/images/').replace(/\n{3,}/g,'\n\n');
must(!/PAGES|ALIASES|renderRoute|location\.hash/.test(js),'router leftovers in JS');
js+='\n\n'+fs.readFileSync(path.join(__dirname,'src/webmcp.js'),'utf8');
// Old #page links (bookmarks, shared links) keep working.
const legacy=`(function(){var R=${JSON.stringify(ROUTES)};function go(){var h=location.hash.slice(1).split('?'),r=h[0].split('/')[0];if(r&&r!=='homepage'&&Object.prototype.hasOwnProperty.call(R,r))location.replace(R[r]+(h[1]?'?'+h[1]:''));}go();window.addEventListener('hashchange',go);})();\n`;

/* ---------- shell ---------- */
const body=src.slice(src.indexOf('<body>')+6);
const mainTag='<main class="page-shell" id="app"></main>';
const header=fixHtml(body.slice(0,body.indexOf(mainTag)).trim());
let footer=fixHtml(body.slice(body.indexOf(mainTag)+mainTag.length,body.indexOf('<script>')).trim());
footer=swap(footer,'<div class="footer-col"><h4>Contact</h4>','<div class="footer-col"><h4>Contact</h4><a href="/contact/">Contact form</a>');
const fonts=[...src.slice(0,src.indexOf('<style>')).matchAll(/<link [^>]*>/g)].map(m=>m[0].replace(/&(?=family|display)/g,'&amp;')).join('');
const ver=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,8);

/* ---------- helpers ---------- */
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const text=n=>n.text.replace(/\s+/g,' ').trim();
const plain=h=>text(parse('<div>'+h.replace(/<br\s*\/?>/g,' ')+'</div>'));
const decode=s=>s.replace(/&amp;/g,'&');
function describe(html){
  for(const n of parse(html).querySelectorAll('p,.richtext')){const t=decode(text(n));if(t.length>=60)return t.length<=160?t:t.slice(0,157).replace(/[\s,;:.–—-]+\S*$/,'')+'…';}
  return '';
}
const td=new Turndown({headingStyle:'atx',bulletListMarker:'-',codeBlockStyle:'fenced'});
td.remove(['script','style','button','form','video','iframe']);
td.addRule('noimg',{filter:'img',replacement:()=>''});
td.addRule('q',{filter:'summary',replacement:c=>'\n\n### '+c.trim()+'\n\n'});
td.addRule('cardlink',{filter:n=>n.nodeName==='A'&&/<(h\d|div|p)\b/i.test(n.innerHTML),replacement:(c,n)=>{const h=n.querySelector('h3,h2');const p=n.querySelector('p');return '\n- ['+(h?h.textContent.trim():n.textContent.trim())+']('+n.getAttribute('href')+')'+(p?': '+p.textContent.trim():'')+'\n'}});
td.addRule('a',{filter:n=>n.nodeName==='A'&&!/<(h\d|div|p)\b/i.test(n.innerHTML),replacement:(c,n)=>c.trim()?'['+c.replace(/[→↗←]/g,'').trim()+']('+n.getAttribute('href')+')':''});
function toMarkdown(k,html,url){
  const root=parse(html);
  root.querySelectorAll('.contact-card,.icon-fallback,.tile-arrow,.plus,.quote-mark,.scene-nav').forEach(n=>n.remove());
  root.querySelectorAll('h1,h2,h3,h4').forEach(n=>n.set_content(n.innerHTML.replace(/<br\s*\/?>/g,' ').replace(/\s+/g,' ')));
  root.querySelectorAll('.client-track').forEach(n=>n.set_content('<p>'+[...new Set(n.querySelectorAll('img').map(i=>i.getAttribute('alt')))].join(', ')+'</p>'));
  root.querySelectorAll('.brand-logo-card').forEach(n=>n.set_content(n.querySelector('img').getAttribute('alt')));
  let md=td.turndown(root.toString()).replace(/\]\(\//g,']('+SITE+'/').replace(/^\s*[✦+→]\s*$/gm,'').replace(/[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n').trim();
  return md+`\n\n---\n\nSource: ${url}\nContact: +91 861 893 1611, contact@homatico.com, ${SITE}/contact/\n`;
}

/* ---------- structured data ---------- */
const ORG={'@type':['Organization','LocalBusiness'],'@id':SITE+'/#organization',name:'Homatico',legalName:'Homatico Smart Solutions Pvt Ltd',url:SITE+'/',
  logo:SITE+'/images/branding/homatico-logo-primary.png',image:SITE+'/images/2024/06/Banner-Image-4K.jpg',
  description:'Integrated automation, intelligent security, energy efficiency, AV, lighting, and access systems, designed to work as one environment.',
  telephone:'+918618931611',email:'contact@homatico.com',foundingDate:'2017',founder:{'@type':'Person',name:'Nirdesh Saini',url:'https://nirdeshsaini.com/'},
  address:{'@type':'PostalAddress',streetAddress:'Bineeta Plaza, Shubh Enclave, Haralur Main Road, HSR Layout',addressLocality:'Bengaluru',addressRegion:'Karnataka',addressCountry:'IN'},
  hasMap:'https://maps.app.goo.gl/XYnuBqXRn4Umxu7f8',areaServed:{'@type':'Country',name:'India'},
  sameAs:['https://www.instagram.com/homaticosmart','https://in.linkedin.com/company/homatico-smart-solution-pvt-ltd','https://www.youtube.com/@homatico','https://www.facebook.com/homatico']};
const WEBSITE={'@type':'WebSite','@id':SITE+'/#website',url:SITE+'/',name:'Homatico',inLanguage:'en',publisher:{'@id':SITE+'/#organization'}};
const NOT_SERVICE=new Set(['homepage','about-us','faqs','privacy-policy','terms-conditions','forms','blogs','blog-article']);
function schema(k,p,html){
  const url=SITE+pathOf(k),ref={'@id':SITE+'/#organization'};
  const type={'about-us':'AboutPage',forms:'ContactPage',faqs:'FAQPage',blogs:'CollectionPage'}[k]||'WebPage';
  const page={'@type':type,'@id':url+'#webpage',url,name:p.name,description:p.desc,isPartOf:{'@id':SITE+'/#website'},about:ref,inLanguage:'en'};
  if(k==='homepage')return [ORG,WEBSITE,page,...HOME_SERVICES.map(s=>({'@type':'Service',name:PAGES[s].name,url:SITE+pathOf(s),provider:ref}))];
  const g=[page,{'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:SITE+'/'},{'@type':'ListItem',position:2,name:p.name,item:url}]}];
  if(!NOT_SERVICE.has(k))g.push({'@type':'Service',name:p.name,description:p.desc,url,provider:{'@type':'Organization','@id':SITE+'/#organization',name:'Homatico',url:SITE+'/'},areaServed:{'@type':'Country',name:'India'}});
  if(k==='faqs'){const seen=new Set();page.mainEntity=[];for(const d of parse(html).querySelectorAll('details')){const q=decode(text(d.querySelector('summary'))),a=decode(text(d.querySelector('.accordion-body')));if(q&&a&&!seen.has(q)){seen.add(q);page.mainEntity.push({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}})}}}
  return g;
}
const HOME_SERVICES=['smart-homes','smart-surveillance','entrance-automation','lighting','energy-efficiency','sustainable-solutions-homatico','curtains-smart-homes-homatico','networking-smart-homes-homatico','commercial-av-audio-av-solution-homatico'];

/* ---------- write ---------- */
fs.rmSync(OUT,{recursive:true,force:true});
const write=(f,s)=>{f=path.join(OUT,f);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s)};
write('assets/css/site.css',css+'\n');write('assets/js/app.js',js);write('assets/js/legacy-routes.js',legacy);
for(const k in PAGES){const p=PAGES[k];
  p.html=fixHtml(p.html);
  p.html=p.html.replace('Choose a solution to view the original Homatico service content.','Choose a solution to learn more.');
  p.html=p.html.replace(' This static version keeps the original front-end layout; connect the form to your preferred backend when you deploy.','');
  if(!/<h1[\s>]/.test(p.html)&&k!=='blog-article')p.html=p.html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/,'<h1$1>$2</h1>');
  p.name=decode(p.title);p.desc=k==='blog-article'?'An insight from Homatico.':describe(p.html);
}
PAGES['net-zero'].desc='Net zero solutions from Homatico: solar energy and energy efficiency for homes and businesses.';
PAGES.faqs.desc='Answers to common questions about Homatico solar, lighting, smart home, surveillance, AV and entrance automation solutions.';
const list=[];
/* templates for the hourly blog sync, which lives outside the public folder */
const SYNC=path.join(__dirname,'blog-sync');fs.rmSync(SYNC,{recursive:true,force:true});fs.mkdirSync(SYNC+'/templates',{recursive:true});
const template=(f,s)=>fs.writeFileSync(path.join(SYNC,'templates',f),s);
for(const k in PAGES){const p=PAGES[k],url=SITE+pathOf(k),dir=pathOf(k).slice(1),dyn=k==='blog-article';
  must(p.desc,'no description '+k);
  const ld=dyn?'':`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':schema(k,p,p.html)}).replace(/</g,'\\u003c')}</script>\n`;
  const canon=dyn?'':`<link rel="canonical" href="${url}">\n<link rel="alternate" type="text/markdown" href="${url}index.md">\n`;
  write(dir+'index.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.name)} | Homatico</title>
<meta name="description" content="${esc(p.desc)}">
${canon}${k==='homepage'?`<script src="/assets/js/legacy-routes.js?v=${ver(legacy)}"></script>\n`:''}${fonts}
<link rel="stylesheet" href="/assets/css/site.css?v=${ver(css)}">
${ld}</head>
<body>
${header}
<main class="page-shell" id="app"><article class="page-view active" data-slug="${k}">${p.html}</article></main>
${footer}
<script src="/assets/js/app.js?v=${ver(js)}"></script>
</body></html>
`);
  if(dyn){
    let t=fs.readFileSync(path.join(OUT,dir+'index.html'),'utf8');
    t=swap(t,`<title>${esc(p.name)} | Homatico</title>`,'<title>%%TITLE%% | Homatico</title>');
    t=swap(t,`content="${esc(p.desc)}">\n`,'content="%%DESCRIPTION%%">\n<link rel="canonical" href="%%URL%%">\n<link rel="alternate" type="text/markdown" href="%%URL%%index.md">\n');
    t=swap(t,'</head>','<script type="application/ld+json">%%JSONLD%%</script>\n</head>');
    t=swap(t,'<div class="blog-loading">Loading article…</div>','%%HEAD%%');
    t=swap(t,'<div id="blogArticleBody"></div>','<div id="blogArticleBody">%%BODY%%</div>');
    template('article.html',t);
    continue;
  }
  write(dir+'index.md',toMarkdown(k,p.html,url));
  list.push({path:pathOf(k),url,title:p.name,description:p.desc,k});
}
list.sort((a,b)=>(b.k==='homepage')-(a.k==='homepage'));
write('assets/data/pages.json',JSON.stringify(list.map(({k,...r})=>r),null,1)+'\n');
write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${list.map(p=>`  <url><loc>${p.url}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt',`User-agent: *\nContent-Signal: search=yes, ai-train=yes\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
const line=p=>`- [${p.title}](${p.url}): ${p.description}`;
write('llms.txt',`# Homatico\n\n> Homatico (Homatico Smart Solutions Pvt Ltd) is a smart automation company in Bengaluru, India, founded in 2017. It brings lighting, security, energy, AV, access, curtains and networking together for homes and businesses.\n\nContact: +91 861 893 1611, contact@homatico.com. Every page is also available as Markdown: add \`index.md\` to its URL, or send \`Accept: text/markdown\`. A read-only MCP server is at ${SITE}/mcp.\n\n## Company\n\n${list.filter(p=>['homepage','about-us','forms','faqs','blogs'].includes(p.k)).map(line).join('\n')}\n\n## Solutions\n\n${list.filter(p=>!NOT_SERVICE.has(p.k)).map(line).join('\n')}\n\n## Legal\n\n${list.filter(p=>/privacy|terms/.test(p.k)).map(line).join('\n')}\n`);
write('.well-known/mcp/server-card.json',JSON.stringify({name:'homatico',title:'Homatico',version:'1.0.0',description:'Read-only search and page access for homatico.com.',serverInfo:{name:'homatico',title:'Homatico',version:'1.0.0'},protocolVersion:'2025-06-18',transport:{type:'streamable-http',endpoint:SITE+'/mcp'},url:SITE+'/mcp',authentication:{required:false},capabilities:{tools:{}},tools:[{name:'search_pages',description:'Search the public pages of homatico.com.'},{name:'get_page',description:'Read one page of homatico.com as Markdown.'}]},null,2)+'\n');
write('mcp.php',fs.readFileSync(path.join(__dirname,'src/mcp.php')));write('.htaccess',fs.readFileSync(path.join(__dirname,'src/htaccess')));
console.log(list.length+' pages');
for(const [t,f] of [['blogs.html','blogs/index.html'],['blogs.md','blogs/index.md'],['sitemap.xml','sitemap.xml'],['llms.txt','llms.txt'],['pages.json','assets/data/pages.json']])template(t,fs.readFileSync(path.join(OUT,f),'utf8'));
fs.writeFileSync(path.join(SYNC,'sync.php'),swap(fs.readFileSync(path.join(__dirname,'src/blog-sync/sync.php'),'utf8'),'%%FEED%%',js.match(/BLOG_API='([^']+)'/)[1]));
