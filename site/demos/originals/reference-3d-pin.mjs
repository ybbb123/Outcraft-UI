// Independently written from the publisher's rendered 3D Pin preview; no upstream code or media.
export function renderReference3dPin(root) {
  root.innerHTML = `<style>
  .ocpin-stage{width:100%;height:100%;min-height:178px;display:grid;grid-template: minmax(0,1fr) / minmax(0,1fr);place-items:center;overflow:hidden;background:#fff;color:#f5f5f5;font:16px/1.5 Arial,system-ui,sans-serif}
  .ocpin-hit{width:384px;height:320px;position:relative;display:block;color:inherit;text-decoration:none;isolation:isolate;scale:var(--ocpin-fit,1);-webkit-tap-highlight-color:transparent}
  .ocpin-hit:focus-visible{outline:none}
  .ocpin-hit:focus-visible .ocpin-card{outline:2px solid #22d3ee;outline-offset:4px}
  .ocpin-camera{position:absolute;left:15px;top:-17px;width:354px;height:354px;perspective:1000px;pointer-events:none}
  .ocpin-card{box-sizing:border-box;width:100%;height:100%;padding:32px;border:1px solid #fff3;border-radius:16px;background:#000;box-shadow:0 8px 16px #0006;transform:rotateX(0deg) scale(1);transition:transform 700ms cubic-bezier(.4,0,.2,1)}
  .ocpin-title{display:block;font-size:16px;font-weight:700;margin:0 0 8px;letter-spacing:-.025em}
  .ocpin-description{display:block;color:oklch(.554 .046 257.417);margin:0;line-height:24px}
  .ocpin-art{display:block;margin-top:16px;width:100%;height:192px;border-radius:8px;background:linear-gradient(to bottom right,oklch(.606 .25 292.717),oklch(.627 .265 303.9),oklch(.623 .214 259.815))}
  .ocpin-pointer{position:absolute;inset:-17px 0;pointer-events:none;opacity:0;transition:opacity 500ms cubic-bezier(.4,0,.2,1)}
  .ocpin-domain{position:absolute;top:1px;left:50%;transform:translateX(-50%);display:grid;align-items:center;justify-items:start;width:148px;height:24px;box-sizing:border-box;padding-inline:15px;border-radius:999px;background:#161719;color:#fafafa;font:700 12px/1 Arial,sans-serif;letter-spacing:0}
  .ocpin-domain::after{content:"";width:112px;height:1px;background:linear-gradient(90deg,transparent,#69f0e2,transparent);position:absolute;bottom:0;left:calc(50% - 56px)}
  .ocpin-stem{position:absolute;left:calc(50% - .75px);top:25px;width:1.5px;height:148px;background:linear-gradient(transparent,#35cfeb55 44%,#29d9feba);filter:drop-shadow(0 0 2px #38d7fba8)}
  .ocpin-stem::after{content:"";position:absolute;bottom:-2px;left:-1.2px;width:4px;height:4px;border-radius:50%;background:#61dffa;box-shadow:0 0 8px #38d7ff}
  .ocpin-waves{position:absolute;top:173px;left:50%;width:0;height:0}
  .ocpin-wave{position:absolute;width:190px;height:64px;top:-32px;left:-95px;border-radius:50%;background:radial-gradient(ellipse,#9471fa35,#6537bc37);box-shadow:0 3px 9px #2913565c,inset 0 1px 3px #d3b3ff29;opacity:0;animation:ocpin-wave 6s linear infinite;animation-delay:var(--phase);animation-play-state:paused}
  .ocpin-hit:is(:hover,:focus-visible) .ocpin-card{transform:rotateX(40deg) scale(.8)}
  .ocpin-hit:is(:hover,:focus-visible) .ocpin-pointer{opacity:1}
  .ocpin-hit:is(:hover,:focus-visible) .ocpin-wave{animation-play-state:running}
  @keyframes ocpin-wave{0%{transform:scale(.08);opacity:.82}65%{opacity:.4}100%{transform:scale(1.1);opacity:0}}
  @media(prefers-reduced-motion:reduce){.ocpin-pointer,.ocpin-card{transition:none}.ocpin-wave{animation:none;transform:scale(.55);opacity:.55}}
  </style><section class="ocpin-stage" aria-label="3D Animated Pin preview"><a class="ocpin-hit" href="https://twitter.com/mannupaaji">
    <span class="ocpin-camera"><span class="ocpin-card" style="display:block">
      <strong class="ocpin-title">Aceternity UI</strong><span class="ocpin-description">Customizable Tailwind CSS and Framer Motion Components.</span><span class="ocpin-art" aria-hidden="true"></span>
    </span></span>
    <span class="ocpin-pointer" aria-hidden="true">
      <span class="ocpin-waves"><span class="ocpin-wave" style="--phase:-.35s"></span><span class="ocpin-wave" style="--phase:-2.35s"></span><span class="ocpin-wave" style="--phase:-4.35s"></span></span>
      <span class="ocpin-stem"></span><span class="ocpin-domain">/ui.aceternity.com</span>
    </span>
  </a></section>`;
  const stage = root.querySelector('.ocpin-stage');
  const fit = () => stage.style.setProperty('--ocpin-fit', String(Math.max(.01,Math.min(1, (stage.clientWidth-16)/384, (stage.clientHeight-20)/354))));
  fit();
  new ResizeObserver(fit).observe(stage);
  return true;
}
