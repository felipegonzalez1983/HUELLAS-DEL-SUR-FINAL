
import 'dotenv/config';
import express from 'express';
import { MongoClient } from 'mongodb';
import oracledb from 'oracledb';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { conectarOracle } from './oracle.js';
import { ejecutarPLSQL } from './oracle-plsql.js';

import {
    ejecutarRecord,
    ejecutarVarray,
    ejecutarCursor,
    ejecutarCursorParametro,
    ejecutarLoops,
    ejecutarExcepcionOracle,
    ejecutarExcepcionUsuario
} from './oracle-bloques.js';

const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json());

// ==========================================
// 1. CONEXION MONGODB
// ==========================================

const names = [
    'clientes',
    'mascotas',
    'servicios',
    'atenciones'
];

const uri = process.env.MONGODB_URI;

const client = uri
    ? new MongoClient(uri, {
        serverSelectionTimeoutMS: 10000
    })
    : null;

const db = client?.db(
    process.env.DB_NAME || 'veterinaria_ep3'
);

// ==========================================
// 2. CONSULTAS MONGODB
// ==========================================

const lookup = {
    $lookup: {
        from: 'clientes',
        localField: 'cliente_id',
        foreignField: '_id',
        as: 'dueno'
    }
};

const queries = {

    duenos: () => db.collection('mascotas')
        .aggregate([lookup]).toArray(),

    perros: () => db.collection('mascotas')
        .find({ especie: /^perro$/i }).toArray(),

    caras: () => db.collection('atenciones')
        .find({ total: { $gt: 40000 } }).toArray(),

    precios: () => db.collection('servicios')
        .find({}, {
            projection: {
                nombre: 1,
                precio: 1
            }
        }).toArray(),

    total: () => db.collection('atenciones')
        .aggregate([
            {
                $group: {
                    _id: null,
                    total: { $sum: '$total' },
                    cantidad: { $sum: 1 }
                }
            }
        ]).toArray(),

    historial: () => db.collection('atenciones')
        .aggregate([
            { $unwind: '$servicios' },
            {
                $lookup: {
                    from: 'servicios',
                    localField: 'servicios.servicio_id',
                    foreignField: '_id',
                    as: 'catalogo'
                }
            },
            {
                $project: {
                    mascota_id: 1,
                    fecha: 1,
                    servicio: '$servicios.nombre',
                    precio_historico: '$servicios.precio',
                    precio_actual: {
                        $arrayElemAt: [
                            '$catalogo.precio', 0
                        ]
                    }
                }
            }
        ]).toArray()
};

const route = fn => async (req, res) => {

    res.set('Cache-Control', 'no-store');

    try {

        if (!db) throw new Error('Sin URI');

        await client.connect();

        res.json(await fn(req));

    } catch (error) {

        console.error('MongoDB:', error.name);

        res.status(503).json({
            error: 'No se pudo consultar MongoDB Atlas'
        });
    }
};

// ==========================================
// 3. RUTAS MONGODB
// ==========================================

app.get('/api/data', route(async () =>
    Object.fromEntries(
        await Promise.all(
            names.map(async n => [
                n,
                await db.collection(n).find({}).toArray()
            ])
        )
    )
));

app.get('/api/query/:id', (req, res, next) => {

    if (!Object.hasOwn(queries, req.params.id)) {
        return res.status(404).json({
            error: 'Consulta no disponible'
        });
    }

    return route(
        () => queries[req.params.id]()
    )(req, res, next);
});

// ==========================================
// 4. CONEXION ORACLE
// ==========================================

async function consultaOracle(sql, binds = {}) {

    let conexion;

    try {

        conexion = await conectarOracle();

        const resultado = await conexion.execute(
            sql,
            binds,
            {
                outFormat: oracledb.OUT_FORMAT_OBJECT
            }
        );

        return resultado.rows;

    } finally {

        if (conexion) {
            await conexion.close();
        }
    }
}

