/** Original vector illustrations. These are cuisine motifs, not product photos. */
const symbol = document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href || '/brand.svg'
export function Brand({ mini = false }: { mini?: boolean }) {
  return (
    <div className={'brand' + (mini ? ' mini' : '')}>
      <img width="36" height="36" alt="" src={symbol} />
      <div>
        <strong>MK Family</strong>
        {!mini && <small>AKTOBE</small>}
      </div>
    </div>
  )
}
export function Guide({ small = false }: { small?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={small ? 'guide small' : 'guide'}
      viewBox="0 0 200 145"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="98" cy="130" rx="46" ry="5" fill="#e9e3d4" />
      <g stroke="#214a39" strokeWidth="3">
        <path d="M76 113l4 13q20 7 40 0l5-14" fill="#f6b343" />
        <path d="M37 70q7 54 63 54t63-54" fill="#f37340" />
        <ellipse cx="100" cy="70" rx="63" ry="14" fill="#fff5d9" />
        <path d="M42 73q53-18 115 0-57 21-115 0" fill="#eaaa47" strokeWidth="2" />
        <path d="M59 75q-6-9 4-14-3-8 7-7 4-10 11-1 10-4 10 10l-6 9" fill="#9fb86b" strokeWidth="2" />
        <path d="M70 73l-1-11 6 6 5-9" strokeWidth="1.7" />
        <path d="M83 76c-5-17 8-23 18-22s21 10 13 24Z" fill="#fffaf0" strokeWidth="2" />
        <circle cx="99" cy="68" r="8" fill="#f6ac23" stroke="none" />
        <g strokeWidth="3.4">
          <path d="M123 70l48-51M136 69l49-40" />
        </g>
        <path
          d="M119 76c3-21 10-31 16-27s-10 23-7 26m6-2c14-29 19-16 10-2"
          stroke="#f3c84b"
          strokeWidth="5"
        />
        <path d="M116 75c3-21 15-35 21-26 4 7-9 24-8 26m4 0c14-29 20-21 12-6" strokeWidth="1.7" />
        <path d="M44 84Q99 102 156 84" stroke="#fff1cf" strokeWidth="3" />
        <g strokeWidth="3.5">
          <path d="M83 100v3m32-3v3M94 106q5 6 11-1" />
        </g>
        <path d="M63 97l4 2m64 1 5-2" stroke="#b54226" strokeWidth="3" />
        <path
          d="M80 40c-14-13 10-18 3-29m14 32c-9-14 14-19 4-35m14 36c-6-9 10-14 5-24"
          strokeWidth="2.5"
          className="steam"
        />
      </g>
      <g fill="#e16b34">
        <path d="M38 23q1 12 12 13-11 2-12 14-2-12-12-14 10-1 12-13M173 83q1 11 10 12-9 1-10 13-1-12-10-13 9-1 10-12" />
        <circle cx="20" cy="58" r="3" />
        <circle cx="144" cy="17" r="2.5" />
      </g>
      <g stroke="#769050" strokeWidth="3" transform="translate(11 89)">
        <path d="M4 8l13 2m-5 15 9-8M0 0l11 3" />
      </g>
    </svg>
  )
}
export function Plate({ kind }: { kind: number }) {
  if (kind === 0)
    return (
      <svg viewBox="0 0 120 102" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="60" cy="90" rx="37" ry="5" fill="#965334" opacity=".14" />
        <g transform="rotate(-10 60 53)">
          <ellipse cx="58" cy="53" rx="44" ry="40" fill="#336552" stroke="#1c463b" strokeWidth="2" />
          <ellipse cx="58" cy="50" rx="43" ry="40" fill="#fff6df" stroke="#224538" strokeWidth="1.7" />
          <ellipse cx="58" cy="50" rx="37" ry="34" fill="#dc5f2a" stroke="#be471f" strokeWidth="2" />
          <g stroke="#fac45e" strokeWidth="3" fill="none">
            {Array.from({ length: 6 }, (_, i) => (
              <path key={i} d={`M${27 + i * 3} ${33 + i * 6} q12 -17 26 -3t25 3t11 4`} />
            ))}
          </g>
          <g fill="#244d3a">
            <path d="M27 35q1-11 13-14l3 20-17 3Z" />
            <path d="M43 20l14-3-6 24-10-3Z" />
          </g>
          <g transform="rotate(-31 47 52)">
            <ellipse cx="42" cy="52" rx="15" ry="12" fill="#fff8db" />
            <circle cx="42" cy="51" r="8" fill="#ffab24" />
          </g>
          <path d="M30 67q16-8 30 3l-1 12q-21-1-29-15" fill="#994723" />
          <path d="M32 70q12-4 26 5m-22 0 14 4" stroke="#f6b892" strokeWidth="2" fill="none" />
          <g fill="#80ad57" stroke="#2c6948" strokeWidth="1.4">
            {Array.from({ length: 13 }, (_, i) => (
              <ellipse
                key={i}
                cx={57 + Math.cos(i * 3.7) * 12 + i * 0.9}
                cy={50 + Math.sin(i * 3.7) * 16}
                rx="3.5"
                ry="2.5"
              />
            ))}
          </g>
          <path d="M70 49L113 8M75 56l43-35" stroke="#68371c" strokeWidth="4" />
          <path d="M70 48L113 7M75 55l43-35" stroke="#cd844a" strokeWidth="2" />
        </g>
      </svg>
    )
  if (kind === 1)
    return (
      <svg viewBox="0 0 120 102" aria-hidden="true" strokeLinejoin="round">
        <ellipse cx="64" cy="77" rx="49" ry="17" fill="#7a633d" opacity=".15" />
        <ellipse cx="61" cy="67" rx="50" ry="23" fill="#fffbe7" stroke="#326553" strokeWidth="2" />
        <ellipse cx="61" cy="64" rx="43" ry="18" fill="#d3d6a4" stroke="#326553" strokeWidth="1.5" />
        <path
          d="M20 61q0-18 16-20 3-12 16-10 6-13 22 0 16-2 17 13 13 1 12 17-40 36-83 0"
          fill="#efad49"
          stroke="#a75523"
          strokeWidth="2"
        />
        <g transform="translate(59 53)" strokeLinecap="round">
          {Array.from({ length: 115 }, (_, i) => (
            <path
              key={i}
              stroke={['#ffda87', '#c9762b', '#fee7a3', '#e68237'][i % 4]}
              strokeWidth="2.6"
              d={`M${Math.cos(i * 2.4) * Math.sqrt(i) * 3.6} ${Math.sin(i * 2.4) * Math.sqrt(i) * 2}l${Math.sin(i * 45) * 4} ${Math.cos(i * 45) * 4}`}
            />
          ))}
        </g>
        {[
          [-4, 1],
          [23, -8],
          [43, 6],
          [6, 23],
          [31, 20],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x},${y})`}>
            <path d="M37 37l13-4 5 12-9 7-12-6Z" stroke="#6c321f" fill="#9d4830" strokeWidth="1.8" />
            <path d="M37 37l10 5 5-5-3-4" fill="#ce8052" />
          </g>
        ))}
        <path
          d="M56 41Q31 27 35 17q20 3 21 24 1-21 17-25 2 15-17 25 17-9 24-4-7 10-24 4"
          fill="#368157"
          stroke="#265339"
          strokeWidth="1.7"
        />
        <path d="M17 61q6 29 41 19" fill="none" stroke="#e8b5c7" strokeWidth="4" />
        <ellipse
          cx="31"
          cy="66"
          rx="15"
          ry="7"
          fill="none"
          stroke="#a76077"
          strokeWidth="2"
          transform="rotate(31 31 66)"
        />
      </svg>
    )
  return (
    <svg viewBox="0 0 120 102" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="58" cy="87" rx="50" ry="8" opacity=".16" fill="#b77944" />
      <g transform="translate(52,5) rotate(10 28 27)">
        <ellipse cx="30" cy="33" rx="33" ry="29" fill="#f8d394" stroke="#804425" strokeWidth="1.8" />
        <path d="M50 22c25-5 24 24 2 19" fill="none" stroke="#7c4d32" strokeWidth="9" />
        <path d="M50 22c25-5 24 24 2 19" fill="none" stroke="#fff3d4" strokeWidth="6" />
        <ellipse cx="29" cy="29" rx="25" ry="25" fill="#fff6de" stroke="#6e432c" strokeWidth="1.7" />
        <circle cx="29" cy="29" r="20" fill="#ae6234" />
        <path d="M27 42Q2 29 18 22q15 16 1 1-1-6 6-5 6-8 12 0 11 1 3 10L29 42l1-20Z" fill="#ffebc1" />
      </g>
      <g transform="rotate(-18 40 65)" stroke="#73391b" strokeWidth="1.9">
        <path d="M10 77Q3 52 31 44Q53 32 80 54l10 26q-14 4-20-6Q40 63 23 79L12 84Z" fill="#c66020" />
        <path d="M30 44Q18 35 12 52T12 80Q18 62 32 67M65 44q8-6 17 10t7 25L63 66" fill="#ec8d30" />
        <path d="M34 38q-12 0-14 13T30 76l11-4 15-1 10 5q11-11 8-25T60 38" fill="#fbad3f" />
        <path d="M29 41q17-13 36-2L55 73q-5 8-16-1Z" fill="#ffbd50" />
        <path
          d="M32 48q13-7 28-2M36 58q10-4 22-3M37 64q12-3 19-1M18 52l3 12m-8-4 4 9m59-11-1 11m6-5-1 8"
          stroke="#c56a26"
          fill="none"
        />
        <path d="M37 43q10-5 20-2M21 47l4-4M69 45l2 6" fill="none" stroke="#ffe69b" strokeWidth="4" />
      </g>
    </svg>
  )
}
