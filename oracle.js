import dotenv from 'dotenv';
import oracledb from 'oracledb';

dotenv.config();

export async function conectarOracle() {

    if (process.env.VERCEL) {
        const error = new Error(
            'Oracle disponible en la version local.'
        );
        error.code = 'ORACLE_LOCAL_ONLY';
        throw error;
    }

    return await oracledb.getConnection({
        user: process.env.ORACLE_USER,
        password: process.env.ORACLE_PASSWORD,
        connectString: process.env.ORACLE_CONNECT_STRING
    });
}
