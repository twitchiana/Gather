(() => {
  function passedIds(){
    return Object.entries(state.votes||{})
      .filter(([,v])=>v&&(v.a==='no'||v.b==='no'))
      .map(([id])=>String(id))
      .sort();
  }

  const baseRecipeKey=recipeKey;
  recipeKey=function(){
    return baseRecipeKey()+'|passed='+passedIds().join(',');
  };

  const baseChooseRecipes=chooseRecipes;
  chooseRecipes=function(){
    const passed=new Set(passedIds());
    if(!passed.size)return baseChooseRecipes();
    const original=catalogue;
    catalogue=original.filter(m=>!passed.has(String(m.idMeal)));
    try{return baseChooseRecipes()}
    finally{catalogue=original}
  };

  voteBtn=function(ro,p,v,label,current){
    const b=el('button',(current===v?'active ':'')+v,label);
    b.dataset.person=p;b.dataset.value=v;
    b.onclick=()=>{
      if(v==='no'&&current!=='no'){
        state.votes??={};
        state.votes[ro.id]??={a:null,b:null};
        state.votes[ro.id][p]='no';
        shownKey='';
        renderRecipes(true);
      }
      action('vote',{mealId:ro.id,person:p,value:v,meal:ro});
    };
    return b;
  };
})();
