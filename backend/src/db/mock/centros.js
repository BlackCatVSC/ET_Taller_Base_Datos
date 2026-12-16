// Datos SIMULADOS de centros y lotes (sin Oracle). Misma interfaz que tendrá oracle-centros.js.
// Campos alineados con CENTRO_CULTIVO, ZONA_SANITARIA y LOTE.
const lote = (id, especie, ingreso, inicial, actual, pesoG, estado = 'ACTIVO') => ({
  id, especie, fechaIngreso: ingreso, cantidadInicial: inicial, cantidadActual: actual, pesoPromedioG: pesoG, estado,
});

const centros = [
  {
    id: 1, nombre: 'Centro Quillaipe', ubicacion: 'Seno de Reloncaví, Los Lagos', zona: 'Zona 10A', region: 'Los Lagos',
    volumenM3: 180000, densidadMaxKgM3: 20, tipoAgua: 'Mar', profundidadM: 28, inicio: '2019-03-12', estado: 'ACTIVO',
    lotes: [
      lote(11, 'Salmón del Atlántico', '2026-01-10', 250000, 241000, 2400),
      lote(12, 'Salmón del Atlántico', '2026-03-02', 220000, 214500, 1500),
      lote(13, 'Trucha arcoíris', '2026-05-18', 180000, 176200, 900),
      lote(14, 'Salmón coho', '2025-08-04', 150000, 0, 0, 'COSECHADO'),
    ],
  },
  {
    id: 2, nombre: 'Centro Calbuco', ubicacion: 'Canal Calbuco, Los Lagos', zona: 'Zona 10A', region: 'Los Lagos',
    volumenM3: 150000, densidadMaxKgM3: 18, tipoAgua: 'Mar', profundidadM: 25, inicio: '2020-06-01', estado: 'ACTIVO',
    lotes: [
      lote(21, 'Salmón del Atlántico', '2026-02-14', 230000, 221000, 2900),
      lote(22, 'Salmón del Atlántico', '2026-04-20', 200000, 193000, 1700),
      lote(23, 'Trucha arcoíris', '2026-06-01', 160000, 156000, 1100),
    ],
  },
  {
    id: 3, nombre: 'Centro Chiloé Norte', ubicacion: 'Golfo de Ancud, Chiloé', zona: 'Zona 10B', region: 'Los Lagos',
    volumenM3: 130000, densidadMaxKgM3: 17, tipoAgua: 'Mar', profundidadM: 30, inicio: '2018-09-20', estado: 'ACTIVO',
    lotes: [
      lote(31, 'Salmón del Atlántico', '2026-01-05', 300000, 281000, 3100),
      lote(32, 'Salmón del Atlántico', '2026-02-25', 280000, 262000, 2600),
      lote(33, 'Salmón del Atlántico', '2026-04-10', 250000, 239000, 1800),
      lote(34, 'Salmón coho', '2026-05-22', 220000, 213000, 1200),
      lote(35, 'Trucha arcoíris', '2026-07-15', 190000, 186500, 700),
    ],
  },
  {
    id: 4, nombre: 'Centro Aysén', ubicacion: 'Fiordo Aysén, Aysén', zona: 'Zona 11', region: 'Aysén',
    volumenM3: 140000, densidadMaxKgM3: 16, tipoAgua: 'Mar', profundidadM: 35, inicio: '2021-01-18', estado: 'ACTIVO',
    lotes: [
      lote(41, 'Salmón del Atlántico', '2026-03-12', 140000, 135000, 2100),
      lote(42, 'Salmón coho', '2026-05-30', 120000, 117000, 1000),
    ],
  },
  {
    id: 5, nombre: 'Centro Magallanes', ubicacion: 'Seno Otway, Magallanes', zona: 'Zona 12', region: 'Magallanes',
    volumenM3: 72000, densidadMaxKgM3: 18, tipoAgua: 'Mar', profundidadM: 32, inicio: '2022-04-05', estado: 'ACTIVO',
    lotes: [
      lote(51, 'Salmón del Atlántico', '2026-01-28', 230000, 224000, 3000),
      lote(52, 'Salmón del Atlántico', '2026-03-30', 210000, 203000, 2000),
      lote(53, 'Trucha arcoíris', '2026-06-12', 150000, 147000, 800),
    ],
  },
  {
    id: 6, nombre: 'Centro Puyuhuapi', ubicacion: 'Canal Puyuhuapi, Aysén', zona: 'Zona 11', region: 'Aysén',
    volumenM3: 90000, densidadMaxKgM3: 16, tipoAgua: 'Mar', profundidadM: 22, inicio: '2017-11-03', estado: 'INACTIVO',
    lotes: [],
  },
];

// Equivale a PKG_SIGMA_AQUA.fn_biomasa_lote: (peces actuales * peso g) / 1000 -> kg
const biomasaKg = (l) => (l.cantidadActual * l.pesoPromedioG) / 1000;

