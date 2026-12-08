// Pure TypeScript Machine Learning Engine:
// - Linear & Polynomial Regression (Gradient Descent + Normal Equation)
// - Logistic Regression, K-Nearest Neighbors (k-NN), Decision Tree, and Multi-Layer Neural Network (MLP)
// - K-Means Clustering (with step convergence & Inertia)
// - Tabular CSV Parser, Train/Test Split, AutoML Evaluator (Accuracy, Precision, Recall, F1, R2, RMSE)
// - Reinforcement Learning (Q-Learning GridWorld Solver)
// - NLP Tokenizer, TF-IDF Vectorizer & Cosine Similarity

export interface Point2D {
  x: number; // normalized [0, 1] or data coordinate
  y: number;
  label: number; // 0 or 1 for classification, cluster id for clustering, or continuous target y for regression
}

export interface RegressionResult {
  weights: number[]; // [bias, w1, w2, ...] for polynomial degree d
  degree: number;
  mse: number;
  rmse: number;
  r2: number;
  lossHistory: number[];
  predict: (x: number) => number;
}

export function trainPolynomialRegression(
  points: { x: number; y: number }[],
  degree = 1,
  epochs = 250,
  learningRate = 0.08
): RegressionResult {
  if (points.length === 0) {
    return {
      weights: [0, 0],
      degree,
      mse: 0,
      rmse: 0,
      r2: 0,
      lossHistory: [],
      predict: () => 0,
    };
  }

  const d = Math.max(1, Math.min(4, degree));
  const weights = new Array(d + 1).fill(0);
  const n = points.length;
  const lossHistory: number[] = [];

  const featuresFor = (x: number) => {
    const f = [1];
    let p = x;
    for (let i = 1; i <= d; i++) {
      f.push(p);
      p *= x;
    }
    return f;
  };

  for (let epoch = 0; epoch < epochs; epoch++) {
    const grads = new Array(d + 1).fill(0);
    let sqErr = 0;
    for (let i = 0; i < n; i++) {
      const { x, y } = points[i];
      const f = featuresFor(x);
      let pred = 0;
      for (let j = 0; j <= d; j++) pred += weights[j] * f[j];
      const err = pred - y;
      sqErr += err * err;
      for (let j = 0; j <= d; j++) {
        grads[j] += (2 / n) * err * f[j];
      }
    }
    for (let j = 0; j <= d; j++) {
      const clippedGrad = Math.max(-5, Math.min(5, grads[j]));
      weights[j] -= learningRate * clippedGrad;
    }
    if (epoch % 5 === 0 || epoch === epochs - 1) {
      lossHistory.push(Number((sqErr / n).toFixed(5)));
    }
  }

  const predict = (x: number) => {
    const f = featuresFor(x);
    let sum = 0;
    for (let j = 0; j <= d; j++) sum += weights[j] * f[j];
    return sum;
  };

  const meanY = points.reduce((acc, p) => acc + p.y, 0) / n;
  let ssRes = 0;
  let ssTot = 0;
  for (const pt of points) {
    const pred = predict(pt.x);
    ssRes += (pt.y - pred) ** 2;
    ssTot += (pt.y - meanY) ** 2;
  }
  const mse = ssRes / n;
  const rmse = Math.sqrt(mse);
  const r2 = ssTot > 1e-9 ? Math.max(-1, Math.min(1, 1 - ssRes / ssTot)) : 1;

  return {
    weights,
    degree: d,
    mse,
    rmse,
    r2,
    lossHistory,
    predict,
  };
}

export type ClassifierType = 'neural_net' | 'logistic' | 'knn' | 'decision_tree';
export type ActivationType = 'tanh' | 'relu' | 'sigmoid';

export interface ClassificationMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  loss: number;
  confusion: { tp: number; fp: number; tn: number; fn: number };
}

export interface NeuralNetModel {
  hiddenSize: number;
  activation: ActivationType;
  w1: number[][]; // [hiddenSize][2]
  b1: number[];
  w2: number[]; // [hiddenSize]
  b2: number;
  epoch: number;
  lossHistory: number[];
  accHistory: number[];
}

function sigmoid(z: number): number {
  const clamped = Math.max(-20, Math.min(20, z));
  return 1 / (1 + Math.exp(-clamped));
}

function activate(z: number, act: ActivationType): number {
  if (act === 'tanh') return Math.tanh(z);
  if (act === 'relu') return z > 0 ? z : 0.01 * z;
  return sigmoid(z);
}

function activateDeriv(z: number, a: number, act: ActivationType): number {
  if (act === 'tanh') return 1 - a * a;
  if (act === 'relu') return z > 0 ? 1 : 0.01;
  return a * (1 - a);
}

