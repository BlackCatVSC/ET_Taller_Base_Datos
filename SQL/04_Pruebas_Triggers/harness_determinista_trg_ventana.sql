SET SERVEROUTPUT ON;
SET DEFINE OFF;

-- ================================================================================
-- HARNESS DETERMINISTA (OPCIONAL) PARA PROBAR trg_ventana_mantenimiento
-- --------------------------------------------------------------------------------
-- Problema : el trigger original lee SYSDATE, por lo que solo bloquea entre las
--            04:00 y las 06:59. Con este harness puedes FORZAR la hora simulada y
--            verificar el bloqueo a CUALQUIER hora del dia.
--
-- Como funciona:
--   1) Se crea un paquete pkg_sim_hora con una variable de sesion g_hora_simulada.
--   2) El trigger pasa a consultar pkg_sim_hora.fn_hora en lugar de SYSDATE.
--   3) En tu sesion defines g_hora_simulada := 5 (dentro) o := 10 (fuera).
--
-- ADVERTENCIA: este script REEMPLAZA trg_ventana_mantenimiento. Al terminar las
--              pruebas, restaura la version original (la que usa SYSDATE) que se
--              muestra en la seccion final.
-- ================================================================================

-- --------------------------------------------------------------------------------
-- 1) Paquete auxiliar para simular la hora (variable de sesion)
-- --------------------------------------------------------------------------------
CREATE OR REPLACE PACKAGE pkg_sim_hora AS
    g_hora_simulada NUMBER;               -- NULL => usa SYSDATE real
    FUNCTION fn_hora RETURN NUMBER;
END pkg_sim_hora;
/

CREATE OR REPLACE PACKAGE BODY pkg_sim_hora AS
    FUNCTION fn_hora RETURN NUMBER IS
    BEGIN
        IF g_hora_simulada IS NOT NULL THEN
            RETURN g_hora_simulada;
        END IF;
        RETURN TO_NUMBER(TO_CHAR(SYSDATE, 'HH24'));
    END fn_hora;
END pkg_sim_hora;
/

-- --------------------------------------------------------------------------------
-- 2) Trigger que consulta la hora (real o simulada)
-- --------------------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_ventana_mantenimiento
BEFORE INSERT OR UPDATE OR DELETE ON HISTORIAL_MEDICIONES
DECLARE
    v_hora NUMBER;
BEGIN
    v_hora := pkg_sim_hora.fn_hora;
    IF v_hora BETWEEN 4 AND 6 THEN
        RAISE_APPLICATION_ERROR(-20010,
            'Ventana de mantenimiento: no se permiten operaciones sobre mediciones entre 04:00 y 06:00.');
    END IF;
END trg_ventana_mantenimiento;
/

-- --------------------------------------------------------------------------------
-- 3) PRUEBA A: simular las 05:00 (DENTRO de la ventana) -> debe BLOQUEAR
-- --------------------------------------------------------------------------------
DECLARE
    v_med  NUMBER;
    e_mant EXCEPTION;
    PRAGMA EXCEPTION_INIT(e_mant, -20010);
BEGIN
    pkg_sim_hora.g_hora_simulada := 5;
    SELECT seq_medicion.NEXTVAL INTO v_med FROM DUAL;
    INSERT INTO HISTORIAL_MEDICIONES
        (ID_MEDICION, ID_SENSOR, VALOR, FECHA_HORA, ESTADO_MEDICION)
    VALUES (v_med, 1, 7.0, SYSDATE, 'NORMAL');
    DBMS_OUTPUT.PUT_LINE('PRUEBA A (hora 05): NO BLOQUEO (inesperado)');
EXCEPTION
    WHEN e_mant THEN
        DBMS_OUTPUT.PUT_LINE('PRUEBA A (hora 05): OK, bloqueado ORA-20010 -> ' || SQLERRM);
    WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('PRUEBA A (hora 05): Error -> ' || SQLCODE || ': ' || SQLERRM);
END;
/

-- --------------------------------------------------------------------------------
-- 4) PRUEBA B: simular las 10:00 (FUERA de la ventana) -> debe PASAR
-- --------------------------------------------------------------------------------
DECLARE
    v_med  NUMBER;
    e_mant EXCEPTION;
    PRAGMA EXCEPTION_INIT(e_mant, -20010);
BEGIN
    pkg_sim_hora.g_hora_simulada := 10;
    SELECT seq_medicion.NEXTVAL INTO v_med FROM DUAL;
    INSERT INTO HISTORIAL_MEDICIONES
        (ID_MEDICION, ID_SENSOR, VALOR, FECHA_HORA, ESTADO_MEDICION)
    VALUES (v_med, 1, 7.0, SYSDATE, 'NORMAL');
    DBMS_OUTPUT.PUT_LINE('PRUEBA B (hora 10): OK, paso sin bloqueo (fuera de ventana)');
    ROLLBACK;
EXCEPTION
    WHEN e_mant THEN
        DBMS_OUTPUT.PUT_LINE('PRUEBA B (hora 10): BLOQUEO (inesperado) -> ' || SQLERRM);
    WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('PRUEBA B (hora 10): Error -> ' || SQLCODE || ': ' || SQLERRM);
        ROLLBACK;
END;
/

-- --------------------------------------------------------------------------------
-- 5) Limpiar la simulacion (dejar NULL para volver a la hora real)
-- --------------------------------------------------------------------------------
BEGIN
    pkg_sim_hora.g_hora_simulada := NULL;
    DBMS_OUTPUT.PUT_LINE('Simulacion restablecida a NULL (hora real).');
END;
/

-- ================================================================================
-- 6) RESTAURAR EL TRIGGER ORIGINAL (con SYSDATE) cuando termines de probar
--    Descomenta y ejecuta este bloque:
-- ================================================================================
-- CREATE OR REPLACE TRIGGER trg_ventana_mantenimiento
-- BEFORE INSERT OR UPDATE OR DELETE ON HISTORIAL_MEDICIONES
-- DECLARE
--     v_hora NUMBER;
-- BEGIN
--     v_hora := TO_NUMBER(TO_CHAR(SYSDATE, 'HH24'));
--     IF v_hora BETWEEN 4 AND 6 THEN
--         RAISE_APPLICATION_ERROR(-20010,
--             'Ventana de mantenimiento: no se permiten operaciones sobre mediciones entre 04:00 y 06:00.');
--     END IF;
-- END trg_ventana_mantenimiento;
-- /
-- ================================================================================
