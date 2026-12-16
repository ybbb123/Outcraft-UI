// Examples are standalone HTML documents. The same document powers the preview and its source tab.
function calendar(root) {
  const selected = new Date();
  const month = new Date(selected.getFullYear(), selected.getMonth(), 1);
  function draw() {
    const label = month.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    root.innerHTML =
      '<div class="line"><button aria-label="Previous month">‹</button><strong>' +
      label +
      '</strong><button aria-label="Next month">›</button></div><div class="days"></div>';
    const days = root.lastElementChild;
    for (const day of "Su Mo Tu We Th Fr Sa".split(" ")) {
      const heading = document.createElement("span");
      heading.textContent = day;
      days.append(heading);
    }
    const count = new Date(
      month.getFullYear(),
      month.getMonth() + 1,
      0,
    ).getDate();
    for (let i = 0; i < Math.ceil((month.getDay() + count) / 7) * 7; i++) {
      const date = new Date(
        month.getFullYear(),
        month.getMonth(),
        i - month.getDay() + 1,
      );
      const button = document.createElement("button");
      button.textContent = date.getDate();
      button.setAttribute("aria-label", date.toDateString());
      button.setAttribute(
        "aria-pressed",
        date.toDateString() === selected.toDateString(),
      );
      if (date.getMonth() !== month.getMonth()) button.className = "dim";
      button.onclick = () => {
        selected.setTime(date.getTime());
        for (const day of days.querySelectorAll("button"))
          day.setAttribute("aria-pressed", day === button);
      };
      days.append(button);
    }
    root.querySelectorAll(".line button").forEach(
      (button, i) =>
        (button.onclick = () => {
          month.setMonth(month.getMonth() + (i ? 1 : -1));
          draw();
          root.querySelectorAll(".line button")[i].focus();
        }),
    );
  }
  draw();
}
function command(root) {
  root.innerHTML =
    '<label>⌕ <input placeholder="Search commands…" aria-label="Search commands"></label><small>Suggestions</small><section></section>';
  const input = root.querySelector("input");
  const choices = [
    ["Calendar", "⌘ K", "M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4"],
    ["Search files", "⌘ F", "M16 16l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0"],
    ["Calculator", "⌘ C", "M5 2h14v20H5z M9 6h6 M9 11h1m4 0h1m-6 5h1m4 0h1"],
    [
      "Profile",
      "⌘ P",
      "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0",
    ],
  ];
  const section = root.lastElementChild;
  function filter() {
    section.replaceChildren();
    for (const [name, key, path] of choices) {
      if (!name.toLowerCase().includes(input.value.toLowerCase())) continue;
      const option = document.createElement("button");
      option.innerHTML =
        '<svg viewBox="0 0 24 24" width="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="' +
        path +
        '"/></svg>' +
        name +
        "<kbd>" +
        key +
        "</kbd>";
      option.onclick = () => {
        input.value = name;
        input.select();
        filter();
      };
      section.append(option);
    }
    if (!section.children.length) section.textContent = "No commands found";
  }
  input.oninput = filter;
  input.onkeydown = (event) => {
    if (event.key === "Enter") section.querySelector("button")?.click();
  };
  filter();
}
function beam(root) {
  const icons = [
    '<path fill="#4285f4" d="M3 17h26l-5 8H8z"/><path fill="#00ac47" d="M12 3h9L9 25 3 17z"/><path fill="#ffba00" d="M12 3h9l9 15h-9z"/>',
    '<path fill="#ff4f27" d="M8 2h8v10H8a5 5 0 1 1 0-10"/><path fill="#fa8272" d="M16 2h5a5 5 0 1 1 0 10h-5"/><circle fill="#19bcfe" cx="21" cy="17" r="5"/><path fill="#9856ff" d="M11 12h5v10h-5a5 5 0 0 1 0-10"/><path fill="#09ce87" d="M11 22h5v5a5 5 0 1 1-5-5"/>',
    '<path fill="#151519" d="M2 9L22 3l8 6v16l-20 4-8-6z"/><text x="9" y="23" fill="white" font-size="19" font-weight="bold">N</text>',
    '<path fill="#111" d="M16 3L31 28H1z"/>',
    '<path fill="#6855ed" d="M4 26 26 4a14 14 0 0 1-22 22M2 21 21 2A15 15 0 0 0 2 21"/>',
    '<g stroke-width="6" stroke-linecap="round"><path stroke="#03abc8" d="M4 12h8M12 5v1"/><path stroke="#32b380" d="M20 4v8M27 12h1"/><path stroke="#efb224" d="M28 20h-8M20 27v1"/><path stroke="#e52661" d="M12 28v-8M5 20H4"/></g>',
  ];
  const paths = icons.map((_, i) => {
    const x = i < 3 ? 25 : 275,
      y = 25 + (i % 3) * 75;
    return (
      '<path d="M' +
      x +
      " " +
      y +
      " C150 " +
      y +
      ' 68 100 150 100" ' +
      (x > 150 ? 'transform="translate(300 0) scale(-1 1)"' : "") +
      "/>"
    );
  });
  const lines =
    paths.slice(0, 3).join("") +
    '<g transform="translate(300 0) scale(-1 1)">' +
    paths.slice(0, 3).join("") +
    "</g>";
  root.innerHTML =
    '<svg width="100%" viewBox="0 0 300 200" fill="none" stroke="#d5d7e4" stroke-width="2"><g>' +
    lines +
    '</g><g class="flow">' +
    lines +
    "</g></svg>";
  icons.forEach((icon, i) => {
    const item = document.createElement("span");
    item.style.cssText =
      (i < 3 ? "left" : "right") +
      ":8.33%;top:" +
      (12.5 + (i % 3) * 37.5) +
      "%";
    item.innerHTML = '<svg width="24" viewBox="0 0 32 32">' + icon + "</svg>";
    root.append(item);
  });
  const pause = document.createElement("button");
  pause.setAttribute("aria-label", "Toggle beam animation");
  pause.innerHTML =
    '<svg viewBox="0 0 32 32" width="32" fill="white"><path d="M2 10 16 2l14 8-14 8zM2 17l4-2 10 6 10-6 4 2-14 8zM2 24l4-2 10 6 10-6 4 2-14 8z"/></svg>';
  pause.onclick = () =>
    pause.setAttribute("aria-pressed", root.classList.toggle("paused"));
  root.append(pause);
}
function progress(root) {
  root.innerHTML = '<button aria-label="Advance progress"></button>';
  const button = root.firstChild;
  let value = 72;
  function draw() {
    button.style.setProperty("--amount", value + "%");
    button.textContent = value + "%";
  }
  button.onclick = () => {
    value = (value + 10) % 110;
    if (value > 100) value = 0;
    draw();
  };
  draw();
}
function accordion(root) {
  for (const [heading, copy] of [
    ["Is it accessible?", "Yes. Use Tab and Enter to navigate."],
    ["Is it styled?", "You can customize the styles with CSS."],
    ["Is it animated?", "The chevron turns when you open a row."],
  ]) {
    const item = document.createElement("details");
    item.name = "questions";
    item.innerHTML = "<summary>" + heading + "</summary>" + copy;
    if (!root.children.length) item.open = true;
    root.append(item);
  }
}
function controls(root) {
  root.innerHTML = "<strong>Notifications</strong>";
  for (const name of ["New messages", "Mentions", "Weekly summary"]) {
    const label = document.createElement("label");
    label.textContent = name;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.role = "switch";
    input.checked = name !== "Weekly summary";
    label.append(input);
    root.append(label);
  }
}
function slider(root) {
  root.innerHTML =
    '<strong>Volume <output>65%</output></strong><input type="range" aria-label="Volume" value="65">';
  root.oninput = (e) =>
    (root.querySelector("output").textContent = e.target.value + "%");
}
function action(root) {
  root.innerHTML = "<button>Save changes</button>";
  const button = root.firstChild;
  button.onclick = () => {
    button.textContent = "Saved";
    button.disabled = true;
    setTimeout(() => {
      button.textContent = "Save changes";
      button.disabled = false;
    }, 1400);
  };
}
function dialog(root) {
  root.innerHTML =
    '<button>Open dialog</button><dialog><strong>Save your changes?</strong><form method="dialog"><button>Cancel</button> <button>Save</button></form></dialog>';
  root.firstChild.onclick = () => root.lastChild.showModal();
}
function tabs(root) {
  root.innerHTML =
    "<nav><button>Account</button><button>Security</button></nav><p></p>";
  const buttons = root.querySelectorAll("button");
  buttons.forEach(
    (button, index) =>
      (button.onclick = () => {
        buttons.forEach((other) =>
          other.setAttribute("aria-pressed", button === other),
        );
        root.lastChild.textContent = index
          ? "Manage your password and sign-in options."
          : "Update your name and profile photo.";
      }),
  );
  buttons[0].click();
}
const base = `*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100vh;color:#1b1c22;font:13px/1.45 system-ui,sans-serif}main{width:min(85vw,260px);background:white;padding:16px;border-radius:14px;box-shadow:0 5px 15px #2020320d,0 1px 3px #20203217,0 0 0 1px #1919230d}button,input{font:inherit;color:inherit}button{background:transparent;border:0;border-radius:6px;cursor:pointer;transition:transform 130ms cubic-bezier(.23,1,.32,1)}button:active{transform:scale(.97)}button:hover{background:#f2f2f5}strong{font-weight:600}button[aria-pressed=true]{background:#19191d;color:white}`;
const plain = "main{background:none;box-shadow:none;padding:0;width:auto}";
const buttons =
  plain +
  "button,button:hover{background:#18181b;color:white;padding:10px 17px;font-weight:550;border-radius:8px}dialog{border:none;border-radius:12px}dialog::backdrop{background:#17172240}form{margin-top:16px}";