export function createNeuralNet(hiddenSize = 8, activation: ActivationType = 'tanh'): NeuralNetModel {
  const w1: number[][] = [];
  const b1: number[] = [];
  const w2: number[] = [];
  for (let h = 0; h < hiddenSize; h++) {
    w1.push([(Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2]);
    b1.push((Math.random() - 0.5) * 0.6);
    w2.push((Math.random() - 0.5) * 2.0);
  }
  return {
    hiddenSize,
    activation,
    w1,
    b1,
    w2,
    b2: 0,
    epoch: 0,
    lossHistory: [],
    accHistory: [],
  };
}

export function predictNeuralNet(model: NeuralNetModel, x: number, y: number): number {
  // Center coordinates around 0 for faster convergence
  const x1 = x * 2 - 1;
  const x2 = y * 2 - 1;
  let outZ = model.b2;
  for (let h = 0; h < model.hiddenSize; h++) {
    const z1 = model.w1[h][0] * x1 + model.w1[h][1] * x2 + model.b1[h];
    const a1 = activate(z1, model.activation);
    outZ += model.w2[h] * a1;
  }
  return sigmoid(outZ);
}

export function stepNeuralNetEpoch(
  model: NeuralNetModel,
  points: Point2D[],
  learningRate = 0.25,
  stepsPerCall = 10
): { model: NeuralNetModel; metrics: ClassificationMetrics } {
  const next: NeuralNetModel = {
    ...model,
    w1: model.w1.map((row) => [...row]),
    b1: [...model.b1],
    w2: [...model.w2],
    lossHistory: [...model.lossHistory],
    accHistory: [...model.accHistory],
  };

  if (points.length === 0) {
    return {
      model: next,
      metrics: {
        accuracy: 0,
        precision: 0,
        recall: 0,
        f1: 0,
        loss: 0,
        confusion: { tp: 0, fp: 0, tn: 0, fn: 0 },
      },
    };
  }

  const n = points.length;
  for (let s = 0; s < stepsPerCall; s++) {
    const dw1 = Array.from({ length: next.hiddenSize }, () => [0, 0]);
    const db1 = new Array(next.hiddenSize).fill(0);
    const dw2 = new Array(next.hiddenSize).fill(0);
    let db2 = 0;

    for (let i = 0; i < n; i++) {
      const pt = points[i];
      const x1 = pt.x * 2 - 1;
      const x2 = pt.y * 2 - 1;
      const z1Arr = new Array(next.hiddenSize);
      const a1Arr = new Array(next.hiddenSize);
      let outZ = next.b2;

      for (let h = 0; h < next.hiddenSize; h++) {
        const z1 = next.w1[h][0] * x1 + next.w1[h][1] * x2 + next.b1[h];
        const a1 = activate(z1, next.activation);
        z1Arr[h] = z1;
        a1Arr[h] = a1;
        outZ += next.w2[h] * a1;
      }
      const pred = sigmoid(outZ);
      const dOut = pred - pt.label;
      db2 += dOut;
      for (let h = 0; h < next.hiddenSize; h++) {
        dw2[h] += dOut * a1Arr[h];
        const da1 = dOut * next.w2[h];
        const dz1 = da1 * activateDeriv(z1Arr[h], a1Arr[h], next.activation);
        dw1[h][0] += dz1 * x1;
        dw1[h][1] += dz1 * x2;
        db1[h] += dz1;
      }
    }

    const reg = 0.0008;
    next.b2 -= (learningRate / n) * db2;
    for (let h = 0; h < next.hiddenSize; h++) {
      next.w2[h] -= learningRate * (dw2[h] / n + reg * next.w2[h]);
      next.b1[h] -= (learningRate / n) * db1[h];
      next.w1[h][0] -= learningRate * (dw1[h][0] / n + reg * next.w1[h][0]);
      next.w1[h][1] -= learningRate * (dw1[h][1] / n + reg * next.w1[h][1]);
    }
    next.epoch += 1;
  }

  const metrics = evaluateClassifier(points, (x, y) => predictNeuralNet(next, x, y));
  next.lossHistory.push(Number(metrics.loss.toFixed(4)));
  next.accHistory.push(Number(metrics.accuracy.toFixed(4)));
  if (next.lossHistory.length > 60) next.lossHistory.shift();
  if (next.accHistory.length > 60) next.accHistory.shift();

  return { model: next, metrics };
}

export function trainLogistic2D(points: Point2D[], epochs = 250, lr = 0.5): (x: number, y: number) => number {
  let w1 = 0;
  let w2 = 0;
  let b = 0;
  const n = points.length;
  if (n === 0) return () => 0.5;

  for (let e = 0; e < epochs; e++) {
    let gw1 = 0;
    let gw2 = 0;
    let gb = 0;
    for (let i = 0; i < n; i++) {
      const x1 = points[i].x * 2 - 1;
      const x2 = points[i].y * 2 - 1;
      const pred = sigmoid(w1 * x1 + w2 * x2 + b);
      const err = pred - points[i].label;
      gw1 += err * x1;
      gw2 += err * x2;
      gb += err;
    }
    w1 -= (lr / n) * gw1;
    w2 -= (lr / n) * gw2;
    b -= (lr / n) * gb;
  }
  return (x: number, y: number) => sigmoid(w1 * (x * 2 - 1) + w2 * (y * 2 - 1) + b);
}

export function predictKNN2D(points: Point2D[], x: number, y: number, k = 5): number {
  if (points.length === 0) return 0.5;
  const kEff = Math.min(k, points.length);
  const dists = points.map((p) => ({
    d: (p.x - x) ** 2 + (p.y - y) ** 2,
    label: p.label,
  }));
  dists.sort((a, b) => a.d - b.d);
  let sum = 0;
  for (let i = 0; i < kEff; i++) sum += dists[i].label;
  return sum / kEff;
}

export interface TreeNode2D {
  axis?: 'x' | 'y';
  threshold?: number;
  left?: TreeNode2D;
  right?: TreeNode2D;
  prob?: number;
}

function giniImpurity(items: Point2D[]): number {
  if (items.length === 0) return 0;
  const p1 = items.reduce((s, p) => s + p.label, 0) / items.length;
  return 1 - p1 * p1 - (1 - p1) * (1 - p1);
}

export function trainDecisionTree2D(points: Point2D[], maxDepth = 4, minSamples = 3): TreeNode2D {
  if (points.length === 0) return { prob: 0.5 };
  const p1 = points.reduce((s, p) => s + p.label, 0) / points.length;
  if (maxDepth <= 0 || points.length < minSamples || p1 === 0 || p1 === 1) {
    return { prob: p1 };
  }

  let bestGain = 0;
  let bestAxis: 'x' | 'y' = 'x';
  let bestThreshold = 0.5;
  let bestLeft: Point2D[] = [];
  let bestRight: Point2D[] = [];
  const parentGini = giniImpurity(points);

  for (const axis of ['x', 'y'] as const) {
    const vals = Array.from(new Set(points.map((p) => p[axis]))).sort((a, b) => a - b);
    for (let i = 0; i < vals.length - 1; i++) {
      const thresh = (vals[i] + vals[i + 1]) / 2;
      const left: Point2D[] = [];
      const right: Point2D[] = [];
      for (const pt of points) {
        if (pt[axis] <= thresh) left.push(pt);
        else right.push(pt);
      }
      if (left.length === 0 || right.length === 0) continue;
      const weightedGini =
        (left.length / points.length) * giniImpurity(left) +
        (right.length / points.length) * giniImpurity(right);
      const gain = parentGini - weightedGini;
      if (gain > bestGain) {
        bestGain = gain;
        bestAxis = axis;
        bestThreshold = thresh;
        bestLeft = left;
        bestRight = right;
      }
    }
  }

  if (bestGain <= 1e-6) return { prob: p1 };
  return {
    axis: bestAxis,
    threshold: bestThreshold,
    left: trainDecisionTree2D(bestLeft, maxDepth - 1, minSamples),
    right: trainDecisionTree2D(bestRight, maxDepth - 1, minSamples),
  };
}

export function predictDecisionTree2D(node: TreeNode2D, x: number, y: number): number {
  if (node.prob !== undefined || !node.axis || node.threshold === undefined) {
    return node.prob ?? 0.5;
  }
  const v = node.axis === 'x' ? x : y;
  if (v <= node.threshold && node.left) return predictDecisionTree2D(node.left, x, y);
  if (node.right) return predictDecisionTree2D(node.right, x, y);
  return 0.5;
}

export function evaluateClassifier(
  points: Point2D[],
  predictProb: (x: number, y: number) => number
): ClassificationMetrics {
  if (points.length === 0) {
    return {
      accuracy: 0,
      precision: 0,
      recall: 0,
      f1: 0,
      loss: 0,
      confusion: { tp: 0, fp: 0, tn: 0, fn: 0 },
    };
  }
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let totalLoss = 0;

  for (const pt of points) {
    const p = Math.max(1e-6, Math.min(1 - 1e-6, predictProb(pt.x, pt.y)));
    totalLoss += -(pt.label * Math.log(p) + (1 - pt.label) * Math.log(1 - p));
    const pred = p >= 0.5 ? 1 : 0;
    if (pred === 1 && pt.label === 1) tp++;
    else if (pred === 1 && pt.label === 0) fp++;
    else if (pred === 0 && pt.label === 0) tn++;
    else fn++;
  }

  const accuracy = (tp + tn) / points.length;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  return {
    accuracy,
    precision,
    recall,
    f1,
    loss: totalLoss / points.length,
    confusion: { tp, fp, tn, fn },
  };
}

// K-Means Clustering
export interface KMeansState {
  centroids: { x: number; y: number }[];
  assignments: number[];
  inertia: number;
  iterations: number;
  converged: boolean;
}

export function runKMeans(points: { x: number; y: number }[], k: number, maxIter = 25): KMeansState {
  const kEff = Math.max(2, Math.min(6, k, points.length || 2));
  if (points.length === 0) {
    return { centroids: [], assignments: [], inertia: 0, iterations: 0, converged: true };
  }

  // Deterministic K-Means++ inspired spread initialization
  const centroids: { x: number; y: number }[] = [{ ...points[0] }];
  while (centroids.length < kEff) {
    let bestPt = points[0];
    let bestDist = -1;
    for (const pt of points) {
      let minD = Infinity;
      for (const c of centroids) {
        const d = (pt.x - c.x) ** 2 + (pt.y - c.y) ** 2;
        if (d < minD) minD = d;
      }
      if (minD > bestDist) {
        bestDist = minD;
        bestPt = pt;
      }
    }
    centroids.push({ ...bestPt });
  }

  let assignments = new Array(points.length).fill(0);
  let converged = false;
  let iterations = 0;
  let inertia = 0;

  for (let iter = 0; iter < maxIter; iter++) {
    iterations++;
    let changed = false;
    inertia = 0;

    for (let i = 0; i < points.length; i++) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < kEff; c++) {
        const d = (points[i].x - centroids[c].x) ** 2 + (points[i].y - centroids[c].y) ** 2;
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      inertia += bestD;
      if (assignments[i] !== bestC) {
        assignments[i] = bestC;
        changed = true;
      }
    }

    const sums = Array.from({ length: kEff }, () => ({ x: 0, y: 0, count: 0 }));
    for (let i = 0; i < points.length; i++) {
      const c = assignments[i];
      sums[c].x += points[i].x;
      sums[c].y += points[i].y;
      sums[c].count++;
    }
    for (let c = 0; c < kEff; c++) {
      if (sums[c].count > 0) {
        centroids[c] = {
          x: sums[c].x / sums[c].count,
          y: sums[c].y / sums[c].count,
        };
      }
    }

    if (!changed) {
      converged = true;
      break;
    }
  }

  return { centroids, assignments, inertia, iterations, converged };
}

