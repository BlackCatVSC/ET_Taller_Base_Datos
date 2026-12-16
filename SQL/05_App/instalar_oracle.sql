-- ================================================================================
-- INSTALADOR LOCAL DE SIGMA-AQUA (SQL*Plus)
-- Crea el usuario SIGMA_APP en XEPDB1 y ejecuta los 7 scripts en orden.
-- No borra nada: si SIGMA_APP ya existe, se detiene.
-- Uso (desde la raiz del proyecto, con autenticacion de Windows, sin clave de system):
--   sqlplus / as sysdba "@SQL/05_App/instalar_oracle.sql"
-- ================================================================================
SET VERIFY OFF
SET SQLBLANKLINES ON
SET SERVEROUTPUT ON
SET LINESIZE 200
SET PAGESIZE 100

ACCEPT clave CHAR PROMPT 'Inventa una clave para SIGMA_APP (solo letras y numeros): ' HIDE

WHENEVER SQLERROR EXIT FAILURE
ALTER SESSION SET CONTAINER = XEPDB1;
CREATE USER SIGMA_APP IDENTIFIED BY "&clave" QUOTA UNLIMITED ON USERS;
GRANT CONNECT, RESOURCE, CREATE VIEW TO SIGMA_APP;
CONNECT SIGMA_APP/"&clave"@localhost:1521/XEPDB1
UNDEFINE clave
@SQL/05_App/cargar_scripts.sql
