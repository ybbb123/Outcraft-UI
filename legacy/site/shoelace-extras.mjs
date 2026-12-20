// Authored gallery fixtures around the actual local Shoelace 2.20.1 web components.
// The package and its license are already pinned and published under demos/sl/.
const style = `<style>
.sl-pilot { display:grid; gap:8px; justify-items:center; text-align:center; max-inline-size:100%; }
.sl-pilot button { border:1px solid #ccc; border-radius:5px; padding:5px 8px; background:#fff; cursor:pointer; font:inherit; }
.sl-pilot button:focus-visible { outline:2px solid #6947eb; outline-offset:2px; }
.sl-pilot output { min-height:1.3em; }
.sl-pilot input[type=range] { max-width:100%; }
.sl-pilot [data-sample] { display:block; padding:7px 10px; border-radius:5px; background:#ece8fc; color:#292141; }
sl-tab-group.sl-pilot { display:block; }
</style>`;
const wrap = (markup, js="") => style + '<div class="sl-pilot">' + markup + '</div>' +
  (js ? '<script>{const q=(s)=>document.querySelector(s);' + js + '}</script>' : "");
const launch = (tag, title) => wrap(
  '<button type="button" data-show>Open '+ title.toLowerCase() +'</button><'+ tag + ' label="Sample '+title.toLowerCase()+'" style="--width:min(19rem,92vw)"><p>Locally rendered Shoelace '+title.toLowerCase()+'.</p><button type="button" slot="footer" data-hide>Done</button></'+ tag + '>',
  'q("[data-show]").onclick=()=>q("' + tag + '").show();q("[data-hide]").onclick=()=>q("' + tag + '").hide();',
);
const include = text => "data:text/html;charset=utf-8," + encodeURIComponent('<span data-include-content data-sample>' + text + '</span>');
export const shoelaceExtras = {
  // Copy Button remains index-only: Clipboard.writeText was denied in the safe sandbox.
  "shoelace/dialog": launch("sl-dialog", "Dialog"),
  "shoelace/drawer": launch("sl-drawer", "Drawer"),
  "shoelace/format-bytes": wrap(
    '<strong><sl-format-bytes value="1500000"></sl-format-bytes></strong><label>Bytes <input type="range" min="0" max="5000000" step="500000" value="1500000"></label>',
    'q("input").oninput=(e)=>q("sl-format-bytes").value=Number(e.target.value);',
  ),
  "shoelace/format-number": wrap(
    '<strong><sl-format-number value="1250.5" type="currency" currency="SGD"></sl-format-number></strong><label>Currency <select><option>SGD</option><option>JPY</option><option>USD</option></select></label>',
    'q("select").onchange=(e)=>q("sl-format-number").currency=e.target.value;',
  ),
  "shoelace/include": wrap(
    '<sl-include src="'+include("Local HTML fragment")+'"></sl-include><button type="button" data-swap>Load another fragment</button>',
    'q("[data-swap]").onclick=()=> { q("sl-include").src='+ JSON.stringify(include("Second local fragment")) +'; };',
  ),
  "shoelace/mutation-observer": wrap(
    '<sl-mutation-observer attr="title"><span data-sample title="Original title">Observed element</span></sl-mutation-observer><button type="button" data-change>Change title</button><output aria-live="polite">No mutations yet</output>',
    'let changes=0; q("[data-change]").onclick=()=>q("[data-sample]").title="Version "+(changes+1);q("sl-mutation-observer").addEventListener("sl-mutation",()=>q("output").textContent="Mutations: "+(++changes));',
  ),
  "shoelace/popup": wrap(
    '<sl-popup placement="top" distance="7" active><button slot="anchor" type="button" data-flip style="margin-block:29px">Flip popup</button><span data-sample>Attached popup</span></sl-popup>',
    'q("[data-flip]").onclick=()=>{const popup=q("sl-popup");popup.placement=popup.placement==="top"?"bottom":"top";};',
  ),
  "shoelace/qr-code": wrap(
    '<sl-qr-code value="Outcraft: sample A" label="QR for sample A" size="78"></sl-qr-code><button type="button" data-change>Switch QR content</button>',
    'q("[data-change]").onclick=()=>{const code=q("sl-qr-code");const a=code.value.endsWith("A");code.value="Outcraft: sample "+(a?"B":"A");code.label="QR for sample "+(a?"B":"A");};',
  ),
  "shoelace/resize-observer": wrap(
    '<sl-resize-observer><span data-sample style="width:92px;box-sizing:border-box">Sample</span></sl-resize-observer><button type="button" data-resize>Toggle width</button><output aria-live="polite">Width pending</output>',
    'q("[data-resize]").onclick=()=>{const el=q("[data-sample]");el.style.width=el.style.width==="92px"?"124px":"92px";};q("sl-resize-observer").addEventListener("sl-resize",(e)=>q("output").textContent="Width: "+Math.round(e.detail.entries[0].borderBoxSize[0].inlineSize)+" px");',
  ),
  "shoelace/tab": wrap(
    '<sl-tab-group><sl-tab slot="nav" panel="summary">Summary</sl-tab><sl-tab slot="nav" panel="details">Details</sl-tab><sl-tab-panel name="summary">Tab one content</sl-tab-panel><sl-tab-panel name="details">Tab two content</sl-tab-panel></sl-tab-group>',
  ),
  "shoelace/visually-hidden": wrap(
    '<button type="button" data-notify><span aria-hidden="true">⟳</span><sl-visually-hidden>Refresh sample</sl-visually-hidden></button><output aria-live="polite">Not refreshed yet</output>',
    'q("[data-notify]").onclick=()=>q("output").textContent="Sample refreshed";',
  ),
};
