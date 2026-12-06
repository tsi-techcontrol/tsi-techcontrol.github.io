/* Código QR sin librerías: modo byte, corrección de errores M, versiones 1 a 8 (hasta 154 bytes).
   qr.matriz("texto") devuelve una lista de filas; true = módulo oscuro. */
(function (raiz) {
  /* Campo de Galois GF(256) para Reed-Solomon */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  function resto(datos, n) {
    let g = [1];
    for (let i = 0; i < n; i++) {
      const s = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) { s[j] ^= g[j]; s[j + 1] ^= mul(g[j], EXP[i]); }
      g = s;
    }
    const r = datos.concat(new Array(n).fill(0));
    for (let i = 0; i < datos.length; i++) {
      const c = r[i];
      if (c) for (let j = 1; j < g.length; j++) r[i + j] ^= mul(g[j], c);
    }
    return r.slice(datos.length);
  }

  /* Nivel M: [palabras de corrección por bloque, [cantidad de bloques, palabras de datos]...] */
  const NIVEL_M = { 1: [10, [1, 16]], 2: [16, [1, 28]], 3: [26, [1, 44]], 4: [18, [2, 32]], 5: [24, [2, 43]], 6: [16, [4, 27]], 7: [18, [4, 31]], 8: [22, [2, 38], [2, 39]] };
  const ALINEACION = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42] };
  const datosDe = (v) => NIVEL_M[v].slice(1).reduce((s, [n, d]) => s + n * d, 0);

  function codificar(texto) {
    const bytes = Array.from(new TextEncoder().encode(String(texto)));
    let v = 1;
    while (v <= 8 && bytes.length > Math.floor((datosDe(v) * 8 - 12) / 8)) v++;
    if (v > 8) throw new Error('El texto es demasiado largo para el código QR.');
    const bits = [];
    const poner = (valor, largo) => { for (let i = largo - 1; i >= 0; i--) bits.push((valor >>> i) & 1); };
    poner(4, 4); poner(bytes.length, 8);
    bytes.forEach((b) => poner(b, 8));
    const total = datosDe(v) * 8;
    poner(0, Math.min(4, total - bits.length));
    while (bits.length % 8) bits.push(0);
    for (let p = 0; bits.length < total; p ^= 1) poner(p ? 0x11 : 0xEC, 8);
    const palabras = [];
    for (let i = 0; i < bits.length; i += 8) palabras.push(parseInt(bits.slice(i, i + 8).join(''), 2));

    const [ec, ...grupos] = NIVEL_M[v];
    const bloques = [];
    let pos = 0;
    for (const [cantidad, largo] of grupos) for (let k = 0; k < cantidad; k++) { const d = palabras.slice(pos, pos + largo); pos += largo; bloques.push({ d, e: resto(d, ec) }); }
    const salida = [];
    const maxD = Math.max(...bloques.map((b) => b.d.length));
    for (let i = 0; i < maxD; i++) bloques.forEach((b) => { if (i < b.d.length) salida.push(b.d[i]); });
    for (let i = 0; i < ec; i++) bloques.forEach((b) => salida.push(b.e[i]));
    return { v, salida };
  }

  const MASCARAS = [
    (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0,
    (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0
  ];

  function penalizacion(m, n) {
    let p = 0;
    const lineas = [];
    for (let i = 0; i < n; i++) { lineas.push(m[i].slice()); lineas.push(m.map((f) => f[i])); }
    for (const l of lineas) {
      let corrida = 1;
      for (let i = 1; i <= n; i++) {
        if (i < n && l[i] === l[i - 1]) corrida++; else { if (corrida >= 5) p += 3 + corrida - 5; corrida = 1; }
      }
      for (let i = 0; i + 11 <= n; i++) {
        const t = l.slice(i, i + 11).map(Number).join('');
        if (t === '10111010000' || t === '00001011101') p += 40;
      }
    }
    for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) if (m[r][c] === m[r][c + 1] && m[r][c] === m[r + 1][c] && m[r][c] === m[r + 1][c + 1]) p += 3;
    const oscuros = m.reduce((s, f) => s + f.filter(Boolean).length, 0);
    p += (Math.ceil(Math.abs(oscuros * 20 - n * n * 10) / (n * n)) - 1) * 10;
    return p;
  }

  function matriz(texto) {
    const { v, salida } = codificar(texto);
    const n = 17 + 4 * v;
    const m = Array.from({ length: n }, () => new Array(n).fill(false));
    const fijo = Array.from({ length: n }, () => new Array(n).fill(false));
    const poner = (r, c, oscuro) => { m[r][c] = oscuro; fijo[r][c] = true; };

    const buscador = (r0, c0) => {
      for (let dr = -4; dr <= 4; dr++) for (let dc = -4; dc <= 4; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const d = Math.max(Math.abs(dr), Math.abs(dc));
        poner(r, c, d !== 2 && d !== 4);
      }
    };
    buscador(3, 3); buscador(3, n - 4); buscador(n - 4, 3);
    for (let i = 8; i < n - 8; i++) { poner(6, i, i % 2 === 0); poner(i, 6, i % 2 === 0); }
    const pos = ALINEACION[v];
    pos.forEach((a, i) => pos.forEach((b, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) return;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) poner(a + dr, b + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }));

    const formato = (mascara) => {
      const d = mascara;
      let r = d;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const bits = ((d << 10) | r) ^ 0x5412;
      const b = (i) => ((bits >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) poner(i, 8, b(i));
      poner(7, 8, b(6)); poner(8, 8, b(7)); poner(8, 7, b(8));
      for (let i = 9; i < 15; i++) poner(8, 14 - i, b(i));
      for (let i = 0; i < 8; i++) poner(8, n - 1 - i, b(i));
      for (let i = 8; i < 15; i++) poner(n - 15 + i, 8, b(i));
      poner(n - 8, 8, true);
    };
    formato(0);
    if (v >= 7) {
      let r = v;
      for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const bits = (v << 12) | r;
      for (let i = 0; i < 18; i++) {
        const o = ((bits >>> i) & 1) === 1, a = n - 11 + (i % 3), b = Math.floor(i / 3);
        poner(b, a, o); poner(a, b, o);
      }
    }

    /* Datos en zigzag, de abajo hacia arriba y de derecha a izquierda */
    let k = 0;
    for (let derecha = n - 1; derecha >= 1; derecha -= 2) {
      if (derecha === 6) derecha = 5;
      for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
        const c = derecha - j, sube = ((derecha + 1) & 2) === 0, r = sube ? n - 1 - vert : vert;
        if (!fijo[r][c] && k < salida.length * 8) { m[r][c] = ((salida[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k++; }
      }
    }

    let mejor = null, mejorP = Infinity, mejorM = 0;
    for (let mk = 0; mk < 8; mk++) {
      const t = m.map((f) => f.slice());
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!fijo[r][c] && MASCARAS[mk](r, c)) t[r][c] = !t[r][c];
      const p = penalizacion(t, n);
      if (p < mejorP) { mejorP = p; mejor = t; mejorM = mk; }
    }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) m[r][c] = mejor[r][c];
    formato(mejorM);
    return m;
  }

  /* Dibujo vectorial para mostrar en pantalla */
  function svg(texto, { margen = 2, color = '#000', fondo = '#fff' } = {}) {
    const m = matriz(texto), n = m.length, t = n + margen * 2;
    let d = '';
    m.forEach((f, r) => f.forEach((o, c) => { if (o) d += `M${c + margen} ${r + margen}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges"><rect width="${t}" height="${t}" fill="${fondo}"/><path d="${d}" fill="${color}"/></svg>`;
  }

  const api = { matriz, svg };
  raiz.TSI = raiz.TSI || {};
  raiz.TSI.qr = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
