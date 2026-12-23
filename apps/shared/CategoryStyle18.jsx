import React from 'react';
export function CategoryStyle(){
  return <style>{`
    .category-editor{height:100%;overflow:auto;padding:18px 20px;box-sizing:border-box;
      background:#f5f8fb;color:#203e56;text-align:left;font:13px/1.4 system-ui,sans-serif}
    .category-editor *{box-sizing:border-box}
    .category-editor header,.category-editor .cat-actions,.category-editor .cat-range {
      display:flex;gap:8px;align-items:center;justify-content:space-between;
      min-width:0;background:none;padding:0;flex-wrap:wrap}
    .category-editor h2,.category-editor h3{margin:0 0 8px;text-align:left;color:#153f62;font:650 19px/1.3 system-ui}
    .category-editor h3{font-size:14px;margin-top:12px}
    .category-editor h3:first-child{margin-top:0}
    .category-editor .cat-body{display:grid;grid-template-columns:minmax(360px,1.14fr) minmax(210px,1fr);
      align-items:start;gap:15px;margin-top:10px}
    .category-editor :is(fieldset,form,.cat-chart){min-width:0;padding:16px;background:white;
      border:1px solid #d0dce6;border-radius:9px;box-shadow:0 3px 12px #22456609}
    .category-editor form{max-width:450px;margin:5% auto}
    .category-editor .cat-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 14px;margin:12px 0}
    .category-editor label{display:grid;gap:4px;font-weight:550;min-width:0}
    .category-editor label.cat-check{display:flex;align-items:center;gap:6px;align-self:end;height:31px}
    .category-editor :is(input:not([type=checkbox]),select,button){min-width:0;width:100%;height:31px;
      border:1px solid #bbcbd8;border-radius:5px;background:#fff;color:#163c57;font:inherit;padding:0 7px}
    .category-editor :is(button,select,input[type=color],input[type=range]):enabled{cursor:pointer}
    .category-editor input:disabled{background:#f1f5f8;color:#4b657f}
    .category-editor :is(input,button,select):focus-visible{outline:2px solid #007676;outline-offset:1px}
    .category-editor .cat-actions button{font-weight:550;width:auto;padding:0 12px;background:#e8f1f9;border:0}
    .category-editor .cat-actions select{flex:1}
    .category-editor .cat-actions button.main-action{background:#125c93;color:white}
    .category-editor .cat-actions button.danger{background:#9b3527;color:white}
    .category-editor button:enabled:hover{filter:brightness(.94)}
    .category-editor button:disabled{opacity:.58}
    .category-editor [role=alert]{color:#9b3527;overflow-wrap:anywhere}
    .category-editor [role=status]{font-size:12px;color:#13685f}
    .category-editor form .cat-actions{margin-top:16px}
    .category-editor .cat-row{display:grid;grid-template-columns:30px minmax(65px,1fr) 39px minmax(72px,.65fr);
      align-items:center;gap:6px;margin-top:6px}
    .category-editor .cat-cuts{display:grid;grid-template-columns:minmax(0,1fr) 26px;gap:9px}
    .category-editor .cat-slider{position:relative;min-height:0}
    .category-editor .cat-slider input[type=range]{position:absolute;top:6px;left:2px;margin:0;
      writing-mode:vertical-lr;height:calc(100% - 12px);width:22px;direction:rtl}
    .category-editor .cat-index{display:flex;align-items:center;cursor:pointer}
    .category-editor .cat-index input[type=radio]{width:15px;height:15px;margin:0;accent-color:#06796e}
    .category-editor .cat-prompt{border:none;background:none;padding:0;width:min(340px,88vw)}
    .category-editor .cat-prompt form{margin:0}
    .category-editor .cat-axis{position:relative;height:58px;font:11px system-ui;color:#43617b;margin:0 1px}
    .category-editor .cat-axis span{position:absolute;writing-mode:vertical-rl;transform:translateX(-50%) rotate(180deg)}
    .category-editor .cat-row input[type=color]{padding:2px}
    .category-editor input[type=range]{padding:0;margin:0;accent-color:#116d80}
    .category-editor .cat-chart{position:relative;overflow:auto}
    .category-editor .cat-chart .lisa-bar{padding:0 0 8px;margin-bottom:8px;background:transparent}
    .category-editor .cat-chart .lisa-bar h3{min-width:0}
    .category-editor .cat-chart .lisa-trigger{width:auto;flex:none}
    .category-editor .cat-chart .lisa-actions input[type=color]{width:52px;margin-left:auto}
    .category-editor .cat-chart .lisa-actions[hidden]{display:none}
    .category-editor .cat-chart :is(.cat-axis,.cat-range,.cat-bars button,.cat-bars b){color:inherit}
    .category-editor [data-cat-readout]{padding:5px 0;font-size:12px;overflow-wrap:anywhere}
    .category-editor [data-study-selection] form{max-width:none;margin:0;padding:6px;border:none;box-shadow:none}
    .category-editor [data-study-selection] input[type=checkbox]{width:auto}
    .category-editor .cat-histogram{display:grid;grid-template-columns:58px minmax(0,1fr);margin:8px 0 4px;padding:18px 10px 7px 2px;row-gap:5px}
    .category-editor .cat-frequency{position:relative;font-size:11px}
    .category-editor .cat-frequency strong{position:absolute;top:50%;writing-mode:vertical-rl;transform:translateY(-50%) rotate(180deg)}
    .category-editor .cat-frequency span{position:absolute;right:0;transform:translateY(50%);font-variant-numeric:tabular-nums}
    .category-editor .cat-frequency span:after{content:'';display:inline-block;width:4px;border-top:1px solid;vertical-align:middle;margin-left:3px}
    .category-editor :is(.cat-axis,.cat-range){grid-column:2}
    .category-editor .cat-bars{display:flex;gap:2px;height:clamp(185px,34vh,380px);
      border-bottom:1px solid #688295;border-left:1px solid #d6e2ec;overflow:auto}
    .category-editor .cat-bars button{height:100%;padding:0;border:0;display:flex;flex-direction:column;
      align-items:center;justify-content:end;gap:3px;min-width:20px;background:none;font:11px system-ui}
    .category-editor .cat-bars button{position:relative;border-radius:0}
    .category-editor .cat-bars button b{position:absolute;line-height:16px;max-width:100%;overflow:hidden}
    .category-editor .cat-bars button:focus-visible{outline-offset:-2px}
    @container (width < 25px){.category-editor .cat-bars button b{display:none}}
    .floating .study-body>.category-editor>header{display:none}
    .floating .study-body>.category-editor{padding:6px 12px}
    .category-editor .cat-bars span{display:flex;align-items:end;width:100%;border-radius:2px 2px 0 0;
      box-shadow:inset 0 0 0 1px #102b4915}
    .category-editor .cat-bars i{display:block;width:100%;background:#fe681a}
    .category-editor .cat-range{font-size:11px;color:#51667c}
    .category-editor .cat-legend{margin-top:16px;display:grid;gap:5px}
    .category-editor .cat-legend>div{display:flex;gap:8px;align-items:center;min-width:0}
    .category-editor .cat-legend span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1}
    .category-editor .cat-legend i{width:14px;height:14px;box-shadow:inset 0 0 0 1px #1233;border-radius:2px}
    .category-editor .cat-legend strong{font-variant-numeric:tabular-nums}
    @media(max-width:680px){.category-editor .cat-body{grid-template-columns:1fr}}
  `}</style>;
}
