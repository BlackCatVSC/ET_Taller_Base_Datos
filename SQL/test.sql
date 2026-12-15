--TRIGGERS
--1. TRIGGER A NIVEL DE FILA (AFTER INSERT FOR EACH ROW)
--Analiza cada lectura insertada en el historico. Si el valor sobrepasa los
--umbrales configurados para el tipo de sensor, genera automaticamente una
--alerta y sugiere una accion correctiva.

CREATE OR REPLACE TRIGGER trg_evaluar_lectura_sensor
AFTER INSERT ON HISTORIAL_MEDICIONES
FOR EACH ROW
DECLARE
    v_id_tipo   SENSOR.ID_TIPO_SENSOR%TYPE;
    v_nombre    TIPO_SENSOR.NOMBRE_TIPO_SENSOR%TYPE;
    v_unidad    TIPO_SENSOR.UNIDAD_MEDIDA%TYPE;
    v_id_centro CENTRO_CULTIVO.ID_CENTRO%TYPE;
    v_min       UMBRAL.VALOR_MIN%TYPE;
    v_max       UMBRAL.VALOR_MAX%TYPE;
    v_severidad UMBRAL.SEVERIDAD%TYPE;
BEGIN
    -- 1) Identifica tipo de sensor, unidad y centro del sensor que emitio la lectura
    SELECT s.ID_TIPO_SENSOR, ts.NOMBRE_TIPO_SENSOR, ts.UNIDAD_MEDIDA, t.ID_CENTRO
      INTO v_id_tipo, v_nombre, v_unidad, v_id_centro
      FROM SENSOR s
      JOIN TIPO_SENSOR ts ON s.ID_TIPO_SENSOR = ts.ID_TIPO_SENSOR
      JOIN TANQUE t       ON s.ID_TANQUE = t.ID_TANQUE
     WHERE s.ID_SENSOR = :NEW.ID_SENSOR;

    -- 2) Obtiene el umbral (especifico del centro si existe, si no el general)
    BEGIN
        SELECT VALOR_MIN, VALOR_MAX, SEVERIDAD
          INTO v_min, v_max, v_severidad
          FROM UMBRAL
         WHERE ID_TIPO_SENSOR = v_id_tipo
           AND (ID_CENTRO IS NULL OR ID_CENTRO = v_id_centro)
         ORDER BY CASE WHEN ID_CENTRO = v_id_centro THEN 1 ELSE 0 END DESC
         FETCH FIRST 1 ROW ONLY;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RETURN; -- sin umbral configurado: no corresponde evaluar
    END;

    -- 3) Evaluacion de fuera de rango y generacion de alerta + accion correctiva
    IF :NEW.VALOR < v_min OR :NEW.VALOR > v_max THEN
        INSERT INTO ALERTA (ID_ALERTA, ID_SENSOR, ID_MEDICION, ID_TIPO_SENSOR,
                            VALOR, VALOR_MIN, VALOR_MAX, SEVERIDAD,
                            MENSAJE, FECHA_ALERTA, ESTADO_ALERTA)
        VALUES (seq_alerta.NEXTVAL, :NEW.ID_SENSOR, :NEW.ID_MEDICION, v_id_tipo,
                :NEW.VALOR, v_min, v_max, v_severidad,
                'Valor ' || v_nombre || ' (' || :NEW.VALOR || ' ' || v_unidad ||
                ') fuera de rango [' || v_min || ' - ' || v_max || ']',
                SYSDATE, 'PENDIENTE');

        INSERT INTO ACCION_CORRECTIVA (DESCRIPCION_ACCION, ESTADO_ACCION, FECHA_ACCION, ID_ALERTA)
        VALUES ('Revisar sensor ' || v_nombre || ' del tanque y evaluar parametros del agua',
                'PENDIENTE', SYSDATE, seq_alerta.CURRVAL);
    END IF;
END trg_evaluar_lectura_sensor;
/

