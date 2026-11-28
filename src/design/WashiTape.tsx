export function WashiTape({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none block h-7 w-28 bg-pink/80 [background-image:repeating-linear-gradient(110deg,transparent_0_10px,rgb(255_255_255/0.45)_10px_13px)] [clip-path:polygon(0_0,100%_0,96%_25%,100%_50%,96%_75%,100%_100%,0_100%,4%_75%,0_50%,4%_25%)] ${className}`}
    />
  )
}