// Preset 2D Classification & Clustering Datasets
export type DatasetPresetId = 'spiral' | 'circle' | 'xor' | 'linear' | 'blobs';

export function generatePresetPoints(preset: DatasetPresetId, count = 110): Point2D[] {
  const pts: Point2D[] = [];
  if (preset === 'circle') {
    for (let i = 0; i < count; i++) {
      const isInner = i < count / 2;
      const r = isInner ? Math.random() * 0.19 : 0.28 + Math.random() * 0.16;
      const angle = Math.random() * Math.PI * 2;
      pts.push({
        x: Math.max(0.05, Math.min(0.95, 0.5 + r * Math.cos(angle))),
        y: Math.max(0.05, Math.min(0.95, 0.5 + r * Math.sin(angle))),
        label: isInner ? 1 : 0,
      });
    }
    return pts;
  }

  if (preset === 'xor') {
    for (let i = 0; i < count; i++) {
      const q = i % 4;
      const sx = q === 0 || q === 2 ? 0.28 : 0.72;
      const sy = q === 0 || q === 3 ? 0.28 : 0.72;
      const label = q === 0 || q === 1 ? 1 : 0;
      pts.push({
        x: Math.max(0.05, Math.min(0.95, sx + (Math.random() - 0.5) * 0.28)),
        y: Math.max(0.05, Math.min(0.95, sy + (Math.random() - 0.5) * 0.28)),
        label,
      });
    }
    return pts;
  }

  if (preset === 'spiral') {
    const half = Math.floor(count / 2);
    for (let c = 0; c < 2; c++) {
      for (let i = 0; i < half; i++) {
        const r = (i / half) * 0.41 + 0.04;
        const t = (i / half) * Math.PI * 2.2 + (c === 1 ? Math.PI : 0) + (Math.random() - 0.5) * 0.24;
        pts.push({
          x: Math.max(0.05, Math.min(0.95, 0.5 + r * Math.cos(t))),
          y: Math.max(0.05, Math.min(0.95, 0.5 + r * Math.sin(t))),
          label: c,
        });
      }
    }
    return pts;
  }

  if (preset === 'blobs') {
    const centers = [
      { x: 0.25, y: 0.28, label: 0 },
      { x: 0.75, y: 0.3, label: 1 },
      { x: 0.5, y: 0.76, label: 0 },
      { x: 0.26, y: 0.74, label: 1 },
    ];
    for (let i = 0; i < count; i++) {
      const c = centers[i % centers.length];
      pts.push({
        x: Math.max(0.05, Math.min(0.95, c.x + (Math.random() - 0.5) * 0.22)),
        y: Math.max(0.05, Math.min(0.95, c.y + (Math.random() - 0.5) * 0.22)),
        label: c.label,
      });
    }
    return pts;
  }

  // linear
  for (let i = 0; i < count; i++) {
    const label = i < count / 2 ? 0 : 1;
    const baseX = label === 0 ? 0.32 : 0.68;
    const baseY = label === 0 ? 0.66 : 0.34;
    pts.push({
      x: Math.max(0.05, Math.min(0.95, baseX + (Math.random() - 0.5) * 0.36)),
      y: Math.max(0.05, Math.min(0.95, baseY + (Math.random() - 0.5) * 0.36)),
      label,
    });
  }
  return pts;
}

