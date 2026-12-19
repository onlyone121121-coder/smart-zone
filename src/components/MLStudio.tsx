import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Brain,
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  Gamepad2,
  GitBranch,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppMode } from '../types';
import {
  ActivationType,
  AutoMLReport,
  ClassificationMetrics,
  computeTextSimilarity,
  createInitialQGrid,
  createNeuralNet,
  DatasetPresetId,
  evaluateClassifier,
  generatePresetPoints,
  getBestQPath,
  NeuralNetModel,
  parseCsvText,
  Point2D,
  predictDecisionTree2D,
  predictKNN2D,
  predictNeuralNet,
  QGridState,
  RL_ACTIONS,
  runKMeans,
  SAMPLE_CSV_DATASETS,
  stepNeuralNetEpoch,
  trainDecisionTree2D,
  trainLogistic2D,
  trainPolynomialRegression,
  trainQGridEpisodes,
  trainTabularAutoML,
} from '../utils/mlEngine';

type MLTab = 'supervised' | 'clustering' | 'automl' | 'rl' | 'ai_ml';
type SupervisedAlgo = 'neural_net' | 'logistic' | 'knn' | 'decision_tree' | 'regression';

interface VisionAnalysisResult {
  scene: string;
  summary: string;
  objects: { name: string; confidence: number; details: string }[];
  dominantColors: string[];
  ocrText: string;
  tags: string[];
  elapsedMs?: number;
  cached?: boolean;
}

interface NlpAnalysisResult {
  language: string;
  sentiment: string;
  sentimentScore: number;
  intent: string;
  keywords: string[];
  entities: { text: string; type: string }[];
  summary: string;
  hinglishExplanation: string;
  elapsedMs?: number;
  cached?: boolean;
}

interface MlAssistantResult {
  title: string;
  explanation: string;
  recommendedModels: string[];
  codeSnippet: string;
  tips: string[];
  elapsedMs?: number;
  cached?: boolean;
}

function formatAnalysisSpeed(elapsedMs?: number, cached?: boolean): string | null {
  if (cached) return 'Instant cache';
  if (typeof elapsedMs !== 'number' || !Number.isFinite(elapsedMs) || elapsedMs <= 0) return null;
  if (elapsedMs < 1000) return `${Math.round(elapsedMs)}ms`;
  return `${(elapsedMs / 1000).toFixed(1)}s`;
}

async function resizeImageForFastVision(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  const fallbackRead = () =>
    new Promise<{ dataUrl: string; mimeType: string }>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve({
          dataUrl: String(reader.result || ''),
          mimeType: file.type || 'image/jpeg',
        });
      reader.onerror = () => reject(new Error('Image read failed'));
      reader.readAsDataURL(file);
    });

  // Skip re-encoding tiny images so crisp icons/screenshots stay untouched
  if (file.size > 0 && file.size < 180 * 1024 && /^image\/(png|jpeg|webp)$/i.test(file.type)) {
    return fallbackRead();
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });
      const maxSide = 1024;
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      if (!srcW || !srcH) return fallbackRead();
      const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
      const dstW = Math.max(1, Math.round(srcW * scale));
      const dstH = Math.max(1, Math.round(srcH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = dstW;
      canvas.height = dstH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return fallbackRead();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, dstW, dstH);
      ctx.drawImage(img, 0, 0, dstW, dstH);
      return {
        dataUrl: canvas.toDataURL('image/jpeg', 0.82),
        mimeType: 'image/jpeg',
      };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return fallbackRead();
  }
}

const CLUSTER_COLORS = [
  '#4F46E5',
  '#059669',
  '#D97706',
  '#DC2626',
  '#0284C7',
  '#9333EA',
];

function generateRegressionCurvePoints(count = 28): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    const x = 0.06 + (i / (count - 1)) * 0.88;
    const base = 0.5 + 0.34 * Math.sin((x - 0.12) * Math.PI * 1.85);
    const noise = (Math.random() - 0.5) * 0.14;
    pts.push({
      x: Number(x.toFixed(3)),
      y: Math.max(0.06, Math.min(0.94, Number((base + noise).toFixed(3)))),
    });
  }
  return pts;
}