function table(root) {
  const data = [
    ["Design", 32],
    ["Research", 12],
    ["Support", 45],
  ];
  root.innerHTML =
    "<strong>Projects</strong><button>Sort by tasks</button><section></section>";
  function draw() {
    const rows = root.querySelector("section");
    rows.replaceChildren();
    for (const [label, total] of data) {
      const row = document.createElement("p");
      row.textContent = label;
      const amount = document.createElement("b");
      amount.textContent = total;
      row.append(amount);
      rows.append(row);
    }
  }
  let direction = 1;
  root.querySelector("button").onclick = () => {
    data.sort((a, b) => direction * (a[1] - b[1]));
    direction *= -1;
    draw();
  };
  draw();
}
function toast(root) {
  root.innerHTML =
    '<button>Show notification</button><output role="status"></output>';
  let timer;
  root.firstChild.onclick = () => {
    clearTimeout(timer);
    root.lastChild.textContent = "Your changes were saved.";
    timer = setTimeout(() => (root.lastChild.textContent = ""), 2400);
  };
}
function picker(root) {
  root.innerHTML =
    "<label>Workspace<select><option>Personal</option><option>Engineering</option><option>Design</option></select></label>";
}
function checks(root) {
  root.innerHTML = "<strong>Project tasks</strong>";
  for (const text of [
    "Review designs",
    "Update components",
    "Publish release",
  ]) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = text === "Review designs";
    label.append(input, text);
    root.append(label);
  }
}
function avatar(root) {
  for (const name of ["Alex Green", "Yuna Liu", "Jay Cooper", "Maya Ford"]) {
    const button = document.createElement("button");
    button.textContent = name
      .split(" ")
      .map((part) => part[0])
      .join("");
    button.setAttribute("aria-label", name);
    button.onclick = () => (root.lastChild.textContent = name);
    root.append(button);
  }
  root.append(document.createElement("output"));
}
function field(root) {
  root.innerHTML =
    '<label>Project name<input maxlength="28" placeholder="New project"></label><output>0 / 28</output>';
  root.oninput = (e) =>
    (root.lastChild.textContent = e.target.value.length + " / 28");
}
function radio(root) {
  root.innerHTML = "<strong>Update frequency</strong>";
  for (const text of ["Immediately", "Daily digest", "Weekly digest"]) {
    const label = document.createElement("label");
    const choice = document.createElement("input");
    choice.type = "radio";
    choice.name = "frequency";
    choice.checked = text === "Daily digest";
    label.append(choice, text);
    root.append(label);
  }
}
function dropdown(root) {
  root.innerHTML =
    '<button popovertarget="menu">Change status</button><section id="menu" popover><button>Planned</button><button>In progress</button><button>Done</button></section>';
  for (const item of root.lastChild.children)
    item.onclick = () => {
      root.firstChild.textContent = item.textContent;
      root.lastChild.hidePopover();
    };
}
const choices =
  "label{display:flex;align-items:center;gap:8px;margin-top:13px}input{accent-color:#1a1922;width:16px;height:16px}";
