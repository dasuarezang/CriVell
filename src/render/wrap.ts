import type { FontName, Measure } from './measure'

export function wrap(
  text: string,
  widthMm: number,
  font: FontName,
  size: number,
  measure: Measure,
): string[] {
  const fits = (s: string) => measure(s, font, size) <= widthMm
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = []
    let line = ''
    for (const word of paragraph.split(' ').filter(Boolean)) {
      const joined = line ? `${line} ${word}` : word
      if (fits(joined)) {
        line = joined
        continue
      }
      if (line) lines.push(line)
      line = ''
      for (const char of word) {
        if (line && !fits(line + char)) {
          lines.push(line)
          line = ''
        }
        line += char
      }
    }
    lines.push(line)
    return lines
  })
}
