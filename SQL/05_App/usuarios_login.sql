SET DEFINE OFF;

-- ================================================================================
-- SCRIPT: LOGIN DE LA APLICACION (USUARIO + TRIGGER DE BLOQUEO)
-- Esquema objetivo : DataModeler.sql (SIGMA-Aqua)
-- Motor BD         : Oracle Database 21c
-- --------------------------------------------------------------------------------
-- Que hace:
--   1) Agrega a USUARIO el contador de intentos fallidos y la fecha del ultimo acceso.
--   2) Crea trg_bloqueo_usuario (trigger a nivel de FILA): cuando el contador llega
--      a 3, bloquea la cuenta. La aplicacion solo suma el intento; la regla de
--      negocio vive en la base de datos y se cumple para cualquier programa.
--   3) Carga los roles y los dos usuarios de prueba de la aplicacion.
--      Las claves se guardan como hash scrypt (formato scrypt$sal$hash, en base64);
--      la aplicacion Node las verifica. Credenciales de prueba: ver README.md.
-- Ejecutar UNA vez, despues de DataModeler.sql.
-- ================================================================================

-- --------------------------------------------------------------------------------
-- 1) Columnas nuevas en USUARIO
-- --------------------------------------------------------------------------------
ALTER TABLE USUARIO ADD (
    INTENTOS_FALLIDOS_USU   NUMBER DEFAULT 0 NOT NULL,
    FECHA_ULTIMO_ACCESO_USU DATE
);

-- --------------------------------------------------------------------------------
-- 2) Trigger de bloqueo al 3er intento fallido (nivel de fila)
--    Se dispara solo cuando cambia INTENTOS_FALLIDOS_USU (UPDATE OF ...) y solo si
--    el nuevo valor alcanza el maximo (clausula WHEN).
-- --------------------------------------------------------------------------------
CREATE OR REPLACE TRIGGER trg_bloqueo_usuario
BEFORE UPDATE OF INTENTOS_FALLIDOS_USU ON USUARIO
FOR EACH ROW
WHEN (NEW.INTENTOS_FALLIDOS_USU >= 3)
BEGIN
    :NEW.ESTADO_USU := 'BLOQUEADO';
END trg_bloqueo_usuario;
/

-- --------------------------------------------------------------------------------
-- 3) Roles y usuarios de prueba
-- --------------------------------------------------------------------------------
INSERT INTO ROL (NOMBRE_ROL, DESCRIPCION_ROL)
VALUES ('Administrador', 'Acceso completo: auditorias, bitacora y procesamiento');
INSERT INTO ROL (NOMBRE_ROL, DESCRIPCION_ROL)
VALUES ('Operador', 'Procesa lecturas, atiende alertas y registra incidentes');

INSERT INTO USUARIO (EMAIL_USU, PASSWORD_HASH_USU, ESTADO_USU, ID_ROL)
SELECT 'admin@sigma-aqua.cl', 'scrypt$CAaAA7H3RnHFxgKRYhyVqA==$++Ez9BRKbept/O3nbEwlrBrhMrbX8wbjtv8ScPWOBnU=', 'ACTIVO', ID_ROL
  FROM ROL WHERE NOMBRE_ROL = 'Administrador';

INSERT INTO USUARIO (EMAIL_USU, PASSWORD_HASH_USU, ESTADO_USU, ID_ROL)
SELECT 'operador@sigma-aqua.cl', 'scrypt$pLkomGKjcXOXKZgZGuHSWA==$oezUXrOwrausXWFEUDJmKbpzdU1UVSWts+igY5j5MK0=', 'ACTIVO', ID_ROL
  FROM ROL WHERE NOMBRE_ROL = 'Operador';

COMMIT;

-- --------------------------------------------------------------------------------
-- Prueba manual del trigger (descomentar):
--   UPDATE USUARIO SET INTENTOS_FALLIDOS_USU = 3 WHERE EMAIL_USU = 'operador@sigma-aqua.cl';
--   SELECT EMAIL_USU, ESTADO_USU, INTENTOS_FALLIDOS_USU FROM USUARIO;   -- BLOQUEADO
--   ROLLBACK;
-- Desbloquear una cuenta:
--   UPDATE USUARIO SET INTENTOS_FALLIDOS_USU = 0, ESTADO_USU = 'ACTIVO'
--    WHERE EMAIL_USU = 'operador@sigma-aqua.cl';
--   COMMIT;
-- --------------------------------------------------------------------------------