const fields =
  "input,select{display:block;margin-top:8px;border:1px solid #ddd;border-radius:7px;background:white;width:100%;padding:8px;font:inherit}output{display:block;margin-top:6px;text-align:right;color:#63636b}";
const tables =
  "button,b{float:right}button{font-size:12px;color:#5443bc}p{border-top:1px solid #eee;padding-top:10px}";

const examples = {
  table: [table, tables],
  "data-table": [table, tables],
  toast: [
    toast,
    buttons +
      "output{position:absolute;width:220px;left:50%;bottom:20px;transform:translateX(-50%);background:white;border-radius:9px;box-shadow:0 4px 14px #1112}output:not(:empty){padding:14px}",
  ],
  select: [picker, fields],
  input: [field, fields],
  checkbox: [
    checks,
    choices + "label:has(:checked){text-decoration:line-through;color:#71717a}",
  ],
  "radio-group": [radio, choices],
  "dropdown-menu": [
    dropdown,
    buttons +
      "section{border:0;border-radius:12px;box-shadow:0 4px 16px #15152320}section button{display:block;background:white;color:#16161d}section button:hover{background:#f5f5f7;color:#16161d}",
  ],
  avatar: [
    avatar,
    plain +
      "button{border:3px solid white;border-radius:50%;background:#e1ddff;width:50px;height:50px;margin-left:-8px;font-weight:600}button:nth-child(2){background:#ffd6c0}button:nth-child(3){background:#abeada}output{display:block;text-align:center;height:20px;margin-top:12px}",
  ],

  calendar: [
    calendar,
    `main{padding:10px;width:min(88vw,238px)}.line{display:flex;align-items:center;justify-content:space-between;margin-bottom:5px}.line button{border:1px solid #e6e6eb;font-size:18px;line-height:22px;width:25px}.days{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:12px}.days>*{height:28px;line-height:26px}.days span,.dim{color:#888994}.days span{font-size:11px}`,
  ],
  command: [
    command,
    `main{padding:5px;width:min(86vw,278px)}label,button{display:flex;gap:10px;align-items:center;width:100%;padding:7px 10px;text-align:left}label{font-size:20px;color:#696973;border-bottom:1px solid #eee}input{min-width:0;font-size:13px;border:none;outline:none}label:focus-within{border-color:#6953eb}small,kbd{color:#6f707a;font:11px system-ui}small{display:block;margin:9px 10px 4px}kbd{margin-left:auto}section:not(:hover) button:first-child{background:#f1f1f4}`,
  ],
  "animated-beam": [
    beam,
    plain +
      `main{position:relative;width:min(90vw,290px);line-height:0}span,button{position:absolute;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:white;box-shadow:0 2px 5px #1c18351c,0 0 0 1px #1919290d;transform:translate(-50%,-50%)}span:nth-of-type(n+4){transform:translate(50%,-50%)}button,button:hover,button:active{left:50%;top:50%;transform:translate(-50%,-50%);width:60px;height:60px;background:#18181e}.flow path{stroke:#7454ff;stroke-dasharray:26 132;animation:travel 2s linear infinite}.flow path:nth-child(2){animation-delay:-1s;stroke:#4da2f7}.flow path:nth-child(3){animation-delay:-.55s;stroke:#ce66f4}.paused path{animation-play-state:paused}@keyframes travel{to{stroke-dashoffset:-158}}`,
  ],
  "animated-circular-progress-bar": [
    progress,
    plain +
      `button,button:hover{width:146px;height:146px;border-radius:50%;background:radial-gradient(closest-side,#fafaff 84%,transparent 86%),conic-gradient(#7054ef var(--amount),#e5e4f2 0);font-size:29px;font-weight:640;letter-spacing:-1px}`,
  ],
  accordion: [
    accordion,
    `details{color:#656572;font-size:12px;padding-bottom:10px}details+details{border-top:1px solid #eee}summary{font-size:13px;font-weight:550;color:#18181b;cursor:pointer;list-style:none;padding:10px 0}summary:after{content:'';float:right;width:6px;height:6px;border:solid #676774;border-width:0 1px 1px 0;transform:rotate(45deg);margin:4px;transition:transform 160ms ease}details[open] summary:after{transform:rotate(225deg)}`,
  ],
  switch: [
    controls,
    `strong{font-size:15px}label{display:flex;align-items:center;justify-content:space-between;margin-top:13px}input{appearance:none;width:34px;height:20px;background:#dedee5;border-radius:20px;cursor:pointer}input:checked{background:#19191e}input:before{content:'';display:block;width:16px;height:16px;background:white;box-shadow:0 1px 3px #1112;margin:2px;border-radius:50%;transition:transform 180ms cubic-bezier(.23,1,.32,1)}input:checked:before{transform:translateX(14px)}`,
  ],
  slider: [
    slider,
    "input{width:100%;accent-color:#222;margin:15px 0 0}output{float:right}",
  ],
  button: [action, buttons],
  dialog: [dialog, buttons],
  tabs: [tabs, "nav{display:flex;gap:5px}button{padding:7px 15px}"],
};
export function example(row) {
  const pair = Object.hasOwn(examples, row.family) && examples[row.family];
  if (!pair) return null;
  const [mount, css] = pair;
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
${(base + css).replaceAll("}", "}\n")}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
body.keyboard *{transition:none!important}
</style>
<main></main>
<script>
document.onkeydown=()=>document.body.classList.add('keyboard')
document.onpointerdown=()=>document.body.classList.remove('keyboard');
(${mount.toString()})(document.querySelector('main'))
</script>
</html>`;
}
export const featured = [
  "shadcn/calendar",
  "magic-ui/animated-beam",
  "shadcn/command",
  "shadcn/accordion",
  "magic-ui/animated-circular-progress-bar",
  "shadcn/switch",
  "shadcn/dialog",
  "shadcn/slider",
  "shadcn/tabs",
  "shadcn/button",
  "shadcn/data-table",
  "shadcn/avatar",
  "shadcn/checkbox",
  "shadcn/input",
  "shadcn/select",
  "shadcn/dropdown-menu",
  "shadcn/radio-group",
  "shadcn/sonner",
];
