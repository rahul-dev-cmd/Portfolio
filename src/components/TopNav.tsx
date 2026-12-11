import { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { GITHUB_PROFILE_URL, NAV_ITEMS } from '../data/portfolioData';

interface TopNavProps {
  activeSection: string;
}

export function TopNav({ activeSection }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#222226] bg-[#0A0A0B]">
      <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-8 px-6 lg:px-10">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="tabular-mono shrink-0 whitespace-nowrap text-xs font-medium tracking-[0.06em] text-[#F4F4F5] transition-colors duration-150 hover:text-[#FF4D00] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D00]"
        >
          RAHUL DEV — SYSTEMS &amp; AI
        </a>

        {/* Zone 2: Four concise single-line section links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className={`tabular-mono group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs tracking-[0.05em] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D00] ${
                  isActive ? 'text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]'
                }`}
              >
                <span className={isActive ? 'text-[#FF4D00]' : 'text-[#52525B] group-hover:text-[#FF4D00]'}>
                  {item.index}
                </span>
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary External Link + Mobile Menu Trigger */}
        <div className="flex shrink-0 items-center gap-4">
          <a
            href={GITHUB_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="tabular-mono inline-flex shrink-0 items-center gap-1 whitespace-nowrap border-b border-[#F4F4F5]/40 pb-0.5 text-xs tracking-[0.06em] text-[#F4F4F5] transition-colors duration-150 hover:border-[#FF4D00] hover:text-[#FF4D00] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D00]"
          >
            <span>GITHUB</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center border border-[#222226] text-[#F4F4F5] transition-colors hover:border-[#3F3F46] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#222226] bg-[#121214] px-6 py-3 md:hidden"
        >
          <div className="flex flex-col divide-y divide-[#222226]">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="tabular-mono flex items-center justify-between py-3 text-xs tracking-[0.06em] text-[#F4F4F5]"
              >
                <span>
                  <span className="mr-3 text-[#FF4D00]">{item.index}</span>
                  {item.label}
                </span>
                <span className="text-[#71717A]">↓</span>
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
