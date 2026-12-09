# Huellas del Sur · MongoDB Academy

Proyecto independiente para VS Code. Node.js 20+ y npm. No modifica la base de datos desde la web.

## Windows / PowerShell
1. Extrae el ZIP y abre la carpeta huellas-web en VS Code.
2. Terminal: `npm.cmd install`
3. `Copy-Item .env.example .env`
4. Edita `.env` con la URI de Atlas (Connect > Drivers). Usa un usuario de base de datos con permiso read sobre veterinaria_ep3. Autoriza tu IP en Network Access. No compartas la URI; codifica caracteres especiales de la contraseña según formato URI.
5. `npm.cmd start`
6. Abre http://localhost:3000. Debe indicar Atlas conectado.

## Demostración
Abre Mongosh con tu usuario de escritura existente, selecciona `use veterinaria_ep3`, verifica `db.clientes.findOne({_id:990001})` (debe devolver null). Ejecuta los comandos del Laboratorio de uno en uno y observa Propietarios. No ejecutes el CRUD si el identificador ya existe. La web consulta cada 2 segundos. El botón de consultas ejecuta únicamente consultas de lectura predefinidas.

## Publicar en internet
Puedes desplegar el mismo servidor Node en un servicio de hosting compatible (por ejemplo Render) usando `npm install` y `npm start`, configurando MONGODB_URI y DB_NAME como variables secretas del servicio y autorizando su IP de salida en Atlas. No publiques datos reales de propietarios: esta versión no tiene autenticación web y sus endpoints de lectura son accesibles a quien tenga acceso al sitio. Limita el acceso mediante protección del hosting o agrega autenticación antes de publicar. El prototipo del informe utiliza datos ficticios. No subas .env al repositorio. 

## Presentación
Las 22 láminas originales se renderizaron como PNG. El guion proviene de las notas del PowerPoint y los códigos son ejemplos copiables. Navega por flechas y usa Pantalla completa. Puedes ocultar el guion. Los resultados de las consultas son de Atlas, no de las capturas originales.

## Validación
Se comprobó sintaxis JS y número de diapositivas. La conexión efectiva exige tus credenciales y permisos de Atlas; no se verificó contra tu clúster. No se instalaron dependencias ni se hizo despliegue remoto en este entorno.
