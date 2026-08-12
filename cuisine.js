(() => {
  const AREA='https://www.themealdb.com/api/json/v1/1/filter.php?a=';
  const cuisineAreas={
    british_american:['British','American'],
    asian:['Chinese','Japanese','Thai','Indian','Vietnamese','Malaysian','Filipino','Korean','Indonesian'],
    italian:['Italian']
  };
  const labels={any:'Anything',british_american:'British / American',asian:'Asian',italian:'Italian'};
  const cuisineIds={british_american:new Set(),asian:new Set(),italian:new Set()};

  const style=document.createElement('style');
  style.textContent=`
    .cuisinewrap{margin:-2px 0 16px}.cuisinelabel{font-size:11px;font-weight:900;letter-spacing:.8px;color:var(--muted);margin-bottom:8px}.cuisinebar{display:flex;gap:8px;flex-wrap:wrap}.cuisinebtn{border:1.5px solid var(--ink);background:transparent;border-radius:999px;padding:9px 13px;font-weight:850;font-size:13px}.cuisinebtn.active{background:var(--orange);border-color:var(--orange)}
    .weeknote{font-size:12px;color:var(--muted);text-align:center;margin-top:7px;line-height:1.35}
    @media(max-width:620px){.cuisinebar{flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px;-webkit-overflow-scrolling:touch}.cuisinebtn{flex:0 0 auto}}
  `;
  document.head.appendChild(style);

  const wrap=document.createElement('div');
  wrap.className='cuisinewrap';
  wrap.innerHTML=`<div class="cuisinelabel">CUISINE MOOD</div><div class="cuisinebar">${Object.entries(labels).map(([key,label])=>`<button class="cuisinebtn" data-cuisine="${key}">${label}</button>`).join('')}</div>`;
  const head=document.getElementById('shuffleBtn')?.closest('.sectionhead');
  if(head)head.insertAdjacentElement('afterend',wrap);

  function rejectedIds(){
    return Object.entries(state.votes||{})
      .filter(([,v])=>v&&(v.a==='no'||v.b==='no'))
      .map(([mealId])=>String(mealId))
      .sort();
  }

  const baseScore=score;
  score=function(m,ts){
    let s=baseScore(m,ts);
    const pref=state.cuisinePref||'any';
    if(pref!=='any'&&cuisineIds[pref]?.has(String(m.idMeal)))s+=14;
    return s;
  };

  const baseRecipeKey=recipeKey;
  recipeKey=function(){
    return baseRecipeKey()
      +'|cuisine='+(state.cuisinePref||'any')
      +'|passed='+rejectedIds().join(',');
  };

  const baseChooseRecipes=chooseRecipes;
  chooseRecipes=function(){
    const rejected=new Set(rejectedIds());
    if(!rejected.size)return baseChooseRecipes();
    const originalCatalogue=catalogue;
    catalogue=originalCatalogue.filter(m=>!rejected.has(String(m.idMeal)));
    try{return baseChooseRecipes()}
    finally{catalogue=originalCatalogue}
  };

  const baseRecipeObj=recipeObj;
  recipeObj=function(m){
    const ro=baseRecipeObj(m),mid=String(m.idMeal);
    if(cuisineIds.italian.has(mid))ro.area='Italian';
    else if(cuisineIds.british_american.has(mid))ro.area='British / American';
    else if(cuisineIds.asian.has(mid))ro.area='Asian';
    return ro;
  };

  function renderCuisine(){
    const pref=state.cuisinePref||'any';
    document.querySelectorAll('.cuisinebtn').forEach(b=>b.classList.toggle('active',b.dataset.cuisine===pref));
  }

  const baseRenderRecipes=renderRecipes;
  renderRecipes=function(force=false){
    baseRenderRecipes(force);
    const pref=state.cuisinePref||'any',tags=(state.ideas||[]).join(', '),passed=rejectedIds().length;
    document.getElementById('recipeHint').textContent=(pref==='any'?'Vegetarian ideas':labels[pref]+' preference')+(tags?' · based on: '+tags:' — add tags above to personalise them.')+(passed?' · '+passed+' passed this week':'');
  };

  const baseRenderAll=renderAll;
  renderAll=function(){baseRenderAll();renderCuisine()};

  document.querySelectorAll('.cuisinebtn').forEach(b=>b.addEventListener('click',()=>action('setCuisine',{value:b.dataset.cuisine})));
  renderCuisine();

  const reset=document.getElementById('resetBtn');
  if(reset){
    reset.textContent='↻ Start a new week';
    if(!document.getElementById('weekResetNote')){
      const note=document.createElement('div');
      note.id='weekResetNote';note.className='weeknote';
      note.textContent='Clears this week’s passes, votes, matches, tags and shopping list.';
      reset.insertAdjacentElement('afterend',note);
    }
  }

  async function loadCuisineMaps(){
    try{
      await Promise.all(Object.entries(cuisineAreas).flatMap(([group,areas])=>areas.map(async area=>{
        try{const r=await fetch(AREA+encodeURIComponent(area));const d=await r.json();(d.meals||[]).forEach(m=>cuisineIds[group].add(String(m.idMeal)))}catch(e){}
      })));
      renderRecipes(true);
    }catch(e){}
  }
  loadCuisineMaps();
})();