function Sparkline({
  values,
  color = '#4F46E5',
  height = 56,
}: {
  values: number[];
  color?: string;
  height?: number;
}) {
  if (values.length < 2) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-[#E5E8F0] text-xs text-[#64748B] dark:border-[#232A3E] dark:text-[#94A3B8]"
        style={{ height }}
      >
        Train karne par live graph dikhega
      </div>
    );
  }
  const width = 260;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const px = (i / (values.length - 1)) * (width - 8) + 4;
      const py = height - 6 - ((v - min) / span) * (height - 12);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full overflow-visible rounded-lg border border-[#E5E8F0] bg-[#F8FAFC] dark:border-[#232A3E] dark:bg-[#0B0E17]"
      style={{ height }}
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function MLStudio({
  programMode = 'online',
  isOnline = true,
}: {
  programMode?: AppMode;
  isOnline?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<MLTab>('supervised');
  const canUseCloudAi = programMode === 'online' && isOnline;

  // =========================================================================
  // 1. SUPERVISED & NEURAL NETWORK PLAYGROUND STATE
  // =========================================================================
  const [algo, setAlgo] = useState<SupervisedAlgo>('neural_net');
  const [preset, setPreset] = useState<DatasetPresetId>('spiral');
  const [points, setPoints] = useState<Point2D[]>(() => generatePresetPoints('spiral', 110));
  const [regPoints, setRegPoints] = useState<{ x: number; y: number }[]>(() =>
    generateRegressionCurvePoints(28)
  );
  const [addClassLabel, setAddClassLabel] = useState<0 | 1>(1);

  // Hyperparameters
  const [hiddenSize, setHiddenSize] = useState(8);
  const [activation, setActivation] = useState<ActivationType>('tanh');
  const [learningRate, setLearningRate] = useState(0.28);
  const [knnK, setKnnK] = useState(5);
  const [treeDepth, setTreeDepth] = useState(4);
  const [polyDegree, setPolyDegree] = useState(3);

  const [nnModel, setNnModel] = useState<NeuralNetModel>(() => createNeuralNet(8, 'tanh'));
  const [isTrainingNN, setIsTrainingNN] = useState(false);

  const supCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleLoadPreset = (newPreset: DatasetPresetId) => {
    setPreset(newPreset);
    setPoints(generatePresetPoints(newPreset, 110));
    setNnModel(createNeuralNet(hiddenSize, activation));
    setIsTrainingNN(false);
  };

  const handleResetNN = useCallback(
    (h = hiddenSize, act = activation) => {
      setIsTrainingNN(false);
      setNnModel(createNeuralNet(h, act));
    },
    [hiddenSize, activation]
  );

  // Train loop for Neural Network
  useEffect(() => {
    if (!isTrainingNN || algo !== 'neural_net') return;
    const timer = window.setInterval(() => {
      setNnModel((prev) => stepNeuralNetEpoch(prev, points, learningRate, 12).model);
    }, 60);
    return () => window.clearInterval(timer);
  }, [isTrainingNN, algo, points, learningRate]);

  // Compute classifier or regression outputs
  const supervisedState = useMemo(() => {
    if (algo === 'regression') {
      const reg = trainPolynomialRegression(regPoints, polyDegree, 420, 0.14);
      return { type: 'regression' as const, reg };
    }

    let predictFn: (x: number, y: number) => number;
    if (algo === 'neural_net') {
      predictFn = (x, y) => predictNeuralNet(nnModel, x, y);
    } else if (algo === 'logistic') {
      predictFn = trainLogistic2D(points, 320, 0.7);
    } else if (algo === 'knn') {
      predictFn = (x, y) => predictKNN2D(points, x, y, knnK);
    } else {
      const tree = trainDecisionTree2D(points, treeDepth, 2);
      predictFn = (x, y) => predictDecisionTree2D(tree, x, y);
    }

    const metrics: ClassificationMetrics = evaluateClassifier(points, predictFn);
    return { type: 'classification' as const, predictFn, metrics };
  }, [algo, points, regPoints, polyDegree, nnModel, knnK, treeDepth]);

  // Render Supervised Canvas
  useEffect(() => {
    const canvas = supCanvasRef.current;
    if (!canvas || activeTab !== 'supervised') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Light grid background
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);

    if (supervisedState.type === 'classification') {
      const res = 44;
      const cellW = w / res;
      const cellH = h / res;
      for (let gx = 0; gx < res; gx++) {
        for (let gy = 0; gy < res; gy++) {
          const nx = (gx + 0.5) / res;
          const ny = 1 - (gy + 0.5) / res;
          const p = supervisedState.predictFn(nx, ny);
          const conf = Math.abs(p - 0.5) * 2; // 0 at boundary, 1 far away
          if (p >= 0.5) {
            ctx.fillStyle = `rgba(99, 102, 241, ${(0.14 + conf * 0.38).toFixed(2)})`;
          } else {
            ctx.fillStyle = `rgba(245, 158, 11, ${(0.14 + conf * 0.38).toFixed(2)})`;
          }
          ctx.fillRect(gx * cellW, gy * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }

      // Subtle axis lines
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let g = 1; g < 4; g++) {
        ctx.beginPath();
        ctx.moveTo((w * g) / 4, 0);
        ctx.lineTo((w * g) / 4, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, (h * g) / 4);
        ctx.lineTo(w, (h * g) / 4);
        ctx.stroke();
      }

      // Points
      for (const pt of points) {
        const px = pt.x * w;
        const py = (1 - pt.y) * h;
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = pt.label === 1 ? '#818CF8' : '#FBBF24';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#0F172A';
        ctx.stroke();
      }
    } else {
      // Regression grid + curve
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let g = 1; g < 5; g++) {
        ctx.beginPath();
        ctx.moveTo((w * g) / 5, 0);
        ctx.lineTo((w * g) / 5, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, (h * g) / 5);
        ctx.lineTo(w, (h * g) / 5);
        ctx.stroke();
      }

      // Residual vertical lines
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.lineWidth = 1.2;
      for (const pt of regPoints) {
        const px = pt.x * w;
        const py = (1 - pt.y) * h;
        const pyPred = (1 - Math.max(0, Math.min(1, supervisedState.reg.predict(pt.x)))) * h;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, pyPred);
        ctx.stroke();
      }

      // Fitted polynomial curve
      ctx.beginPath();
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 3;
      for (let ix = 0; ix <= 120; ix++) {
        const x = ix / 120;
        const y = Math.max(0.01, Math.min(0.99, supervisedState.reg.predict(x)));
        const px = x * w;
        const py = (1 - y) * h;
        if (ix === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Scatter points
      for (const pt of regPoints) {
        const px = pt.x * w;
        const py = (1 - pt.y) * h;
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#38BDF8';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#0F172A';
        ctx.stroke();
      }
    }
  }, [activeTab, supervisedState, points, regPoints]);

  const handleSupCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = supCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.02, Math.min(0.98, 1 - (e.clientY - rect.top) / rect.height));
    if (algo === 'regression') {
      setRegPoints((prev) => [...prev, { x: nx, y: ny }]);
    } else {
      setPoints((prev) => [...prev, { x: nx, y: ny, label: addClassLabel }]);
    }
  };

  // =========================================================================
  // 2. UNSUPERVISED K-MEANS CLUSTERING STATE
  // =========================================================================
  const [clusterK, setClusterK] = useState(3);
  const [clusterPoints, setClusterPoints] = useState<{ x: number; y: number }[]>(() =>
    generatePresetPoints('blobs', 95).map(({ x, y }) => ({ x, y }))
  );
  const clusterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const kmeansResult = useMemo(
    () => runKMeans(clusterPoints, clusterK, 30),
    [clusterPoints, clusterK]
  );

  useEffect(() => {
    const canvas = clusterCanvasRef.current;
    if (!canvas || activeTab !== 'clustering') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);

    if (kmeansResult.centroids.length > 0) {
      const res = 42;
      const cw = w / res;
      const ch = h / res;
      for (let gx = 0; gx < res; gx++) {
        for (let gy = 0; gy < res; gy++) {
          const nx = (gx + 0.5) / res;
          const ny = 1 - (gy + 0.5) / res;
          let bestC = 0;
          let bestD = Infinity;
          for (let c = 0; c < kmeansResult.centroids.length; c++) {
            const cen = kmeansResult.centroids[c];
            const d = (nx - cen.x) ** 2 + (ny - cen.y) ** 2;
            if (d < bestD) {
              bestD = d;
              bestC = c;
            }
          }
          ctx.fillStyle = `${CLUSTER_COLORS[bestC % CLUSTER_COLORS.length]}33`;
          ctx.fillRect(gx * cw, gy * ch, Math.ceil(cw), Math.ceil(ch));
        }
      }
    }

    clusterPoints.forEach((pt, idx) => {
      const cIdx = kmeansResult.assignments[idx] || 0;
      const px = pt.x * w;
      const py = (1 - pt.y) * h;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = CLUSTER_COLORS[cIdx % CLUSTER_COLORS.length];
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();
    });

    // Centroids crosshairs
    kmeansResult.centroids.forEach((cen, idx) => {
      const cx = cen.x * w;
      const cy = (1 - cen.y) * h;
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];
      ctx.stroke();

      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy);
      ctx.lineTo(cx + 4, cy);
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx, cy + 4);
      ctx.stroke();
    });
  }, [activeTab, clusterPoints, kmeansResult]);

  const handleClusterCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = clusterCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.02, Math.min(0.98, 1 - (e.clientY - rect.top) / rect.height));
    setClusterPoints((prev) => [...prev, { x: nx, y: ny }]);
  };

  // =========================================================================
  // 3. TABULAR CSV AUTOML TRAINER STATE
  // =========================================================================
  const [selectedSampleId, setSelectedSampleId] = useState(SAMPLE_CSV_DATASETS[0].id);
  const [csvText, setCsvText] = useState(SAMPLE_CSV_DATASETS[0].csv);
  const parsedCsv = useMemo(() => parseCsvText(csvText), [csvText]);
  const [targetCol, setTargetCol] = useState(SAMPLE_CSV_DATASETS[0].target);
  const [splitRatio, setSplitRatio] = useState(0.8);
  const [autoReport, setAutoReport] = useState<AutoMLReport | null>(() => {
    const ds = parseCsvText(SAMPLE_CSV_DATASETS[0].csv);
    return trainTabularAutoML(ds, SAMPLE_CSV_DATASETS[0].target, 0.8);
  });
  const [predInputs, setPredInputs] = useState<Record<string, number>>({});
  const csvFileRef = useRef<HTMLInputElement | null>(null);

  // Sync default prediction inputs when report changes
  useEffect(() => {
    if (!autoReport) return;
    const defaults: Record<string, number> = {};
    for (const col of autoReport.featureColumns) {
      defaults[col] = Number((autoReport.featureRanges[col]?.mean ?? 0).toFixed(2));
    }
    setPredInputs(defaults);
  }, [autoReport]);

  const handleSelectCsvSample = (id: string) => {
    const found = SAMPLE_CSV_DATASETS.find((d) => d.id === id);
    if (!found) return;
    setSelectedSampleId(found.id);
    setCsvText(found.csv);
    setTargetCol(found.target);
    const parsed = parseCsvText(found.csv);
    setAutoReport(trainTabularAutoML(parsed, found.target, splitRatio));
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setCsvText(content);
      const parsed = parseCsvText(content);
      const lastHeader = parsed.headers[parsed.headers.length - 1] || '';
      setTargetCol(lastHeader);
      if (lastHeader) {
        setAutoReport(trainTabularAutoML(parsed, lastHeader, splitRatio));
      }
    };
    reader.readAsText(file);
  };

  const livePrediction = useMemo(() => {
    if (!autoReport) return null;
    return autoReport.predict(predInputs);
  }, [autoReport, predInputs]);

  // =========================================================================
  // 4. REINFORCEMENT LEARNING (Q-LEARNING GRIDWORLD) STATE
  // =========================================================================
  const [qGrid, setQGrid] = useState<QGridState>(() => createInitialQGrid());
  const [rlAlpha, setRlAlpha] = useState(0.25);
  const [rlGamma, setRlGamma] = useState(0.9);
  const [rlEpsilon, setRlEpsilon] = useState(0.2);
  const [rlCellMode, setRlCellMode] = useState<'inspect' | 'wall' | 'trap'>('inspect');

  const bestPath = useMemo(() => getBestQPath(qGrid), [qGrid]);
  const reachedGoal =
    bestPath.length > 0 &&
    bestPath[bestPath.length - 1][0] === qGrid.goal[0] &&
    bestPath[bestPath.length - 1][1] === qGrid.goal[1];

  const handleToggleGridCell = (r: number, c: number) => {
    if (rlCellMode === 'inspect') return;
    if (
      (r === qGrid.start[0] && c === qGrid.start[1]) ||
      (r === qGrid.goal[0] && c === qGrid.goal[1])
    ) {
      return;
    }
    setQGrid((prev) => {
      const existsWall = prev.walls.some(([wr, wc]) => wr === r && wc === c);
      const existsTrap = prev.traps.some(([tr, tc]) => tr === r && tc === c);
      let nextWalls = prev.walls.filter(([wr, wc]) => !(wr === r && wc === c));
      let nextTraps = prev.traps.filter(([tr, tc]) => !(tr === r && tc === c));
      if (rlCellMode === 'wall' && !existsWall) {
        nextWalls = [...nextWalls, [r, c]];
      } else if (rlCellMode === 'trap' && !existsTrap) {
        nextTraps = [...nextTraps, [r, c]];
      }
      return {
        ...prev,
        walls: nextWalls,
        traps: nextTraps,
        qTable: Array.from({ length: prev.rows }, () =>
          Array.from({ length: prev.cols }, () => [0, 0, 0, 0])
        ),
        episodes: 0,
        rewardHistory: [],
      };
    });
  };

  // =========================================================================
  // 5. VISION, NLP & ML CODE GENERATOR STATE
  // =========================================================================
  const visionInputRef = useRef<HTMLInputElement | null>(null);
  const [visionImagePreview, setVisionImagePreview] = useState<string>('');
  const [visionMime, setVisionMime] = useState<string>('image/jpeg');
  const [visionQuestion, setVisionQuestion] = useState('');
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionError, setVisionError] = useState('');
  const [visionResult, setVisionResult] = useState<VisionAnalysisResult | null>(null);

  const [nlpText, setNlpText] = useState(
    'Hassaan app bahut fast aur helpful hai! Kal Mumbai mein AI conference mein Microsoft aur Google engineers aaye the.'
  );
  const [nlpLoading, setNlpLoading] = useState(false);
  const [nlpError, setNlpError] = useState('');
  const [nlpResult, setNlpResult] = useState<NlpAnalysisResult | null>(null);

  const [simTextA, setSimTextA] = useState('Machine learning models learn patterns from training data');
  const [simTextB, setSimTextB] = useState('Deep neural networks train on labeled datasets to predict patterns');
  const textSimilarity = useMemo(
    () => computeTextSimilarity(simTextA, simTextB),
    [simTextA, simTextB]
  );

  const [codeTopic, setCodeTopic] = useState('House price prediction using Random Forest & Cross-Validation');
  const [codeTaskType, setCodeTaskType] = useState<
    'python_sklearn' | 'pytorch' | 'explain' | 'recommend'
  >('python_sklearn');
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [codeResult, setCodeResult] = useState<MlAssistantResult | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  const handleVisionFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVisionResult(null);
    setVisionError('');
    try {
      const optimized = await resizeImageForFastVision(file);
      setVisionMime(optimized.mimeType);
      setVisionImagePreview(optimized.dataUrl);
    } catch {
      setVisionError('Photo load karne mein dikkat aayi.');
    }
  };

  const handleRunVisionAnalysis = async () => {
    if (!canUseCloudAi) {
      setVisionError('Cloud Vision AI sirf Online Program mein network ke saath chalta hai. Neural Net, K-Means, AutoML aur Q-Learning tabs offline chalte hain.');
      return;
    }
    if (!visionImagePreview) {
      setVisionError('Pehle koi photo upload karein.');
      return;
    }
    setVisionLoading(true);
    setVisionError('');
    try {
      const res = await fetch('/api/ml/vision-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: visionImagePreview,
          mimeType: visionMime,
          question: visionQuestion.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Vision analysis fail ho gaya.');
      }
      setVisionResult(data);
    } catch (err) {
      setVisionError(err instanceof Error ? err.message : 'Vision analysis error.');
    } finally {
      setVisionLoading(false);
    }
  };

  const handleRunNlpAnalysis = async () => {
    if (!canUseCloudAi) {
      setNlpError('Cloud NLP AI sirf Online Program mein network ke saath chalta hai.');
      return;
    }
    if (!nlpText.trim()) return;
    setNlpLoading(true);
    setNlpError('');
    try {
      const res = await fetch('/api/ml/nlp-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: nlpText }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'NLP analysis fail ho gaya.');
      }
      setNlpResult(data);
    } catch (err) {
      setNlpError(err instanceof Error ? err.message : 'NLP error.');
    } finally {
      setNlpLoading(false);
    }
  };

  const handleRunMlCodeGen = async () => {
    if (!canUseCloudAi) {
      setCodeError('Cloud Python Code Generator sirf Online Program mein network ke saath chalta hai.');
      return;
    }
    if (!codeTopic.trim()) return;
    setCodeLoading(true);
    setCodeError('');
    try {
      const res = await fetch('/api/ml/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: codeTopic, taskType: codeTaskType }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'ML code generate nahi ho paya.');
      }
      setCodeResult(data);
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : 'Server error.');
    } finally {
      setCodeLoading(false);
    }
  };

  const handleCopyPython = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCodeCopied(true);
      window.setTimeout(() => setCodeCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const tabs: { id: MLTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'supervised', label: 'Neural Net & Supervised', icon: Brain },
    { id: 'clustering', label: 'Clustering (K-Means)', icon: Layers },
    { id: 'automl', label: 'CSV AutoML', icon: FileSpreadsheet },
    { id: 'rl', label: 'RL (Q-Learning)', icon: Gamepad2 },
    { id: 'ai_ml', label: 'Vision, NLP & Code', icon: Eye },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header + Segmented Pillar Navigation */}
      <div className="rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <img
                src="/smart-zone-icon.png"
                alt="Smart Zone"
                className="h-7 w-7 rounded-lg object-cover shrink-0"
              />
              <Cpu className="h-5 w-5 text-[#4338CA] dark:text-[#818CF8]" />
              <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
                Smart Zone — Machine Learning Software Lab
              </h1>
            </div>
            <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
              Neural Networks · Regression · Classification · K-Means Clustering · CSV AutoML · Q-Learning RL · Computer Vision & NLP
            </p>
          </div>
        </div>

        <nav
          className="mt-4 flex flex-wrap items-center gap-1.5"
          aria-label="Machine Learning Modules"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                    : 'border border-[#E5E8F0] bg-[#F8FAFC] text-[#1E293B] hover:border-[#4338CA] hover:text-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1] dark:hover:border-[#6366F1] dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: SUPERVISED LEARNING & NEURAL NETWORK PLAYGROUND             */}
      {/* ================================================================= */}
      {activeTab === 'supervised' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Controls Column */}
          <div className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95 lg:col-span-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#525B6D] dark:text-[#94A3B8]">
                Algorithm Chuno
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {[
                  { id: 'neural_net', label: 'Neural Network' },
                  { id: 'logistic', label: 'Logistic Reg.' },
                  { id: 'knn', label: 'k-NN Classifier' },
                  { id: 'decision_tree', label: 'Decision Tree' },
                  { id: 'regression', label: 'Poly Regression' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setIsTrainingNN(false);
                      setAlgo(item.id as SupervisedAlgo);
                    }}
                    className={`min-h-[38px] rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      algo === item.id
                        ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                        : 'border border-[#E5E8F0] bg-[#F8FAFC] text-[#1E293B] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {algo !== 'regression' ? (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#525B6D] dark:text-[#94A3B8]">
                  Dataset Pattern
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(['spiral', 'circle', 'xor', 'linear', 'blobs'] as DatasetPresetId[]).map(
                    (p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handleLoadPreset(p)}
                        className={`min-h-[34px] rounded-lg px-2.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                          preset === p
                            ? 'bg-[#EEF2FF] text-[#3730A3] ring-1 ring-[#4338CA] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE] dark:ring-[#6366F1]'
                            : 'border border-[#E5E8F0] bg-[#F8FAFC] text-[#525B6D] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#525B6D] dark:text-[#94A3B8]">
                  Curve Data Points
                </span>
                <button
                  type="button"
                  onClick={() => setRegPoints(generateRegressionCurvePoints(28))}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] px-2.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>New Curve</span>
                </button>
              </div>
            )}

            {/* Algorithm-Specific Controls */}
            {algo === 'neural_net' && (
              <div className="space-y-3 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsTrainingNN((v) => {
                        if (!v) {
                          fetch('/api/usage/event', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ category: 'ml_local' }),
                          }).catch(() => {});
                        }
                        return !v;
                      });
                    }}
                    className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium text-white transition-colors ${
                      isTrainingNN
                        ? 'bg-[#D97706] hover:bg-[#B45309]'
                        : 'bg-[#059669] hover:bg-[#047857]'
                    }`}
                  >
                    {isTrainingNN ? (
                      <>
                        <Pause className="h-4 w-4" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        <span>Train Live</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setNnModel((prev) => stepNeuralNetEpoch(prev, points, learningRate, 15).model)
                    }
                    className="min-h-[40px] rounded-xl border border-[#E5E8F0] px-3 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:text-white"
                  >
                    +15 Ep
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResetNN()}
                    aria-label="Reset neural network"
                    className="inline-flex min-h-[40px] w-10 items-center justify-center rounded-xl border border-[#E5E8F0] text-[#525B6D] hover:text-[#111827] dark:border-[#232A3E] dark:text-[#94A3B8]"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[#525B6D] dark:text-[#94A3B8]">
                    <span>Hidden Neurons</span>
                    <span className="font-mono font-semibold text-[#111827] dark:text-white tabular-nums">
                      {hiddenSize}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={14}
                    value={hiddenSize}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setHiddenSize(val);
                      handleResetNN(val, activation);
                    }}
                    className="mt-1 w-full accent-[#4338CA]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[#525B6D] dark:text-[#94A3B8]">
                    <span>Learning Rate</span>
                    <span className="font-mono font-semibold text-[#111827] dark:text-white tabular-nums">
                      {learningRate.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.6}
                    step={0.05}
                    value={learningRate}
                    onChange={(e) => setLearningRate(Number(e.target.value))}
                    className="mt-1 w-full accent-[#4338CA]"
                  />
                </div>

                <div>
                  <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">Activation</p>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(['tanh', 'relu', 'sigmoid'] as ActivationType[]).map((act) => (
                      <button
                        key={act}
                        type="button"
                        onClick={() => {
                          setActivation(act);
                          handleResetNN(hiddenSize, act);
                        }}
                        className={`min-h-[34px] rounded-lg text-xs font-mono uppercase transition-colors ${
                          activation === act
                            ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                            : 'border border-[#E5E8F0] bg-[#F8FAFC] text-[#525B6D] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
                        }`}
                      >
                        {act}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {algo === 'knn' && (
              <div className="border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                <div className="flex justify-between text-xs text-[#525B6D] dark:text-[#94A3B8]">
                  <span>Nearest Neighbors (K)</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-white tabular-nums">
                    K = {knnK}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={15}
                  step={2}
                  value={knnK}
                  onChange={(e) => setKnnK(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#4338CA]"
                />
              </div>
            )}

            {algo === 'decision_tree' && (
              <div className="border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                <div className="flex justify-between text-xs text-[#525B6D] dark:text-[#94A3B8]">
                  <span>Tree Max Depth</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-white tabular-nums">
                    Depth = {treeDepth}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  value={treeDepth}
                  onChange={(e) => setTreeDepth(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#4338CA]"
                />
              </div>
            )}

            {algo === 'regression' && (
              <div className="border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                <div className="flex justify-between text-xs text-[#525B6D] dark:text-[#94A3B8]">
                  <span>Polynomial Degree</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-white tabular-nums">
                    Degree {polyDegree}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={4}
                  value={polyDegree}
                  onChange={(e) => setPolyDegree(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#4338CA]"
                />
              </div>
            )}

            {/* Point Adding Mode */}
            <div className="border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
              <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                Canvas par click karke naya data point jodein:
              </p>
              <div className="mt-2 flex items-center gap-2">
                {algo !== 'regression' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setAddClassLabel(1)}
                      className={`flex-1 min-h-[34px] rounded-lg px-2 text-xs font-medium transition-colors ${
                        addClassLabel === 1
                          ? 'bg-[#4F46E5] text-white'
                          : 'border border-[#E5E8F0] text-[#525B6D] dark:border-[#232A3E] dark:text-[#94A3B8]'
                      }`}
                    >
                      + Indigo (1)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddClassLabel(0)}
                      className={`flex-1 min-h-[34px] rounded-lg px-2 text-xs font-medium transition-colors ${
                        addClassLabel === 0
                          ? 'bg-[#D97706] text-white'
                          : 'border border-[#E5E8F0] text-[#525B6D] dark:border-[#232A3E] dark:text-[#94A3B8]'
                      }`}
                    >
                      + Amber (0)
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (algo === 'regression') setRegPoints([]);
                    else setPoints([]);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
          </div>

          {/* Canvas & Live Metrics */}
          <div className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95 lg:col-span-8">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              <div className="md:col-span-7">
                <div className="flex items-center justify-between pb-2">
                  <span className="text-sm font-semibold text-[#111827] dark:text-white">
                    {algo === 'regression'
                      ? 'Interactive Curve Fitting & Residuals'
                      : 'Live 2D Decision Boundary'}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#525B6D] dark:text-[#94A3B8]">
                    {algo === 'regression' ? `${regPoints.length} samples` : `${points.length} samples`}
                  </span>
                </div>
                <canvas
                  ref={supCanvasRef}
                  width={420}
                  height={340}
                  onClick={handleSupCanvasClick}
                  className="w-full cursor-crosshair rounded-xl border border-[#1E293B]"
                />
              </div>

              <div className="flex flex-col justify-between gap-4 md:col-span-5">
                {supervisedState.type === 'classification' ? (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                        <p className="text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                          Accuracy
                        </p>
                        <p className="mt-0.5 font-mono text-xl font-semibold text-[#111827] dark:text-white tabular-nums">
                          {(supervisedState.metrics.accuracy * 100).toFixed(1)}%
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                        <p className="text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                          Log Loss
                        </p>
                        <p className="mt-0.5 font-mono text-xl font-semibold text-[#111827] dark:text-white tabular-nums">
                          {supervisedState.metrics.loss.toFixed(3)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                        <p className="text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                          Precision / Recall
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-[#111827] dark:text-white tabular-nums">
                          {(supervisedState.metrics.precision * 100).toFixed(0)}% ·{' '}
                          {(supervisedState.metrics.recall * 100).toFixed(0)}%
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                        <p className="text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                          {algo === 'neural_net' ? 'F1 · Epochs' : 'F1 Score'}
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-[#111827] dark:text-white tabular-nums">
                          {(supervisedState.metrics.f1 * 100).toFixed(0)}%
                          {algo === 'neural_net' ? ` · ${nnModel.epoch}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Confusion Matrix */}
                    <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                      <p className="text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                        Confusion Matrix (TP / FP / FN / TN)
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-xs tabular-nums">
                        <div className="rounded-lg bg-[#EEF2FF] px-2.5 py-2 text-[#3730A3] dark:bg-[#4338CA]/30 dark:text-[#C7D2FE]">
                          TP: {supervisedState.metrics.confusion.tp}
                        </div>
                        <div className="rounded-lg bg-red-50 px-2.5 py-2 text-red-700 dark:bg-red-950/40 dark:text-red-300">
                          FP: {supervisedState.metrics.confusion.fp}
                        </div>
                        <div className="rounded-lg bg-amber-50 px-2.5 py-2 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                          FN: {supervisedState.metrics.confusion.fn}
                        </div>
                        <div className="rounded-lg bg-emerald-50 px-2.5 py-2 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                          TN: {supervisedState.metrics.confusion.tn}
                        </div>
                      </div>
                    </div>

                    {algo === 'neural_net' && (
                      <div>
                        <p className="mb-1 text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                          Training Loss Curve
                        </p>
                        <Sparkline values={nnModel.lossHistory} color="#6366F1" height={54} />
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                        <p className="text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                          R² Fit Score
                        </p>
                        <p className="mt-0.5 font-mono text-xl font-semibold text-[#111827] dark:text-white tabular-nums">
                          {(supervisedState.reg.r2 * 100).toFixed(1)}%
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                        <p className="text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                          RMSE Error
                        </p>
                        <p className="mt-0.5 font-mono text-xl font-semibold text-[#111827] dark:text-white tabular-nums">
                          {supervisedState.reg.rmse.toFixed(4)}
                        </p>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                      <p className="text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                        Learned Polynomial Weights
                      </p>
                      <p className="mt-1.5 font-mono text-xs text-[#111827] dark:text-[#E2E8F0] break-all tabular-nums">
                        [{supervisedState.reg.weights.map((w) => w.toFixed(3)).join(', ')}]
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                        MSE Loss Convergence
                      </p>
                      <Sparkline values={supervisedState.reg.lossHistory} color="#10B981" height={60} />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: UNSUPERVISED LEARNING (K-MEANS CLUSTERING)                 */}
      {/* ================================================================= */}
      {activeTab === 'clustering' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95 lg:col-span-4">
            <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
              K-Means Clustering Setup
            </h2>
            <div>
              <p className="text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                Clusters ki Ginti (K = {clusterK})
              </p>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {[2, 3, 4, 5, 6].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setClusterK(k)}
                    className={`min-h-[38px] rounded-xl font-mono text-sm font-semibold transition-colors ${
                      clusterK === k
                        ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                        : 'border border-[#E5E8F0] bg-[#F8FAFC] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
              <p className="text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                Unlabeled Datasets
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setClusterPoints(generatePresetPoints('blobs', 95).map(({ x, y }) => ({ x, y })))
                  }
                  className="min-h-[36px] rounded-xl border border-[#E5E8F0] px-3 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:text-white"
                >
                  4 Gaussian Blobs
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setClusterPoints(
                      Array.from({ length: 90 }, () => ({
                        x: 0.08 + Math.random() * 0.84,
                        y: 0.08 + Math.random() * 0.84,
                      }))
                    )
                  }
                  className="min-h-[36px] rounded-xl border border-[#E5E8F0] px-3 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:text-white"
                >
                  Random Scatter
                </button>
                <button
                  type="button"
                  onClick={() => setClusterPoints([])}
                  className="min-h-[36px] rounded-xl border border-red-200 px-3 text-xs font-medium text-red-600 dark:border-red-900/50 dark:text-red-400"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
              <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                <p className="text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Inertia (WCSS)</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-[#111827] dark:text-white tabular-nums">
                  {kmeansResult.inertia.toFixed(2)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                <p className="text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Iterations</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-[#111827] dark:text-white tabular-nums">
                  {kmeansResult.iterations}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              {kmeansResult.centroids.map((c, idx) => {
                const count = kmeansResult.assignments.filter((a) => a === idx).length;
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg border border-[#E5E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs dark:border-[#232A3E] dark:bg-[#0B0E17]"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: CLUSTER_COLORS[idx % CLUSTER_COLORS.length] }}
                      />
                      <span className="font-medium text-[#111827] dark:text-white">
                        Cluster #{idx + 1}
                      </span>
                    </div>
                    <span className="font-mono text-[#525B6D] dark:text-[#94A3B8] tabular-nums">
                      {count} pts · ({c.x.toFixed(2)}, {c.y.toFixed(2)})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95 lg:col-span-8">
            <div className="flex items-center justify-between pb-2">
              <span className="text-sm font-semibold text-[#111827] dark:text-white">
                Voronoi Cluster Regions & Centroids (Click to add points)
              </span>
              <span className="font-mono text-xs text-[#525B6D] dark:text-[#94A3B8] tabular-nums">
                {clusterPoints.length} points
              </span>
            </div>
            <canvas
              ref={clusterCanvasRef}
              width={640}
              height={390}
              onClick={handleClusterCanvasClick}
              className="w-full cursor-crosshair rounded-xl border border-[#1E293B]"
            />
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: TABULAR CSV AUTOML TRAINER                                 */}
      {/* ================================================================= */}
      {activeTab === 'automl' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
                Tabular CSV Dataset
              </h2>
              <button
                type="button"
                onClick={() => csvFileRef.current?.click()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#E5E8F0] px-3 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:text-white"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload .CSV</span>
              </button>
              <input
                ref={csvFileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvUpload}
                className="hidden"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_CSV_DATASETS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSelectCsvSample(sample.id)}
                  className={`min-h-[34px] rounded-xl px-3 text-xs font-medium transition-colors ${
                    selectedSampleId === sample.id
                      ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                      : 'border border-[#E5E8F0] bg-[#F8FAFC] text-[#1E293B] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]'
                  }`}
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={7}
              spellCheck={false}
              className="w-full rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 font-mono text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
              placeholder="CSV headers & rows yahan paste karein..."
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                  Target Column (Predict)
                </label>
                <select
                  value={targetCol}
                  onChange={(e) => setTargetCol(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                >
                  {parsedCsv.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                  Train / Test Split
                </label>
                <select
                  value={splitRatio}
                  onChange={(e) => setSplitRatio(Number(e.target.value))}
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                >
                  <option value={0.8}>80% Train / 20% Test</option>
                  <option value={0.7}>70% Train / 30% Test</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setAutoReport(trainTabularAutoML(parsedCsv, targetCol, splitRatio));
                fetch('/api/usage/event', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ category: 'ml_local' }),
                }).catch(() => {});
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-4 text-sm font-medium text-white hover:bg-[#3730A3] dark:bg-[#6366F1]"
            >
              <Database className="h-4 w-4" />
              <span>Model Train Karein ({parsedCsv.rows.length} rows)</span>
            </button>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95 lg:col-span-7">
            {autoReport ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E8F0] pb-3 dark:border-[#232A3E]">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
                      {autoReport.taskType === 'regression'
                        ? 'Linear Regression Model'
                        : 'Multi-Class Softmax Classifier'}
                    </h3>
                    <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                      Target: <span className="font-mono">{autoReport.targetColumn}</span> · Train{' '}
                      <span className="font-mono tabular-nums">{autoReport.trainCount}</span> / Test{' '}
                      <span className="font-mono tabular-nums">{autoReport.testCount}</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                    <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                      {autoReport.metricName}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-[#059669] dark:text-[#34D399] tabular-nums">
                      {autoReport.metricValue}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                    <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                      {autoReport.secondaryMetricName}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-[#111827] dark:text-white tabular-nums">
                      {autoReport.secondaryMetricValue}
                    </p>
                  </div>
                </div>

                {/* Feature Importance */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#525B6D] dark:text-[#94A3B8]">
                    Feature Importance (Normalized Weights)
                  </p>
                  {autoReport.featureImportance.map((feat) => (
                    <div key={feat.name} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-mono text-[#111827] dark:text-[#E2E8F0]">
                          {feat.name}
                        </span>
                        <span className="font-mono text-[#525B6D] dark:text-[#94A3B8] tabular-nums">
                          {(feat.weight * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#E5E8F0] dark:bg-[#232A3E]">
                        <div
                          className="h-full rounded-full bg-[#4338CA] dark:bg-[#6366F1]"
                          style={{ width: `${Math.max(4, feat.weight * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Inference Playground */}
                <div className="rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-4 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#525B6D] dark:text-[#94A3B8]">
                    Live Prediction Calculator
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {autoReport.featureColumns.map((col) => {
                      const range = autoReport.featureRanges[col];
                      const val = predInputs[col] ?? range.mean;
                      return (
                        <div key={col}>
                          <div className="flex justify-between text-xs">
                            <span className="font-mono text-[#111827] dark:text-white">{col}</span>
                            <span className="font-mono text-[#4338CA] dark:text-[#A5B4FC] tabular-nums">
                              {val}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={range.min}
                            max={range.max === range.min ? range.min + 1 : range.max}
                            step={Math.max(0.1, Number(((range.max - range.min) / 40).toFixed(2)))}
                            value={val}
                            onChange={(e) =>
                              setPredInputs((prev) => ({
                                ...prev,
                                [col]: Number(e.target.value),
                              }))
                            }
                            className="mt-1 w-full accent-[#4338CA]"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {livePrediction && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#4338CA] px-4 py-3 text-white dark:bg-[#4F46E5]">
                      <span className="text-xs font-medium">
                        Predicted {autoReport.targetColumn}:
                      </span>
                      <span className="font-mono text-lg font-semibold tabular-nums">
                        {livePrediction.label}
                        {livePrediction.confidence !== undefined
                          ? ` (${livePrediction.confidence}% conf)`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm text-[#525B6D] dark:text-[#94A3B8]">
                Kam se kam 4 valid rows aur numeric feature columns wala CSV dataset chuno.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: REINFORCEMENT LEARNING (Q-LEARNING GRIDWORLD)              */}
      {/* ================================================================= */}
      {activeTab === 'rl' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
              Q-Learning Agent Controls
            </h2>
            <p className="text-xs leading-relaxed text-[#525B6D] dark:text-[#94A3B8]">
              Agent Start (S) se Goal (G: +10) tak pahunchna seekhta hai, Traps (-8) aur Walls se bachte hue.
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setQGrid((prev) => trainQGridEpisodes(prev, 25, rlAlpha, rlGamma, rlEpsilon));
                  fetch('/api/usage/event', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ category: 'ml_local' }),
                  }).catch(() => {});
                }}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#4338CA] px-3 text-xs font-medium text-white hover:bg-[#3730A3] dark:bg-[#6366F1]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Train +25 Ep</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setQGrid((prev) => trainQGridEpisodes(prev, 100, rlAlpha, rlGamma, rlEpsilon))
                }
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 text-xs font-medium text-white hover:bg-[#047857]"
              >
                <Activity className="h-3.5 w-3.5" />
                <span>Train +100 Ep</span>
              </button>
              <button
                type="button"
                onClick={() => setQGrid(createInitialQGrid())}
                aria-label="Reset Q-Grid"
                className="inline-flex min-h-[40px] w-10 items-center justify-center rounded-xl border border-[#E5E8F0] text-[#525B6D] dark:border-[#232A3E] dark:text-[#94A3B8]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
              <div>
                <div className="flex justify-between text-xs text-[#525B6D] dark:text-[#94A3B8]">
                  <span>Learning Rate (Alpha)</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-white tabular-nums">
                    {rlAlpha.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.6}
                  step={0.05}
                  value={rlAlpha}
                  onChange={(e) => setRlAlpha(Number(e.target.value))}
                  className="mt-1 w-full accent-[#4338CA]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-[#525B6D] dark:text-[#94A3B8]">
                  <span>Discount Factor (Gamma)</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-white tabular-nums">
                    {rlGamma.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={0.99}
                  step={0.01}
                  value={rlGamma}
                  onChange={(e) => setRlGamma(Number(e.target.value))}
                  className="mt-1 w-full accent-[#4338CA]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-[#525B6D] dark:text-[#94A3B8]">
                  <span>Exploration (Epsilon)</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-white tabular-nums">
                    {rlEpsilon.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.6}
                  step={0.05}
                  value={rlEpsilon}
                  onChange={(e) => setRlEpsilon(Number(e.target.value))}
                  className="mt-1 w-full accent-[#4338CA]"
                />
              </div>
            </div>

            <div className="border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
              <p className="text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                Grid Edit Mode (Cells par click karein):
              </p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {[
                  { id: 'inspect', label: 'View Policy' },
                  { id: 'wall', label: 'Toggle Wall' },
                  { id: 'trap', label: 'Toggle Trap' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setRlCellMode(m.id as 'inspect' | 'wall' | 'trap')}
                    className={`min-h-[34px] rounded-lg text-xs font-medium transition-colors ${
                      rlCellMode === m.id
                        ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                        : 'border border-[#E5E8F0] bg-[#F8FAFC] text-[#525B6D] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1 text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                Episode Reward History ({qGrid.episodes} Episodes)
              </p>
              <Sparkline values={qGrid.rewardHistory} color="#10B981" height={56} />
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#111827] dark:text-white">
                5×5 Q-Value Policy Grid & Optimal Path
              </span>
              <span className="font-mono text-xs text-[#525B6D] dark:text-[#94A3B8] tabular-nums">
                Episodes: {qGrid.episodes} · Path:{' '}
                {reachedGoal ? `Goal Reached (${bestPath.length - 1} steps)` : 'Not solved yet'}
              </span>
            </div>

            <div className="mx-auto grid max-w-md grid-cols-5 gap-2">
              {Array.from({ length: qGrid.rows }).map((_, r) =>
                Array.from({ length: qGrid.cols }).map((__, c) => {
                  const isStart = r === qGrid.start[0] && c === qGrid.start[1];
                  const isGoal = r === qGrid.goal[0] && c === qGrid.goal[1];
                  const isWall = qGrid.walls.some(([wr, wc]) => wr === r && wc === c);
                  const isTrap = qGrid.traps.some(([tr, tc]) => tr === r && tc === c);
                  const onBestPath = bestPath.some(([pr, pc]) => pr === r && pc === c);

                  const qVals = qGrid.qTable[r][c];
                  const maxQ = Math.max(...qVals);
                  const bestActIdx = qVals.indexOf(maxQ);
                  const hasLearned = qVals.some((q) => q !== 0);

                  let cellClass =
                    'border-[#E5E8F0] bg-[#F8FAFC] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white';
                  if (isWall) {
                    cellClass =
                      'border-[#334155] bg-[#334155] text-white dark:border-[#475569] dark:bg-[#1E293B]';
                  } else if (isGoal) {
                    cellClass =
                      'border-[#059669] bg-[#059669] text-white font-semibold';
                  } else if (isTrap) {
                    cellClass =
                      'border-red-500 bg-red-600/90 text-white';
                  } else if (onBestPath && reachedGoal) {
                    cellClass =
                      'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] ring-1 ring-[#4338CA] dark:border-[#6366F1] dark:bg-[#4338CA]/35 dark:text-[#E0E7FF]';
                  }

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleToggleGridCell(r, c)}
                      className={`flex aspect-square flex-col items-center justify-center rounded-xl border text-center transition-colors ${cellClass}`}
                    >
                      {isStart ? (
                        <>
                          <span className="font-mono text-xs font-bold">START</span>
                          {hasLearned && (
                            <span className="text-base leading-none">
                              {RL_ACTIONS[bestActIdx].arrow}
                            </span>
                          )}
                        </>
                      ) : isGoal ? (
                        <>
                          <span className="font-mono text-xs font-bold">GOAL</span>
                          <span className="font-mono text-[10px]">+10</span>
                        </>
                      ) : isWall ? (
                        <span className="font-mono text-[11px] opacity-80">WALL</span>
                      ) : isTrap ? (
                        <>
                          <span className="font-mono text-[11px] font-semibold">TRAP</span>
                          <span className="font-mono text-[10px]">-8</span>
                        </>
                      ) : (
                        <>
                          <span className="text-lg font-semibold leading-none">
                            {hasLearned ? RL_ACTIONS[bestActIdx].arrow : '·'}
                          </span>
                          <span className="mt-1 font-mono text-[10px] opacity-75 tabular-nums">
                            {hasLearned ? maxQ.toFixed(1) : '0.0'}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: COMPUTER VISION, NLP & ML CODE GENERATOR                   */}
      {/* ================================================================= */}
      {activeTab === 'ai_ml' && (
        <div className="space-y-5">
          {!canUseCloudAi && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
              Yeh Vision, NLP &amp; Python Code Generator Cloud AI sirf Online Program mein network ke saath chalta hai. Baaki 4 ML Labs (Neural Net, K-Means, CSV AutoML, Q-Learning RL) bina network 100% offline chalte hain!
            </div>
          )}
          {/* Row 1: Computer Vision + NLP Analysis */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Computer Vision Classifier & Detector */}
            <section className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye className="h-5 w-5 text-[#4338CA] dark:text-[#818CF8]" />
                  <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
                    Computer Vision ML Analyzer
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => visionInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E5E8F0] px-3 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:text-white"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Photo Chuno</span>
                </button>
                <input
                  ref={visionInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleVisionFileSelect}
                  className="hidden"
                />
              </div>

              {visionImagePreview ? (
                <div className="overflow-hidden rounded-xl border border-[#E5E8F0] bg-[#0B0E17] dark:border-[#232A3E]">
                  <img
                    src={visionImagePreview}
                    alt="Selected for ML vision inspection"
                    className="mx-auto max-h-52 object-contain"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => visionInputRef.current?.click()}
                  className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#CBD2E1] bg-[#F8FAFC] text-xs text-[#525B6D] hover:border-[#4338CA] dark:border-[#2E3856] dark:bg-[#0B0E17] dark:text-[#94A3B8]"
                >
                  <Upload className="h-5 w-5 text-[#4338CA] dark:text-[#818CF8]" />
                  <span>Object Detection, Scene Classification aur OCR ke liye photo upload karein</span>
                </button>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={visionQuestion}
                  onChange={(e) => setVisionQuestion(e.target.value)}
                  placeholder="Optional sawal (jaise: is photo me kitni cheezein hain?)"
                  className="min-h-[40px] flex-1 rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-3 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleRunVisionAnalysis}
                  disabled={visionLoading || !visionImagePreview}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#4338CA] px-4 text-xs font-medium text-white hover:bg-[#3730A3] disabled:opacity-50 whitespace-nowrap dark:bg-[#6366F1]"
                >
                  {visionLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  <span>Detect & Analyze</span>
                </button>
              </div>

              {visionError && <p className="text-xs text-red-600 dark:text-red-400">{visionError}</p>}

              {visionResult && (
                <div className="space-y-3 rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-4 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold text-[#4338CA] dark:text-[#A5B4FC]">
                        Scene: {visionResult.scene}
                      </p>
                      {formatAnalysisSpeed(visionResult.elapsedMs, visionResult.cached) && (
                        <span className="font-mono text-[11px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                          {formatAnalysisSpeed(visionResult.elapsedMs, visionResult.cached)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#111827] dark:text-[#E2E8F0]">
                      {visionResult.summary}
                    </p>
                  </div>

                  {visionResult.objects.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#525B6D] dark:text-[#94A3B8]">
                        Detected Objects
                      </p>
                      {visionResult.objects.slice(0, 6).map((obj, idx) => (
                        <div key={`${obj.name}-${idx}`} className="space-y-0.5">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-[#111827] dark:text-white">
                              {obj.name}{' '}
                              <span className="font-normal text-[#525B6D] dark:text-[#94A3B8]">
                                — {obj.details}
                              </span>
                            </span>
                            <span className="font-mono text-[#059669] dark:text-[#34D399] tabular-nums">
                              {Math.round(obj.confidence)}%
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-[#E5E8F0] dark:bg-[#232A3E]">
                            <div
                              className="h-full rounded-full bg-[#4338CA] dark:bg-[#6366F1]"
                              style={{ width: `${Math.min(100, Math.max(5, obj.confidence))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {visionResult.ocrText && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#525B6D] dark:text-[#94A3B8]">
                        OCR Extracted Text
                      </p>
                      <p className="mt-1 rounded-lg bg-white p-2 font-mono text-xs text-[#111827] dark:bg-[#131724] dark:text-[#E2E8F0]">
                        {visionResult.ocrText}
                      </p>
                    </div>
                  )}

                  <div className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                    Tags: {visionResult.tags.join(' · ')}
                  </div>
                </div>
              )}
            </section>

            {/* NLP Analyzer & TF-IDF Cosine Similarity */}
            <section className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95">
              <div className="flex items-center gap-2">
                <GitBranch className="h-5 w-5 text-[#4338CA] dark:text-[#818CF8]" />
                <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
                  NLP Sentiment, Entities & Cosine Similarity
                </h2>
              </div>

              <textarea
                value={nlpText}
                onChange={(e) => setNlpText(e.target.value)}
                rows={3}
                placeholder="Koi bhi Hindi, Hinglish ya English paragraph likhein..."
                className="w-full rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
              />

              <button
                type="button"
                onClick={handleRunNlpAnalysis}
                disabled={nlpLoading || !nlpText.trim()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#4338CA] px-4 text-xs font-medium text-white hover:bg-[#3730A3] disabled:opacity-50 dark:bg-[#6366F1]"
              >
                {nlpLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>NLP Sentiment & Entities Nikalo</span>
              </button>

              {nlpError && <p className="text-xs text-red-600 dark:text-red-400">{nlpError}</p>}

              {nlpResult && (
                <div className="space-y-2.5 rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-3.5 text-xs dark:border-[#232A3E] dark:bg-[#0B0E17]">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-[#525B6D] dark:text-[#94A3B8]">Language</span>
                      <p className="font-semibold text-[#111827] dark:text-white">
                        {nlpResult.language}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#525B6D] dark:text-[#94A3B8]">Sentiment</span>
                      <p className="font-mono font-semibold text-[#059669] dark:text-[#34D399] tabular-nums">
                        {nlpResult.sentiment} ({nlpResult.sentimentScore.toFixed(2)})
                      </p>
                    </div>
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[#525B6D] dark:text-[#94A3B8]">Intent</span>
                        {formatAnalysisSpeed(nlpResult.elapsedMs, nlpResult.cached) && (
                          <span className="font-mono text-[11px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                            {formatAnalysisSpeed(nlpResult.elapsedMs, nlpResult.cached)}
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-[#111827] dark:text-white">
                        {nlpResult.intent}
                      </p>
                    </div>
                  </div>
                  <p className="text-[#111827] dark:text-[#E2E8F0]">
                    {nlpResult.hinglishExplanation}
                  </p>
                  {nlpResult.entities.length > 0 && (
                    <div className="text-[#525B6D] dark:text-[#94A3B8]">
                      Entities:{' '}
                      {nlpResult.entities.map((e) => `${e.text} (${e.type})`).join(' · ')}
                    </div>
                  )}
                </div>
              )}

              {/* Local Real-time TF-IDF Cosine Similarity */}
              <div className="space-y-2 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111827] dark:text-white">
                    Live TF-IDF Cosine Similarity
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#4338CA] dark:text-[#A5B4FC] tabular-nums">
                    {textSimilarity.similarity}% match
                  </span>
                </div>
                <input
                  type="text"
                  value={simTextA}
                  onChange={(e) => setSimTextA(e.target.value)}
                  placeholder="Text A"
                  className="min-h-[36px] w-full rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-3 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                />
                <input
                  type="text"
                  value={simTextB}
                  onChange={(e) => setSimTextB(e.target.value)}
                  placeholder="Text B"
                  className="min-h-[36px] w-full rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-3 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                />
                <p className="text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                  Shared Tokens:{' '}
                  {textSimilarity.sharedTokens.length > 0
                    ? textSimilarity.sharedTokens.join(', ')
                    : 'None'}
                </p>
              </div>
            </section>
          </div>

          {/* Row 2: Python Scikit-Learn / PyTorch ML Pipeline Generator */}
          <section className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="h-5 w-5 text-[#4338CA] dark:text-[#818CF8]" />
                <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
                  ML Code & Architecture Generator (Python / PyTorch)
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'python_sklearn', label: 'Scikit-Learn' },
                  { id: 'pytorch', label: 'PyTorch' },
                  { id: 'explain', label: 'Concept Samjhao' },
                  { id: 'recommend', label: 'Model Advice' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      setCodeTaskType(
                        m.id as 'python_sklearn' | 'pytorch' | 'explain' | 'recommend'
                      )
                    }
                    className={`min-h-[34px] rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      codeTaskType === m.id
                        ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                        : 'border border-[#E5E8F0] bg-[#F8FAFC] text-[#525B6D] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={codeTopic}
                onChange={(e) => setCodeTopic(e.target.value)}
                placeholder="Apna ML task ya dataset problem likho (e.g. Spam email classification, CNN image classifier)..."
                className="min-h-[42px] flex-1 min-w-[220px] rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-3.5 text-sm text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
              />
              <button
                type="button"
                onClick={handleRunMlCodeGen}
                disabled={codeLoading || !codeTopic.trim()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#4338CA] px-4 text-sm font-medium text-white hover:bg-[#3730A3] disabled:opacity-50 whitespace-nowrap dark:bg-[#6366F1]"
              >
                {codeLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Generate ML Code</span>
              </button>
            </div>

            {codeError && <p className="text-xs text-red-600 dark:text-red-400">{codeError}</p>}

            {codeResult && (
              <div className="space-y-3 rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] p-4 dark:border-[#232A3E] dark:bg-[#0B0E17]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <h3 className="font-display text-base font-semibold text-[#111827] dark:text-white">
                      {codeResult.title}
                    </h3>
                    {formatAnalysisSpeed(codeResult.elapsedMs, codeResult.cached) && (
                      <span className="font-mono text-[11px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                        {formatAnalysisSpeed(codeResult.elapsedMs, codeResult.cached)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyPython(codeResult.codeSnippet)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-white px-2.5 text-xs font-medium text-[#111827] dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                    >
                      {codeCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#059669]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([codeResult.codeSnippet], {
                          type: 'text/x-python;charset=utf-8',
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'hassaan_ml_pipeline.py';
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                      }}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-white px-2.5 text-xs font-medium text-[#111827] dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>.py</span>
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[#525B6D] dark:text-[#CBD5E1]">
                  {codeResult.explanation}
                </p>
                <p className="text-xs text-[#111827] dark:text-white">
                  Recommended Models:{' '}
                  <span className="font-medium text-[#4338CA] dark:text-[#A5B4FC]">
                    {codeResult.recommendedModels.join(' · ')}
                  </span>
                </p>
                <pre className="max-h-72 overflow-x-auto rounded-xl bg-[#0F172A] p-3.5 font-mono text-xs leading-relaxed text-[#E2E8F0]">
                  <code>{codeResult.codeSnippet}</code>
                </pre>
                {codeResult.tips.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                    {codeResult.tips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