--Tabla para verificar los umbrales configurados para cada tipo de sensor
SELECT ts.NOMBRE_TIPO_SENSOR AS "Tipo de sensor",
       ts.UNIDAD_MEDIDA     AS "Unidad",
       u.VALOR_MIN,
       u.VALOR_MAX,
       u.SEVERIDAD
  FROM UMBRAL u
  JOIN TIPO_SENSOR ts ON u.ID_TIPO_SENSOR = ts.ID_TIPO_SENSOR
 ORDER BY u.ID_TIPO_SENSOR;

--Pruebas

INSERT INTO HISTORIAL_MEDICIONES
    (ID_MEDICION, ID_SENSOR, VALOR, FECHA_HORA, ESTADO_MEDICION)
VALUES (seq_medicion.NEXTVAL, 1, 9.0, SYSDATE, 'NORMAL');
COMMIT;

INSERT INTO HISTORIAL_MEDICIONES
    (ID_MEDICION, ID_SENSOR, VALOR, FECHA_HORA, ESTADO_MEDICION)
VALUES (seq_medicion.NEXTVAL, 2, 21, SYSDATE, 'ALTA');
COMMIT;

INSERT INTO HISTORIAL_MEDICIONES
    (ID_MEDICION, ID_SENSOR, VALOR, FECHA_HORA, ESTADO_MEDICION)
VALUES (seq_medicion.NEXTVAL, 3, 10, SYSDATE, 'ALTA');
COMMIT;

SELECT a.ID_ALERTA,
       a.ID_MEDICION,
       a.VALOR,
       a.SEVERIDAD,
       a.MENSAJE
  FROM ALERTA a
 ORDER BY a.ID_ALERTA;

 SELECT * FROM ACCION_CORRECTIVA ORDER BY ID_ACCION;

-- 1) Acciones correctivas de las alertas de prueba
DELETE FROM ACCION_CORRECTIVA
 WHERE ID_ALERTA IN (SELECT ID_ALERTA FROM ALERTA
    WHERE (ID_SENSOR = 1 AND VALOR = 9.0)
    OR (ID_SENSOR = 2 AND VALOR = 21));

-- 2) Alertas de prueba
DELETE FROM ALERTA
 WHERE (ID_SENSOR = 1 AND VALOR = 9.0)
    OR (ID_SENSOR = 2 AND VALOR = 21);

-- 3) Mediciones de prueba
DELETE FROM HISTORIAL_MEDICIONES
 WHERE (ID_SENSOR = 1 AND VALOR = 9.0)
    OR (ID_SENSOR = 2 AND VALOR = 21);
COMMIT;




-- 2. TRIGGER A NIVEL DE SENTENCIA (sin FOR EACH ROW)
--    Impide insertar/actualizar/borrar lecturas durante la ventana de
--    mantenimiento diaria (04:00 a 05:59). Se dispara UNA VEZ por sentencia,
--    independiente del numero de filas afectadas.

CREATE OR REPLACE TRIGGER trg_ventana_mantenimiento
BEFORE INSERT OR UPDATE OR DELETE ON HISTORIAL_MEDICIONES
DECLARE
    v_hora NUMBER;
BEGIN
    v_hora := TO_NUMBER(TO_CHAR(SYSDATE, 'HH24'));
    IF v_hora BETWEEN 4 AND 5 THEN
        RAISE_APPLICATION_ERROR(-20010,
            'Ventana de mantenimiento: no se permiten operaciones sobre mediciones entre 04:00 y 05:59.');
    END IF;
END trg_ventana_mantenimiento;
/

--Prueba 2

DELETE FROM HISTORIAL_MEDICIONES WHERE 1 = 0;

--Trigger TRG_VENTANA_MANTENIMIENTO compiled





--Error starting at line : 1 in command -

--DELETE FROM HISTORIAL_MEDICIONES WHERE 1 = 0

--Error at Command Line : 1 Column : 13

--Error report -

--SQL Error: ORA-20010: Ventana de mantenimiento: no se permiten operaciones sobre mediciones entre 04:00 y 05:59.

--ORA-06512: at "SIGMA_TEST.TRG_VENTANA_MANTENIMIENTO", line 6

--ORA-04088: error during execution of trigger 'SIGMA_TEST.TRG_VENTANA_MANTENIMIENTO'

--Help: https://docs.oracle.com/error-help/db/ora-