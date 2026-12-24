import receiptMark from './identity/receipt-mark.svg?inline'

export function Network() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="#99651c">
      <path d="M12 0l7 7-2.7 2.7L12 5.4 7.7 9.7 5 7zM12 24l-7-7 2.7-2.7 4.3 4.3 4.3-4.3L19 17zM0 12l3-3 3 3-3 3zm18 0 3-3 3 3-3 3zm-10 0 4-4 4 4-4 4z" />
    </svg>
  )
}

// Each printed row follows the same cubic as the long edge of the paper.
const edge = (t: number) => {
  const s = 1 - t
  return [
    202 * s ** 3 + 3 * 134 * s * s * t + 3 * 151 * s * t * t + 84 * t ** 3,
    19 * s ** 3 + 3 * 10 * s * s * t + 3 * 142 * s * t * t + 150 * t ** 3,
  ]
}

function Print({
  at,
  x = 0,
  length = 123,
  thickness = 1,
  dash,
}: {
  at: number
  x?: number
  length?: number
  thickness?: number
  dash?: string
}) {
  const [a, b] = edge(at)
  return (
    <path
      d={`M${a + x} ${b + (x * 17) / 123}l${length} ${(length * 17) / 123}`}
      strokeWidth={thickness}
      strokeDasharray={dash}
    />
  )
}

function Rosette() {
  return (
    <g transform="translate(290 117) rotate(-15)" stroke="#07785c" strokeWidth=".55" opacity=".54">
      {Array.from({ length: 52 }, (_, i) => (
        <ellipse key={i} cx="31" cy="0" rx="52" ry="29" transform={`rotate(${(360 * i) / 52})`} />
      ))}
    </g>
  )
}

export function Illustration() {
  return (
    <svg className="art" aria-hidden="true" fill="none" viewBox="0 0 403 204">
      <defs>
        <pattern
          id="engraving"
          width="3.1"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(28)"
        >
          <path d="M1 0v4" stroke="#0e4535" strokeWidth=".85" />
        </pattern>
        <pattern
          id="engraving-inverse"
          width="3.2"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-32)"
        >
          <path d="M1 0v4" stroke="#0d4a37" strokeWidth=".8" />
        </pattern>
        <pattern
          id="shadowdots"
          width="3.5"
          height="3.5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(15)"
        >
          <circle cx="1" cy="1" r=".77" fill="#145a41" />
        </pattern>
        <path
          id="front"
          d="M84 150 C52 147 51 111 30 96 l7 -2 6 4 7 -2 6 4 7 -2 6 4 7 -2 6 4 7 -2 6 4 7 -2 6 4 7 -2 6 4 7 -2 6 4 7 -2 5 4 7 -1 C174 128 175 164 207 167Z"
        />
      </defs>
      <Rosette />
      <path fill="url(#shadowdots)" d="M17 151L184 129 331 149 187 186Z" />
      <g stroke="#103e30" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M202 19C246 25 231 82 251 100L374 117C354 99 369 42 325 36Z" fill="#80c7a8" />
        <path
          d="M202 19C246 25 231 82 251 100L374 117C354 99 369 42 325 36Z"
          fill="url(#engraving-inverse)"
        />
        <path d="M318 35C347 39 355 81 345 113L251 100L225 26Z" stroke="none" fill="#064237" />
        <path d="M202 19C134 10 151 142 84 150L207 167C274 159 257 27 325 36Z" fill="#fffef7" />
        <path
          d="M202 19C178 16 164 34 154 56L277 73C287 51 301 33 325 36Z"
          fill="#abedce"
          stroke="none"
        />
        <path d="M202 19C134 10 151 142 84 150M207 167C274 159 257 27 325 36L202 19" />
        <g stroke="#064237">
          {[0.02, 0.045, 0.07, 0.094, 0.117, 0.14, 0.162, 0.181].map((at) => (
            <Print key={at} at={at} thickness={0.8} />
          ))}
          <Print at={0.234} x={14} length={42} thickness={5} />
          <Print at={0.271} x={14} length={28} thickness={2} />
          <image href={receiptMark} width="19" height="19" transform="matrix(1 .138 -.57 .91 256 39)" />
          <Print at={0.325} x={7} length={109} dash="3 3" thickness={1.3} />
          {[40, 32, 55, 49, 37].map((n, i) => (
            <g key={i}>
              <Print at={0.386 + i * 0.055} x={14} length={n} thickness={2.35} />
              <Print
                at={0.386 + i * 0.055}
                x={101 - (i % 2) * 6}
                length={9 + (i % 2) * 6}
                thickness={2.35}
              />
            </g>
          ))}
          <Print at={0.665} x={7} length={109} dash="3 3" thickness={1.25} />
          <Print at={0.737} x={13} length={34} thickness={4.8} />
          <Print at={0.737} x={85} length={24} thickness={4.8} />
          {Array.from({ length: 11 }, (_, i) => (
            <Print key={i} at={0.8 + 0.018 * i} x={8} length={113} thickness={0.66} />
          ))}
        </g>
        <use href="#front" fill="#abedce" />
        <use href="#front" fill="url(#engraving)" />
        <path d="M55 109 146 122Q153 129 156 137L66 125Z" fill="#fffef7" stroke="none" />
        <g transform="matrix(1 .14 .65 1 60 111)" strokeWidth="1">
          {[0, 3, 5, 10, 15, 17, 19, 23, 28, 34, 38, 41, 43, 46, 49, 55, 59, 63, 69, 72, 76, 82].map(
            (x, i) => (
              <path key={x} d={`M${x} 0v12`} strokeWidth={[2, 1, 1, 3, 1][i % 5]} />
            ),
          )}
        </g>
        <path d="M66 141 189 158M73 146 196 163" strokeWidth="1.1" />
      </g>
    </svg>
  )
}

export function Engraving() {
  return (
    <svg className="engraving" viewBox="0 0 220 116" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth=".8" transform="translate(184 -14)">
        {Array.from({ length: 37 }, (_, i) => (
          <ellipse key={i} cx="32" cy="0" rx="104" ry="45" transform={`rotate(${(360 * i) / 37})`} />
        ))}
      </g>
    </svg>
  )
}

export function Slips() {
  return (
    <svg
      aria-hidden="true"
      width="52"
      height="48"
      viewBox="0 0 52 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    >
      <g transform="rotate(-12 20 23)">
        <path d="M6 6h26v34l-4-3-5 3-4-3-4 3-5-3-4 3z" fill="#155541" />
        <path d="M11 13H25M11 18H18" stroke="#bbefd7" />
      </g>
      <g transform="rotate(10 31 24)">
        <path d="M19 7h27v34l-5-3-4 3-5-3-4 3-5-3-4 3z" fill="#fffefa" />
        <path d="M24 14h9m-9 6h16m-16 5h16m-16 5h12" />
      </g>
    </svg>
  )
}
