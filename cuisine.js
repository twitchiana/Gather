(() => {
  const labels={any:'Anything',british_american:'British / American',asian:'Asian',italian:'Italian'};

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

  function renderCuisine(){
    const pref=state.cuisinePref||'any';
    document.querySelectorAll('.cuisinebtn').forEach(b=>b.classList.toggle('active',b.dataset.cuisine===pref));
  }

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
})();
