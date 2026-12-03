# Starling Bank

Siga en Gladys el saldo de sus cuentas [Starling Bank](https://www.starlingbank.com) y de sus espacios de ahorro, represéntelo a lo largo del tiempo y reaccione en sus escenas al dinero que entra o sale.

La integración lee la API pública de Starling (nube) con un token de acceso personal **de solo lectura**: nunca puede mover dinero.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Starling Bank** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Inicie sesión en el [portal para desarrolladores de Starling](https://developer.starlingbank.com/) con el correo de su cuenta Starling y vincule su cuenta.
2. Cree un **token de acceso personal** (_personal access token_) con estos permisos: `account:read`, `balance:read` y `savings-goal:read`.
3. En Gladys, abra la pestaña **Configuración** de la integración y pegue el token.
4. Deje **Entorno** en _Producción_ (elija _Sandbox_ solo para un token de prueba de una cuenta sandbox de Starling).
5. **Intervalo de actualización**: frecuencia de lectura de los saldos, en segundos (300 por defecto, un minuto como mínimo).
6. Guarde y haga clic en **Probar la conexión**: el mensaje indica las cuentas y espacios de ahorro encontrados.

## Dispositivos

Abra la pestaña **Descubrimiento** y añada los dispositivos que desee:

- **Starling _nombre de la cuenta_**, uno por cuenta, con:
  - **Saldo efectivo** (_Effective balance_): incluye las operaciones pendientes (pagos con tarjeta aún no contabilizados);
  - **Saldo contabilizado** (_Cleared balance_): sin ellas;
  - **Operaciones pendientes** (_Pending transactions_): el importe aún pendiente.
- **Starling space _nombre_**, uno por espacio de ahorro abierto, con el importe **ahorrado** (_Saved_) y el **objetivo** (_Target_, si el espacio tiene uno).

Los importes están en la moneda de la cuenta (libra esterlina, euro o dólar estadounidense) y conservan su historial para los gráficos. Un espacio abierto más tarde aparece solo en la siguiente actualización.

## Escenas y paneles

**Disparadores de escena**

- **Saldo modificado**: el saldo efectivo de una cuenta ha subido o bajado entre dos actualizaciones. Filtros: cuenta y sentido (entrada de dinero, salida de dinero). Variables: nombre de la cuenta, nuevo saldo, saldo anterior, variación (negativa si es un gasto), moneda.
- **Objetivo de ahorro alcanzado**: un espacio de ahorro ha alcanzado su objetivo. Variables: nombre del espacio, importe ahorrado, objetivo, moneda.
- **Conexión con Starling perdida**: los saldos ya no se pueden leer. Filtro: motivo (token rechazado, API inaccesible).

Para un umbral («saldo inferior a 50 £»), utilice el disparador estándar **estado de un dispositivo** de Gladys sobre la función _Saldo efectivo_.

**Acciones de escena**

- **Actualizar los saldos**: lee la API de inmediato. Salidas: número de cuentas y de espacios de ahorro.
- **Obtener un saldo**: pasa el saldo de una cuenta (efectivo o contabilizado) o de un espacio a las siguientes acciones, por ejemplo para enviarlo en un mensaje. Salidas: saldo, moneda, nombre.

**Widget del panel**

El widget **Saldos de Starling** muestra un mosaico por cuenta, el progreso de cada espacio de ahorro (en verde cuando se alcanza el objetivo) y un botón **Actualizar**. Cuando una actualización falla, el motivo aparece encima de los últimos saldos conocidos.

## Privacidad

El token se guarda en su Gladys y solo se envía a la API de Starling. Nada más sale de su casa, y la integración nunca escribe el token en sus registros.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-starling-bank/issues).