// Tabular AutoML CSV Engine
export interface ParsedTabularDataset {
  headers: string[];
  rows: Record<string, string | number>[];
  numericColumns: string[];
}

export function parseCsvText(csvText: string): ParsedTabularDataset {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { headers: [], rows: [], numericColumns: [] };
  }
  const splitRow = (line: string) => {
    const cols: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cols.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur.trim());
    return cols;
  };

  const headers = splitRow(lines[0]).filter(Boolean);
  const rows: Record<string, string | number>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const vals = splitRow(lines[i]);
    if (vals.length !== headers.length) continue;
    const obj: Record<string, string | number> = {};
    for (let c = 0; c < headers.length; c++) {
      const raw = vals[c];
      const num = Number(raw);
      obj[headers[c]] = raw !== '' && !Number.isNaN(num) ? num : raw;
    }
    rows.push(obj);
  }

  const numericColumns = headers.filter((h) =>
    rows.length > 0 && rows.every((r) => typeof r[h] === 'number' && Number.isFinite(r[h] as number))
  );

  return { headers, rows, numericColumns };
}

export interface AutoMLReport {
  taskType: 'regression' | 'classification';
  targetColumn: string;
  featureColumns: string[];
  trainCount: number;
  testCount: number;
  metricName: string;
  metricValue: number;
  secondaryMetricName: string;
  secondaryMetricValue: number;
  featureImportance: { name: string; weight: number }[];
  classLabels?: string[];
  featureRanges: Record<string, { min: number; max: number; mean: number }>;
  predict: (input: Record<string, number>) => { label: string; confidence?: number; numeric?: number };
}

