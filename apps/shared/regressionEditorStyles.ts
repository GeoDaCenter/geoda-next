export const regressionEditorStyles=`
.gdn-models .md-regression{
  --line:light-dark(#cfdee7,#405364);--muted:light-dark(#516b80,#b4c6d8);
  --accent:light-dark(#006d68,#72d8ca);--wash:light-dark(#e1f2ef,#203f42);
  --paper:light-dark(#fff,#192532);--strip:light-dark(#f5f8fa,#1e2c3b);
}
.gdn-models .md-regression:not([data-folded=true]){
  grid-template-columns:var(--settings-size,42%) var(--divider-size,12px) minmax(0,1fr)
}
.gdn-models .md-regression[data-stacked]:not([data-folded=true]){
  grid-template-columns:minmax(0,1fr);
  grid-template-rows:var(--settings-size) var(--divider-size) minmax(0,1fr)
}
.gdn-models .md-regression[data-stacked][data-folded=false]{
  grid-template-rows:auto var(--settings-size) var(--divider-size) minmax(0,1fr)
}
.md-regression[data-folded=true]>.md-divider{display:none}
.md-divider{display:grid;place-items:center;background:var(--strip);cursor:col-resize;touch-action:none;
  user-select:none;border-inline:1px solid var(--line);position:relative}
.md-divider::before{content:"";width:3px;height:42px;border-inline:1px solid var(--muted)}
.md-divider:is(:hover,:focus-visible,:active){background:var(--wash);border-color:var(--accent);outline-offset:-2px}
.md-divider:is(:hover,:focus-visible,:active)::before{border-color:var(--accent)}
[data-stacked]>.md-divider{cursor:row-resize;border-inline:0;border-block:1px solid var(--line)}
[data-stacked]>.md-divider::before{width:42px;height:3px;border-inline:0;border-block:1px solid var(--muted)}
.gdn-models .md-regression>form{border:0;background:var(--strip);container-type:inline-size}
.md-regression .md-config-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;
  border-bottom:1px solid var(--line);font-size:15px;flex-wrap:wrap;padding:10px 16px;background:var(--paper)}
.md-regression .md-config-heading #reg-model{display:flex;align-items:center;gap:6px;color:var(--accent)}
.md-regression .md-config-heading #reg-model svg{flex:none}
.md-regression .md-options .md-quick button{font-size:12px;padding:6px 2px}
.md-regression .md-quick button:nth-child(n+3){flex:1.6}
.md-regression .vp-assignment{display:flex;align-items:center;padding-right:4px}
.md-regression .vp-assignment .vp-row{flex:1;min-width:0}
.md-regression .vp-assignment button{padding:2px 8px;font-size:11px;color:var(--accent);border:0;background:transparent}
.md-regression .vp-assignment button:hover{background:var(--wash)}
.md-regression .md-tags [data-remove] span{display:inline}
.md-regression .md-required .reg-preview{display:block;font:12px/1.4 ui-monospace,monospace;overflow-wrap:anywhere;max-height:54px;overflow:auto}
.md-regression .md-history{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.md-regression .md-weight-row{display:flex;align-items:flex-end;flex-wrap:wrap;gap:7px;margin-top:12px}
.md-regression .md-weight-row label{flex:1;min-width:125px}
.md-regression .md-weight-row .md-graph select{margin-bottom:0}
.md-regression .md-options #reg-manager{font-size:12px;min-height:32px}
.md-regression .md-input-guide{margin-top:16px;padding:6px 16px;border:1px solid var(--line);background:var(--strip);border-radius:8px}
.md-regression .md-input-guide p{display:flex;align-items:center;gap:12px;padding:11px 0;margin:0;font-size:13px}
.md-regression .md-input-guide p+p{border-top:1px solid var(--line)}
.md-regression .md-input-guide b{display:grid;place-items:center;width:25px;height:25px;flex:none;border-radius:5px;color:var(--accent);background:var(--wash)}
.md-regression .md-report-options{margin:8px 0}
.gdn-models dialog{background:Canvas;color:CanvasText;border:1px solid #8298ad87;border-radius:12px;padding:18px;box-shadow:0 16px 50px #12243633}
.gdn-models dialog::backdrop{background:#12243655}
.gdn-models [data-reg-save] :is(div,footer){display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px}
.gdn-models [data-reg-save] input{width:auto;margin:0}
.gdn-models [data-reg-save] label{display:flex;align-items:center;gap:6px}
.gdn-models [data-reg-save] footer{justify-content:flex-end}
.gdn-models .reg-picker{
  --line:light-dark(#cfdee7,#405364);--soft:light-dark(#f5f8fb,#1f2b35);--muted:light-dark(#536b7d,#adbed1);
  --brand:light-dark(#006e67,#72dbcd);--tint:light-dark(#e2f4f0,#193e40);
  width:min(680px,94vw);height:min(570px,89vh);padding:0
}
.gdn-models .reg-picker .reg-line,.gdn-models .reg-picker .reg-search,.gdn-models .reg-picker button{display:flex;align-items:center;gap:8px}
.reg-picker .reg-line{justify-content:space-between;font-size:16px}
.reg-picker .reg-search input{margin:0;cursor:text}
.gdn-models .reg-picker .reg-icon{border:0;background:none}
.gdn-models .reg-picker button:hover{background:var(--soft)}
.gdn-models .reg-picker svg{flex:none}

.gdn-models .md-regression form>fieldset{height:auto;flex:1}
.reg-picker-content{display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:14px;padding:18px 0 0;height:100%}
.reg-picker-content>:is(.reg-line,.reg-search){margin:0 20px}
.reg-library{display:grid;grid-template-columns:31% 1fr;border-top:1px solid var(--line);min-height:0}
.reg-library nav,.reg-matches{overflow:auto;padding:10px}
.reg-library nav{background:var(--soft);border-right:1px solid var(--line)}
.gdn-models .reg-picker .reg-library button{width:100%;text-align:left;justify-content:space-between;padding:9px 10px;border:none;background:transparent}
.gdn-models .reg-picker .reg-library [aria-pressed=true]{background:var(--tint);color:var(--brand);font-weight:650}
.reg-library small{display:block;font-weight:400;margin-top:2px}
.reg-library h3{margin:8px 10px 4px;font-size:11px;letter-spacing:.06em;color:var(--muted);text-transform:uppercase}
.md-regression .md-options{scrollbar-gutter:stable}
.md-regression #model-preview-period{width:auto;max-width:62%;margin:0}
.md-regression .md-report>.md-line{flex-wrap:wrap}
.gdn-models .md-regression .md-options>h3{font-size:14px;margin:14px 0 10px;padding-top:13px;border-top:1px solid var(--line)}
.md-regression .md-options #model-method{font-weight:650;font-size:14px}
.md-regression .md-options select{min-width:0;text-overflow:ellipsis}
.md-regression .md-options summary{cursor:pointer;padding:9px 0;font-weight:600;list-style-position:inside}
.md-regression .md-options summary::marker{color:var(--accent)}
.md-regression .md-options summary>span{float:right;font-size:12px;font-weight:500;color:var(--muted)}
.md-regression .md-options .md-predictors summary{border:1px solid var(--line);border-radius:6px;background:var(--paper);padding:7px 10px}
.md-regression .md-options .md-predictors[open] summary{margin-bottom:9px}
.md-regression .md-options .md-tags{margin:8px 0}
.md-regression .md-options .md-tags button{padding:4px 8px}
.md-regression .md-layout{display:flex;gap:3px;background:var(--paper);border:1px solid var(--line);padding:3px;border-radius:8px}
.md-regression .md-layout button{flex:1;border:none;background:transparent;font-weight:600;font-size:13px}
.md-regression .md-layout button[aria-pressed=true]{background:#00756e;color:white}
.gdn-models .md-regression .md-layout+p{margin:8px 0 12px;color:var(--muted)}
.md-regression .md-identifiers{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:0 12px}
.gdn-models .md-regression .md-options .md-flag{margin:10px 0;font-size:12.5px;font-weight:500}
.md-regression .md-options .md-flag input{flex:none}
.md-regression .md-options .md-identifiers+.md-flag{margin-top:2px}
.md-regression .md-options .md-period{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:0 12px;
  height:auto;background:var(--paper);border:1px solid var(--line);border-radius:8px;margin:10px 0;padding:10px 12px;align-items:center}
.md-regression .md-period legend{font-weight:650;color:var(--accent);padding:0 4px}
.md-regression .md-period label{overflow-wrap:anywhere;min-width:0}
.md-regression .md-options>.md-diagnostics,.md-regression .md-options>.md-advanced,.md-regression #model-tools{
  border-top:1px solid var(--line);padding:3px 0}
.gdn-models .md-regression .md-options .md-diagnostics .md-flag{align-items:baseline;font-weight:600}
.md-regression .md-diagnostics small{display:block;font-weight:400;margin-top:2px}
.md-regression .md-options .md-graph{margin-top:8px}
.md-regression .md-advanced textarea{display:block;padding:8px;box-sizing:border-box;width:100%;border-radius:6px;
  background:var(--paper);color:inherit;border:1px solid var(--line);font:12px/1.4 ui-monospace,monospace;resize:vertical}
.md-regression .md-advanced details{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
.md-regression .md-submit{background:var(--paper)}
.md-regression .md-required{flex-basis:100%;color:var(--muted);font-size:12px}
@container (max-width:340px){
  .gdn-models .md-regression .md-options,.gdn-models .md-regression .md-submit{padding:10px 12px}
  .md-regression .md-config-heading{padding:7px 12px;font-size:13px}
}
`;
