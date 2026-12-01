// The Lead Line Lens mark: an L-shaped service line. The part you can see in a basement is solid;
// the part under the sidewalk is hatched, because nobody has seen it. Source files live in public/brand/.
const SYMBOL = 'M100 32 L100 136 L44 136 L44 32 Z M45 160.4 L45.5 162.8 L46 165.3 L46.6 167.7 L46.8 168.2 L67 148 L50 148 L44.2 153.8 L44.4 155.4 L44.7 157.9 Z M53 183.8 L54.2 186 L55.5 188.1 L56.4 189.6 L98 148 L81 148 L50.4 178.6 L50.8 179.4 L51.8 181.6 Z M66.3 201.7 L68 203.5 L69.9 205.1 L71 206 L111.1 165.9 L110.6 165.6 L110 165.3 L109.4 165 L108.9 164.6 L108.4 164.3 L107.8 163.9 L107.3 163.5 L106.8 163 L106.3 162.6 L105.9 162.1 L105.4 161.7 L105 161.2 L104.5 160.7 L104.1 160.2 L103.7 159.6 L103.4 159.1 L103 158.6 L102.7 158 L102.4 157.6 L62.4 197.6 L62.9 198.1 L64.5 200 Z M84.2 215 L86.4 216.2 L88.6 217.2 L90.1 217.9 L140 168 L123 168 L79 212 L79.9 212.5 L82 213.8 Z M107.6 223 L110.1 223.3 L112.6 223.6 L115 223.8 L115.2 223.8 L171 168 L154 168 L100.5 221.5 L102.7 222 L105.2 222.5 Z M185 168 L129 224 L146 224 L202 168 Z M212 172 L160 224 L177 224 L212 189 Z M212 203 L191 224 L208 224 L212 220 Z'

interface SymbolProps {
  size?: number
  color?: string
  className?: string
  title?: string
}

export function LogoSymbol({ size = 28, color = 'currentColor', className, title }: SymbolProps) {
  return (
    <svg
      className={className}
      viewBox="40 28 176 200"
      width={(size * 176) / 200}
      height={size}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path fill={color} d={SYMBOL} />
    </svg>
  )
}

export default function Logo() {
  return (
    <span className="brand">
      <LogoSymbol className="brand-mark" size={30} color="var(--markout)" />
      <span className="brand-word">Lead Line Lens</span>
    </span>
  )
}
