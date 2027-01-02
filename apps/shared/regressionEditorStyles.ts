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
.md-regression .md-config-heading [data-reg-back]{color:var(--accent);border:0;padding:4px 0;background:none}
.gdn-models .md-regression form>fieldset{height:auto;flex:1}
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
