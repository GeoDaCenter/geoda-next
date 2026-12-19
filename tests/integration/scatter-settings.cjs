module.exports=async function confirmScatter(){
  for(let i=0;i<500;i++){
    const ok=document.querySelector('[data-variables40=SCATTER][open] [data-variable-ok]');
    if(ok&&!ok.disabled){ok.click();return}
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Scatter Plot Variables unavailable');
};