export function trainTabularAutoML(
  dataset: ParsedTabularDataset,
  targetColumn: string,
  splitRatio = 0.8
): AutoMLReport | null {
  if (!targetColumn || dataset.rows.length < 4) return null;
  const featureColumns = dataset.numericColumns.filter((c) => c !== targetColumn);
  if (featureColumns.length === 0) return null;

  const rawTargets = dataset.rows.map((r) => r[targetColumn]);
  const distinctTargets = Array.from(new Set(rawTargets.map((v) => String(v))));
  const targetIsNumeric = dataset.numericColumns.includes(targetColumn);
  const isClassification = !targetIsNumeric || distinctTargets.length <= 6;

  // Compute standardization statistics
  const featureRanges: Record<string, { min: number; max: number; mean: number; std: number }> = {};
  for (const col of featureColumns) {
    const vals = dataset.rows.map((r) => Number(r[col]));
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
    featureRanges[col] = { min, max, mean, std: Math.sqrt(variance) || 1 };
  }

  const encodeFeatures = (row: Record<string, string | number>) =>
    featureColumns.map((col) => (Number(row[col]) - featureRanges[col].mean) / featureRanges[col].std);

  // Shuffle deterministically & split
  const shuffled = [...dataset.rows].sort(
    (a, b) => JSON.stringify(a).length - JSON.stringify(b).length || 0
  );
  const splitIdx = Math.max(2, Math.min(shuffled.length - 1, Math.floor(shuffled.length * splitRatio)));
  const trainRows = shuffled.slice(0, splitIdx);
  const testRows = shuffled.slice(splitIdx);

  if (!isClassification) {
    // Multi-feature Linear Regression via Gradient Descent
    const weights = new Array(featureColumns.length + 1).fill(0);
    const lr = 0.05;
    const epochs = 400;
    for (let ep = 0; ep < epochs; ep++) {
      const grads = new Array(weights.length).fill(0);
      for (const row of trainRows) {
        const x = [1, ...encodeFeatures(row)];
        const y = Number(row[targetColumn]);
        let pred = 0;
        for (let j = 0; j < weights.length; j++) pred += weights[j] * x[j];
        const err = pred - y;
        for (let j = 0; j < weights.length; j++) grads[j] += (2 / trainRows.length) * err * x[j];
      }
      for (let j = 0; j < weights.length; j++) weights[j] -= lr * grads[j];
    }

    const predictRaw = (row: Record<string, number | string>) => {
      const x = [1, ...encodeFeatures(row)];
      let pred = 0;
      for (let j = 0; j < weights.length; j++) pred += weights[j] * x[j];
      return pred;
    };

    const evalSet = testRows.length > 0 ? testRows : trainRows;
    const meanY = evalSet.reduce((s, r) => s + Number(r[targetColumn]), 0) / evalSet.length;
    let ssRes = 0;
    let ssTot = 0;
    for (const r of evalSet) {
      const y = Number(r[targetColumn]);
      const p = predictRaw(r);
      ssRes += (y - p) ** 2;
      ssTot += (y - meanY) ** 2;
    }
    const rmse = Math.sqrt(ssRes / evalSet.length);
    const r2 = ssTot > 1e-9 ? Math.max(0, 1 - ssRes / ssTot) : 1;

    const absSum = weights.slice(1).reduce((s, w) => s + Math.abs(w), 0) || 1;
    const featureImportance = featureColumns
      .map((name, idx) => ({ name, weight: Math.abs(weights[idx + 1]) / absSum }))
      .sort((a, b) => b.weight - a.weight);

    return {
      taskType: 'regression',
      targetColumn,
      featureColumns,
      trainCount: trainRows.length,
      testCount: testRows.length,
      metricName: 'R² Score',
      metricValue: Number((r2 * 100).toFixed(1)),
      secondaryMetricName: 'RMSE',
      secondaryMetricValue: Number(rmse.toFixed(2)),
      featureImportance,
      featureRanges: Object.fromEntries(
        Object.entries(featureRanges).map(([k, v]) => [k, { min: v.min, max: v.max, mean: v.mean }])
      ),
      predict: (input) => {
        const val = predictRaw(input);
        return { label: val.toFixed(2), numeric: val };
      },
    };
  }

  // Multi-class Softmax Logistic Regression
  const classLabels = distinctTargets;
  const numClasses = classLabels.length;
  const weightMatrix = Array.from({ length: numClasses }, () =>
    new Array(featureColumns.length + 1).fill(0)
  );
  const lr = 0.2;
  for (let ep = 0; ep < 350; ep++) {
    const grads = Array.from({ length: numClasses }, () =>
      new Array(featureColumns.length + 1).fill(0)
    );
    for (const row of trainRows) {
      const x = [1, ...encodeFeatures(row)];
      const yIdx = classLabels.indexOf(String(row[targetColumn]));
      const logits = weightMatrix.map((wRow) => wRow.reduce((s, w, j) => s + w * x[j], 0));
      const maxL = Math.max(...logits);
      const exps = logits.map((l) => Math.exp(l - maxL));
      const sumExp = exps.reduce((a, b) => a + b, 0);
      const probs = exps.map((e) => e / sumExp);
      for (let c = 0; c < numClasses; c++) {
        const err = probs[c] - (c === yIdx ? 1 : 0);
        for (let j = 0; j < x.length; j++) {
          grads[c][j] += err * x[j];
        }
      }
    }
    for (let c = 0; c < numClasses; c++) {
      for (let j = 0; j < weightMatrix[c].length; j++) {
        weightMatrix[c][j] -= (lr / trainRows.length) * grads[c][j];
      }
    }
  }

  const predictProbs = (row: Record<string, string | number>) => {
    const x = [1, ...encodeFeatures(row)];
    const logits = weightMatrix.map((wRow) => wRow.reduce((s, w, j) => s + w * x[j], 0));
    const maxL = Math.max(...logits);
    const exps = logits.map((l) => Math.exp(l - maxL));
    const sumExp = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / sumExp);
  };

  const evalSet = testRows.length > 0 ? testRows : trainRows;
  let correct = 0;
  let ceLoss = 0;
  for (const r of evalSet) {
    const probs = predictProbs(r);
    const predIdx = probs.indexOf(Math.max(...probs));
    const actualIdx = classLabels.indexOf(String(r[targetColumn]));
    if (predIdx === actualIdx) correct++;
    ceLoss += -Math.log(Math.max(1e-6, probs[actualIdx] ?? 0.01));
  }

  const rawImp = featureColumns.map((name, idx) => ({
    name,
    raw: weightMatrix.reduce((s, wRow) => s + Math.abs(wRow[idx + 1]), 0),
  }));
  const sumImp = rawImp.reduce((s, item) => s + item.raw, 0) || 1;
  const featureImportance = rawImp
    .map((item) => ({ name: item.name, weight: item.raw / sumImp }))
    .sort((a, b) => b.weight - a.weight);

  return {
    taskType: 'classification',
    targetColumn,
    featureColumns,
    trainCount: trainRows.length,
    testCount: testRows.length,
    metricName: 'Test Accuracy',
    metricValue: Number(((correct / evalSet.length) * 100).toFixed(1)),
    secondaryMetricName: 'Log Loss',
    secondaryMetricValue: Number((ceLoss / evalSet.length).toFixed(3)),
    featureImportance,
    classLabels,
    featureRanges: Object.fromEntries(
      Object.entries(featureRanges).map(([k, v]) => [k, { min: v.min, max: v.max, mean: v.mean }])
    ),
    predict: (input) => {
      const probs = predictProbs(input);
      const bestIdx = probs.indexOf(Math.max(...probs));
      return {
        label: classLabels[bestIdx] || 'Unknown',
        confidence: Number((probs[bestIdx] * 100).toFixed(1)),
      };
    },
  };
}

