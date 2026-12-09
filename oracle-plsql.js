
import oracledb from 'oracledb';
import { conectarOracle } from './oracle.js';

export async function ejecutarPLSQL(
    bloque,
    parametros = {}
) {
    let conexion;

    try {
        conexion = await conectarOracle();

        await conexion.execute(
            'BEGIN DBMS_OUTPUT.ENABLE(NULL); END;'
        );

        await conexion.execute(
            bloque,
            parametros
        );

        const mensajes = [];

        while (true) {
            const resultado = await conexion.execute(
                `BEGIN
                    DBMS_OUTPUT.GET_LINE(
                        :linea,
                        :estado
                    );
                END;`,
                {
                    linea: {
                        dir: oracledb.BIND_OUT,
                        type: oracledb.STRING,
                        maxSize: 32767
                    },
                    estado: {
                        dir: oracledb.BIND_OUT,
                        type: oracledb.NUMBER
                    }
                }
            );

            if (resultado.outBinds.estado !== 0) {
                break;
            }

            mensajes.push(resultado.outBinds.linea);
        }

        return {
            exitoso: true,
            mensajes
        };

    } finally {
        if (conexion) {
            await conexion.close();
        }
    }
}
