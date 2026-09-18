/**
 * Sparkline em SVG inline.
 *
 * Existe para a tela do celular não carregar o Recharts (458 KB) só para
 * desenhar quatro linhas. Série única, então sem legenda: o rótulo ao lado já
 * diz o que está plotado.
 */
export function Sparkline({
  values,
  max,
  color = "var(--chart-1)",
  /** Altura explícita, normalmente uma das variáveis de escala da tela. */
  height = "var(--g-spark)",
}: {
  values: (number | null)[];
  /** Teto fixo da escala; sem ele, usa o pico da própria janela. */
  max?: number;
  color?: string;
  height?: string;
}) {
  const points = values.filter((v): v is number => v != null);
  if (points.length < 2) {
    return <div style={{ height }} aria-hidden />;
  }

  const ceiling = Math.max(max ?? Math.max(...points), 1);
  const lastIndex = points.length - 1;

  // viewBox normalizado: o SVG estica para a largura disponível e o
  // vector-effect impede a linha de engordar junto.
  const coords = points.map((v, i) => {
    const x = (i / lastIndex) * 100;
    const y = 100 - Math.min(100, (v / ceiling) * 100);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  const line = coords.join(" ");
  const [lastX, lastY] = coords[lastIndex].split(",");

  // Sem preenchimento de área de propósito: um valor alto e estável viraria um
  // bloco aceso ocupando quase toda a caixa — desperdício de pixel aceso numa
  // tela OLED ligada o dia inteiro, e sem informação nenhuma a mais.
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ height, width: "100%", display: "block", overflow: "visible" }}
      aria-hidden
    >
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {/* Ponto na ponta: âncora de "onde estamos agora" numa tela olhada de longe. */}
      <circle
        cx={lastX}
        cy={lastY}
        r={2.5}
        fill={color}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
