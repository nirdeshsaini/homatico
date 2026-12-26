

const HOME_SCENES={
  arrive:{img:'/images/generated/home-arrive-v2.png',kicker:'Welcome scene',title:'A smarter welcome home.',body:'Access, lighting and comfort settings can respond as you arrive.'},
  relax:{img:'/images/generated/home-relax.jpg',kicker:'Relax scene',title:'Comfort shifts with your evening.',body:'Lighting, curtains, climate, and selected AV settings move together for a calmer atmosphere.'},
  movie:{img:'/images/generated/home-movie.jpg',kicker:'Entertainment scene',title:'One command. The room becomes a cinema.',body:'Lighting dims, curtains close, and the AV environment comes alive as one coordinated experience.'},
  away:{img:'/images/generated/home-away.jpg',kicker:'Away scene',title:'Your home stays alert while you are away.',body:'Security, access, and selected energy settings shift into a protected away state together.'}
};
let revealObserver;
function initPageEnhancements(route){
  if(revealObserver)revealObserver.disconnect();
  const els=[...document.querySelectorAll('.reveal')];
  if('IntersectionObserver' in window){revealObserver=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-visible');revealObserver.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -30px 0px'});els.forEach(el=>revealObserver.observe(el));}else{els.forEach(el=>el.classList.add('is-visible'))}
  if(route==='homepage'){
    document.querySelectorAll('.scene-button').forEach(btn=>btn.addEventListener('click',()=>{const d=HOME_SCENES[btn.dataset.scene];if(!d)return;document.querySelectorAll('.scene-button').forEach(x=>x.classList.remove('active'));btn.classList.add('active');const img=document.getElementById('sceneImage');img.style.opacity='.2';setTimeout(()=>{img.src=d.img;img.alt=d.title;img.style.opacity='1';document.getElementById('sceneKicker').textContent=d.kicker;document.getElementById('sceneTitle').textContent=d.title;document.getElementById('sceneBody').textContent=d.body;},140)}));
    const v=document.querySelector('.hero-video');if(v){v.play().catch(()=>{});}
  }
}
function setupLeadModal(){
  const modal=document.getElementById('leadModal'),close=document.getElementById('leadClose');if(!modal||!close)return;
  const dismiss=()=>{modal.classList.remove('open');modal.setAttribute('aria-hidden','true');sessionStorage.setItem('homaticoLeadSeen','1')};
  close.addEventListener('click',dismiss);modal.addEventListener('click',e=>{if(e.target===modal)dismiss()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('open'))dismiss()});
  if(!sessionStorage.getItem('homaticoLeadSeen'))setTimeout(()=>{modal.classList.add('open');modal.setAttribute('aria-hidden','false');modal.querySelector('input')?.focus();sessionStorage.setItem('homaticoLeadSeen','1')},7000);
}
setupLeadModal();

function normalizeRoute(){return document.querySelector('.page-view').dataset.slug;}
initPageEnhancements(normalizeRoute());
document.getElementById('menuToggle').addEventListener('click',()=>{const n=document.getElementById('mainNav');n.classList.toggle('open');document.body.classList.toggle('menu-open',n.classList.contains('open'));});
document.querySelectorAll('.nav-drop>button').forEach(b=>b.addEventListener('click',()=>b.parentElement.classList.toggle('open')));
function staticForm(e){e.preventDefault();const f=new FormData(e.target);const subject=encodeURIComponent(f.get('subject')||'Website enquiry');const body=encodeURIComponent('Name: '+(f.get('name')||'')+'\nPhone: '+(f.get('phone')||'')+'\nEmail: '+(f.get('email')||'')+'\n\n'+(f.get('message')||''));location.href='mailto:contact@homatico.com?subject='+subject+'&body='+body;return false;}

