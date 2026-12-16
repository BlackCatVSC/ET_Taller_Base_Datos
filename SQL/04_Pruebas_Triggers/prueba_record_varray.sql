SET SERVEROUTPUT ON;
SET DEFINE OFF;

-- ================================================================================
-- PRUEBA: TIPOS COMPUESTOS (RECORD y VARRAY) EN PKG_SIGMA_AQUA
-- --------------------------------------------------------------------------------
-- Requisitos : DataModeler.sql, scripts_plsql_sigma_aqua.sql (datos de prueba) y
--              PKG_SIGMA_AQUA.sql compilado.
-- Que prueba :
--   1) sp_reporte_crecimiento: cursor con parametro + loop anidado sobre el VARRAY.
--   2) fn_crecimiento_lote usada dentro de una sentencia SQL.
--   3) El RECORD publico usado desde otro bloque PL/SQL.
--   4) El VARRAY nunca guarda mas de 5 pesos aunque el lote tenga mas muestreos.
--   5) La excepcion de usuario e_lote_inexistente (-20003).
-- Los datos extra se insertan solo para la prueba y se deshacen con ROLLBACK.
-- ================================================================================

-- --------------------------------------------------------------------------------
-- 0) Datos extra de prueba
--    Lote 1: crece en 7 muestreos (el VARRAY debe quedarse con los 5 ultimos).
--    Lote 4: pierde peso y tiene mortalidad alta -> debe marcarse "REQUIERE ATENCION".
-- --------------------------------------------------------------------------------
INSERT INTO MUESTREO (FECHA_MUES, PESO_PROMEDIO_MUES, CANTIDAD_MUESTRA_MUES, ID_LOTE)
VALUES (TO_DATE('2026-06-01', 'YYYY-MM-DD'), 1100.00, 100, 1);
INSERT INTO MUESTREO (FECHA_MUES, PESO_PROMEDIO_MUES, CANTIDAD_MUESTRA_MUES, ID_LOTE)
VALUES (TO_DATE('2026-06-20', 'YYYY-MM-DD'), 1250.00, 100, 1);
INSERT INTO MUESTREO (FECHA_MUES, PESO_PROMEDIO_MUES, CANTIDAD_MUESTRA_MUES, ID_LOTE)
VALUES (TO_DATE('2026-07-05', 'YYYY-MM-DD'), 1400.00, 100, 1);
INSERT INTO MUESTREO (FECHA_MUES, PESO_PROMEDIO_MUES, CANTIDAD_MUESTRA_MUES, ID_LOTE)
VALUES (TO_DATE('2026-07-20', 'YYYY-MM-DD'), 1550.00, 100, 1);
INSERT INTO MUESTREO (FECHA_MUES, PESO_PROMEDIO_MUES, CANTIDAD_MUESTRA_MUES, ID_LOTE)
VALUES (TO_DATE('2026-08-05', 'YYYY-MM-DD'), 1700.00, 100, 1);
INSERT INTO MUESTREO (FECHA_MUES, PESO_PROMEDIO_MUES, CANTIDAD_MUESTRA_MUES, ID_LOTE)
VALUES (TO_DATE('2026-09-01', 'YYYY-MM-DD'), 2000.00, 100, 1);
-- (el lote 1 ya tenia 1850.50 el 2026-08-20 -> total 7 muestreos)

INSERT INTO MUESTREO (FECHA_MUES, PESO_PROMEDIO_MUES, CANTIDAD_MUESTRA_MUES, ID_LOTE)
VALUES (TO_DATE('2026-09-10', 'YYYY-MM-DD'), 1050.00, 50, 4);
INSERT INTO MORTALIDAD (FECHA_MORT, CANTIDAD_MORT, OBSERVACIONES_MORT, ID_LOTE, ID_CAUSA)
VALUES (TO_DATE('2026-09-10', 'YYYY-MM-DD'), 400, 'Prueba: brote en jaula', 4, 1);

-- --------------------------------------------------------------------------------
-- 1) Reporte de crecimiento (procedimiento con parametro)
--    Esperado centro 1: pesos 1400 -> 1550 -> 1700 -> 1850.5 -> 2000, crecimiento 42.86%
--    Esperado centro 4: pesos 1200 -> 1050, crecimiento -12.50%, mortalidad 8% -> ATENCION
-- --------------------------------------------------------------------------------
BEGIN
    PKG_SIGMA_AQUA.sp_reporte_crecimiento(1);
    PKG_SIGMA_AQUA.sp_reporte_crecimiento(4);
END;
/

-- --------------------------------------------------------------------------------
-- 2) Funcion publica usada en SQL
-- --------------------------------------------------------------------------------
SELECT l.ID_LOTE,
       l.ID_CENTRO,
       PKG_SIGMA_AQUA.fn_crecimiento_lote(l.ID_LOTE) AS CRECIMIENTO_PCT
  FROM LOTE l
 ORDER BY l.ID_LOTE;

-- --------------------------------------------------------------------------------
-- 3) y 4) RECORD publico desde otro programa + limite del VARRAY
-- --------------------------------------------------------------------------------
DECLARE
    v_res PKG_SIGMA_AQUA.r_resumen_lote;
BEGIN
    v_res := PKG_SIGMA_AQUA.fn_resumen_lote(1);
    DBMS_OUTPUT.PUT_LINE(CHR(10) || 'RECORD lote #' || v_res.id_lote || ' (' || v_res.nombre_especie || ')');
    DBMS_OUTPUT.PUT_LINE('  Pesos en el VARRAY: ' || v_res.pesos.COUNT ||
                         ' de un maximo de ' || v_res.pesos.LIMIT);
    FOR i IN 1 .. v_res.pesos.COUNT LOOP
        DBMS_OUTPUT.PUT_LINE('  [' || i || '] ' || v_res.pesos(i) || ' g');
    END LOOP;

    IF v_res.pesos.COUNT = 5 AND v_res.pesos(1) = 1400 AND v_res.pesos(5) = 2000 THEN
        DBMS_OUTPUT.PUT_LINE('PRUEBA VARRAY: OK (guarda los 5 muestreos mas recientes, en orden)');
    ELSE
        DBMS_OUTPUT.PUT_LINE('PRUEBA VARRAY: FALLO');
    END IF;
END;
/

-- --------------------------------------------------------------------------------
-- 5) Excepcion definida por el usuario: lote inexistente
-- --------------------------------------------------------------------------------
DECLARE
    v_res PKG_SIGMA_AQUA.r_resumen_lote;
BEGIN
    v_res := PKG_SIGMA_AQUA.fn_resumen_lote(99999);
    DBMS_OUTPUT.PUT_LINE('PRUEBA EXCEPCION: FALLO (no se lanzo)');
EXCEPTION
    WHEN PKG_SIGMA_AQUA.e_lote_inexistente THEN
        DBMS_OUTPUT.PUT_LINE('PRUEBA EXCEPCION: OK -> ' || SQLERRM);
END;
/

-- --------------------------------------------------------------------------------
-- 6) Deshacer los datos de prueba
-- --------------------------------------------------------------------------------
ROLLBACK;
