export const regressionStyles=`
.reg-classic{
  --ink:light-dark(#1d3548,#e0ebf5);--muted:light-dark(#536b7d,#adbed1);
  --line:light-dark(#dbe3ea,#384957);--edge:light-dark(#c3d0db,#596876);
  --soft:light-dark(#f5f8fb,#1f2b35);--brand:light-dark(#006e67,#72dbcd);
  --tint:light-dark(#e2f4f0,#193e40);--blue:light-dark(#2b5da4,#9dc5ff);
  --pale:light-dark(#e7effe,#233f65);
  background:Canvas;color:var(--ink);height:100%;display:grid;grid-template-rows:auto minmax(0,1fr);
  font:13px/1.4 system-ui;container-type:inline-size
}
.reg-classic *{box-sizing:border-box}
.reg-classic :where(input,select,button){min-width:0;font:inherit;accent-color:#00756e;color:inherit}
.reg-classic :where(select,button,input[type=number]){border:1px solid var(--edge);border-radius:6px;padding:6px 10px;background:Canvas}
.reg-classic :where(button,label,.reg-line,.reg-tests,header,.reg-switches,.reg-preview,[data-term],.reg-options>div){display:flex;align-items:center;gap:8px}
.reg-classic .reg-line{justify-content:space-between}
.reg-classic small,.reg-note{font-size:12px;color:var(--muted)}
.reg-classic button{justify-content:center;font-weight:500;gap:6px}
.reg-classic button:enabled,.reg-classic summary,.reg-classic select{cursor:pointer}
.reg-classic button:disabled{opacity:.48}
.reg-classic button:enabled:hover{color:var(--brand);background:var(--tint);border-color:var(--brand)}
.reg-classic :focus-visible{outline:2px solid var(--brand);outline-offset:-2px}
.reg-classic input[type=checkbox]{margin:0;width:14px;height:14px}
.reg-classic svg{flex:none}
.reg-classic header{background:Canvas;color:var(--ink);border-bottom:1px solid var(--line);padding:11px 18px;gap:10px;height:auto}
.reg-classic header>svg{color:var(--brand)}
.reg-classic header strong,.reg-picker strong{font-size:17px}
.reg-classic header small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.reg-classic [data-reg-advanced]{margin-left:auto;flex:none}
.reg-classic .reg-icon,.reg-classic #reg-none{padding:5px;color:var(--muted);border:0;background:none;flex:none}
.reg-classic>fieldset{min-width:0;min-height:0;padding:0;margin:0;border:0;display:grid;grid-template-columns:clamp(218px,30%,335px) minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}
.reg-source{background:var(--soft);padding:18px 14px 12px;display:flex;flex-direction:column;gap:12px;min-height:0;border-right:1px solid var(--line)}
.reg-source strong{font-size:14px}
.reg-search{border:1px solid var(--edge);background:Canvas;color:var(--muted);padding:7px 9px;border-radius:7px}
.reg-search input[type=search]{padding:0;background:none;border:0;outline:none;width:100%;color:var(--ink)}
.reg-search:focus-within{outline:2px solid var(--brand);outline-offset:-1px}
.reg-classic #reg-vars{overflow:auto;flex:1}
.reg-field{display:grid;grid-template-columns:minmax(0,1fr) 24px 37px;align-items:center;gap:3px;border-radius:6px;padding:3px;margin-bottom:1px}
.reg-source .reg-field button:not([data-field]){white-space:nowrap}
.reg-source .reg-field button{font-size:11px;padding:3px 0;color:var(--muted);background:transparent;border:1px solid transparent;border-radius:4px}
.reg-source .reg-field [data-field]{display:block;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:inherit;font-size:13px;padding:4px}
.reg-field:hover{background:Canvas}
.reg-field:hover button:not([data-field]){border-color:var(--edge)}
.reg-field[data-assigned=y],.reg-classic .reg-y b{color:var(--blue);background:var(--pale)}
.reg-field[data-assigned=x],.reg-xhead b{color:var(--brand);background:var(--tint)}
.reg-classic .reg-field[data-assigned] [data-field]:disabled,.reg-classic .reg-field [aria-pressed=true]{opacity:1}
.reg-field [aria-pressed=true]{color:inherit;font-weight:700;background:Canvas}
.reg-setup{min-width:0;overflow:auto;padding:18px clamp(16px,3cqw,36px)}
.reg-title{font-size:19px;line-height:1.2}
.reg-classic #reg-model{color:var(--brand);flex:none}
.reg-note{margin:4px 0 14px;font-size:13px}
.reg-quick{display:grid;grid-template-columns:1fr 1fr 1.35fr 1.35fr;gap:4px;background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:3px}
.reg-classic .reg-quick button{background:transparent;border-color:transparent;padding:6px 3px}
.reg-quick button[aria-pressed=true],.reg-quick button[aria-pressed=true]:hover{background:#06766e;color:white;box-shadow:0 1px 3px #142f4822}
.reg-setup section{padding:18px 0;border-bottom:1px solid var(--line)}
.reg-setup b{display:grid;place-items:center;width:24px;height:24px;border-radius:6px}
.reg-classic .reg-y{font-weight:650}
.reg-y select,.reg-weightline select{flex:1;margin-left:6px;font-weight:450}
.reg-classic .reg-xhead{margin:14px 0 7px;justify-content:flex-start}
.reg-classic #reg-none{margin-left:auto;font-size:12px;color:var(--brand);padding:3px 0}
.reg-classic #reg-x{overflow:auto;max-height:175px;border:1px solid var(--line);border-radius:7px}
.reg-classic #reg-x>small{display:block;padding:17px;text-align:center;background:var(--soft)}
.reg-classic [data-term]{padding:5px 8px 5px 12px;gap:14px}
.reg-classic [data-term]+[data-term]{border-top:1px solid var(--line)}
.reg-classic [data-term] span{flex:1;font-weight:550;overflow-wrap:anywhere}
.reg-classic [data-term] label{font-size:12px;color:var(--muted)}
.reg-classic [data-term] label:has(:checked){color:var(--brand);font-weight:600}
.reg-classic .reg-order{margin-top:9px;justify-content:flex-end;font-size:12px}
.reg-weightline{flex-wrap:wrap}
.reg-classic .reg-weightline select{min-width:98px}
.reg-weightline+small{display:block;margin-top:6px}
.reg-switches,.reg-options>div,.reg-tests{padding-top:14px;flex-wrap:wrap;gap:12px 20px}
.reg-options{margin-top:15px}
.reg-inference{grid-column:1/-1;margin:0}
.reg-inference .spreg-options{margin-top:12px}
.reg-options summary{font-weight:600}
.spreg-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,195px),1fr));gap:12px 16px;align-items:center;margin-top:16px}
.spreg-options label:not(.spreg-flag){display:grid;grid-template-columns:minmax(0,1fr);gap:4px}
.reg-actions{grid-column:1/-1;border-top:1px solid var(--line);padding:12px 18px;max-height:38vh;overflow:auto;background:Canvas}
.reg-classic .reg-preview{flex:1;margin-right:auto;color:var(--muted);min-width:0}
.reg-preview span{color:var(--ink);font:13px/1.5 ui-monospace,monospace;overflow-wrap:anywhere}
.reg-preview svg{color:var(--brand)}
.reg-classic #reg-run{color:white;background:#00756e;border-color:transparent;padding:8px 22px;font-weight:650;min-width:105px}
.reg-classic #reg-run:focus-visible{outline-color:white;outline-offset:-4px}
.reg-classic #reg-run:enabled:hover{background:#005d58}
.reg-result{padding-bottom:10px;margin-bottom:10px;border-bottom:1px solid var(--line)}
.reg-result .reg-line{flex-wrap:wrap}
.reg-result strong{margin-right:auto}
.reg-result button{font-size:12px}
.reg-classic [role=alert]{color:light-dark(#b53615,#ffac92)}
.reg-classic dialog{background:Canvas;color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:18px;box-shadow:0 16px 50px #12243633}
.reg-classic dialog::backdrop{background:#12243655}
.reg-classic [data-reg-save] :is(div,footer){display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px}
.reg-classic [data-reg-save] footer{justify-content:flex-end}
.reg-classic .reg-picker{width:min(680px,94vw);height:min(570px,89vh);padding:0}
.reg-picker-content{display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:14px;padding:18px 0 0;height:100%}
.reg-picker-content>:is(.reg-line,.reg-search){margin:0 20px}
.reg-library{display:grid;grid-template-columns:31% 1fr;border-top:1px solid var(--line);min-height:0}
.reg-library nav,.reg-matches{overflow:auto;padding:10px}
.reg-library nav{background:var(--soft);border-right:1px solid var(--line)}
.reg-classic .reg-library button{width:100%;text-align:left;justify-content:space-between;padding:9px 10px;border:none;background:transparent}
.reg-classic .reg-library [aria-pressed=true]{background:var(--tint);color:var(--brand);font-weight:650}
.reg-library small{display:block;font-weight:400;margin-top:2px}
.reg-library h3{margin:8px 10px 4px;font-size:11px;letter-spacing:.06em;color:var(--muted);text-transform:uppercase}
@container (max-width:660px){
  .reg-classic>fieldset{grid-template-columns:190px minmax(0,1fr)}
  .reg-source,.reg-setup{padding:12px 9px}
  .reg-quick{grid-template-columns:1fr 1fr}
  .reg-y,.reg-setup>.reg-line{flex-wrap:wrap}
  .reg-y select{min-width:112px}
  .reg-classic header small{display:none}
}
@container (max-width:480px){
  .reg-classic>fieldset{display:flex;flex-direction:column;overflow:auto}
  .reg-classic .reg-source{flex:none;height:215px}
  .reg-source>small{display:none}
  .reg-setup{flex:none;overflow:visible}
  .reg-actions{position:sticky;bottom:0;flex:none;padding:9px}
}
`;
