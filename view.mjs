import {App} from "@modelcontextprotocol/ext-apps";

const {x, curves, jumps, errors} = JSON.parse(document.getElementById("plot-data").textContent);
const bounds = {left: 62, right: 660, top: 20, bottom: 292, start: 2};
const slider = document.getElementById("pairs-control");
const domain = document.getElementById("domain");
const play = document.getElementById("play");
const caption = document.getElementById("error");
const axes = document.getElementById("axes");
const svgNS = "http://www.w3.org/2000/svg";
const maxPairs = curves.length - 1;
let timer = null;

function svgNode(tag, attrs, label) {
  const element = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  if (label !== undefined) element.textContent = label;
  return element;
}

function draw() {
  const pairs = Number(slider.value);
  const limit = Number(domain.value);
  const yMin = -2;
  const yMax = limit + (limit === 40 ? 5 : 10);
  const xPixel = value => bounds.left + (value - bounds.start) / (limit - bounds.start) * (bounds.right - bounds.left);
  const yPixel = value => bounds.bottom - (value - yMin) / (yMax - yMin) * (bounds.bottom - bounds.top);

  axes.replaceChildren();
  const xTicks = limit === 40 ? [2, 10, 20, 30, 40] : [2, 20, 40, 60, 80, 100];
  const yStep = limit === 40 ? 10 : 20;
  for (let y = 0; y <= limit; y += yStep) {
    axes.append(svgNode("line", {x1: bounds.left, x2: bounds.right, y1: yPixel(y), y2: yPixel(y), class: "grid"}));
    axes.append(svgNode("text", {x: bounds.left - 8, y: yPixel(y) + 4, "text-anchor": "end"}, y));
  }
  for (const tick of xTicks) {
    axes.append(svgNode("text", {x: xPixel(tick), y: bounds.bottom + 20, "text-anchor": "middle"}, tick));
  }
  axes.append(svgNode("line", {x1: bounds.left, x2: bounds.left, y1: bounds.top, y2: bounds.bottom, class: "axis"}));
  axes.append(svgNode("text", {x: bounds.left - 8, y: bounds.top - 6, "text-anchor": "end"}, "ψ(x)"));
  axes.append(svgNode("text", {x: (bounds.left + bounds.right) / 2, y: bounds.bottom + 44, "text-anchor": "middle"}, "上限 x"));

  let stair = `M ${xPixel(2)},${yPixel(jumps[0][1])}`;
  for (const [position, value] of jumps.slice(1)) {
    if (position > limit) break;
    stair += ` H ${xPixel(position)} V ${yPixel(value)}`;
  }
  stair += ` H ${xPixel(limit)}`;

  const curvePoints = [];
  for (let i = 0; x[i] <= limit; i++) {
    curvePoints.push(`${i === 0 ? "M" : "L"} ${xPixel(x[i]).toFixed(2)},${yPixel(curves[pairs][i]).toFixed(2)}`);
  }

  document.getElementById("reference-path").setAttribute("d", stair);
  document.getElementById("estimate-path").setAttribute("d", curvePoints.join(" "));
  document.getElementById("pair-readout").value = pairs + "組";
  document.getElementById("chart-summary").textContent = `2から${limit}まで、階段状の値と零点${pairs}組の近似を比較しています。`;
  caption.textContent = `平均絶対誤差 ${errors[limit][pairs].toFixed(3)}（半整数${limit - 2}点）`;
}

function stop() {
  if (timer !== null) clearInterval(timer);
  timer = null;
  play.textContent = "再生";
}

slider.addEventListener("input", () => { stop(); draw(); });
domain.addEventListener("change", draw);
document.getElementById("reset").addEventListener("click", () => { stop(); slider.value = 0; draw(); });
play.addEventListener("click", () => {
  if (timer !== null) { stop(); return; }
  if (Number(slider.value) === maxPairs) slider.value = 0;
  draw();
  play.textContent = "停止";
  timer = setInterval(() => {
    slider.value = Number(slider.value) + 1;
    draw();
    if (Number(slider.value) === maxPairs) stop();
  }, 220);
});
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
function honorMotion() {
  if (motion.matches) stop();
  play.disabled = motion.matches;
}
motion.addEventListener("change", honorMotion);
honorMotion();
draw();

if (window.parent !== window) {
  const app = new App({name: "Prime Distribution", version: "1.0.0"});
  app.ontoolresult = result => {
    let data = result.structuredContent;
    // Hosts may forward only the text blocks.
    if (!data) {
      const text = result.content?.find(item => item.type === "text" && item.text.startsWith("{"))?.text;
      if (!text) return;
      try { data = JSON.parse(text); } catch { return; }
    }
    if (!data || ![40, 100].includes(data.max_x) || !Number.isInteger(data.initial_zero_pairs)
      || data.initial_zero_pairs < 0 || data.initial_zero_pairs > maxPairs) return;
    stop();
    domain.value = data.max_x;
    slider.value = data.initial_zero_pairs;
    draw();
  };
  app.connect().catch(error => console.error("Could not connect to the MCP Apps host.", error));
}
