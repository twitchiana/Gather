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
    .edamam-credit{display:flex;justify-content:flex-end;margin:8px 0 0;min-height:22px}.edamam-credit #edamam-badge{transform:scale(.72);transform-origin:right top}
  `;
  document.head.appendChild(style);

  if(!document.querySelector('script[src*="developer.edamam.com/attribution/badge.js"]')){
    const badgeScript=document.createElement('script');badgeScript.src='https://developer.edamam.com/attribution/badge.js';badgeScript.async=true;document.head.appendChild(badgeScript);
  }
  if(!document.getElementById('gatherEdamamCredit')){
    const credit=document.createElement('div');credit.id='gatherEdamamCredit';credit.className='edamam-credit';credit.innerHTML='<div id="edamam-badge" data-color="transparent"></div>';
    document.getElementById('recipes')?.insertAdjacentElement('afterend',credit);
  }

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
    if(b)b.innerHTML='<div class="loading">Finding TikTok/Pinterest-style dinner ideas…</div>';
    try{
      const url=RECIPE_API+'?mode=search&household='+encodeURIComponent(HOUSE);
      const r=await fetch(url,{cache:'no-store'});
      const d=await r.json();
      if(!r.ok||!Array.isArray(d.recipes)||!d.recipes.length)throw new Error(d?.detail||d?.error||'No recipes returned');
      if(sig!==searchSignature()){loading=false;return fetchPool(true)}
      pool=d.recipes;
      poolSig=sig;
      renderKey='';
      loading=false;
      renderRecipes(true);
      const status=document.getElementById('status');
      if(status)status.textContent='Shared + synced · social-style For You feed';
    }catch(e){
      console.error('Gather recipe engine:',e);
      loading=false;failed=true;
      const status=document.getElementById('status');
      if(status)status.textContent='Edamam free feed unavailable — using backup recipes';
      fallbackRenderRecipes(true);
    }
  }

  function updateCardVotes(card,ro){
    const v=(state.votes||{})[ro.id]||{},matched=v.a==='yes'&&v.b==='yes';
    card.querySelectorAll('[data-person][data-value]').forEach(btn=>{
      const current=v[btn.dataset.person];
      btn.className=(current===btn.dataset.value?'active ':'')+btn.dataset.value;
    });
    let flag=card.querySelector('.matchflag');
    if(matched&&!flag){flag=el('div','matchflag','♥ You both want this');card.querySelector('.recipefoot')?.append(flag)}
    if(!matched&&flag)flag.remove();
  }

  function currentMobileIndex(){
    const grid=document.getElementById('recipes');
    if(!grid||!window.matchMedia('(max-width:620px)').matches)return 0;
    const cards=[...grid.querySelectorAll('.recipe')];
    if(!cards.length)return 0;
    let best=0,bestDist=Infinity;
    cards.forEach((card,i)=>{const d=Math.abs(card.offsetLeft-grid.scrollLeft-grid.offsetLeft);if(d<bestDist){bestDist=d;best=i}});
    return best;
  }

  function restoreMobileIndex(index){
    const grid=document.getElementById('recipes');
    if(!grid||!window.matchMedia('(max-width:620px)').matches)return;
    requestAnimationFrame(()=>{
      const cards=[...grid.querySelectorAll('.recipe')];
      if(!cards.length)return;
      const target=cards[Math.min(index,cards.length-1)];
      grid.scrollTo({left:Math.max(0,target.offsetLeft-grid.offsetLeft),behavior:'smooth'});
    });
  }

  function cardVoteButton(ro,p,v,label,current){
    const b=el('button',(current===v?'active ':'')+v,label);
    b.dataset.person=p;b.dataset.value=v;
    b.onclick=()=>{
      if(v==='no'&&current!=='no'){
        const keepIndex=currentMobileIndex();
        state.votes??={};
        state.votes[ro.id]??={a:null,b:null};
        state.votes[ro.id][p]='no';
        renderRecipes(false);
        restoreMobileIndex(keepIndex);
      }
      const storedMeal=String(ro.id).startsWith('ed:')?{id:ro.id,name:ro.name,thumb:'',area:ro.area}:ro;
      action('vote',{mealId:ro.id,person:p,value:v,meal:storedMeal});
    };
    return b;
  }

  renderRecipes=function(force=false){
    if(failed){fallbackRenderRecipes(force);return}
    const sig=searchSignature();
    if(poolSig!==sig||!pool.length){fetchPool();return}

    const rejected=new Set(rejectedIds());
    const allowed=pool.filter(m=>!rejected.has(String(m.id)));
    shown=allowed.slice(0,6);

    const pref=state.cuisinePref||'any';
    const prefLabels={any:'For You · social-style pescatarian dinners',british_american:'For You · British / American',asian:'For You · Asian',italian:'For You · Italian'};
    const tags=(state.ideas||[]).join(', '),passed=[...rejected].filter(x=>x.startsWith('ed:')||x.startsWith('spoon:')).length;
    const hint=document.getElementById('recipeHint');
    if(hint)hint.textContent=prefLabels[pref]+(tags?' · '+tags:'')+(passed?' · '+passed+' passed this week':'');

    const nextKey=shown.map(x=>String(x.id)).join('|');
    const grid=document.getElementById('recipes');
    if(!grid)return;

    if(!force&&nextKey===renderKey&&grid.querySelector('.recipe')){
      grid.querySelectorAll('.recipe[data-meal-id]').forEach(card=>{
        const m=shown.find(x=>String(x.id)===card.dataset.mealId);
        if(m)updateCardVotes(card,recipeObj(m));
      });
      return;
    }
    renderKey=nextKey;

    grid.innerHTML='';
    if(!shown.length){grid.innerHTML='<div class="loading">No more matches in this batch — tap “New six”.</div>';return}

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
      body.append(foot);card.append(body);grid.append(card);
    });
  };

  openRecipe=async function(mealId){
    const external=String(mealId).startsWith('ed:')||String(mealId).startsWith('spoon:');
    if(!external){fallbackOpenRecipe(mealId);return}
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
  const b=document.getElementById('recipes');if(b)b.innerHTML='<div class="loading">Finding TikTok/Pinterest-style dinner ideas…</div>';
  fetchPool(true);
})();
