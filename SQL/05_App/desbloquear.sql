-- Desbloquea las cuentas de prueba despues de la demo.
-- Uso (desde la raiz del proyecto):  sqlplus -S / as sysdba "@SQL/05_App/desbloquear.sql"
SET LINESIZE 100
ALTER SESSION SET CONTAINER = XEPDB1;
UPDATE SIGMA_APP.USUARIO SET INTENTOS_FALLIDOS_USU = 0, ESTADO_USU = 'ACTIVO';
COMMIT;
EXIT
