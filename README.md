# Ciber

Programa gratis para manejar un ciber: cobra el tiempo de cada PC y consola, y bloquea las PCs solo cuando se termina.

![Pantalla de la caja, con el tiempo de cada puesto](docs/puestos.jpg)

> **Es una versión de prueba.** Probala primero con una sola PC antes de usarla en todo el local.

Son dos programas:

| Programa | Dónde se instala |
|---|---|
| **Ciber Caja** | En la computadora del mostrador, una sola vez |
| **Ciber Puesto** | En cada PC que usan los clientes |

En las consolas no se instala nada: la caja cuenta el tiempo y te avisa.

## Qué necesitás

- Computadoras con Windows 10 u 11.
- Todas conectadas al mismo router, por cable o por Wi-Fi.
- Unos 10 minutos.

Internet hace falta solo para descargar e instalar. Después funciona sin conexión.

## Paso 1. Instalar la caja

En la computadora del mostrador:

1. Descargá **[Ciber Caja](https://github.com/crtobias/ciber/releases/latest/download/Ciber-Caja-instalador.exe)**.
2. Abrí el archivo descargado.
3. Si aparece una pantalla azul que dice "Windows protegió su PC", tocá **Más información** y después **Ejecutar de todas formas**. Aparece porque el programa es nuevo y no tiene firma paga.
4. Al terminar, dejá marcado **Abrir la caja ahora** y tocá **Terminar**.
5. Si Windows pregunta por el firewall, tocá **Permitir**. Sin eso, las PCs no encuentran la caja.

Se abren dos cosas:

- Una **ventana negra**. Es el motor de la caja: no la cierres, minimizala.
- La **pantalla de la caja**, en tu navegador.

La próxima vez, abrila con el ícono **Ciber Caja** del escritorio.

## Paso 2. Preparar la caja

1. Entrá a **Ajustes**.
2. Abajo de todo, elegí un **PIN de administrador** de 6 números o más. **Anotalo en un papel:** es la única forma de sacar el bloqueo desde una PC.
3. En **Tarifas**, poné tu precio por hora. Los que vienen son de ejemplo.
4. En **Puestos**, agregá cada PC y cada consola con su nombre, por ejemplo `PC-01`.
5. Entrá a **Caja**, escribí con cuánto efectivo arrancás y tocá **Abrir caja**.

## Paso 3. Conectar cada PC

> Guardá lo que tengas abierto en esa PC: apenas la conectes, se bloquea.

1. En la PC del cliente, descargá e instalá **[Ciber Puesto](https://github.com/crtobias/ciber/releases/latest/download/Ciber-Puesto-instalador.exe)**. Si sale la pantalla azul, hacé lo mismo que en el paso 1.
2. En la caja, entrá a **Ajustes** y tocá **Vincular PC** al lado de ese puesto. Vas a ver una dirección y un código:

   ![Ventana con la dirección y el código](docs/vincular.jpg)

3. Escribí esos dos datos en la PC del cliente y tocá **Vincular**.

La PC queda así, esperando que le cobres:

![PC bloqueada](docs/bloqueada.jpg)

Repetilo en cada PC. Se hace una sola vez: después el programa se abre solo con Windows.

## Uso de todos los días

**Cobrar antes de jugar**
1. En **Puestos**, tocá un puesto libre.
2. Elegí el tiempo y cómo paga.
3. Tocá **Cobrar y abrir**. La PC se desbloquea, y se bloquea sola al terminar.

**Cobrar al final**
1. Tocá el puesto libre y después **Abrir libre y cobrar al final**.
2. Cuando el cliente termina, tocá **Frenar y cobrar**.

**Si quiere más tiempo:** tocá su puesto y usá **Sumar tiempo**.

**Al cerrar el día:** entrá a **Caja**, contá el efectivo, escribí cuánto hay y tocá **Cerrar caja**. Te dice si falta o sobra plata.

### Qué significa cada color

| Color | Significado |
|---|---|
| Sin color | Libre |
| Verde | Pagó por adelantado y le queda tiempo |
| Azul | Tiempo libre, paga al final |
| Amarillo | Le quedan 5 minutos o menos |
| Rojo | Terminó el tiempo o falta cobrar |

## Si algo no anda

**La PC dice que no encuentra la caja**
- Fijate que la caja esté abierta y que las dos estén en el mismo router. La red de "invitados" no sirve.
- En la computadora de la caja, buscá en Windows **Permitir una aplicación a través del firewall** y marcá **Node.js** en red privada y pública.

**Un día dejaron de conectarse todas las PCs**
Seguramente el router le cambió la dirección a la caja. Desvinculá y volvé a vincular cada PC. Para que no pase más, pedile a quien te instaló internet que le deje una **IP fija** a esa computadora.

**Necesito usar una PC que está bloqueada**
Tocá **Administrador**, arriba a la derecha, escribí el PIN y tocá **Cerrar el programa**. Anda aunque la caja esté apagada.

**Se cortó la red mientras alguien jugaba**
No pasa nada: el tiempo sigue corriendo en la PC, y si pagó por adelantado se bloquea sola al terminar.

**Quiero desinstalarlo**
Primero, en cada PC, tocá **Administrador**, escribí el PIN y elegí **Desvincular la PC**. Después desinstalalo desde la configuración de Windows, como cualquier programa.

**Otra cosa**
Contala en [Issues](https://github.com/crtobias/ciber/issues), con una foto de la pantalla si podés.

## Lo que todavía no hace

- No hace facturas. Seguí facturando como lo hacés ahora.
- No cobra con Mercado Pago: anotás si fue efectivo o transferencia.
- No maneja kiosco ni stock.
- Alguien que sepa de computadoras puede cerrar el bloqueo desde el administrador de tareas. Si pasa, la caja te muestra esa PC como **Sin conexión**.
- La copia de seguridad queda en la misma computadora de la caja. Tus datos están en la carpeta `%APPDATA%\Ciber Caja`: copiala cada tanto a un pendrive, con la caja cerrada.

## Para programadores

<details>
<summary>Correrlo desde el código</summary>

Necesitás Node 24 o más nuevo, y Rust para el programa de las PCs.

```bash
npm install
npm start
npm test
npm run check
```

La caja abre en http://localhost:4100 y anda en Windows, macOS y Linux. Las PCs se conectan al puerto 4101. La estructura del código está en [CLAUDE.md](CLAUDE.md).

La conexión entre la caja y las PCs va sin cifrar: está pensada para la red del local. No abras el puerto 4101 a internet.

</details>

## Licencia

Ciber es gratis. Podés usarlo, cambiarlo y compartirlo, incluso para ganar plata, siempre que dejes el aviso de la licencia. Va sin garantía. El texto completo está en [LICENSE](LICENSE) (licencia MIT).
