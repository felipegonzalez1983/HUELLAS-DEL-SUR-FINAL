
import { ejecutarPLSQL } from './oracle-plsql.js';

// ==========================================
// 1. RECORD
// ==========================================

export async function ejecutarRecord(id) {

    return await ejecutarPLSQL(`
        DECLARE
            TYPE tipo_mascota IS RECORD (
                id MASCOTA.MASCOTA_ID%TYPE,
                nombre MASCOTA.NOMBRE%TYPE,
                especie MASCOTA.ESPECIE%TYPE,
                raza MASCOTA.RAZA%TYPE
            );

            v_mascota tipo_mascota;

        BEGIN

            SELECT mascota_id,
                   nombre,
                   especie,
                   raza
            INTO v_mascota
            FROM MASCOTA
            WHERE mascota_id = :id;

            DBMS_OUTPUT.PUT_LINE(
                'ID: ' || v_mascota.id
            );

            DBMS_OUTPUT.PUT_LINE(
                'Nombre: ' || v_mascota.nombre
            );

            DBMS_OUTPUT.PUT_LINE(
                'Especie: ' || v_mascota.especie
            );

            DBMS_OUTPUT.PUT_LINE(
                'Raza: ' || v_mascota.raza
            );

        EXCEPTION

            WHEN NO_DATA_FOUND THEN
                DBMS_OUTPUT.PUT_LINE(
                    'Mascota no encontrada'
                );

        END;
    `, { id });

}

// ==========================================
// 2. VARRAY
// ==========================================

export async function ejecutarVarray() {

    return await ejecutarPLSQL(`
        DECLARE

            TYPE tipo_servicios IS
                VARRAY(5) OF SERVICIO.NOMBRE_SERVICIO%TYPE;

            v_servicios tipo_servicios;

        BEGIN

            SELECT nombre_servicio
            BULK COLLECT INTO v_servicios
            FROM (
                SELECT nombre_servicio
                FROM SERVICIO
                ORDER BY servicio_id
            )
            WHERE ROWNUM <= 5;

            DBMS_OUTPUT.PUT_LINE(
                'Cantidad de servicios: ' ||
                v_servicios.COUNT
            );

            FOR i IN 1 .. v_servicios.COUNT LOOP

                DBMS_OUTPUT.PUT_LINE(
                    i || '. ' || v_servicios(i)
                );

            END LOOP;

        END;
    `);

}

// ==========================================
// 3. CURSOR EXPLICITO SIN PARAMETROS
// ==========================================

export async function ejecutarCursor() {

    return await ejecutarPLSQL(`
        DECLARE

            CURSOR c_mascotas IS
                SELECT mascota_id,
                       nombre,
                       especie
                FROM MASCOTA
                ORDER BY mascota_id;

        BEGIN

            FOR r IN c_mascotas LOOP

                DBMS_OUTPUT.PUT_LINE(
                    'ID: ' || r.mascota_id ||
                    ' | Nombre: ' || r.nombre ||
                    ' | Especie: ' || r.especie
                );

            END LOOP;

        END;
    `);

}

// ==========================================
// 4. CURSOR EXPLICITO CON PARAMETROS
// ==========================================

export async function ejecutarCursorParametro(id) {

    return await ejecutarPLSQL(`
        DECLARE

            CURSOR c_atenciones(
                p_id NUMBER
            ) IS

                SELECT atencion_id,
                       fecha_atencion,
                       diagnostico
                FROM ATENCION
                WHERE mascota_id = p_id
                ORDER BY fecha_atencion;

        BEGIN

            FOR r IN c_atenciones(:id) LOOP

                DBMS_OUTPUT.PUT_LINE(
                    'Atencion: ' || r.atencion_id ||
                    ' | Fecha: ' ||
                    TO_CHAR(
                        r.fecha_atencion,
                        'DD/MM/YYYY'
                    ) ||
                    ' | Diagnostico: ' ||
                    r.diagnostico
                );

            END LOOP;

        END;
    `, { id });

}

// ==========================================
// 5. CURSORES Y LOOPS ANIDADOS
// ==========================================

export async function ejecutarLoops() {

    return await ejecutarPLSQL(`
        DECLARE

            CURSOR c_clientes IS

                SELECT cliente_id,
                       nombre
                FROM CLIENTE
                ORDER BY cliente_id;

            CURSOR c_mascotas(
                p_cliente NUMBER
            ) IS

                SELECT mascota_id,
                       nombre
                FROM MASCOTA
                WHERE cliente_id = p_cliente;

            CURSOR c_atenciones(
                p_mascota NUMBER
            ) IS

                SELECT atencion_id,
                       diagnostico
                FROM ATENCION
                WHERE mascota_id = p_mascota;

        BEGIN

            FOR c IN c_clientes LOOP

                DBMS_OUTPUT.PUT_LINE(
                    'CLIENTE: ' || c.nombre
                );

                FOR m IN c_mascotas(
                    c.cliente_id
                ) LOOP

                    DBMS_OUTPUT.PUT_LINE(
                        '  MASCOTA: ' || m.nombre
                    );

                    FOR a IN c_atenciones(
                        m.mascota_id
                    ) LOOP

                        DBMS_OUTPUT.PUT_LINE(
                            '    ATENCION: ' ||
                            a.atencion_id ||
                            ' - ' || a.diagnostico
                        );

                    END LOOP;

                END LOOP;

            END LOOP;

        END;
    `);

}

// ==========================================
// 6. EXCEPCION PREDEFINIDA POR ORACLE
// ==========================================

export async function ejecutarExcepcionOracle(id) {

    return await ejecutarPLSQL(`
        DECLARE

            v_nombre MASCOTA.NOMBRE%TYPE;

        BEGIN

            SELECT nombre
            INTO v_nombre
            FROM MASCOTA
            WHERE mascota_id = :id;

            DBMS_OUTPUT.PUT_LINE(
                'Mascota encontrada: ' ||
                v_nombre
            );

        EXCEPTION

            WHEN NO_DATA_FOUND THEN

                DBMS_OUTPUT.PUT_LINE(
                    'EXCEPCION CONTROLADA: NO_DATA_FOUND'
                );

                DBMS_OUTPUT.PUT_LINE(
                    'La mascota solicitada no existe'
                );

        END;
    `, { id });

}

// ==========================================
// 7. EXCEPCION DEFINIDA POR EL USUARIO
// ==========================================

export async function ejecutarExcepcionUsuario(precio) {

    return await ejecutarPLSQL(`
        DECLARE

            e_precio_invalido EXCEPTION;

            v_precio NUMBER := :precio;

        BEGIN

            IF v_precio <= 0 THEN

                RAISE e_precio_invalido;

            END IF;

            DBMS_OUTPUT.PUT_LINE(
                'Precio valido: $' ||
                v_precio
            );

        EXCEPTION

            WHEN e_precio_invalido THEN

                DBMS_OUTPUT.PUT_LINE(
                    'EXCEPCION PERSONALIZADA'
                );

                DBMS_OUTPUT.PUT_LINE(
                    'El precio debe ser mayor que cero'
                );

        END;
    `, { precio });

}
