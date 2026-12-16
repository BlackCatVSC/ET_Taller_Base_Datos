# SIGMA-Aqua — aplicación Full Stack

Frontend React + Vite + TypeScript, backend Node + Express, bases Oracle y MongoDB (en integración).

## Estructura

```
SQL/        scripts Oracle (tablas, packages, triggers)
backend/    API Express
  src/routes/     una ruta por módulo (hoy: auth)
  src/db/         ZONA DEL EQUIPO DE BD: usuarios.js decide mock u Oracle
  src/db/mock/    datos simulados para desarrollar sin Oracle
frontend/   React + Vite (pages/<Modulo>/, api.ts, AuthContext.tsx)
```

## Cómo correrlo (dos terminales)

```powershell
cd backend; npm install; npm run dev
```
```powershell
cd frontend; npm install; npm run dev
```
Abrir http://localhost:5173. Opcional: copiar `backend/.env.example` a `backend/.env`.

## Usuarios de prueba

| Correo | Contraseña | Rol |
|---|---|---|
| admin@sigma-aqua.cl | Admin123! | Administrador |
| operador@sigma-aqua.cl | Operador123! | Operador |

Tras 3 contraseñas incorrectas la cuenta queda BLOQUEADA. Con Oracle lo hace el trigger `trg_bloqueo_usuario`
y se desbloquea con el `UPDATE` que está al final de `SQL/05_App/usuarios_login.sql`; con datos simulados,
reiniciar el backend la libera.

## Módulos de la app

| Pantalla | Base de datos | Datos simulados en |
|---|---|---|
| Login | Oracle (`USUARIO`, trigger de bloqueo) | `backend/src/db/mock/usuarios.js` |
| Dashboard | Oracle (`PKG_SIGMA_AQUA`, `PKG_MONITOREO_AGUA`) | `db/mock/dashboard.js` |
| Centros | Oracle (`CENTRO_CULTIVO`, `LOTE`, `sp_auditar_centro`) | `db/mock/centros.js` |
| Monitoreo | Oracle (staging, historial, `sp_procesar_*`, `fn_calcular_ica`) | `db/mock/monitoreo.js` |
| Alertas | Oracle (`ALERTA`, trigger `trg_evaluar_lectura_sensor`) | `db/mock/alertas.js` |
| Bitácora | **MongoDB** (colección `bitacora`, CRUD completo) | `db/mock/bitacora.js` |

Para mostrar el trigger de la ventana de mantenimiento (04:00–05:59, hora de Chile) sin esperar esa hora, iniciar el backend con
`MOCK_HORA_FORZADA=5` (PowerShell: `$env:MOCK_HORA_FORZADA=5; npm run dev`).

## Conectar las bases reales (`USE_MOCK=false`)

Cada módulo tiene una fachada `backend/src/db/<modulo>.js` que elige entre los datos simulados (`db/mock/`)
y la implementación real: `oracle.js` (login), `oracle-centros.js`, `oracle-dashboard.js`, `oracle-monitoreo.js`,
`oracle-alertas.js` y `mongo-bitacora.js`. La conexión a Oracle está en `db/oracle/conexion.js` (pool, modo thin:
no necesita Oracle Client) y también captura lo que imprimen los procedimientos con `DBMS_OUTPUT`.

**1. Oracle.** En un esquema vacío, ejecutar en este orden:

1. `SQL/01_Estructura_Tablas/DataModeler.sql`
2. `SQL/03_Poblado_y_Consultas/scripts_plsql_sigma_aqua.sql`
3. `SQL/01_Estructura_Tablas/DataModeler_monitoreo.sql`
4. `SQL/02_Triggers_y_Funciones/PKG_SIGMA_AQUA.sql`
5. `SQL/02_Triggers_y_Funciones/PKG_MONITOREO_AGUA.sql`
6. `SQL/02_Triggers_y_Funciones/triggers_monitoreo.sql`
7. `SQL/05_App/usuarios_login.sql` (usuarios de la app y trigger de bloqueo)

**2. MongoDB Atlas.** Pegar la cadena de conexión en `MONGODB_URI` y cargar los incidentes de ejemplo:

```powershell
cd backend; npm run sembrar:bitacora
```

**3. backend/.env:** `USE_MOCK=false` y los datos de `ORACLE_*` y `MONGODB_*` (ver `backend/.env.example`).
Si falta `MONGODB_URI`, la app funciona igual y solo la bitácora avisa que no está configurada.
Si la conexión falla con `querySrv ECONNREFUSED` (Node no logra usar el DNS de Windows para la consulta SRV),
agregar `MONGODB_DNS=8.8.8.8,1.1.1.1`.