// Tabla MUESTREO simulada: pesos (g) de los últimos muestreos, del más antiguo al más reciente.
// En Oracle es el VARRAY t_pesos_muestreo (máx. 5). El último coincide con el peso promedio actual.
// Curva creciente: el punto de partida varía por lote para que no todos crezcan igual.
const curvaNormal = (id) => {
  const inicio = 0.72 + (id % 7) * 0.025;
  return [0, 1, 2, 3, 4].map((i) => inicio + ((1 - inicio) * i) / 4);
};
const CURVAS_PARTICULARES = {
  32: [1.02, 1.06, 1.08, 1.04, 1], // pierde peso: requiere atención
  42: [1],                         // un solo muestreo: sin crecimiento calculable
};
function pesosDe(l) {
  if (!l.pesoPromedioG) return [];
  return (CURVAS_PARTICULARES[l.id] ?? curvaNormal(l.id)).map((f) => Math.round(l.pesoPromedioG * f));
}

// Equivale a PKG_SIGMA_AQUA.fn_crecimiento_lote: variación % entre el primer y el último peso.
const crecimientoPct = (pesos) =>
  pesos.length >= 2 && pesos[0] > 0 ? Number((((pesos.at(-1) - pesos[0]) / pesos[0]) * 100).toFixed(2)) : null;

// Mismo umbral que sp_reporte_crecimiento (c_umbral_mortalidad).
const UMBRAL_MORTALIDAD = 5;

function enriquecerLote(l) {
  const mortalidad = l.cantidadInicial ? ((l.cantidadInicial - l.cantidadActual) / l.cantidadInicial) * 100 : 0;
  const pesos = pesosDe(l);
  const crecimiento = crecimientoPct(pesos);
  return {
    ...l, biomasaKg: Math.round(biomasaKg(l)), mortalidadPct: Number(mortalidad.toFixed(1)),
    pesos, crecimientoPct: crecimiento,
    requiereAtencion: l.estado === 'ACTIVO' && (mortalidad > UMBRAL_MORTALIDAD || (crecimiento ?? 0) < 0),
  };
}

// Equivale a PKG_SIGMA_AQUA.fn_densidad_centro: biomasa de lotes activos / volumen.
function densidadKgM3(c) {
  const bio = c.lotes.filter((l) => l.estado === 'ACTIVO').reduce((s, l) => s + biomasaKg(l), 0);
  return Number((bio / c.volumenM3).toFixed(1));
}

function estadoOperativo(c) {
  if (c.estado !== 'ACTIVO') return 'INACTIVO';
  const d = densidadKgM3(c);
  if (d > c.densidadMaxKgM3) return 'SOBREDENSIDAD';
  if (d > c.densidadMaxKgM3 * 0.9) return 'ADVERTENCIA';
  return 'OK';
}

function resumenCentro(c) {
  return {
    id: c.id, nombre: c.nombre, zona: c.zona, region: c.region, estado: c.estado,
    lotesActivos: c.lotes.filter((l) => l.estado === 'ACTIVO').length,
    densidadKgM3: densidadKgM3(c), densidadMaxKgM3: c.densidadMaxKgM3, estadoOperativo: estadoOperativo(c),
  };
}

export async function listarCentros() {
  return { origen: 'CENTRO_CULTIVO + PKG_SIGMA_AQUA.fn_densidad_centro', datos: centros.map(resumenCentro) };
}

export async function detalleCentro(id) {
  const c = centros.find((x) => x.id === id);
  if (!c) return null;
  return {
    origen: 'CENTRO_CULTIVO, LOTE + PKG_SIGMA_AQUA.fn_biomasa_lote / fn_densidad_centro / fn_crecimiento_lote',
    centro: {
      ...resumenCentro(c), ubicacion: c.ubicacion, volumenM3: c.volumenM3, tipoAgua: c.tipoAgua,
      profundidadM: c.profundidadM, fechaInicio: c.inicio,
      biomasaTotalKg: Math.round(c.lotes.filter((l) => l.estado === 'ACTIVO').reduce((s, l) => s + biomasaKg(l), 0)),
    },
    lotes: c.lotes.map(enriquecerLote),
  };
}

// En Oracle: ejecutar PKG_SIGMA_AQUA.sp_auditar_centro(p_id_centro) y devolver su resultado.
export async function auditarCentro(id) {
  const c = centros.find((x) => x.id === id);
  if (!c) return null;
  const r = resumenCentro(c);
  return {
    origen: 'PKG_SIGMA_AQUA.sp_auditar_centro', ejecutadoEn: new Date().toISOString(),
    centro: c.nombre, densidadKgM3: r.densidadKgM3, densidadMaxKgM3: r.densidadMaxKgM3, estadoOperativo: r.estadoOperativo,
  };
}
