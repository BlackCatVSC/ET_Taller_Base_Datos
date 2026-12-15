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

## Usuarios de prueba (solo con `USE_MOCK=true`)

| Correo | Contraseña | Rol |
|---|---|---|
| admin@sigma-aqua.cl | Admin123! | Administrador |
| operador@sigma-aqua.cl | Operador123! | Operador |

Tras 3 contraseñas incorrectas la cuenta queda BLOQUEADA (reiniciar el backend la libera).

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

## Para el equipo de BD

Cada módulo tiene una fachada `backend/src/db/<modulo>.js` que documenta las funciones que hay que implementar
(`oracle-<modulo>.js`, o `mongo-bitacora.js` para la bitácora). La validación y el esquema de la bitácora
(tipos de incidente y sus campos) están en `backend/src/bitacora/`.


Para conectar Oracle, crear `backend/src/db/oracle.js` con la misma interfaz que
`backend/src/db/mock/usuarios.js` (está documentada en `backend/src/db/usuarios.js`) y poner `USE_MOCK=false`.
El bloqueo al 3er intento debe hacerlo un TRIGGER en Oracle; el mock lo imita en memoria.
