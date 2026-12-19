import React, { useState } from 'react';

export type GuideCharacterStatus = 'idle' | 'loading' | 'found' | 'sorry';

interface SearchGuideCharacterProps {
  status?: GuideCharacterStatus;
  message?: string;
  idleHints: string[];
  variant?: 'search-runner' | 'guide-banner';
  compact?: boolean;
}

function MiniPersonFigure({
  status,
}: {
  status: GuideCharacterStatus;
}) {
  const isRunning = status === 'loading';
  const isSorry = status === 'sorry';
  const isFound = status === 'found';

  return (
    <svg
      viewBox="0 0 44 48"
      className={`h-10 w-10 shrink-0 ${isRunning ? 'sz-char-bounce' : 'sz-char-idle'}`}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <ellipse
        cx="22"
        cy="45"
        rx={isRunning ? 11 : 9}
        ry="2.2"
        fill="currentColor"
        className="text-slate-900/15 dark:text-black/45"
      />

      {/* Running speed dust puffs */}
      {isRunning && (
        <g className="text-[#06B6D4]/70 dark:text-[#38BDF8]/70">
          <circle cx="7" cy="40" r="2.2" fill="currentColor" />
          <circle cx="3" cy="37" r="1.4" fill="currentColor" />
        </g>
      )}

      {/* Left / Back Leg */}
      <g className={isRunning ? 'sz-char-limb-a' : undefined}>
        <line
          x1="19"
          y1="32"
          x2={isRunning ? 13 : 18}
          y2="42"
          stroke="#1E293B"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <ellipse
          cx={isRunning ? 12 : 17.5}
          cy="43"
          rx="3"
          ry="1.7"
          fill="#4338CA"
        />
      </g>

      {/* Right / Front Leg */}
      <g className={isRunning ? 'sz-char-limb-b' : undefined}>
        <line
          x1="25"
          y1="32"
          x2={isRunning ? 31 : 26}
          y2="42"
          stroke="#1E293B"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <ellipse
          cx={isRunning ? 32 : 26.5}
          cy="43"
          rx="3"
          ry="1.7"
          fill="#4338CA"
        />
      </g>

      {/* Torso / Smart Zone Hoodie */}
      <rect
        x="14"
        y="20"
        width="16"
        height="14"
        rx="5"
        fill={isSorry ? '#64748B' : isFound ? '#4338CA' : '#3730A3'}
      />
      {/* Chest stripe */}
      <path
        d="M17 25 L22 28 L27 25"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Left Arm */}
      <g className={isRunning ? 'sz-char-limb-b' : undefined}>
        <line
          x1="15"
          y1="23"
          x2={isSorry ? 9 : isFound ? 10 : 11}
          y2={isSorry ? 18 : isFound ? 28 : 30}
          stroke="#F5C6A5"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </g>

      {/* Right Arm (waves / presents when found, raises hand when sorry) */}
      <g className={isRunning ? 'sz-char-limb-a' : undefined}>
        <line
          x1="29"
          y1="23"
          x2={isSorry ? 35 : isFound ? 36 : 33}
          y2={isSorry ? 18 : isFound ? 17 : 30}
          stroke="#F5C6A5"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </g>

      {/* Head */}
      <circle cx="22" cy="12" r="8.2" fill="#FAD4B8" stroke="#1E293B" strokeWidth="1.1" />

      {/* Smart Zone Cap */}
      <path
        d="M13.5 10.5 C14 4.5, 30 4.5, 30.5 10.5 Z"
        fill="#0284C7"
      />
      <path
        d="M20 9.5 L33 10.2"
        stroke="#0284C7"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Eyes */}
      {isSorry ? (
        <>
          <path d="M18 12.2 Q19.2 13.5 20.4 12.2" fill="none" stroke="#111827" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M23.6 12.2 Q24.8 13.5 26 12.2" fill="none" stroke="#111827" strokeWidth="1.3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="19.2" cy="12.5" r="1.2" fill="#111827" />
          <circle cx="25.2" cy="12.5" r="1.2" fill="#111827" />
        </>
      )}

      {/* Mouth */}
      {isSorry ? (
        <path
          d="M19.5 16.5 Q22 14.8 24.5 16.5"
          fill="none"
          stroke="#9A3412"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      ) : isFound ? (
        <path
          d="M18.8 15 Q22 18.2 25.5 15"
          fill="none"
          stroke="#9A3412"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M19.5 15.5 Q22 17.2 24.8 15.5"
          fill="none"
          stroke="#9A3412"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function SearchGuideCharacter({
  status = 'idle',
  message,
  idleHints,
  variant = 'search-runner',
  compact = false,
}: SearchGuideCharacterProps) {
  const [hintIndex, setHintIndex] = useState(0);

  const safeIdleHint =
    idleHints[hintIndex % Math.max(1, idleHints.length)] ||
    'Kuch bhi search karo, main madad karne ke liye taiyaar hu!';

  const bubbleText =
    status === 'loading'
      ? message || 'Dhundh raha hu... thoda intezar karo!'
      : status === 'found'
        ? message || 'Haan, yeh lo aapka jawab!'
        : status === 'sorry'
          ? message || 'Sorry, mujhe iska malum nahi... thoda saaf likh kar poocho!'
          : message || safeIdleHint;

  const bubbleTone =
    status === 'sorry'
      ? 'border-amber-200 bg-amber-50/95 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/55 dark:text-amber-100'
      : status === 'found'
        ? 'border-emerald-200 bg-emerald-50/95 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/55 dark:text-emerald-100'
        : status === 'loading'
          ? 'border-[#4338CA]/35 bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1]/45 dark:bg-[#191F38] dark:text-[#C7D2FE]'
          : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]';

  if (variant === 'guide-banner') {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-[#E5E8F0] bg-white px-3.5 py-2.5 dark:border-[#232A3E] dark:bg-[#131724]">
        <button
          type="button"
          onClick={() => setHintIndex((i) => i + 1)}
          title="Agla instruction dekhne ke liye dabayein"
          aria-label="Helper character instruction"
          className="shrink-0 rounded-lg p-0.5 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#4338CA]"
        >
          <MiniPersonFigure status={status} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
            {bubbleText}
          </p>
        </div>
        {idleHints.length > 1 && status === 'idle' && (
          <button
            type="button"
            onClick={() => setHintIndex((i) => i + 1)}
            className="shrink-0 text-[11px] font-medium text-[#4338CA] hover:underline whitespace-nowrap dark:text-[#818CF8]"
          >
            Agla tip
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={compact ? 'select-none' : 'select-none'}>
      {/* Dialogue bubble + Track right on top of the Search Bar */}
      <div className="relative flex flex-col">
        <div className="flex items-end gap-2.5">
          {/* Static character anchor when not running */}
          {status !== 'loading' ? (
            <button
              type="button"
              onClick={() => setHintIndex((i) => i + 1)}
              title="Instruction badalne ke liye tap karein"
              aria-label="Search assistant character"
              className="shrink-0 rounded-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#4338CA]"
            >
              <MiniPersonFigure status={status} />
            </button>
          ) : (
            <div className="w-10 shrink-0" aria-hidden="true" />
          )}

          {/* Speech Bubble */}
          <div
            className={`mb-1 min-w-0 flex-1 rounded-xl border px-3 py-1.5 text-xs font-medium leading-snug transition-colors ${bubbleTone}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate sm:whitespace-normal">{bubbleText}</span>
              {idleHints.length > 1 && status === 'idle' && (
                <button
                  type="button"
                  onClick={() => setHintIndex((i) => i + 1)}
                  className="shrink-0 text-[11px] font-semibold text-[#4338CA] hover:underline whitespace-nowrap dark:text-[#818CF8]"
                >
                  Tip →
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Dedicated Running Track directly above the Search Bar edge during loading */}
        {status === 'loading' && (
          <div
            className="relative h-10 w-full overflow-hidden border-b border-dashed border-[#4338CA]/35 dark:border-[#6366F1]/40"
            aria-label="Character running while loading"
          >
            <div className="sz-char-runner absolute bottom-0">
              <MiniPersonFigure status="loading" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
