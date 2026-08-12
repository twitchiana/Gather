(() => {
  const PAUSE_EDAMAM=true;
  const style=document.createElement('style');
  style.textContent=`
    .recipe-source-state{margin:-7px 0 12px;padding:9px 12px;border-radius:12px;font-size:12px;font-weight:800;line-height:1.3;background:#eee9df;color:var(--muted)}
    .recipe-source-state.ok{background:#e3efe0;color:#28452d}.recipe-source-state.warn{background:#fff0df;color:#714116}
  `;
  document.head.appendChild(style);

  function notice(){
    let n=document.getElementById('recipeSourceState');
    if(!n){
      n=document.createElement('div');
      n.id='recipeSourceState';
      n.className='recipe-source-state';
      const recipes=document.getElementById('recipes');
      if(recipes)recipes.insertAdjacentElement('beforebegin',n);
    }
    return n;
  }
  function setState(kind,text){const n=notice();n.className='recipe-source-state '+kind;n.textContent=text;}
  setState(PAUSE_EDAMAM?'warn':'','Recipe feed: backup library — Edamam paused while plan is updated');

  const nativeFetch=window.fetch.bind(window);
  window.fetch=async function(input,init){
    const url=typeof input==='string'?input:(input&&input.url)||'';
    if(PAUSE_EDAMAM&&url.includes('/functions/v1/gather-recipes')&&url.includes('mode=search')){
      setState('warn','Recipe feed: backup library — Edamam paused while plan is updated');
      return new Response(JSON.stringify({error:'Recipe feed paused while Edamam plan is updated'}),{status:503,headers:{'Content-Type':'application/json'}});
    }
    const response=await nativeFetch(input,init);
    if(url.includes('/functions/v1/gather-recipes')&&url.includes('mode=search')){
      if(response.ok){
        try{
          const d=await response.clone().json();
          if(Array.isArray(d.recipes)&&d.recipes.length){setState('ok','Recipe feed: social-style Edamam recipes');}
          else setState('warn','Recipe feed: backup library — Edamam returned no recipes');
        }catch(e){setState('warn','Recipe feed: backup library — recipe service response could not be read');}
      }else{
        setState('warn','Recipe feed: backup library — Edamam plan is blocking recipe search');
      }
    }
    return response;
  };
})();
