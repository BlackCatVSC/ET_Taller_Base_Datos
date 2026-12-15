SET SERVEROUTPUT ON;
SET DEFINE OFF;

-- ================================================================================
-- PRUEBA DEL TRIGGER trg_ventana_mantenimiento (version con hora real de Chile)
-- --------------------------------------------------------------------------------
-- Objetivo : verificar que el trigger a nivel de sentencia bloquea INSERT, UPDATE
--            y DELETE sobre HISTORIAL_MEDICIONES durante la ventana 04:00 - 05:59 (hora de Chile).
--
-- Importante: como el trigger lee la hora real de Chile, el bloqueo SOLO se observa si ejecutas
--             este script entre las 04:00 y las 05:59 (hora de Chile). Fuera de esa hora las tres
--             operaciones PASAN (lo cual tambien demuestra que el trigger esta
--             activo y no bloquea indebidamente).
--
--             Para probar el bloqueo a CUALQUIER hora, usa el archivo:
--             harness_determinista_trg_ventana.sql
-- ================================================================================

-- 0) Verificar que el trigger existe y esta habilitado
SELECT trigger_name,
       status,
       triggering_event,
       action_type
  FROM user_triggers
 WHERE trigger_name = 'TRG_VENTANA_MANTENIMIENTO';

-- 1) Bloque de prueba: intenta las tres operaciones y reporta el resultado
DECLARE
    v_hora       NUMBER := TO_NUMBER(TO_CHAR(SYSTIMESTAMP AT TIME ZONE 'America/Santiago', 'HH24'));
    v_en_ventana BOOLEAN := (v_hora BETWEEN 4 AND 5);
    v_med        NUMBER;

    e_mantenimiento EXCEPTION;
    PRAGMA EXCEPTION_INIT(e_mantenimiento, -20010);
BEGIN
    DBMS_OUTPUT.PUT_LINE('=====================================================');
    DBMS_OUTPUT.PUT_LINE('PRUEBA TRG_VENTANA_MANTENIMIENTO');
    DBMS_OUTPUT.PUT_LINE('Fecha/Hora actual: ' || TO_CHAR(SYSDATE, 'DD/MM/YYYY HH24:MI:SS'));
    DBMS_OUTPUT.PUT_LINE('Hora (HH24)       : ' || v_hora);
    DBMS_OUTPUT.PUT_LINE('En ventana 04-05? : ' || CASE WHEN v_en_ventana THEN 'SI' ELSE 'NO' END);
    DBMS_OUTPUT.PUT_LINE('=====================================================');

    -- A) INSERT (usa la secuencia; se deshace con ROLLBACK al final)
    BEGIN
        SELECT seq_medicion.NEXTVAL INTO v_med FROM DUAL;
        INSERT INTO HISTORIAL_MEDICIONES
            (ID_MEDICION, ID_SENSOR, VALOR, FECHA_HORA, ESTADO_MEDICION)
        VALUES (v_med, 1, 7.0, SYSDATE, 'NORMAL');
        DBMS_OUTPUT.PUT_LINE('[INSERT] PASO -> operacion permitida (fuera de ventana)');
    EXCEPTION
        WHEN e_mantenimiento THEN
            DBMS_OUTPUT.PUT_LINE('[INSERT] BLOQUEADO ORA-20010 -> ' || SQLERRM);
        WHEN OTHERS THEN
            DBMS_OUTPUT.PUT_LINE('[INSERT] Error inesperado -> ' || SQLCODE || ': ' || SQLERRM);
    END;

    -- B) UPDATE (condicion sin filas: aun asi dispara el trigger de sentencia)
    BEGIN
        UPDATE HISTORIAL_MEDICIONES
           SET VALOR = VALOR
         WHERE 1 = 0;   -- 0 filas afectadas, pero el BEFORE statement trigger si se dispara
        DBMS_OUTPUT.PUT_LINE('[UPDATE] PASO -> operacion permitida (fuera de ventana)');
    EXCEPTION
        WHEN e_mantenimiento THEN
            DBMS_OUTPUT.PUT_LINE('[UPDATE] BLOQUEADO ORA-20010 -> ' || SQLERRM);
        WHEN OTHERS THEN
            DBMS_OUTPUT.PUT_LINE('[UPDATE] Error inesperado -> ' || SQLCODE || ': ' || SQLERRM);
    END;

    -- C) DELETE (condicion sin filas: dispara el trigger de sentencia sin borrar)
    BEGIN
        DELETE FROM HISTORIAL_MEDICIONES
         WHERE 1 = 0;   -- 0 filas afectadas, pero el BEFORE statement trigger si se dispara
        DBMS_OUTPUT.PUT_LINE('[DELETE] PASO -> operacion permitida (fuera de ventana)');
    EXCEPTION
        WHEN e_mantenimiento THEN
            DBMS_OUTPUT.PUT_LINE('[DELETE] BLOQUEADO ORA-20010 -> ' || SQLERRM);
        WHEN OTHERS THEN
            DBMS_OUTPUT.PUT_LINE('[DELETE] Error inesperado -> ' || SQLCODE || ': ' || SQLERRM);
    END;

    DBMS_OUTPUT.PUT_LINE('=====================================================');
    IF v_en_ventana THEN
        DBMS_OUTPUT.PUT_LINE('RESULTADO ESPERADO: las 3 operaciones deben quedar BLOQUEADAS.');
    ELSE
        DBMS_OUTPUT.PUT_LINE('RESULTADO ESPERADO: las 3 operaciones deben PASAR (no es la ventana).');
        DBMS_OUTPUT.PUT_LINE('Para ver el bloqueo, ejecuta este script entre 04:00 y 05:59 (hora de Chile),');
        DBMS_OUTPUT.PUT_LINE('o usa harness_determinista_trg_ventana.sql.');
    END IF;
    DBMS_OUTPUT.PUT_LINE('=====================================================');

    ROLLBACK;  -- deshace el INSERT de prueba para no ensuciar los datos
END;
/
