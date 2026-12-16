SET SERVEROUTPUT ON;

-- ================================================================================
-- SCRIPT PL/SQL: PACKAGE SIGMA-AQUA (CON CONSTRUCTORES PUBLICOS Y PRIVADOS)
-- Esquema objetivo : DataModeler.sql (SIGMA-Aqua)
-- Asignatura       : BDY1103 - Taller de Base de Datos (Duoc UC)
-- Motor BD         : Oracle Database 21c
-- --------------------------------------------------------------------------------
-- Descripcion      : Encapsula la logica de negocio de auditoria de biomasa y
--                    normativa sanitaria (RN-001 y RN-002) en un solo objeto,
--                    reutilizable desde otros programas PL/SQL y sentencias SQL.
--                    Incluye el reporte de crecimiento por lote, que usa tipos
--                    compuestos publicos (RECORD r_resumen_lote y VARRAY
--                    t_pesos_muestreo). Prueba: 04_Pruebas_Triggers/prueba_record_varray.sql
-- Version corregida: ver Correcciones_SIGMA-Aqua.txt
-- ================================================================================

-- ================================================================================
-- 1. ESPECIFICACION DEL PACKAGE (PARTE PUBLICA)
--    Todo lo declarado aqui es visible y usable desde fuera del package.
-- ================================================================================
CREATE OR REPLACE PACKAGE PKG_SIGMA_AQUA AS

    -- ----------------------------------------------------------------------------
    -- CONSTANTES PUBLICAS: valores de dominio reutilizables por la aplicacion
    -- ----------------------------------------------------------------------------
    gc_peso_defecto_gr CONSTANT NUMBER       := 1500;      -- peso promedio por defecto (gramos)
    gc_estado_activo   CONSTANT VARCHAR2(10) := 'ACTIVO';  -- estado vigente de centro/lote

    -- ----------------------------------------------------------------------------
    -- EXCEPCIONES PUBLICAS: reglas de negocio enlazadas a codigos Oracle.
    -- sp_auditar_centro las PROPAGA, por lo que otros programas pueden capturarlas.
    -- ----------------------------------------------------------------------------
    e_exceso_biomasa   EXCEPTION;
    PRAGMA EXCEPTION_INIT(e_exceso_biomasa, -20001);       -- RN-001: supera capacidad

    e_zona_restringida EXCEPTION;
    PRAGMA EXCEPTION_INIT(e_zona_restringida, -20002);     -- RN-002: zona en cuarentena

    e_lote_inexistente EXCEPTION;
    PRAGMA EXCEPTION_INIT(e_lote_inexistente, -20003);     -- el lote consultado no existe

    -- ----------------------------------------------------------------------------
    -- TIPOS COMPUESTOS PUBLICOS (RECORD y VARRAY)
    -- Son publicos para que otros programas PL/SQL puedan recibir y recorrer el
    -- resumen de un lote sin repetir las consultas.
    -- ----------------------------------------------------------------------------
    gc_max_muestreos CONSTANT PLS_INTEGER := 5;            -- largo maximo del VARRAY

    -- VARRAY: coleccion acotada con los pesos promedio (g) de los ultimos
    -- muestreos de un lote, en orden cronologico (del mas antiguo al mas reciente).
    -- Se usa VARRAY porque el tamano maximo es fijo y conocido (5) y el orden importa.
    TYPE t_pesos_muestreo IS VARRAY(5) OF NUMBER(10, 2);

    -- RECORD: estructura heterogenea que agrupa en una sola variable todos los
    -- indicadores productivos de un lote, incluido el VARRAY de pesos.
    TYPE r_resumen_lote IS RECORD (
        id_lote          LOTE.ID_LOTE%TYPE,
        nombre_especie   ESPECIE.NOMBRE_COMUN_ESPECIE%TYPE,
        peces_iniciales  LOTE.CANTIDAD_INICIAL_LOTE%TYPE,
        peces_actuales   LOTE.CANTIDAD_ACTUAL_LOTE%TYPE,
        biomasa_kg       NUMBER(12, 2),
        mortalidad       NUMBER,
        pct_mortalidad   NUMBER(6, 2),
        pesos            t_pesos_muestreo,
        crecimiento_pct  NUMBER(8, 2)       -- variacion % entre el primer y ultimo peso
    );

    -- ----------------------------------------------------------------------------
    -- FUNCIONES PUBLICAS (usables directamente en sentencias SQL)
    -- ----------------------------------------------------------------------------
    -- CON parametro: calcula la biomasa (kg) de un lote dado
    FUNCTION fn_biomasa_lote(p_id_lote NUMBER) RETURN NUMBER;

    -- CON parametro: calcula la densidad (kg/m3) de un centro de cultivo
    FUNCTION fn_densidad_centro(p_id_centro NUMBER) RETURN NUMBER;

    -- SIN parametro: cantidad de centros de cultivo en estado ACTIVO
    FUNCTION fn_total_centros_activos RETURN NUMBER;

    -- CON parametro: biomasa total (kg) de todos los lotes de una empresa
    FUNCTION fn_biomasa_total_empresa(p_id_empresa NUMBER) RETURN NUMBER;

    -- CON parametro: % de crecimiento del lote entre sus ultimos muestreos.
    -- Envuelve fn_resumen_lote para poder usar el dato en una sentencia SQL.
    FUNCTION fn_crecimiento_lote(p_id_lote NUMBER) RETURN NUMBER;

    -- CON parametro: resumen completo de un lote en un RECORD (con VARRAY).
    -- Solo usable desde PL/SQL: un RECORD no puede devolverse a una sentencia SQL.
    -- Lanza e_lote_inexistente si el lote no existe.
    FUNCTION fn_resumen_lote(p_id_lote NUMBER) RETURN r_resumen_lote;

    -- ----------------------------------------------------------------------------
    -- PROCEDIMIENTOS PUBLICOS (invocables desde otros programas PL/SQL)
    -- ----------------------------------------------------------------------------
    -- CON parametro: audita un centro de cultivo especifico.
    -- Si el centro no cumple, informa por pantalla y LANZA la excepcion
    -- (e_exceso_biomasa / e_zona_restringida) para que el llamador decida.
    PROCEDURE sp_auditar_centro(p_id_centro NUMBER);

    -- SIN parametro: audita todos los centros de cultivo activos (informacion masiva)
    PROCEDURE sp_auditar_todos;

    -- CON parametro: reporte de crecimiento y mortalidad de los lotes de un centro.
    -- Recorre los lotes (cursor con parametro) y, por cada uno, el VARRAY de pesos
    -- (loop anidado), marcando los lotes que requieren atencion.
    PROCEDURE sp_reporte_crecimiento(p_id_centro NUMBER);

