export interface SchematicNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  accent?: boolean;
}

export interface SchematicEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface SystemProject {
  id: string;
  index: string;
  name: string;
  summary: string;
  tags: string[];
  topologyTag: string;
  year: string;
  role: string;
  architectureOverview: string;
  invariants: string[];
  repoUrl: string;
  schematic: {
    nodes: SchematicNode[];
    edges: SchematicEdge[];
  };
}

export interface StackCategory {
  index: string;
  category: string;
  items: string[];
  focus: string;
}

export interface LogEntry {
  date: string;
  event: string;
  highlight?: string;
  milestone: string;
}

export interface ContactLink {
  id: string;
  label: string;
  value: string;
  actionType: 'copy' | 'external';
  href?: string;
  meta: string;
}

export const NAV_ITEMS = [
  { id: 'work', index: '01', label: 'WORK', href: '#work' },
  { id: 'stack', index: '02', label: 'STACK', href: '#stack' },
  { id: 'log', index: '03', label: 'LOG', href: '#log' },
  { id: 'contact', index: '04', label: 'CONTACT', href: '#contact' },
] as const;

export const GITHUB_PROFILE_URL = 'https://github.com/rahul-dev-cmd';
export const LINKEDIN_PROFILE_URL = 'https://linkedin.com/in/rahul-s-dev';