const rutaOracle = fn => async (req, res) => {

    res.set('Cache-Control', 'no-store');

    try {

        res.json(await fn(req));

    } catch (error) {

        console.error(
            'Oracle:',
            error.code || error.name
        );

        res.status(error.status || 500).json({
            error: error.status
                ? error.message
                : 'Error al ejecutar la operacion Oracle',
            codigo: error.code || null
        });
    }
};

// ==========================================
// 5. VALIDACIONES
// ==========================================

function errorHTTP(mensaje, estado) {
    const error = new Error(mensaje);
    error.status = estado;
    return error;
}

function validarId(valor) {

    const id = Number(valor);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw errorHTTP('ID invalido', 400);
    }

    return id;
}

function validarPrecio(valor) {

    const precio = Number(valor);

    if (!Number.isFinite(precio)) {
        throw errorHTTP('Precio invalido', 400);
    }

    return precio;
}

// ==========================================
// 6. ESTADO DE AMBAS BASES DE DATOS
// ==========================================

app.get('/api/estado', async (req, res) => {

    res.set('Cache-Control', 'no-store');

    const estado = {
        oracle: { conectado: false },
        mongodb: { conectado: false }
    };

    try {

        const resultado = await consultaOracle(
            'SELECT COUNT(*) AS TOTAL FROM ATENCION'
        );

        estado.oracle = {
            conectado: true,
            atenciones: resultado[0].TOTAL
        };

    } catch (error) {

        console.error(
            'Oracle:', error.code || error.name
        );
    }

    try {

        if (!client) throw new Error('Sin URI');

        await client.connect();

        estado.mongodb = {
            conectado: true,
            clientes: await db.collection('clientes')
                .countDocuments()
        };

    } catch (error) {

        console.error('MongoDB:', error.name);
    }

    res.json(estado);
});

// ==========================================
// 7. FUNCION SIN PARAMETROS
// ==========================================

app.get(
    '/api/oracle/total-atenciones',
    rutaOracle(async () =>
        consultaOracle(
            'SELECT FN_TOTAL_ATENCIONES AS TOTAL FROM DUAL'
        )
    )
);

// ==========================================
// 8. FUNCION CON PARAMETROS
// ==========================================

app.get(
    '/api/oracle/total-atencion/:id',
    rutaOracle(async req =>
        consultaOracle(
            'SELECT FN_TOTAL_ATENCION(:id) AS TOTAL FROM DUAL',
            { id: validarId(req.params.id) }
        )
    )
);

// ==========================================
// 9. OBJETOS PL/SQL
// ==========================================

app.get(
    '/api/oracle/objetos',
    rutaOracle(async () =>
        consultaOracle(`
            SELECT OBJECT_NAME,
                   OBJECT_TYPE,
                   STATUS
            FROM USER_OBJECTS
            WHERE OBJECT_TYPE IN (
                'PROCEDURE',
                'FUNCTION',
                'PACKAGE',
                'PACKAGE BODY',
                'TRIGGER'
            )
            ORDER BY OBJECT_TYPE, OBJECT_NAME
        `)
    )
);

// ==========================================
// 10. ATENCIONES ORACLE
// ==========================================

app.get(
    '/api/oracle/atenciones',
    rutaOracle(async () =>
        consultaOracle(`
            SELECT atencion_id,
                   mascota_id,
                   veterinario_id,
                   fecha_atencion,
                   diagnostico
            FROM ATENCION
            ORDER BY atencion_id
        `)
    )
);

// ==========================================
// 11. PROCEDIMIENTO SIN PARAMETROS
// ==========================================

app.get(
    '/api/oracle/procedimiento/atenciones',
    rutaOracle(async () =>
        ejecutarPLSQL(`
            BEGIN
                SP_LISTAR_ATENCIONES;
            END;
        `)
    )
);

// ==========================================
// 12. PROCEDIMIENTO CON PARAMETROS
// ==========================================

app.get(
    '/api/oracle/procedimiento/mascota/:id',
    rutaOracle(async req =>
        ejecutarPLSQL(`
            BEGIN
                SP_ATENCIONES_MASCOTA(:id);
            END;
        `, {
            id: validarId(req.params.id)
        })
    )
);

