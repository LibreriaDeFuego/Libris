// Un color oscuro sacado de la portada, para el fondo de su aviso en
// Inicio. Se queda con el tono que más pesa (ponderado por su saturación)
// y fija la luminosidad, así el texto crema siempre se lee. Devuelve null
// si la portada casi no tiene color, o si su servidor no deja leerla.
export async function coverTone(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  try {
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 36;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 24, 36);
    const { data } = ctx.getImageData(0, 0, 24, 36);

    const bins = Array.from({ length: 12 }, () => ({ weight: 0, x: 0, y: 0 }));
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
      const max = Math.max(r, g, b);
      const chroma = max - Math.min(r, g, b);
      if (chroma < 0.12) continue;
      const sector = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
      const angle = (sector * Math.PI) / 3;
      const bin = bins[Math.floor(sector * 2) % 12];
      bin.weight += chroma;
      bin.x += Math.cos(angle) * chroma;
      bin.y += Math.sin(angle) * chroma;
    }
    const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
    // Menos de un 2 % de color de verdad: portada en blanco y negro.
    if (best.weight < 24 * 36 * 0.02) return null;
    const hue = Math.round((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360;
    // Un amarillo oscurecido se vuelve oliva: se lleva a café.
    if (hue > 32 && hue < 75) return 'hsl(26 60% 15%)';
    return `hsl(${hue} 55% 17%)`;
  } catch {
    return null;
  }
}
