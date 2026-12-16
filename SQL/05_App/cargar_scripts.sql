-- ================================================================================
-- Carga los 7 scripts en el esquema conectado (SIGMA_APP).
-- Ejecutar SIEMPRE desde la raiz del proyecto (las rutas son relativas a ella):
--   sqlplus SIGMA_APP@localhost:1521/XEPDB1 "@SQL/05_App/cargar_scripts.sql"
-- ================================================================================
SET VERIFY OFF
SET SQLBLANKLINES ON
SET SERVEROUTPUT ON
SET LINESIZE 200
SET PAGESIZE 100
WHENEVER SQLERROR CONTINUE

SPOOL instalar_oracle.log

PROMPT ===== 1/7 Tablas
@SQL/01_Estructura_Tablas/DataModeler.sql
PROMPT ===== 2/7 Datos
@SQL/03_Poblado_y_Consultas/scripts_plsql_sigma_aqua.sql
PROMPT ===== 3/7 Tablas de monitoreo
@SQL/01_Estructura_Tablas/DataModeler_monitoreo.sql
PROMPT ===== 4/7 PKG_SIGMA_AQUA
@SQL/02_Triggers_y_Funciones/PKG_SIGMA_AQUA.sql
PROMPT ===== 5/7 PKG_MONITOREO_AGUA
@SQL/02_Triggers_y_Funciones/PKG_MONITOREO_AGUA.sql
PROMPT ===== 6/7 Triggers de monitoreo
@SQL/02_Triggers_y_Funciones/triggers_monitoreo.sql
PROMPT ===== 7/7 Usuarios de la app y trigger de bloqueo
@SQL/05_App/usuarios_login.sql
COMMIT;

PROMPT ===== RESULTADO: triggers
SELECT TRIGGER_NAME, TABLE_NAME, STATUS FROM USER_TRIGGERS ORDER BY TRIGGER_NAME;
PROMPT ===== RESULTADO: errores de compilacion (lo ideal es "no rows selected")
SELECT NAME, TYPE, LINE, SUBSTR(TEXT, 1, 100) AS TEXTO FROM USER_ERRORS ORDER BY NAME, LINE;

SPOOL OFF
EXIT