// ==========================================
// 13. PACKAGE PUBLICO Y PRIVADO
// ==========================================

app.get(
    '/api/oracle/package/total/:id',
    rutaOracle(async req =>
        ejecutarPLSQL(`
            BEGIN
                PKG_VETERINARIA.MOSTRAR_TOTAL_ATENCION(:id);
            END;
        `, {
            id: validarId(req.params.id)
        })
    )
);

// ==========================================
// 14. LISTADO DE TRIGGERS
// ==========================================

app.get(
    '/api/oracle/triggers',
    rutaOracle(async () =>
        consultaOracle(`
            SELECT TRIGGER_NAME,
                   TRIGGER_TYPE,
                   TRIGGERING_EVENT,
                   TABLE_NAME,
                   STATUS
            FROM USER_TRIGGERS
            ORDER BY TRIGGER_NAME
        `)
    )
);

// ==========================================
// 15. AUDITORIA DE ATENCIONES
// ==========================================

app.get(
    '/api/oracle/auditoria/atenciones',
    rutaOracle(async () =>
        consultaOracle(`
            SELECT AUDIT_ID,
                   OPERACION,
                   FECHA_CAMBIO
            FROM AUDITORIA_ATENCION
            ORDER BY AUDIT_ID DESC
        `)
    )
);

// ==========================================
// 16. AUDITORIA DE MASCOTAS
// ==========================================

app.get(
    '/api/oracle/auditoria/mascotas',
    rutaOracle(async () =>
        consultaOracle(`
            SELECT ID_CAMBIO,
                   ID_MASCOTA,
                   NOMBRE_ANTERIOR,
                   NOMBRE_NUEVO,
                   FECHA_CAMBIO
            FROM CAMBIOS_MASCOTA
            ORDER BY ID_CAMBIO DESC
        `)
    )
);

// ==========================================
// 17. TRIGGER A NIVEL DE FILA
// ==========================================

app.post(
    '/api/oracle/triggers/fila/:id',
    rutaOracle(async req => {

        const id = validarId(req.params.id);
        const conexion = await conectarOracle();

        const opciones = {
            outFormat: oracledb.OUT_FORMAT_OBJECT,
            autoCommit: false
        };

        try {

            const mascota = await conexion.execute(
                `SELECT MASCOTA_ID, NOMBRE
                 FROM MASCOTA
                 WHERE MASCOTA_ID = :id
                 FOR UPDATE`,
                { id },
                opciones
            );

            if (mascota.rows.length === 0) {
                throw errorHTTP(
                    'Mascota inexistente', 404
                );
            }

            const anterior = mascota.rows[0].NOMBRE;

            const nuevo = anterior === 'EFT'
                ? 'EFT2'
                : 'EFT';

            const antes = await conexion.execute(
                `SELECT ID_CAMBIO
                 FROM CAMBIOS_MASCOTA
                 WHERE ID_MASCOTA = :id`,
                { id },
                opciones
            );

            const idsAnteriores = new Set(
                antes.rows.map(r => r.ID_CAMBIO)
            );

            const resultado = await conexion.execute(
                `UPDATE MASCOTA
                 SET NOMBRE = :nuevo
                 WHERE MASCOTA_ID = :id`,
                { nuevo, id },
                opciones
            );

            const auditoria = await conexion.execute(
                `SELECT ID_CAMBIO,
                        ID_MASCOTA,
                        NOMBRE_ANTERIOR,
                        NOMBRE_NUEVO,
                        FECHA_CAMBIO
                 FROM CAMBIOS_MASCOTA
                 WHERE ID_MASCOTA = :id
                 ORDER BY ID_CAMBIO DESC`,
                { id },
                opciones
            );

            const registros = auditoria.rows.filter(
                r => !idsAnteriores.has(r.ID_CAMBIO)
            );

            await conexion.rollback();

            return {
                trigger: 'TRG_CAMBIOS_MASCOTA',
                tipo: 'NIVEL DE FILA',
                mascota_id: id,
                nombre_anterior: anterior,
                nombre_prueba: nuevo,
                filas_afectadas: resultado.rowsAffected,
                ejecutado: registros.length > 0,
                auditoria: registros,
                rollback: true
            };

        } finally {

            try {
                await conexion.rollback();
            } finally {
                await conexion.close();
            }
        }
    })
);

