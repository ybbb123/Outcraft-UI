// Local usage fixtures, built with the installed MIT daisyUI styles.
// The calendar uses the Cally web component documented by daisyUI, not a mock.
export const daisyExtras = Object.freeze({
  "daisy-ui/calendar": `<style>
    body>calendar-date{padding:8px 14px;zoom:.82}
    @media (max-height:248px){body>calendar-date{zoom:.57}}
    calendar-date svg{width:14px;height:14px}
  </style>
  <calendar-date class="cally bg-base-100 border border-base-300 shadow-sm rounded-box" locale="en-SG" first-day-of-week="1" today-button>
    <svg slot="previous" aria-label="Previous month" viewBox="0 0 20 20" fill="currentColor"><path d="m12 4-6 6 6 6 1.4-1.4L8.8 10l4.6-4.6z"/></svg>
    <svg slot="next" aria-label="Next month" viewBox="0 0 20 20" fill="currentColor"><path d="m8 4 6 6-6 6-1.4-1.4 4.6-4.6-4.6-4.6z"/></svg>
    <calendar-month></calendar-month>
  </calendar-date>`,
  "daisy-ui/filter": `<div style="width:100%;max-width:305px;text-align:center">
    <form class="filter" aria-label="Show content by format" style="justify-content:center">
      <input class="btn btn-square" type="reset" value="×" aria-label="Show all formats">
      <input class="btn" type="radio" name="format" aria-label="Articles">
      <input class="btn" type="radio" name="format" aria-label="Videos">
      <input class="btn" type="radio" name="format" aria-label="Notes">
    </form>
  </div>`,
  "daisy-ui/modal": `<button class="btn" type="button" id="open-preferences">Open preferences</button>
  <dialog id="preferences" class="modal" aria-labelledby="preference-title">
    <div class="modal-box" style="width:min(87%,320px);padding:18px">
      <strong id="preference-title">Display preferences</strong>
      <p style="margin:8px 0 14px;color:#52525b">Changes apply only to this demo.</p>
      <div class="modal-action" style="margin-top:0"><button class="btn btn-sm" type="button" data-close>Done</button></div>
    </div>
    <div class="modal-backdrop"><button type="button" data-close>Close preferences</button></div>
  </dialog>
  <script>const d=document.querySelector('#preferences');document.querySelector('#open-preferences').onclick=()=>d.showModal();d.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>d.close());</script>`,
  "daisy-ui/validator": `<div style="width:100%;max-width:260px;min-height:82px">
    <label for="email-validation" style="display:block;margin-bottom:7px;font-weight:600">Email address</label>
    <input id="email-validation" type="email" required placeholder="name@example.com"
      class="input validator" aria-describedby="email-hint" style="width:100%">
    <div id="email-hint" class="validator-hint" role="status">Enter a valid email address.</div>
  </div>`,
});
