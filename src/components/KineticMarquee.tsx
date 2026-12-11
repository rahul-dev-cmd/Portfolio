const MARQUEE_SEGMENTS = [
  'MULTI-AGENT SYSTEMS',
  'LANGGRAPH',
  'FASTAPI',
  'FULL-STACK AI',
  'THREE.JS & GLSL',
  'AST ARCHITECTURE',
];

export function KineticMarquee() {
  const repeated = [...MARQUEE_SEGMENTS, ...MARQUEE_SEGMENTS];

  return (
    <div
      aria-label="Core engineering disciplines ticker"
      className="relative z-10 overflow-hidden border-y border-[#222226] bg-[#0A0A0B]/75 py-4"
    >
      <div className="marquee-track flex w-max items-center">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
            {repeated.map((label, idx) => (
              <div key={`${dup}-${idx}`} className="flex shrink-0 items-center">
                <span className="tabular-mono px-5 text-xs font-medium tracking-[0.14em] text-[#E4E4E7] sm:text-[13px]">
                  {label}
                </span>
                <span className="tabular-mono text-xs text-[#FF4D00]" aria-hidden="true">
                  //
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