export const SELECTED_SYSTEMS: SystemProject[] = [
  {
    id: 'roast-my-pitch',
    index: '01',
    name: 'Roast My Pitch',
    summary:
      'Multi-agent startup evaluation engine (Roaster, Defender, Judge agents) built on FastAPI.',
    tags: ['FastAPI', 'Multi-Agent', 'Python'],
    topologyTag: 'Adversarial Debate Pipeline',
    year: '2026.03',
    role: 'System Architect & Backend',
    architectureOverview:
      'Orchestrates three bounded LLM personas over an asynchronous FastAPI execution pipeline. Incoming founder pitches pass through strict Pydantic schema validation before parallel critique (Roaster) and rebuttal (Defender) rounds converge into a deterministic rubric synthesis by the Judge agent.',
    invariants: [
      'Typed Pydantic I/O contracts enforce structured critique criteria across every agent hop.',
      'Bounded round-robin turn budget eliminates runaway agent loops and controls token latency.',
      'Asynchronous FastAPI endpoints stream stage progress without blocking worker threads.',
    ],
    repoUrl: 'https://github.com/rahul-dev-cmd',
    schematic: {
      nodes: [
        { id: 'input', label: 'PITCH BRIEF', sublabel: 'FastAPI / Schema', x: 56, y: 80 },
        { id: 'roaster', label: 'ROASTER AGENT', sublabel: 'Risk & Critique', x: 245, y: 38 },
        { id: 'defender', label: 'DEFENDER AGENT', sublabel: 'Moat & Counter', x: 245, y: 122 },
        { id: 'judge', label: 'JUDGE AGENT', sublabel: 'Rubric Synthesis', x: 446, y: 80, accent: true },
        { id: 'verdict', label: 'SCORED REPORT', sublabel: 'JSON Verdict', x: 632, y: 80 },
      ],
      edges: [
        { from: 'input', to: 'roaster' },
        { from: 'input', to: 'defender' },
        { from: 'roaster', to: 'judge' },
        { from: 'defender', to: 'judge' },
        { from: 'judge', to: 'verdict' },
      ],
    },
  },
  {
    id: 'autostream-agent',
    index: '02',
    name: 'AutoStream Agent',
    summary:
      'Stateful LangGraph conversational lead-qualification pipeline with persistent MemorySaver checkpoints.',
    tags: ['LangGraph', 'OpenRouter', 'State Machines'],
    topologyTag: 'Checkpointed Graph FSM',
    year: '2026.04',
    role: 'Agent Systems Engineer',
    architectureOverview:
      'Models conversational lead qualification as an explicit directed state graph in LangGraph rather than an unconstrained prompt loop. Each conversation thread persists state snapshots via MemorySaver checkpoints, allowing resumable multi-turn qualification and deterministic intent routing.',
    invariants: [
      'Explicit state transition edges prevent hallucinated off-script tool invocations.',
      'Thread-scoped MemorySaver checkpoints preserve slot extraction across interrupted sessions.',
      'Provider-agnostic OpenRouter routing separates model selection from graph state logic.',
    ],
    repoUrl: 'https://github.com/rahul-dev-cmd',
    schematic: {
      nodes: [
        { id: 'ingress', label: 'USER TURN', sublabel: 'Thread ID', x: 56, y: 80 },
        { id: 'router', label: 'INTENT ROUTER', sublabel: 'LangGraph Node', x: 235, y: 80 },
        { id: 'qualify', label: 'SLOT EXTRACTOR', sublabel: 'OpenRouter LLM', x: 425, y: 38 },
        { id: 'memory', label: 'MEMORYSAVER', sublabel: 'Checkpoint Store', x: 425, y: 122, accent: true },
        { id: 'handoff', label: 'QUALIFIED LEAD', sublabel: 'Structured State', x: 632, y: 80 },
      ],
      edges: [
        { from: 'ingress', to: 'router' },
        { from: 'router', to: 'qualify' },
        { from: 'qualify', to: 'memory', dashed: true },
        { from: 'memory', to: 'router', dashed: true },
        { from: 'qualify', to: 'handoff' },
      ],
    },
  },
  {
    id: 'learnlens-ai',
    index: '03',
    name: 'LearnLens AI',
    summary:
      'Manifest V3 Chrome extension synthesizing web articles and YouTube transcripts into structured briefs and quizzes.',
    tags: ['Chrome MV3', 'TypeScript', 'OpenRouter'],
    topologyTag: 'Browser Context Synthesis',
    year: '2026.04',
    role: 'Extension & TypeScript Engineer',
    architectureOverview:
      'Captures active page DOM semantics and YouTube caption tracks inside isolated Manifest V3 content scripts, normalizing raw text before dispatching structured synthesis requests via a background service worker into crisp study briefs and active-recall quizzes.',
    invariants: [
      'Strict MV3 permission boundary isolates DOM extraction from background API dispatch.',
      'Deterministic transcript chunking keeps long lectures within model context budgets.',
      'Typed quiz payload parsing guarantees valid multiple-choice options and answer keys.',
    ],
    repoUrl: 'https://github.com/rahul-dev-cmd',
    schematic: {
      nodes: [
        { id: 'dom', label: 'PAGE / YOUTUBE', sublabel: 'DOM & Captions', x: 56, y: 80 },
        { id: 'extract', label: 'CONTENT SCRIPT', sublabel: 'Sanitize & Chunk', x: 235, y: 80 },
        { id: 'worker', label: 'MV3 WORKER', sublabel: 'OpenRouter Proxy', x: 425, y: 80, accent: true },
        { id: 'brief', label: 'STRUCTURED BRIEF', sublabel: 'Key Concepts', x: 632, y: 38 },
        { id: 'quiz', label: 'RECALL QUIZ', sublabel: 'Typed Q&A', x: 632, y: 122 },
      ],
      edges: [
        { from: 'dom', to: 'extract' },
        { from: 'extract', to: 'worker' },
        { from: 'worker', to: 'brief' },
        { from: 'worker', to: 'quiz' },
      ],
    },
  },
  {
    id: 'forge',
    index: '04',
    name: 'Forge',
    summary:
      'Full-stack repository intelligence platform that parses GitHub codebases into interactive architecture diagrams.',
    tags: ['React', 'Node.js', 'AST Analysis'],
    topologyTag: 'Static AST Graph Engine',
    year: '2026.07',
    role: 'Full-Stack Architect',
    architectureOverview:
      'Ingests public GitHub repositories into a Node.js static analysis pipeline that constructs module import graphs from Abstract Syntax Trees. Structural clusters and cross-module dependencies are projected onto an interactive React architecture canvas for rapid codebase onboarding.',
    invariants: [
      'Deterministic AST traversal extracts true import/export edges instead of guessing via regex.',
      'Graph normalization deduplicates circular references and computes clean module tiers.',
      'Interactive React viewport enables node drill-down from system topology to file exports.',
    ],
    repoUrl: 'https://github.com/rahul-dev-cmd',
    schematic: {
      nodes: [
        { id: 'repo', label: 'GITHUB REPO', sublabel: 'Tree Fetch', x: 56, y: 80 },
        { id: 'ast', label: 'AST PARSER', sublabel: 'Node.js Analyzer', x: 235, y: 80, accent: true },
        { id: 'graph', label: 'DEP GRAPH', sublabel: 'Module Topology', x: 425, y: 80 },
        { id: 'canvas', label: 'REACT CANVAS', sublabel: 'Interactive View', x: 632, y: 80 },
      ],
      edges: [
        { from: 'repo', to: 'ast' },
        { from: 'ast', to: 'graph' },
        { from: 'graph', to: 'canvas' },
      ],
    },
  },
];