(function(){
  function enhance(){
    const page=document.querySelector('.page-view.active'); if(!page)return;
    // Close legacy expanded cards and build compact grids automatically.
    page.querySelectorAll('details[open]').forEach(d=>d.removeAttribute('open'));
    page.querySelectorAll('.e-container').forEach(el=>{if(!el.children.length&&!el.textContent.trim())el.style.display='none'});
    page.querySelectorAll('.e-container.row').forEach(row=>{
      const kids=[...row.children].filter(x=>x.classList?.contains('e-container'));
      if(kids.length>=2 && kids.every(k=>k.querySelector('.icon-box'))){row.classList.add('smart-card-grid');if(kids.length===5)row.classList.add('cards-5');}
    });
    // FAQ: mark wrappers so the huge legacy padding disappears.
    page.querySelectorAll('.faq-list').forEach(f=>{let sec=f.closest('.legacy-section');if(sec)sec.classList.add('faq-zone');});
    // Consultation CTAs go to the form on the current page.
    const formJump=(e)=>{e.preventDefault();const form=document.querySelector('.page-view.active #contact');if(form){form.scrollIntoView({behavior:'smooth',block:'start'});}else{location.href='/contact/';}};
    [...page.querySelectorAll('a,button')].filter(el=>/book a consultation|contact us|get a custom quotation/i.test(el.textContent.trim())).forEach(el=>{if(!el.dataset.formWired){el.dataset.formWired='1';el.addEventListener('click',formJump)}});
    const header=document.querySelector('.header-cta');if(header&&!header.dataset.formWired){header.dataset.formWired='1';header.addEventListener('click',formJump)}
    // Homepage ecosystem rows: make plus/arrow meaningful.
    page.querySelectorAll('.eco-row').forEach((row,i)=>{if(row.dataset.wired)return;row.dataset.wired='1';row.setAttribute('role','button');row.tabIndex=0;const detail=document.createElement('div');detail.className='eco-detail';detail.textContent=[
      'Sensors and schedules understand presence, time, light levels, access events, and selected user preferences.',
      'Homatico combines those signals with customised automation logic designed for the way the space is used.',
      'Connected systems respond together, turning multiple device actions into one coordinated scene.'
    ][i]||'';row.appendChild(detail);const act=()=>{if(i===2){document.querySelector('.scene-wrap')?.scrollIntoView({behavior:'smooth',block:'center'});return;}row.classList.toggle('expanded');row.setAttribute('aria-expanded',row.classList.contains('expanded'));};row.addEventListener('click',act);row.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act()}})});
    // Solution card reveals from left / right once in viewport.
    const tiles=[...page.querySelectorAll('.solution-tile')];if(tiles.length){if('IntersectionObserver'in window){const ob=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add('tile-visible');ob.unobserve(x.target)}}),{threshold:.12});tiles.forEach(t=>ob.observe(t));}else tiles.forEach(t=>t.classList.add('tile-visible'));}
    // Facts counter.
    if(page.dataset.slug==='about-us'){
      const wrap=page.querySelector('.element-b24ac58');
      const startFacts=()=>{const facts=[...page.querySelectorAll('.element-b24ac58 h3')];facts.forEach(el=>{if(el.dataset.counted)return;const raw=el.textContent;const target=parseInt(raw.replace(/\D/g,''),10);if(!target)return;el.dataset.counted='1';const fmt=n=>new Intl.NumberFormat('en-IN').format(n)+' +';const duration=1300,start=performance.now();const run=now=>{const p=Math.min(1,(now-start)/duration);const eased=1-Math.pow(1-p,3);el.textContent=fmt(Math.round(target*eased));if(p<1)requestAnimationFrame(run)};if(matchMedia('(prefers-reduced-motion: reduce)').matches)el.textContent=fmt(target);else requestAnimationFrame(run);});};
      if(wrap&&'IntersectionObserver'in window){const fo=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){startFacts();fo.disconnect()}}),{threshold:.25});fo.observe(wrap)}else startFacts();
    }
  }
  window.addEventListener('hashchange',()=>setTimeout(enhance,30));
  window.addEventListener('load',()=>setTimeout(enhance,30));
  setTimeout(enhance,80);
})();

