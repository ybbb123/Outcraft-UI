// Real library controls work in-place; the template is not a logged-in service.
// Catch demo navigation and prevent any browser form submission before navigation.
export function keepBlockLocal() {
  const status=document.createElement("output");
  status.className="vue-block-status";
  status.setAttribute("role","status");
  document.body.append(status);
  const report=(form) => {
    if (form.reportValidity()) status.textContent="Preview only. Nothing was submitted.";
  };
  document.addEventListener("submit",(event)=>{
    event.preventDefault();
    if(event.target instanceof HTMLFormElement) report(event.target);
  });
  document.addEventListener("keydown",(event)=>{
    if(event.key==="Enter" && event.target instanceof HTMLInputElement && event.target.form){
      event.preventDefault(); report(event.target.form);
    }
  });
  document.addEventListener("click",(event)=>{
    if(!(event.target instanceof Element))return;
    const link=event.target.closest("a[href]");
    if(link)event.preventDefault();
    const button=event.target.closest("button");
    if(button?.type==="submit" && button.form){
      event.preventDefault(); report(button.form);
    }
  });
}
