// Positive imaginary parts of the first 40 nontrivial zeta zeros, computed with mpmath.zetazero.
const zeroHeights = [14.134725141734695,21.022039638771556,25.01085758014569,30.424876125859512,32.93506158773919,37.586178158825675,40.9187190121475,43.327073280915,48.00515088116716,49.7738324776723,52.970321477714464,56.44624769706339,59.34704400260235,60.83177852460981,65.1125440480816,67.07981052949417,69.54640171117398,72.0671576744819,75.70469069908393,77.1448400688748,79.33737502024937,82.91038085408603,84.73549298051705,87.42527461312523,88.80911120763446,92.49189927055849,94.65134404051989,95.87063422824531,98.83119421819369,101.31785100573138,103.72553804047834,105.44662305232609,107.1686111842764,111.02953554316967,111.87465917699264,114.32022091545271,116.22668032085755,118.79078286597621,121.37012500242065,122.94682929355258];
const maxX = 100;
export const minX = 2;
export const maxZeroPairs = zeroHeights.length;

const composite = new Uint8Array(maxX + 1);
const weights = new Float64Array(maxX + 1);
const cumulative = new Float64Array(maxX + 1);
for (let p = minX; p <= maxX; p++) {
  if (!composite[p]) {
    for (let multiple = 2 * p; multiple <= maxX; multiple += p) composite[multiple] = 1;
    for (let power = p; power <= maxX; power *= p) weights[power] = Math.log(p);
  }
  cumulative[p] = cumulative[p - 1] + weights[p];
}

const zeros = zeroHeights.map(height => ({
  height,
  angle: Math.atan2(height, 0.5),
  inverseMagnitude: 1 / Math.hypot(0.5, height),
}));

function approximations(x) {
  const logX = Math.log(x);
  const scale = 2 * Math.sqrt(x);
  let value = x - Math.log(2 * Math.PI) - 0.5 * Math.log1p(-1 / (x * x));
  const values = [value];
  for (const {height, angle, inverseMagnitude} of zeros) {
    value -= scale * inverseMagnitude * Math.cos(height * logX - angle);
    values.push(value);
  }
  return values;
}

export function meanAbsoluteErrors(limit) {
  const errors = new Float64Array(maxZeroPairs + 1);
  for (let n = minX; n < limit; n++) {
    approximations(n + 0.5).forEach((estimate, pairs) => {
      errors[pairs] += Math.abs(cumulative[n] - estimate);
    });
  }
  return Array.from(errors, error => error / (limit - minX));
}

export function plotData() {
  // Uniform log(x) spacing keeps oscillations near the left edge resolved.
  const x = Array.from({length: 799}, (_, i) => Number((minX * 50 ** ((i + 1) / 800)).toFixed(6)));
  x.push(minX, 40, maxX);
  x.sort((a, b) => a - b);

  const curves = Array.from({length: maxZeroPairs + 1}, () => []);
  for (const value of x) {
    approximations(value).forEach((approximation, pairs) => {
      curves[pairs].push(Number(approximation.toFixed(5)));
    });
  }

  const jumps = [];
  for (let n = minX; n <= maxX; n++) {
    if (weights[n] > 0) jumps.push([n, cumulative[n]]);
  }
  return {
    x,
    curves,
    jumps,
    errors: {40: meanAbsoluteErrors(40), 100: meanAbsoluteErrors(100)},
  };
}