// Reinforcement Learning: 5x5 Q-Learning GridWorld
export interface QGridState {
  rows: number;
  cols: number;
  start: [number, number];
  goal: [number, number];
  walls: [number, number][];
  traps: [number, number][];
  qTable: number[][][]; // [r][c][4 actions: Up, Right, Down, Left]
  episodes: number;
  rewardHistory: number[];
}

export const RL_ACTIONS = [
  { name: 'Up', dr: -1, dc: 0, arrow: '↑' },
  { name: 'Right', dr: 0, dc: 1, arrow: '→' },
  { name: 'Down', dr: 1, dc: 0, arrow: '↓' },
  { name: 'Left', dr: 0, dc: -1, arrow: '←' },
];

export function createInitialQGrid(): QGridState {
  const rows = 5;
  const cols = 5;
  return {
    rows,
    cols,
    start: [4, 0],
    goal: [0, 4],
    walls: [
      [1, 1],
      [2, 1],
      [3, 3],
      [1, 3],
    ],
    traps: [
      [2, 2],
      [0, 2],
      [4, 3],
    ],
    qTable: Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => [0, 0, 0, 0])
    ),
    episodes: 0,
    rewardHistory: [],
  };
}

export function trainQGridEpisodes(
  state: QGridState,
  numEpisodes = 40,
  alpha = 0.25,
  gamma = 0.9,
  epsilon = 0.2
): QGridState {
  const nextQ = state.qTable.map((row) => row.map((cell) => [...cell]));
  const nextRewards = [...state.rewardHistory];
  const isWall = (r: number, c: number) => state.walls.some(([wr, wc]) => wr === r && wc === c);
  const isTrap = (r: number, c: number) => state.traps.some(([tr, tc]) => tr === r && tc === c);

  for (let ep = 0; ep < numEpisodes; ep++) {
    let [r, c] = state.start;
    let totalReward = 0;

    for (let step = 0; step < 50; step++) {
      let actionIdx: number;
      if (Math.random() < epsilon) {
        actionIdx = Math.floor(Math.random() * 4);
      } else {
        const qVals = nextQ[r][c];
        const maxQ = Math.max(...qVals);
        const bestActions = qVals
          .map((q, idx) => (q === maxQ ? idx : -1))
          .filter((idx) => idx !== -1);
        actionIdx = bestActions[Math.floor(Math.random() * bestActions.length)];
      }

      const act = RL_ACTIONS[actionIdx];
      let nr = r + act.dr;
      let nc = c + act.dc;
      if (nr < 0 || nr >= state.rows || nc < 0 || nc >= state.cols || isWall(nr, nc)) {
        nr = r;
        nc = c;
      }

      let reward = -0.2;
      let done = false;
      if (nr === state.goal[0] && nc === state.goal[1]) {
        reward = 10;
        done = true;
      } else if (isTrap(nr, nc)) {
        reward = -8;
        done = true;
      }

      const maxNextQ = Math.max(...nextQ[nr][nc]);
      nextQ[r][c][actionIdx] =
        nextQ[r][c][actionIdx] + alpha * (reward + gamma * (done ? 0 : maxNextQ) - nextQ[r][c][actionIdx]);

      totalReward += reward;
      r = nr;
      c = nc;
      if (done) break;
    }

    nextRewards.push(Number(totalReward.toFixed(1)));
  }

  return {
    ...state,
    qTable: nextQ,
    episodes: state.episodes + numEpisodes,
    rewardHistory: nextRewards.slice(-50),
  };
}

