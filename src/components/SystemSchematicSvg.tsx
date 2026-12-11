import type { SystemProject } from '../data/portfolioData';

interface SystemSchematicSvgProps {
  project: SystemProject;
}

export function SystemSchematicSvg({ project }: SystemSchematicSvgProps) {
  const { nodes, edges } = project.schematic;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const boxW = 136;
  const boxH = 48;

  return (
    <div className="border border-[#222226] bg-[#0A0A0B] p-4">
      <div className="mb-3 flex items-center justify-between gap-4 border-b border-[#222226] pb-2">
        <span className="tabular-mono text-[11px] tracking-[0.06em] text-[#71717A]">
          SYSTEM TOPOLOGY · {project.topologyTag}
        </span>
        <span className="tabular-mono text-[11px] text-[#52525B]">FIG. {project.index}</span>
      </div>

      <svg
        viewBox="0 0 824 164"
        className="h-auto w-full"
        role="img"
        aria-label={`${project.name} architecture schematic diagram`}
      >
        <defs>
          <marker
            id={`arrow-${project.id}`}
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 7 4 L 0 7 z" fill="#52525B" />
          </marker>
          <marker
            id={`arrow-accent-${project.id}`}
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 7 4 L 0 7 z" fill="#FF4D00" />
          </marker>
        </defs>

        {/* Subtle architectural dot grid */}
        <pattern
          id={`grid-${project.id}`}
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r="0.8" fill="#222226" />
        </pattern>
        <rect x="0" y="0" width="824" height="164" fill={`url(#grid-${project.id})`} />

        {/* Orthogonal / clean direct edges */}
        {edges.map((edge, idx) => {
          const from = nodeMap.get(edge.from);
          const to = nodeMap.get(edge.to);
          if (!from || !to) return null;

          const isReverse = to.x < from.x;
          const x1 = isReverse ? from.x : from.x + boxW;
          const y1 = from.y;
          const x2 = isReverse ? to.x + boxW : to.x;
          const y2 = to.y;
          const midX = (x1 + x2) / 2;

          const pathD =
            Math.abs(y1 - y2) < 2
              ? `M ${x1} ${y1} L ${x2} ${y2}`
              : `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;

          return (
            <path
              key={`${edge.from}-${edge.to}-${idx}`}
              d={pathD}
              fill="none"
              stroke={edge.dashed ? '#FF4D00' : '#3F3F46'}
              strokeWidth="1.25"
              strokeDasharray={edge.dashed ? '4 3' : undefined}
              markerEnd={
                edge.dashed
                  ? `url(#arrow-accent-${project.id})`
                  : `url(#arrow-${project.id})`
              }
            />
          );
        })}

        {/* Architectural schematic nodes */}
        {nodes.map((node) => {
          const x = node.x;
          const y = node.y - boxH / 2;
          return (
            <g key={node.id}>
              <rect
                x={x}
                y={y}
                width={boxW}
                height={boxH}
                fill="#121214"
                stroke={node.accent ? '#FF4D00' : '#2C2C32'}
                strokeWidth="1"
              />
              {node.accent && (
                <rect x={x + 8} y={y + 8} width="5" height="5" fill="#FF4D00" />
              )}
              <text
                x={x + (node.accent ? 20 : 10)}
                y={y + 20}
                fill="#F4F4F5"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
                letterSpacing="0.04em"
              >
                {node.label}
              </text>
              <text
                x={x + 10}
                y={y + 36}
                fill="#71717A"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {node.sublabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
