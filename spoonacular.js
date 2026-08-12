(() => {
  const RECIPE_API='https://hvenejdzpyzasaufubyu.supabase.co/functions/v1/gather-recipes';
  const fallbackRenderRecipes=renderRecipes;
  const fallbackOpenRecipe=openRecipe;
  const fallbackRecipeObj=recipeObj;
  let pool=[],poolSig='',loading=false,failed=false,renderKey='';

  const style=document.createElement('style');
  style.textContent=`
    .recipe-meta{display:flex;gap:7px;flex-wrap:wrap;margin:-2px 0 10px;color:var(--muted);font-size:11px;font-weight:800}.recipe-meta span{background:#f2efe9;border-radius:999px;padding:5px 7px}
    .source-link{display:inline-block;margin-top:18px;font-weight:850;text-decoration:underline}
    .engine-note{font-size:11px;color:var(--muted);margin-top:5px}
  `;
  document.head.appendChild(style);

  function rejectedIds(){
    return Object.entries(state.votes||{})
      .filter(([,v])=>v&&(v.a==='no'||v.b==='no'))
      .map(([mealId])=>String(mealId));
  }

  function searchSignature(){
    return JSON.stringify({
      ideas:(state.ideas||[]).map(x=>String(x).trim().toLowerCase()).filter(Boolean),
      cuisine:state.cuisinePref||'any',
      seed:Number(state.recipeSeed)||0
    });
  }

  recipeObj=function(m){
    if(m&&m.id!==undefined&&m.name!==undefined){
      return {id:String(m.id),name:m.name,thumb:m.thumb||'',area:m.area||'Pescatarian',readyInMinutes:m.readyInMinutes||null,sourceName:m.sourceName||''};
    }
    return fallbackRecipeObj(m);
  };

  async function fetchPool(force=false){
    const sig=searchSignature();
    if(loading)return;
    if(!force&&poolSig===sig&&pool.length)return;
    loading=true;failed=false;
    const b=document.getElementById('recipes');
    if(b)b.innerHTML='<div class="loading">Finding familiar pescatarian dinners…</div>';
    try{
      const url=RECIPE_API+'?mode=search&household='+encodeURIComponent(HOUSE);
      const r=await fetch(url,{cache:'no-store'});
      const d=await r.json();
      if(!r.ok||!Array.isArray(d.recipes))throw new Error(d?.detail||d?.error||'Recipe search failed');
      if(sig!==searchSignature()){loading=false;return fetchPool(true)}
      pool=d.recipes;
      poolSig=sig;
      renderKey='';
      loading=false;
      renderRecipes(true);
      const status=document.getElementById('status');
      if(status)status.textContent='Shared + synced · pescatarian recipe library';
    }catch(e){
      console.error('Gather recipe engine:',e);
      loading=false;failed=true;
      const status=document.getElementById('status');
      if(status)status.textContent='New recipe library unavailable — using backup recipes';
      fallbackRenderRecipes(true);
    }
  }

  function cardVoteButton(ro,p,v,label,current){
    const b=el('button',(current===v?'active ':'')+v,label);
    b.dataset.person=p;b.dataset.value=v;
    b.onclick=()=>action('vote',{mealId:ro.id,person:p,value:v,meal:ro});
    return b;
  }

  renderRecipes=function(force=false){
    if(failed){fallbackRenderRecipes(force);return}
    const sig=searchSignature();
    if(poolSig!==sig||!pool.length){fetchPool();return}

    const rejected=new Set(rejectedIds());
    const allowed=pool.filter(m=>!rejected.has(String(m.id)));
    shown=allowed.slice(0,6);
    if(shown.length<6&&!loading)fetchPool(true);

    const pref=state.cuisinePref||'any';
    const prefLabels={any:'Familiar pescatarian dinners',british_american:'British / American',asian:'Asian',italian:'Italian'};
    const tags=(state.ideas||[]).join(', '),passed=[...rejected].filter(x=>x.startsWith('spoon:')).length;
    const hint=document.getElementById('recipeHint');
    if(hint)hint.textContent=prefLabels[pref]+(tags?' · based on: '+tags:'')+(passed?' · '+passed+' passed this week':'');

    const nextKey=JSON.stringify({ids:shown.map(x=>x.id),votes:shown.map(x=>state.votes?.[x.id]||null)});
    if(!force&&nextKey===renderKey)return;
    renderKey=nextKey;

    const b=document.getElementById('recipes');
    if(!b)return;
    b.innerHTML='';
    if(!shown.length){b.innerHTML='<div class="loading">No more matches in this batch — tap “New six”.</div>';return}

    shown.forEach(m=>{
      const ro=recipeObj(m),v=(state.votes||{})[ro.id]||{},matched=v.a==='yes'&&v.b==='yes';
      const card=el('article','recipe');card.dataset.mealId=ro.id;
      const ph=el('div','photo');
      const img=new Image();img.src=ro.thumb;img.alt=ro.name;img.loading='lazy';
      ph.append(img,el('span','area',ro.area||'Pescatarian'));card.append(ph);
      const body=el('div','recipebody');body.append(el('h3','',ro.name));
      const meta=el('div','recipe-meta');
      if(ro.readyInMinutes)meta.append(el('span','',ro.readyInMinutes+' min'));
      meta.append(el('span','','Pescatarian'));
      body.append(meta);
      const view=el('button','view','View recipe →');view.onclick=()=>openRecipe(ro.id);body.append(view);
      const foot=el('div','recipefoot');
      foot.append(el('div','person','TWITCH'));
      const a=el('div','votes');a.append(cardVoteButton(ro,'a','yes','❤️',v.a),cardVoteButton(ro,'a','maybe','🤷',v.a),cardVoteButton(ro,'a','no','✕',v.a));
      foot.append(a,el('div','person','RUBY'));
      const rb=el('div','votes');rb.append(cardVoteButton(ro,'b','yes','❤️',v.b),cardVoteButton(ro,'b','maybe','🤷',v.b),cardVoteButton(ro,'b','no','✕',v.b));
      foot.append(rb);
      if(matched)foot.append(el('div','matchflag','♥ You both want this'));
      body.append(foot);card.append(body);b.append(card);
    });
  };

  openRecipe=async function(mealId){
    if(!String(mealId).startsWith('spoon:')){fallbackOpenRecipe(mealId);return}
    if(failed){fallbackOpenRecipe(mealId);return}
    id('modalBack').classList.add('show');
    id('modalTitle').textContent='Loading…';
    id('modalIngredients').innerHTML='';
    id('modalInstructions').textContent='';
    const old=document.getElementById('sourceRecipeLink');if(old)old.remove();
    try{
      const url=RECIPE_API+'?mode=detail&id='+encodeURIComponent(mealId)+'&household='+encodeURIComponent(HOUSE);
      const r=await fetch(url,{cache:'no-store'}),d=await r.json(),m=d.recipe;
      if(!r.ok||!m)throw new Error(d?.detail||d?.error||'Recipe load failed');
      id('modalImg').src=m.thumb||'';
      id('modalTitle').textContent=m.name;
      id('modalMeta').textContent=[m.area,m.readyInMinutes?m.readyInMinutes+' min':null,m.servings?m.servings+' serves':null,m.sourceName||null].filter(Boolean).join(' · ');
      (m.ingredients||[]).forEach(x=>{
        const amount=x.amount===null||x.amount===undefined?'':String(x.amount);
        id('modalIngredients').append(el('li','',[amount,x.unit,x.name].filter(Boolean).join(' ')));
      });
      id('modalInstructions').textContent=m.instructions||'Open the original recipe for the full method.';
      if(m.sourceUrl){
        const a=document.createElement('a');a.id='sourceRecipeLink';a.className='source-link';a.href=m.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent='View original recipe →';
        id('modalInstructions').insertAdjacentElement('afterend',a);
      }
    }catch(e){
      console.error(e);id('modalTitle').textContent='Could not load recipe';id('modalInstructions').textContent='Try again in a moment.';
    }
  };

  loadCatalogue=function(){return fetchPool(true)};
  pool=[];poolSig='';renderKey='';failed=false;
  const b=document.getElementById('recipes');if(b)b.innerHTML='<div class="loading">Finding familiar pescatarian dinners…</div>';
  fetchPool(true);
})();