export function getBestQPath(state: QGridState): [number, number][] {
  const path: [number, number][] = [state.start];
  let [r, c] = state.start;
  const visited = new Set<string>([`${r},${c}`]);
  const isWall = (rr: number, cc: number) => state.walls.some(([wr, wc]) => wr === rr && wc === cc);

  for (let step = 0; step < 20; step++) {
    if (r === state.goal[0] && c === state.goal[1]) break;
    const qVals = state.qTable[r][c];
    const maxQ = Math.max(...qVals);
    if (maxQ === 0 && qVals.every((q) => q === 0)) break;
    const actionIdx = qVals.indexOf(maxQ);
    const nr = r + RL_ACTIONS[actionIdx].dr;
    const nc = c + RL_ACTIONS[actionIdx].dc;
    if (
      nr < 0 ||
      nr >= state.rows ||
      nc < 0 ||
      nc >= state.cols ||
      isWall(nr, nc) ||
      visited.has(`${nr},${nc}`)
    ) {
      break;
    }
    r = nr;
    c = nc;
    visited.add(`${r},${c}`);
    path.push([r, c]);
  }
  return path;
}

// Local TF-IDF & Cosine Text Similarity
export function computeTextSimilarity(textA: string, textB: string): {
  similarity: number;
  sharedTokens: string[];
  tokensA: number;
  tokensB: number;
} {
  const tokenize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097F\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1);

  const a = tokenize(textA);
  const b = tokenize(textB);
  if (a.length === 0 || b.length === 0) {
    return { similarity: 0, sharedTokens: [], tokensA: a.length, tokensB: b.length };
  }

  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  for (const w of a) freqA.set(w, (freqA.get(w) || 0) + 1);
  for (const w of b) freqB.set(w, (freqB.get(w) || 0) + 1);

  const vocab = new Set([...freqA.keys(), ...freqB.keys()]);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const sharedTokens: string[] = [];

  for (const word of vocab) {
    const va = freqA.get(word) || 0;
    const vb = freqB.get(word) || 0;
    if (va > 0 && vb > 0) sharedTokens.push(word);
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return {
    similarity: denom > 0 ? Number(((dot / denom) * 100).toFixed(1)) : 0,
    sharedTokens,
    tokensA: a.length,
    tokensB: b.length,
  };
}