(function(){
  const PHONE='tel:+918618931611';
  function applyClientPolish(){
    const page=document.querySelector('.page-view.active');
    if(!page)return;
    /* Bright Book a call buttons always dial the footer number. */
    [...page.querySelectorAll('a,button')].forEach(el=>{
      if(/^book a call$/i.test((el.textContent||'').trim())){
        el.classList.add('book-call-button');
        if(el.tagName==='A') el.setAttribute('href',PHONE);
        else if(!el.dataset.callWired){el.dataset.callWired='1';el.addEventListener('click',()=>{location.href=PHONE});}
      }
    });
    /* Remove the repeated star-in-green-square placeholder, but retain real service icons. */
    page.querySelectorAll('.icon-fallback').forEach(star=>{
      if((star.textContent||'').trim()==='✦'){
        const parent=star.closest('.icon-box-icon,.standalone-icon,.widget-icon');
        if(parent) parent.classList.add('sparkle-only');
      }
    });
    /* Broaden the premium grid treatment to repetitive card rows. */
    page.querySelectorAll('.e-container.row').forEach(row=>{
      const kids=[...row.children].filter(x=>x.classList&&x.classList.contains('e-container'));
      if(kids.length>=2 && kids.every(k=>k.querySelector('.icon-box')||k.querySelector('.accordions'))){row.classList.add('premium-card-grid');}
    });
  }
  window.addEventListener('hashchange',()=>setTimeout(applyClientPolish,70));
  window.addEventListener('load',()=>setTimeout(applyClientPolish,70));
  setTimeout(applyClientPolish,120);
})();

(function(){
  const PHONE='tel:+918618931611';
  function openEnquiryForm(){
    const modal=document.getElementById('leadModal');
    if(!modal)return;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden','false');
    setTimeout(()=>modal.querySelector('input')?.focus(),60);
  }
  function wire(){
    const page=document.querySelector('.page-view.active');
    if(!page)return;
    page.querySelectorAll('a,button').forEach(el=>{
      const txt=(el.textContent||'').replace(/\s+/g,' ').trim();
      if(/^book a call$/i.test(txt)){
        el.classList.add('book-call-button');
        if(el.tagName==='A')el.setAttribute('href',PHONE);
        if(!el.dataset.directCall){
          el.dataset.directCall='1';
          el.addEventListener('click',e=>{
            if(el.tagName!=='A')e.preventDefault();
            location.href=PHONE;
          });
        }
      }
      if(/^contact us$/i.test(txt)){
        if(el.tagName==='A')el.setAttribute('href','/contact/');
        if(!el.dataset.enquiryWired){
          el.dataset.enquiryWired='1';
          el.addEventListener('click',e=>{e.preventDefault();openEnquiryForm();});
        }
      }
    });
    document.querySelectorAll('.js-form-cta').forEach(el=>{
      if(!el.dataset.modalWired){
        el.dataset.modalWired='1';
        el.addEventListener('click',e=>{e.preventDefault();openEnquiryForm();});
      }
    });
  }
  window.addEventListener('load',()=>setTimeout(wire,80));
  window.addEventListener('hashchange',()=>setTimeout(wire,80));
  setTimeout(wire,140);
})();