END PKG_SIGMA_AQUA;
/

-- ================================================================================
-- 2. CUERPO DEL PACKAGE (PARTE PRIVADA + IMPLEMENTACION)
--    Todo lo declarado aqui y NO expuesto en la especificacion es PRIVADO.
--    IMPORTANTE: las funciones privadas solo se pueden llamar desde codigo
--    PL/SQL, NUNCA dentro de una sentencia SQL (error PLS-00231).
-- ================================================================================
CREATE OR REPLACE PACKAGE BODY PKG_SIGMA_AQUA AS

    -- ============================================================================
    -- SECCION PRIVADA: funciones/procedimientos auxiliares NO visibles desde fuera
    -- ============================================================================

    -------------------------------------------------------------------------------
    -- (PRIVADA) Obtiene el ultimo peso promedio (g) muestreado de un lote,
    -- ignorando muestreos sin peso registrado.
    -- Si el lote no tiene muestreos con peso, retorna el peso por defecto.
    -------------------------------------------------------------------------------
    FUNCTION f_peso_promedio(p_id_lote NUMBER) RETURN NUMBER IS
        v_peso NUMBER;
    BEGIN
        SELECT m.PESO_PROMEDIO_MUES
          INTO v_peso
          FROM MUESTREO m
         WHERE m.ID_LOTE = p_id_lote
           AND m.PESO_PROMEDIO_MUES IS NOT NULL
         ORDER BY m.FECHA_MUES DESC
         FETCH FIRST 1 ROW ONLY;
        RETURN v_peso;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RETURN gc_peso_defecto_gr;
    END f_peso_promedio;

    -------------------------------------------------------------------------------
    -- (PRIVADA) Mortalidad acumulada (numero de peces) de un lote.
    -------------------------------------------------------------------------------
    FUNCTION f_mortalidad_acum(p_id_lote NUMBER) RETURN NUMBER IS
        v_mort NUMBER;
    BEGIN
        SELECT NVL(SUM(mort.CANTIDAD_MORT), 0)
          INTO v_mort
          FROM MORTALIDAD mort
         WHERE mort.ID_LOTE = p_id_lote;
        RETURN v_mort;
    END f_mortalidad_acum;

    -------------------------------------------------------------------------------
    -- (PRIVADA) Capacidad maxima (kg) de un centro segun volumen y densidad.
    -------------------------------------------------------------------------------
    FUNCTION f_capacidad_max(p_volumen NUMBER, p_densidad NUMBER) RETURN NUMBER IS
    BEGIN
        RETURN p_volumen * p_densidad;
    END f_capacidad_max;

    -------------------------------------------------------------------------------
    -- (PRIVADA) Emisor de mensajes por pantalla (centraliza DBMS_OUTPUT).
    -------------------------------------------------------------------------------
    PROCEDURE p_log(p_mensaje VARCHAR2) IS
    BEGIN
        DBMS_OUTPUT.PUT_LINE(p_mensaje);
    END p_log;

    -------------------------------------------------------------------------------
    -- (PRIVADA) Obtiene el estado de la zona sanitaria asociada a un centro.
    -------------------------------------------------------------------------------
    FUNCTION f_estado_zona(p_id_centro NUMBER) RETURN VARCHAR2 IS
        v_estado VARCHAR2(30);
    BEGIN
        SELECT UPPER(NVL(z.ESTADO_ZONA, 'OPERATIVA'))
          INTO v_estado
          FROM CENTRO_CULTIVO c
          JOIN ZONA_SANITARIA z ON c.ID_ZONA = z.ID_ZONA
         WHERE c.ID_CENTRO = p_id_centro;
        RETURN v_estado;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RETURN 'OPERATIVA';
    END f_estado_zona;

    -- ============================================================================
    -- SECCION PUBLICA: implementacion de lo declarado en la especificacion
    -- ============================================================================

    -------------------------------------------------------------------------------
    -- (PUBLICA) Biomasa en kg de un lote = (peces actuales * peso promedio g) / 1000
    -- Si la cantidad actual es NULL se considera 0 (evita que un NULL "contamine"
    -- la suma del centro y la auditoria diga que cumple sin haber calculado).
    -------------------------------------------------------------------------------
    FUNCTION fn_biomasa_lote(p_id_lote NUMBER) RETURN NUMBER IS
        v_cantidad NUMBER;
    BEGIN
        SELECT NVL(l.CANTIDAD_ACTUAL_LOTE, 0)
          INTO v_cantidad
          FROM LOTE l
         WHERE l.ID_LOTE = p_id_lote;

        RETURN (v_cantidad * f_peso_promedio(p_id_lote)) / 1000;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RETURN NULL;
    END fn_biomasa_lote;

    -------------------------------------------------------------------------------
    -- (PUBLICA) Densidad en kg/m3 de un centro = biomasa total / volumen
    -- La biomasa se acumula en PL/SQL (no dentro del SELECT) porque usa la
    -- funcion privada f_peso_promedio a traves de fn_biomasa_lote.
    -------------------------------------------------------------------------------
    FUNCTION fn_densidad_centro(p_id_centro NUMBER) RETURN NUMBER IS
        v_volumen NUMBER;
        v_biomasa NUMBER := 0;
    BEGIN
        SELECT c.VOLUMEN_CENTRO_M3
          INTO v_volumen
          FROM CENTRO_CULTIVO c
         WHERE c.ID_CENTRO = p_id_centro;

        IF v_volumen = 0 THEN
            RETURN NULL; -- evita division por cero
        END IF;

        FOR r IN (SELECT l.ID_LOTE
                    FROM LOTE l
                   WHERE l.ID_CENTRO = p_id_centro
                     AND UPPER(NVL(l.ESTADO_LOTE, 'ACTIVO')) = gc_estado_activo) LOOP
            v_biomasa := v_biomasa + NVL(fn_biomasa_lote(r.ID_LOTE), 0);
        END LOOP;

        RETURN v_biomasa / v_volumen;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RETURN NULL;
    END fn_densidad_centro;

    -------------------------------------------------------------------------------
    -- (PUBLICA, sin parametro) Total de centros activos
    -------------------------------------------------------------------------------
    FUNCTION fn_total_centros_activos RETURN NUMBER IS
        v_total NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_total
          FROM CENTRO_CULTIVO
         WHERE UPPER(NVL(ESTADO_CENTRO, 'ACTIVO')) = gc_estado_activo;
        RETURN v_total;
    END fn_total_centros_activos;

    -------------------------------------------------------------------------------
    -- (PUBLICA) Biomasa total (kg) de todos los lotes activos de una empresa
    -- Igual que fn_densidad_centro: se acumula en PL/SQL, no dentro del SELECT.
    -------------------------------------------------------------------------------
    FUNCTION fn_biomasa_total_empresa(p_id_empresa NUMBER) RETURN NUMBER IS
        v_total NUMBER := 0;
    BEGIN
        FOR r IN (SELECT l.ID_LOTE
                    FROM LOTE l
                    JOIN CENTRO_CULTIVO c ON l.ID_CENTRO = c.ID_CENTRO
                   WHERE c.ID_EMPRESA = p_id_empresa
                     AND UPPER(NVL(l.ESTADO_LOTE, 'ACTIVO')) = gc_estado_activo) LOOP
            v_total := v_total + NVL(fn_biomasa_lote(r.ID_LOTE), 0);
        END LOOP;
        RETURN v_total;
    END fn_biomasa_total_empresa;

    -------------------------------------------------------------------------------
    -- (PUBLICA, con parametro) Auditoria completa de un centro de cultivo
    --   1) Valida RN-002 (zona restringida)
    --   2) Acumula biomasa por lote
    --   3) Valida RN-001 (exceso de biomasa)
    -- Si hay un problema, lo informa por pantalla y lo PROPAGA (RAISE) para que
    -- el programa que lo llamo pueda reaccionar.
    -------------------------------------------------------------------------------
    PROCEDURE sp_auditar_centro(p_id_centro NUMBER) IS
        v_nombre_centro  VARCHAR2(100);
        v_volumen        NUMBER;
        v_densidad_max   NUMBER;
        v_estado_zona    VARCHAR2(30);
        v_bio_centro     NUMBER(12, 2) := 0;
        v_bio_lote       NUMBER(12, 2);
        v_densidad       NUMBER(10, 2);
        v_msg_error      VARCHAR2(500);

        CURSOR c_lotes IS
            SELECT l.ID_LOTE,
                   e.NOMBRE_COMUN_ESPECIE,
                   l.CANTIDAD_ACTUAL_LOTE
              FROM LOTE l
              JOIN ESPECIE e ON l.ID_ESPECIE = e.ID_ESPECIE
             WHERE l.ID_CENTRO = p_id_centro
               AND UPPER(NVL(l.ESTADO_LOTE, 'ACTIVO')) = gc_estado_activo
             ORDER BY l.ID_LOTE;
    BEGIN
        SELECT c.NOMBRE_CENTRO, c.VOLUMEN_CENTRO_M3, c.DENSIDAD_MAXIMA_KG_M3
          INTO v_nombre_centro, v_volumen, v_densidad_max
          FROM CENTRO_CULTIVO c
         WHERE c.ID_CENTRO = p_id_centro;

        v_estado_zona := f_estado_zona(p_id_centro);

        p_log(CHR(10) || '>>> AUDITANDO CENTRO: ' || v_nombre_centro ||
              ' | ZONA [' || v_estado_zona || ']');
        p_log('    Capacidad Permitida: ' ||
              TO_CHAR(f_capacidad_max(v_volumen, v_densidad_max), '999,999,990') || ' kg');

        -- RN-002: bloqueo sanitario por zona en cuarentena/descanso
        IF v_estado_zona IN ('CUARENTENA', 'DESCANSO SANITARIO') THEN
            v_msg_error := 'Centro ' || v_nombre_centro || ' opera en zona restringida (' || v_estado_zona || ')';
            RAISE_APPLICATION_ERROR(-20002, v_msg_error);
        END IF;

        -- Evita division por cero
        IF v_volumen = 0 THEN
            RAISE ZERO_DIVIDE;
        END IF;

        -- Acumula biomasa por cada lote del centro
        FOR r_lote IN c_lotes LOOP
            v_bio_lote   := NVL(fn_biomasa_lote(r_lote.ID_LOTE), 0);
            v_bio_centro := v_bio_centro + v_bio_lote;
            p_log('    - Lote #' || r_lote.ID_LOTE || ' (' || r_lote.NOMBRE_COMUN_ESPECIE ||
                  '): ' || TO_CHAR(NVL(r_lote.CANTIDAD_ACTUAL_LOTE, 0), '999,999') || ' peces | Biomasa: ' ||
                  TO_CHAR(v_bio_lote, '999,999.00') || ' kg | Mortalidad Acum: ' ||
                  f_mortalidad_acum(r_lote.ID_LOTE));
        END LOOP;

        v_densidad := v_bio_centro / v_volumen;

        -- RN-001: exceso de biomasa
        IF v_bio_centro > f_capacidad_max(v_volumen, v_densidad_max) THEN
            v_msg_error := 'El centro ' || v_nombre_centro || ' excedio su capacidad permitida (' ||
                           TO_CHAR(v_bio_centro, '999,999,990.00') || ' kg vs max ' ||
                           TO_CHAR(f_capacidad_max(v_volumen, v_densidad_max), '999,999,990.00') || ' kg).';
            RAISE_APPLICATION_ERROR(-20001, v_msg_error);
        END IF;

        p_log('    ------------------------------------------------------------');
        p_log('    RESULTADO : Biomasa Total = ' || TO_CHAR(v_bio_centro, '999,999,990.00') || ' kg');
        p_log('    DENSIDAD  : ' || TO_CHAR(v_densidad, '999,990.00') ||
              ' kg/m3 (Permitido maximo: ' || v_densidad_max || ' kg/m3)');
        p_log('    ESTADO    : CUMPLE NORMATIVA SANITARIA Y DE BIOMASA (OK)');

    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            p_log('    >>> ERROR: no existe el centro #' || p_id_centro);
            RAISE;
        WHEN ZERO_DIVIDE THEN
            p_log('    >>> ERROR TECNICO: Se detecto un centro con volumen 0 m3.');
            RAISE;
        WHEN e_exceso_biomasa THEN
            p_log('    >>> BLOQUEO RN-001: ' || SQLERRM);
            RAISE;
        WHEN e_zona_restringida THEN
            p_log('    >>> BLOQUEO RN-002: ' || SQLERRM);
            RAISE;
        WHEN OTHERS THEN
            p_log('    >>> ERROR INESPERADO [' || SQLCODE || ']: ' || SQLERRM);
            RAISE;
    END sp_auditar_centro;

    -------------------------------------------------------------------------------
    -- (PUBLICA, sin parametro) Auditoria masiva: recorre TODOS los centros activos.
    -- Cada centro se procesa de forma aislada (un error no detiene la auditoria).
    -- Al final informa cuantos centros cumplen y cuantos tienen observaciones.
    -------------------------------------------------------------------------------
    PROCEDURE sp_auditar_todos IS
        v_ok          NUMBER := 0;
        v_observados  NUMBER := 0;

        CURSOR c_centros IS
            SELECT ID_CENTRO
              FROM CENTRO_CULTIVO
             WHERE UPPER(NVL(ESTADO_CENTRO, 'ACTIVO')) = gc_estado_activo
             ORDER BY ID_CENTRO;
    BEGIN
        p_log('=== SIGMA-AQUA: AUDITORIA MASIVA DE BIOMASA Y NORMATIVA SANITARIA ===');
        p_log('    Centros activos detectados: ' || fn_total_centros_activos);
        FOR r_centro IN c_centros LOOP
            BEGIN
                sp_auditar_centro(r_centro.ID_CENTRO);
                v_ok := v_ok + 1;
            EXCEPTION
                WHEN OTHERS THEN
                    -- el detalle ya fue informado por sp_auditar_centro
                    v_observados := v_observados + 1;
            END;
        END LOOP;
        p_log(CHR(10) || '    Centros que cumplen       : ' || v_ok);
        p_log('    Centros con observaciones : ' || v_observados);
        p_log('=== FIN DE LA AUDITORIA ===');
    END sp_auditar_todos;

    -- ============================================================================
    -- SECCION DE CRECIMIENTO: uso de tipos compuestos (RECORD y VARRAY)
    -- ============================================================================

    -------------------------------------------------------------------------------
    -- (PRIVADA) Carga en un VARRAY los pesos promedio de los ultimos
    -- gc_max_muestreos muestreos de un lote, en orden cronologico.
    -- Usa un cursor explicito CON parametro.
    -------------------------------------------------------------------------------
    FUNCTION f_cargar_pesos(p_id_lote NUMBER) RETURN t_pesos_muestreo IS
        v_pesos t_pesos_muestreo := t_pesos_muestreo();   -- VARRAY inicializado vacio

        CURSOR c_muestreos (p_lote NUMBER) IS
            SELECT PESO_PROMEDIO_MUES
              FROM (SELECT m.PESO_PROMEDIO_MUES, m.FECHA_MUES, m.ID_MUESTREO
                      FROM MUESTREO m
                     WHERE m.ID_LOTE = p_lote
                       AND m.PESO_PROMEDIO_MUES IS NOT NULL
                     ORDER BY m.FECHA_MUES DESC, m.ID_MUESTREO DESC
                     FETCH FIRST gc_max_muestreos ROWS ONLY)   -- nunca supera el limite del VARRAY
             ORDER BY FECHA_MUES, ID_MUESTREO;                 -- del mas antiguo al mas reciente
    BEGIN
        FOR r IN c_muestreos(p_id_lote) LOOP
            v_pesos.EXTEND;                                    -- agrega una posicion al VARRAY
            v_pesos(v_pesos.COUNT) := r.PESO_PROMEDIO_MUES;
        END LOOP;
        RETURN v_pesos;
    END f_cargar_pesos;

    -------------------------------------------------------------------------------
    -- (PUBLICA) Arma el RECORD r_resumen_lote con todos los indicadores del lote.
    -- Excepcion predefinida NO_DATA_FOUND -> se traduce a la excepcion de
    -- usuario e_lote_inexistente (-20003) para que el llamador la capture por nombre.
    -------------------------------------------------------------------------------
    FUNCTION fn_resumen_lote(p_id_lote NUMBER) RETURN r_resumen_lote IS
        v_res r_resumen_lote;
    BEGIN
        SELECT l.ID_LOTE, e.NOMBRE_COMUN_ESPECIE,
               l.CANTIDAD_INICIAL_LOTE, NVL(l.CANTIDAD_ACTUAL_LOTE, 0)
          INTO v_res.id_lote, v_res.nombre_especie,
               v_res.peces_iniciales, v_res.peces_actuales
          FROM LOTE l
          JOIN ESPECIE e ON l.ID_ESPECIE = e.ID_ESPECIE
         WHERE l.ID_LOTE = p_id_lote;

        v_res.biomasa_kg := fn_biomasa_lote(p_id_lote);
        v_res.mortalidad := f_mortalidad_acum(p_id_lote);

        IF v_res.peces_iniciales > 0 THEN
            v_res.pct_mortalidad := v_res.mortalidad / v_res.peces_iniciales * 100;
        END IF;

        v_res.pesos := f_cargar_pesos(p_id_lote);

        -- El crecimiento solo se calcula si hay al menos dos muestreos
        IF v_res.pesos.COUNT >= 2 AND v_res.pesos(1) > 0 THEN
            v_res.crecimiento_pct :=
                (v_res.pesos(v_res.pesos.LAST) - v_res.pesos(1)) / v_res.pesos(1) * 100;
        END IF;

        RETURN v_res;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20003, 'No existe el lote #' || p_id_lote);
    END fn_resumen_lote;

    -------------------------------------------------------------------------------
    -- (PUBLICA) % de crecimiento de un lote. Devuelve un NUMBER para poder usarse
    -- en SQL (el RECORD completo no puede salir a una sentencia SQL).
    -------------------------------------------------------------------------------
    FUNCTION fn_crecimiento_lote(p_id_lote NUMBER) RETURN NUMBER IS
    BEGIN
        RETURN fn_resumen_lote(p_id_lote).crecimiento_pct;
    EXCEPTION
        WHEN e_lote_inexistente THEN
            RETURN NULL;
    END fn_crecimiento_lote;

    -------------------------------------------------------------------------------
    -- (PUBLICA, con parametro) Reporte de crecimiento y mortalidad de un centro.
    --   Loop externo : cursor con parametro sobre los lotes activos del centro.
    --   Loop interno : recorre el VARRAY de pesos de cada lote.
    -- Marca como "REQUIERE ATENCION" los lotes con mortalidad sobre el umbral o
    -- con crecimiento negativo (perdida de peso entre muestreos).
    -------------------------------------------------------------------------------
    PROCEDURE sp_reporte_crecimiento(p_id_centro NUMBER) IS
        c_umbral_mortalidad CONSTANT NUMBER := 5;          -- % de mortalidad tolerado

        v_nombre_centro CENTRO_CULTIVO.NOMBRE_CENTRO%TYPE;
        v_res           r_resumen_lote;                    -- variable de tipo RECORD
        v_linea         VARCHAR2(400);
        v_lotes         PLS_INTEGER := 0;
        v_atencion      PLS_INTEGER := 0;

        CURSOR c_lotes_centro (p_centro NUMBER) IS
            SELECT l.ID_LOTE
              FROM LOTE l
             WHERE l.ID_CENTRO = p_centro
               AND UPPER(NVL(l.ESTADO_LOTE, 'ACTIVO')) = gc_estado_activo
             ORDER BY l.ID_LOTE;
    BEGIN
        SELECT c.NOMBRE_CENTRO
          INTO v_nombre_centro
          FROM CENTRO_CULTIVO c
         WHERE c.ID_CENTRO = p_id_centro;

        p_log(CHR(10) || '=== REPORTE DE CRECIMIENTO: ' || v_nombre_centro || ' ===');

        FOR r_lote IN c_lotes_centro(p_id_centro) LOOP
            v_res   := fn_resumen_lote(r_lote.ID_LOTE);
            v_lotes := v_lotes + 1;

            p_log('    Lote #' || v_res.id_lote || ' (' || v_res.nombre_especie || ')' ||
                  ' | Peces: ' || TO_CHAR(v_res.peces_actuales, 'FM999,999,990') ||
                  ' | Biomasa: ' || TO_CHAR(NVL(v_res.biomasa_kg, 0), 'FM999,999,990.00') || ' kg' ||
                  ' | Mortalidad: ' || v_res.mortalidad ||
                  ' (' || TO_CHAR(NVL(v_res.pct_mortalidad, 0), 'FM990.00') || '%)');

            -- Loop anidado: recorre el VARRAY de pesos del lote actual
            IF v_res.pesos.COUNT = 0 THEN
                p_log('      Sin muestreos de peso registrados.');
            ELSE
                v_linea := '      Pesos (g):';
                FOR i IN 1 .. v_res.pesos.COUNT LOOP
                    v_linea := v_linea || ' ' || TO_CHAR(v_res.pesos(i), 'FM999,990.00');
                    IF i < v_res.pesos.COUNT THEN
                        v_linea := v_linea || ' ->';
                    END IF;
                END LOOP;
                p_log(v_linea);
            END IF;

            IF v_res.crecimiento_pct IS NOT NULL THEN
                p_log('      Crecimiento: ' || TO_CHAR(v_res.crecimiento_pct, 'FM9990.00') || '%');
            END IF;

            IF NVL(v_res.pct_mortalidad, 0) > c_umbral_mortalidad
               OR NVL(v_res.crecimiento_pct, 0) < 0 THEN
                v_atencion := v_atencion + 1;
                p_log('      >>> REQUIERE ATENCION: ' ||
                      RTRIM(CASE WHEN NVL(v_res.pct_mortalidad, 0) > c_umbral_mortalidad
                                 THEN 'mortalidad sobre ' || c_umbral_mortalidad || '%; ' END ||
                            CASE WHEN NVL(v_res.crecimiento_pct, 0) < 0
                                 THEN 'perdida de peso entre muestreos' END, '; '));
            END IF;
        END LOOP;

        IF v_lotes = 0 THEN
            p_log('    El centro no tiene lotes activos.');
        END IF;

        p_log('    ------------------------------------------------------------');
        p_log('    Lotes revisados: ' || v_lotes || ' | Requieren atencion: ' || v_atencion);

    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            p_log('    >>> ERROR: no existe el centro #' || p_id_centro);
            RAISE;
        WHEN OTHERS THEN
            p_log('    >>> ERROR INESPERADO [' || SQLCODE || ']: ' || SQLERRM);
            RAISE;
    END sp_reporte_crecimiento;