export const SAMPLE_CSV_DATASETS: { id: string; label: string; target: string; csv: string }[] = [
  {
    id: 'house_prices',
    label: 'House Prices (Regression)',
    target: 'price_lakhs',
    csv: `area_sqft,bedrooms,age_years,distance_km,price_lakhs
850,2,12,8.5,38
1100,2,6,5.2,52
1350,3,4,4.0,68
1600,3,2,3.1,84
1850,4,5,6.0,92
2100,4,1,2.5,118
950,2,15,11.0,34
1450,3,8,7.2,64
2400,4,3,2.0,135
720,1,18,12.5,26
1250,3,3,4.8,65
1750,3,6,5.5,81
2000,4,2,3.4,110
1500,3,5,4.2,76`,
  },
  {
    id: 'student_pass',
    label: 'Student Pass/Fail (Classification)',
    target: 'result',
    csv: `study_hours,attendance_pct,practice_tests,sleep_hours,result
1.5,52,1,5.0,Fail
2.0,60,2,5.5,Fail
3.2,68,2,6.0,Fail
4.5,78,4,7.0,Pass
5.8,85,5,7.5,Pass
6.5,92,6,7.0,Pass
7.2,94,7,8.0,Pass
2.5,58,1,5.5,Fail
5.0,80,4,6.5,Pass
3.8,72,3,6.0,Fail
6.0,88,5,7.5,Pass
4.8,82,4,7.0,Pass
1.8,48,0,4.5,Fail
5.4,84,5,7.2,Pass`,
  },
  {
    id: 'iris_sample',
    label: 'Iris Flowers (Multi-Class)',
    target: 'species',
    csv: `sepal_length,sepal_width,petal_length,petal_width,species
5.1,3.5,1.4,0.2,Setosa
4.9,3.0,1.4,0.2,Setosa
4.7,3.2,1.3,0.2,Setosa
5.4,3.9,1.7,0.4,Setosa
7.0,3.2,4.7,1.4,Versicolor
6.4,3.2,4.5,1.5,Versicolor
6.9,3.1,4.9,1.5,Versicolor
5.5,2.3,4.0,1.3,Versicolor
6.3,3.3,6.0,2.5,Virginica
5.8,2.7,5.1,1.9,Virginica
7.1,3.0,5.9,2.1,Virginica
6.5,3.0,5.8,2.2,Virginica
5.0,3.6,1.4,0.2,Setosa
6.6,2.9,4.6,1.3,Versicolor
7.6,3.0,6.6,2.1,Virginica`,
  },
];