(function(){
  const BLOG_API='https://script.google.com/macros/s/AKfycby-pVLEnQAiElXc9s-B8YTztKllNcMo1hI3i_Rj0-swWsdLlC9h4YgwTnVw1A0x23wPGA/exec';
  const LEAD_API='https://script.google.com/macros/s/AKfycbxHsqa6mVUrdqGTZJqB5RBrk8yDS1pr5M03C0WOZwow3COI-Uyp6yEAL214dZI8HWus/exec';
  const PHONE='tel:+918618931611';

  // Dedicated enquiry page. Consultation/contact CTAs route here; they never open the popup.
  

  

  

  // Remove the popup-triggering behavior from consultation/contact clicks. Capture phase wins over old listeners.
  document.addEventListener('click',function(e){
    const el=e.target.closest('a,button'); if(!el)return;
    const label=(el.textContent||'').replace(/\s+/g,' ').trim();
    if(/^(book a consultation|contact us|get a custom quotation(?: for your home)?)$/i.test(label)||el.classList.contains('js-form-cta')){
      e.preventDefault();e.stopImmediatePropagation();location.href='/contact/';return;
    }
    if(/^book a call$/i.test(label)){
      el.classList.add('book-call-button');
      if(el.tagName==='A')el.setAttribute('href',PHONE);
    }
  },true);

  function prepareBookCallButtons(){
    document.querySelectorAll('.page-view.active a,.page-view.active button').forEach(el=>{const t=(el.textContent||'').replace(/\s+/g,' ').trim();if(/^book a call$/i.test(t)){el.classList.add('book-call-button');if(el.tagName==='A')el.href=PHONE;}});
  }

  // Submit both the dedicated form and the startup popup directly to the private Google Sheet backend.
  window.staticForm=function(e){
    e.preventDefault();
    const form=e.target,button=form.querySelector('button[type="submit"]');
    let status=form.querySelector('.form-status');if(!status){status=document.createElement('div');status.className='form-status';button?.insertAdjacentElement('afterend',status)}
    const fd=new FormData(form);
    const name=(fd.get('name')||'').toString().trim(), phone=(fd.get('phone')||'').toString().trim(), email=(fd.get('email')||'').toString().trim();
    if(name.length<2){status.textContent='Please enter your name.';status.className='form-status err';return false}
    if(phone.replace(/\D/g,'').length<7){status.textContent='Please enter a valid phone number.';status.className='form-status err';return false}
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){status.textContent='Please enter a valid email address.';status.className='form-status err';return false}
    const payload=new URLSearchParams();
    payload.set('name',name);payload.set('phone',phone);payload.set('email',email);payload.set('city',(fd.get('city')||'').toString());
    payload.set('service',(fd.get('service')||fd.get('subject')||'Website Enquiry').toString());payload.set('message',(fd.get('message')||'').toString());
    payload.set('pageUrl',location.href);payload.set('source','Homatico Website');payload.set('website',(fd.get('website')||'').toString());
    if(button){button.disabled=true;button.dataset.oldText=button.textContent;button.textContent='Submitting…'}status.textContent='';status.className='form-status';
    fetch(LEAD_API,{method:'POST',mode:'no-cors',body:payload}).then(()=>{
      status.textContent='Thank you. Your enquiry has been submitted.';status.className='form-status ok';form.reset();
      if(form.closest('#leadModal'))setTimeout(()=>{document.getElementById('leadModal')?.classList.remove('open');document.getElementById('leadModal')?.setAttribute('aria-hidden','true')},1200);
    }).catch(()=>{status.textContent='We could not submit the enquiry. Please call +91 861 893 1611.';status.className='form-status err';}).finally(()=>{if(button){button.disabled=false;button.textContent=button.dataset.oldText||'Submit'}});
    return false;
  };

  // Add spam honeypot to any legacy/popup form without changing its visual layout.
  function enhanceForms(){document.querySelectorAll('form[onsubmit*="staticForm"]').forEach(form=>{if(!form.querySelector('[name="website"]')){const hp=document.createElement('input');hp.name='website';hp.tabIndex=-1;hp.autocomplete='off';hp.setAttribute('aria-hidden','true');hp.style.cssText='position:absolute;left:-9999px;opacity:0;width:1px;height:1px';form.appendChild(hp)}})}

  function imageForBlog(blog){
    const provided=(blog.imagePath||'').trim(); if(provided)return provided.replace(/^images\//,'/images/');
    const s=((blog.category||'')+' '+(blog.title||'')+' '+(blog.primaryKeyword||'')+' '+(blog.secondaryKeywords||'')).toLowerCase();
    if(/cctv|security|surveillance|video analytics|facial|access control|smart lock|door lock|biometric|intrusion/.test(s))return '/images/generated/blog-security.png';
    if(/network|wi-fi|wifi|thread|matter|router|ethernet|connectivity|infrastructure/.test(s))return '/images/generated/blog-networking.png';
    if(/light|lighting|dimming|illumination|human centric|occupancy sensing|motion sensing/.test(s))return '/images/generated/blog-lighting.png';
    if(/av|audio|video conferencing|theatre|theater|cinema|sound|speaker|display|commercial av/.test(s))return '/images/generated/blog-av.png';
    if(/energy|hvac|climate|efficiency|sustain|solar|power management|air conditioning/.test(s))return '/images/generated/blog-energy.png';
    if(/automation|smart home|smart living|curtain|blind|shade|scene|knx|connected home/.test(s))return '/images/generated/blog-automation.png';
    return '/images/generated/blog-default.png';
  }
  function esc(s){return String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
  function fmtDate(d){try{return new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(new Date(d))}catch(_){return ''}}
  function safeArticleHtml(html){
    const doc=new DOMParser().parseFromString('<div>'+String(html||'')+'</div>','text/html'),root=doc.body.firstElementChild,allowed=new Set(['P','H2','H3','UL','OL','LI','STRONG','EM']);
    [...root.querySelectorAll('*')].forEach(el=>{if(!allowed.has(el.tagName)){el.replaceWith(...el.childNodes)}else{[...el.attributes].forEach(a=>el.removeAttribute(a.name))}});return root.innerHTML;
  }
  function sourceNames(raw){
    const names=[];
    String(raw||'').split(/\n+/).map(x=>x.trim()).filter(Boolean).forEach(line=>{
      const parts=line.split('|').map(x=>x.trim()).filter(Boolean);
      let name='';
      if(parts.length>=2)name=parts[1];
      if(!name){
        const m=line.match(/https?:\/\/([^\/]+)/i);
        if(m)name=m[1].replace(/^www\./,'');
      }
      if(!name){
        name=line.replace(/https?:\/\/\S+/g,'').replace(/\s*[—-]\s*\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}.*$/,'').trim();
      }
      name=name.replace(/^www\./,'').trim();
      if(name&&!names.some(n=>n.toLowerCase()===name.toLowerCase()))names.push(name);
    });
    return names.slice(0,12);
  }

  function blogCard(b,home=false){return `<article class="${home?'insight-card':'blog-card'}" data-category="${esc(b.category||'Technology')}"><img loading="lazy" src="${esc(imageForBlog(b))}" alt="${esc(b.imageAltText||b.title||'Homatico insight')}"><div class="${home?'insight-card-body':'blog-card-body'}"><div class="blog-meta">${esc(b.category||'Technology')} · ${esc(fmtDate(b.publishDate))}</div><h3>${esc(b.title||'Homatico insight')}</h3><p>${esc(b.excerpt||'')}</p><a class="blog-read" href="/blog-article/?slug=${encodeURIComponent(b.slug||'')}">Read insight →</a></div></article>`}
  async function fetchBlogs(limit){const u=BLOG_API+(limit?('?limit='+encodeURIComponent(limit)):'');const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw new Error('Blog API '+r.status);return r.json()}

  function ensureHomeInsights(){ /* Blogs intentionally kept off the homepage. */ }

  function wireBlogFilters(box){const filters=document.getElementById('blogFilters');if(filters.dataset.wired)return;filters.dataset.wired='1';filters.addEventListener('click',e=>{const btn=e.target.closest('.blog-filter');if(!btn)return;filters.querySelectorAll('.blog-filter').forEach(x=>x.classList.toggle('active',x===btn));const cat=btn.dataset.cat;box.querySelectorAll('.blog-card').forEach(card=>card.style.display=(cat==='All'||card.dataset.category===cat)?'flex':'none')})}
  async function initBlogArchive(){
    const page=document.querySelector('.page-view.active[data-slug="blogs"]'),box=document.getElementById('blogArchive');if(!page||!box)return;
    if(box.querySelector('.blog-card')){wireBlogFilters(box);return}
    try{const data=await fetchBlogs(),blogs=data.blogs||[];if(!blogs.length){box.innerHTML='<div class="blog-empty">No published insights yet.</div>';return}box.innerHTML=blogs.map(b=>blogCard(b)).join('');
      const cats=['All',...new Set(blogs.map(b=>b.category||'Technology'))],filters=document.getElementById('blogFilters');filters.innerHTML=cats.map((c,i)=>`<button class="blog-filter${i===0?' active':''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');filters.addEventListener('click',e=>{const btn=e.target.closest('.blog-filter');if(!btn)return;filters.querySelectorAll('.blog-filter').forEach(x=>x.classList.toggle('active',x===btn));const cat=btn.dataset.cat;box.querySelectorAll('.blog-card').forEach(card=>card.style.display=(cat==='All'||card.dataset.category===cat)?'flex':'none')});
    }catch(err){box.innerHTML='<div class="blog-empty">Insights are temporarily unavailable. Please try again shortly.</div>'}
  }

  async function initBlogArticle(){
    const page=document.querySelector('.page-view.active[data-slug="blog-article"]');if(!page||page.querySelector('#blogArticleHead h1'))return;
    const raw=location.search,slug=new URLSearchParams(raw).get('slug')||'',head=document.getElementById('blogArticleHead'),body=document.getElementById('blogArticleBody');if(!slug){head.innerHTML='<h1>Insight not found.</h1>';return}
    try{const r=await fetch(BLOG_API+'?slug='+encodeURIComponent(slug),{cache:'no-store'}),data=await r.json(),b=data.blog;if(!b){head.innerHTML='<h1>Insight not found.</h1>';return}
      document.title=(b.metaTitle||b.title)+' | Homatico';const canon=document.createElement('link');canon.rel='canonical';canon.href=location.origin+'/blog-article/?slug='+encodeURIComponent(slug);document.head.appendChild(canon);let md=document.querySelector('meta[name="description"]');if(md)md.content=b.metaDescription||b.excerpt||'';
      head.innerHTML=`<div class="blog-meta">${esc(b.category||'Technology')} · ${esc(fmtDate(b.publishDate))}</div><h1>${esc(b.title)}</h1><p class="lead">${esc(b.excerpt||'')}</p>`;
      const faqs=Array.isArray(b.faq)?b.faq:[];body.innerHTML=`<img class="blog-hero-image" src="${esc(imageForBlog(b))}" alt="${esc(b.imageAltText||b.title)}"><div class="blog-article-wrap"><article class="blog-article-content">${safeArticleHtml(b.articleHtml||'')}</article>${faqs.length?`<section class="blog-faq"><h2>Frequently asked questions</h2>${faqs.map(f=>`<details><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('')}</section>`:''}${sourceNames(b.sources).length?`<section class="blog-sources"><h3>Sources</h3><ul class="blog-source-list">${sourceNames(b.sources).map(name=>`<li>${esc(name)}</li>`).join('')}</ul></section>`:''}</div>`;
      document.getElementById('blogStructuredData')?.remove();const ld=document.createElement('script');ld.id='blogStructuredData';ld.type='application/ld+json';ld.textContent=JSON.stringify({'@context':'https://schema.org','@type':'BlogPosting',headline:b.title,description:b.metaDescription||b.excerpt,datePublished:b.publishDate,author:{'@type':'Organization',name:'Homatico'},publisher:{'@type':'Organization',name:'Homatico'},image:new URL(imageForBlog(b),location.href).href});document.head.appendChild(ld);
    }catch(err){head.innerHTML='<h1>Unable to load this insight.</h1><p class="lead">Please return to the Insights page and try again.</p>'}
  }

  function afterRender(){prepareBookCallButtons();enhanceForms();const route=typeof normalizeRoute==='function'?normalizeRoute():'';if(route==='blogs')initBlogArchive();if(route==='blog-article')initBlogArticle()}
  window.addEventListener('hashchange',()=>setTimeout(afterRender,110));window.addEventListener('load',()=>setTimeout(afterRender,140));setTimeout(afterRender,180);
})();

/* WebMCP: tools for in-browser agents. Skipped when the browser has no modelContext. */
(function(){
  const mc=navigator.modelContext||document.modelContext;
  if(!mc||typeof mc.registerTool!=='function')return;
  const text=t=>({content:[{type:'text',text:t}]});
  const register=tool=>{try{const r=mc.registerTool(tool);if(r&&r.catch)r.catch(()=>{});}catch(_){ }};
  register({
    name:'find_homatico_page',
    description:'Find Homatico pages about a product, service or topic, such as curtains, CCTV or boom barriers. Returns page titles, URLs and summaries.',
    inputSchema:{type:'object',properties:{query:{type:'string',description:'Words to look for'}},required:['query']},
    annotations:{readOnlyHint:true},
    async execute({query}){
      const words=String(query||'').toLowerCase().split(/\W+/).filter(Boolean);
      const pages=await (await fetch('/assets/data/pages.json')).json();
      const hits=pages.map(p=>({p,n:words.filter(w=>(p.title+' '+p.description).toLowerCase().includes(w)).length})).filter(x=>x.n).sort((a,b)=>b.n-a.n).slice(0,8);
      return text(hits.length?hits.map(({p})=>p.title+': '+p.url+'\n'+p.description).join('\n\n'):'No matching page.');
    }
  });
  register({
    name:'prepare_consultation_request',
    description:'Open the Homatico consultation form and fill in the contact details. It does not send anything: the person reviews the form and submits it.',
    inputSchema:{type:'object',properties:{name:{type:'string'},phone:{type:'string'},email:{type:'string'}},required:['name','phone']},
    async execute(input){
      const modal=document.getElementById('leadModal'),form=modal&&modal.querySelector('form');
      if(!form)return text('The form is not available on this page. Use https://homatico.com/contact/.');
      ['name','phone','email'].forEach(k=>{if(input[k]&&form.elements[k])form.elements[k].value=input[k];});
      modal.classList.add('open');modal.setAttribute('aria-hidden','false');
      return text('The form is open and filled in. The person needs to review it and press "Request a consultation".');
    }
  });
})();
