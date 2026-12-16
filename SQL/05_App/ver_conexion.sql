-- Demo: muestra las conexiones abiertas en Oracle por el backend de la app.
-- Uso (desde la raiz del proyecto):  sqlplus -S / as sysdba "@SQL/05_App/ver_conexion.sql"
SET LINESIZE 100
SET PAGESIZE 50
ALTER SESSION SET CONTAINER = XEPDB1;
COLUMN USERNAME FORMAT A12
COLUMN PROGRAM FORMAT A30
SELECT USERNAME, PROGRAM, STATUS, TO_CHAR(LOGON_TIME, 'HH24:MI:SS') AS DESDE
  FROM V$SESSION
 WHERE USERNAME = 'SIGMA_APP';
EXIT