END PKG_SIGMA_AQUA;
/

-- ================================================================================
-- 3. EJEMPLOS DE USO (descomentar para probar)
-- ================================================================================
-- a) Ejecutar auditoria masiva (procedimiento sin parametros):
--    BEGIN PKG_SIGMA_AQUA.sp_auditar_todos; END;
--    /
--
-- b) Auditar un centro especifico capturando las excepciones publicas
--    (procedimiento con parametro usado desde otro programa PL/SQL):
--    BEGIN
--        PKG_SIGMA_AQUA.sp_auditar_centro(1);
--    EXCEPTION
--        WHEN PKG_SIGMA_AQUA.e_exceso_biomasa THEN
--            DBMS_OUTPUT.PUT_LINE('Accion: programar cosecha o traslado de peces.');
--        WHEN PKG_SIGMA_AQUA.e_zona_restringida THEN
--            DBMS_OUTPUT.PUT_LINE('Accion: suspender operaciones del centro.');
--    END;
--    /
--
-- c) Usar funciones publicas directamente en SQL:
--    SELECT l.ID_LOTE,
--           PKG_SIGMA_AQUA.fn_biomasa_lote(l.ID_LOTE) AS BIOMASA_KG
--      FROM LOTE l;
--
--    SELECT PKG_SIGMA_AQUA.fn_total_centros_activos AS CENTROS_ACTIVOS FROM DUAL;
--
--    SELECT PKG_SIGMA_AQUA.fn_densidad_centro(c.ID_CENTRO) AS DENSIDAD_KG_M3,
--           c.NOMBRE_CENTRO
--      FROM CENTRO_CULTIVO c;
--
--    SELECT l.ID_LOTE,
--           PKG_SIGMA_AQUA.fn_crecimiento_lote(l.ID_LOTE) AS CRECIMIENTO_PCT
--      FROM LOTE l;
--
-- d) Reporte de crecimiento de un centro (RECORD + VARRAY + loops anidados):
--    BEGIN PKG_SIGMA_AQUA.sp_reporte_crecimiento(1); END;
--    /
--
-- e) Usar el RECORD publico desde otro programa PL/SQL:
--    DECLARE
--        v_res PKG_SIGMA_AQUA.r_resumen_lote;
--    BEGIN
--        v_res := PKG_SIGMA_AQUA.fn_resumen_lote(1);
--        FOR i IN 1 .. v_res.pesos.COUNT LOOP
--            DBMS_OUTPUT.PUT_LINE('Muestreo ' || i || ': ' || v_res.pesos(i) || ' g');
--        END LOOP;
--    EXCEPTION
--        WHEN PKG_SIGMA_AQUA.e_lote_inexistente THEN
--            DBMS_OUTPUT.PUT_LINE(SQLERRM);
--    END;
--    /
-- ================================================================================