export const TECHNICAL_STACK: StackCategory[] = [
  {
    index: '01',
    category: 'AGENT ORCHESTRATION',
    items: ['LangGraph', 'LangChain', 'Multi-Agent Workflows', 'OpenRouter', 'Ollama'],
    focus: 'Stateful graphs, bounded retries, structured outputs',
  },
  {
    index: '02',
    category: 'BACKEND & SYSTEMS',
    items: ['Python', 'FastAPI', 'Node.js', 'RESTful APIs', 'State Persistence'],
    focus: 'Async API design, checkpointing, deterministic pipelines',
  },
  {
    index: '03',
    category: 'FRONTEND & GRAPHICS',
    items: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS', 'Three.js (R3F)', 'Framer Motion'],
    focus: 'Interactive developer tooling, spatial UI, editorial craft',
  },
  {
    index: '04',
    category: 'FOUNDATIONS',
    items: ['C++', 'C', 'Data Structures & Algorithms', 'Git / GitHub'],
    focus: 'Systems fundamentals, algorithmic complexity, clean version control',
  },
];

export const ENGINEERING_LOG: LogEntry[] = [
  {
    date: '2026.11',
    event: 'Competing in Google Buildathon 2026; preparing for GSoC 2027 & GATE.',
    milestone: 'Active Track',
  },
  {
    date: '2026.07',
    event: 'Architected Forge repository analyzer.',
    highlight: 'Forge',
    milestone: 'Tooling',
  },
  {
    date: '2026.04',
    event: 'Built AutoStream Agent and LearnLens AI.',
    highlight: 'AutoStream Agent',
    milestone: 'Agent Systems',
  },
  {
    date: '2026.03',
    event: 'Shipped Roast My Pitch at AGENTATHONX.',
    highlight: 'Roast My Pitch',
    milestone: 'Hackathon',
  },
  {
    date: '2025.08',
    event: 'Started B.Tech in AI & Robotics at IEM Kolkata (Class of 2029).',
    milestone: 'Education',
  },
];

export const CONTACT_LINKS: ContactLink[] = [
  {
    id: 'email',
    label: 'Email',
    value: 'rahuldev7857@gmail.com',
    actionType: 'copy',
    meta: 'Click to copy address',
  },
  {
    id: 'phone',
    label: 'Phone',
    value: '+91 7857891330',
    actionType: 'copy',
    meta: 'Click to copy number',
  },
  {
    id: 'github',
    label: 'GitHub',
    value: 'rahul-dev-cmd',
    actionType: 'external',
    href: GITHUB_PROFILE_URL,
    meta: 'Source repositories',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    value: 'rahul-s-dev',
    actionType: 'external',
    href: LINKEDIN_PROFILE_URL,
    meta: 'Professional profile',
  },
];