// ==========================================
// 18. TRIGGER A NIVEL DE SENTENCIA
// ==========================================

app.post(
    '/api/oracle/triggers/sentencia',
    rutaOracle(async () => {

        const conexion = await conectarOracle();

        const opciones = {
            outFormat: oracledb.OUT_FORMAT_OBJECT,
            autoCommit: false
        };

        try {

            const antes = await conexion.execute(
                'SELECT AUDIT_ID FROM AUDITORIA_ATENCION',
                {},
                opciones
            );

            const idsAnteriores = new Set(
                antes.rows.map(r => r.AUDIT_ID)
            );

            const resultado = await conexion.execute(
                `UPDATE ATENCION
                 SET DIAGNOSTICO = DIAGNOSTICO
                 WHERE 1 = 0`,
                {},
                opciones
            );

            const auditoria = await conexion.execute(
                `SELECT AUDIT_ID,
                        OPERACION,
                        FECHA_CAMBIO
                 FROM AUDITORIA_ATENCION
                 ORDER BY AUDIT_ID DESC`,
                {},
                opciones
            );

            const registros = auditoria.rows.filter(
                r => !idsAnteriores.has(r.AUDIT_ID)
            );

            await conexion.rollback();

            return {
                trigger: 'TRG_AUDITORIA_ATENCION',
                tipo: 'NIVEL DE SENTENCIA',
                operacion: 'UPDATE',
                filas_afectadas: resultado.rowsAffected,
                ejecutado: registros.length > 0,
                auditoria: registros,
                rollback: true
            };

        } finally {

            try {
                await conexion.rollback();
            } finally {
                await conexion.close();
            }
        }
    })
);

// ==========================================
// 19. RECORD
// ==========================================

app.get(
    '/api/oracle/record/:id',
    rutaOracle(async req =>
        ejecutarRecord(
            validarId(req.params.id)
        )
    )
);

// ==========================================
// 20. VARRAY
// ==========================================

app.get(
    '/api/oracle/varray',
    rutaOracle(async () =>
        ejecutarVarray()
    )
);

// ==========================================
// 21. CURSOR SIN PARAMETROS
// ==========================================

app.get(
    '/api/oracle/cursor',
    rutaOracle(async () =>
        ejecutarCursor()
    )
);

// ==========================================
// 22. CURSOR CON PARAMETROS
// ==========================================

app.get(
    '/api/oracle/cursor/:id',
    rutaOracle(async req =>
        ejecutarCursorParametro(
            validarId(req.params.id)
        )
    )
);

// ==========================================
// 23. LOOPS ANIDADOS
// ==========================================

app.get(
    '/api/oracle/loops',
    rutaOracle(async () =>
        ejecutarLoops()
    )
);

// ==========================================
// 24. EXCEPCION PREDEFINIDA ORACLE
// ==========================================

app.get(
    '/api/oracle/excepcion/oracle/:id',
    rutaOracle(async req =>
        ejecutarExcepcionOracle(
            validarId(req.params.id)
        )
    )
);

// ==========================================
// 25. EXCEPCION DEFINIDA POR EL USUARIO
// ==========================================

app.get(
    '/api/oracle/excepcion/usuario/:precio',
    rutaOracle(async req =>
        ejecutarExcepcionUsuario(
            validarPrecio(req.params.precio)
        )
    )
);

// ==========================================
// 26. SERVIDOR WEB
// ==========================================

app.use(
    express.static(path.join(root, 'public'))
);

const PORT = process.env.PORT || 3000;

app.listen(PORT, '127.0.0.1', () => {

    console.log('====================================');
    console.log(' VETERINARIA HUELLAS DEL SUR - EFT');
    console.log(' Oracle PL/SQL + MongoDB Atlas');
    console.log(' http://localhost:' + PORT);
    console.log('====================================');
});
