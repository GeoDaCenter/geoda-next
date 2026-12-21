// Confirm the active map variable and the suggested title before editing.
module.exports=async function acceptPrompts(){
  for(const control of ['select','input']){
    let prompt;
    for(let i=0;i<250;i++){
      prompt=document.querySelector('.category-editor .cat-prompt[open]');
      if(prompt?.querySelector(control))break;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    if(!prompt?.querySelector(control))throw Error('Missing category '+control);
    prompt.querySelector('.main-action').click();
  }
  return true;
};
