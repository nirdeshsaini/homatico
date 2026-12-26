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
