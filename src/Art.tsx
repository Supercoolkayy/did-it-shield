import receipt from './identity/chrome-receipt.webp?inline'

export function Network() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="#161612">
      <path d="M12 0l7 7-2.7 2.7L12 5.4 7.7 9.7 5 7zM12 24l-7-7 2.7-2.7 4.3 4.3 4.3-4.3L19 17zM0 12l3-3 3 3-3 3zm18 0 3-3 3 3-3 3zm-10 0 4-4 4 4-4 4z" />
    </svg>
  )
}

// Decorative only. No identifiers or payment information are encoded here.
export function Barcode() {
  return (
    <svg className="barcode" aria-hidden="true" width="64" height="24" viewBox="0 0 64 24" fill="none">
      <path
        d="M1 0v24m4-24v24m8-24v24m7-24v24m5-24v24m9-24v24m4-24v24m7-24v24m3-24v24m9-24v24m5-24v24"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M9 0v24m7-24v24m13-24v24m2-24v24m11-24v24m17-24v24" stroke="currentColor" />
      <path d="M53 0v24" stroke="currentColor" strokeWidth="4" />
    </svg>
  )
}

export function Sculpture() {
  return (
    <div className="sculpture" aria-hidden="true">
      <div className="stage">
        <div className="orbit" />
        <div className="orb pearl" />
        <img src={receipt} width="1140" height="1380" alt="" draggable="false" fetchPriority="high" />
        <div className="orb lime" />
        <div className="orb steel" />
      </div>
    </div>
  )
}
