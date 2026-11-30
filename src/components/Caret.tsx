export function Caret({ size = 30 }: { size?: number }) {
  return <svg viewBox="0 0 90 63" width={size} height={(size * 63) / 90} aria-hidden="true"><polygon points="30,0 60,0 90,63 69,63 45,22 21,63 0,63" fill="#b21010" /></svg>;
}
