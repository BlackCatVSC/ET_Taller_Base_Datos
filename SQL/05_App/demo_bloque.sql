-- Demo de la defensa: un bloque PL/SQL anonimo que usa el package (solo lee e imprime).
-- Uso (desde la raiz del proyecto):  sqlplus -S / as sysdba "@SQL/05_App/demo_bloque.sql"
SET FEEDBACK OFF
SET LINESIZE 150
ALTER SESSION SET CONTAINER = XEPDB1;
ALTER SESSION SET CURRENT_SCHEMA = SIGMA_APP;
-- Va despues de cambiar de contenedor: al cambiarlo se reinicia DBMS_OUTPUT.
SET SERVEROUTPUT ON SIZE UNLIMITED

DECLARE                                   -- 1) seccion de declaraciones
    v_centro NUMBER := 2;                 -- centro en zona restringida
BEGIN                                     -- 2) seccion ejecutable
    DBMS_OUTPUT.PUT_LINE('--- Reporte de crecimiento (cursor con parametro + loop sobre VARRAY) ---');
    PKG_SIGMA_AQUA.sp_reporte_crecimiento(1);

    DBMS_OUTPUT.PUT_LINE(CHR(10) || '--- Auditoria del centro ' || v_centro || ' ---');
    PKG_SIGMA_AQUA.sp_auditar_centro(v_centro);
EXCEPTION                                 -- 3) seccion de excepciones
    WHEN PKG_SIGMA_AQUA.e_zona_restringida THEN
        DBMS_OUTPUT.PUT_LINE('Excepcion de usuario capturada: zona restringida (-20002)');
    WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('Otro error: ' || SQLERRM);
END;
/
EXIT
