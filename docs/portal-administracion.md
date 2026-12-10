# Activar administración y seguimiento de Jey Cee

El código incluye un portal real con almacenamiento en Supabase. La demo `/admin/demo` utiliza exclusivamente datos ficticios en memoria, no necesita contraseña, no envía correos y borra sus cambios al recargar. No concede acceso al portal real.

## 1. Preparar la base de datos

En un proyecto Supabase controlado por Jey Cee, abre **SQL Editor** y ejecuta **todo** [database/portal.sql](../database/portal.sql). Crea tablas privadas de solicitudes, mensajes y límites de intentos, además de las funciones de escritura atómica. Las tablas y funciones no permiten acceso con las claves públicas `anon` ni con usuarios `authenticated`; solo las funciones del servidor usan `service_role`.

Puedes reutilizar el proyecto de las reseñas. No elimina ni modifica sus datos. Configura copias de seguridad y limita el acceso al proyecto a las personas responsables de la agencia.

## 2. Configurar Vercel

En **Settings → Environment Variables**, configura estas variables para el entorno que quieras activar:

| Variable | Valor |
| --- | --- |
| `SUPABASE_URL` | URL HTTPS de tu proyecto Supabase, sin rutas adicionales. |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave secreta del servidor con rol `service_role`. |
| `ADMIN_PASSWORD` | Tu contraseña de administración: mínimo 12 caracteres, larga y exclusiva. |
| `ADMIN_SESSION_SECRET` | Otra clave aleatoria de al menos 32 caracteres. Puedes generarla con `openssl rand -hex 32`. |
| `PUBLIC_SITE_URL` | La URL HTTPS de tu web en Vercel → Domains, por ejemplo `https://jeycee-tech.vercel.app`. |
| `PORTAL_ENABLED` | `true`, **después de ejecutar el SQL**. |

En Vercel usa tipo **Config** para `PUBLIC_SITE_URL` y `PORTAL_ENABLED`; usa **Secret** para las contraseñas y claves.

Conserva `SMTP_USER` y `SMTP_PASS` ya configurados. Las notificaciones y respuestas usan el mismo servicio SMTP. No compartas contraseñas o claves en el chat y no uses prefijos `VITE_`: esas variables nunca deben publicarse en el navegador. Usa valores distintos en entornos de prueba y producción.

Haz **Redeploy** para que Vercel aplique las variables. El repositorio mantiene el portal desactivado por defecto: mientras `PORTAL_ENABLED` no sea `true`, los formularios conservan el envío por correo actual. Si habilitas el portal con una base incompleta, las nuevas solicitudes fallan de forma explícita y conservan el formulario; no se muestra un pedido guardado ficticio.

## Activar cuentas individuales

1. En el proyecto Supabase del portal, abre **SQL Editor** y ejecuta completo [database/portal-staff-accounts.sql](../database/portal-staff-accounts.sql). Si ya habías instalado las cuentas, vuelve a ejecutar esta versión para habilitar el acceso con PIN como único dato. Los perfiles y PIN existentes se conservan. Si la cuenta del jefe sigue pendiente, el resultado devuelve una clave de activación de un solo uso, válida durante una hora.
2. Para activar la cuenta del jefe, entra con la contraseña actual y abre **Equipo**. Indica nombre, cargo o departamento, crea tu PIN de seis dígitos y confirma la activación con la clave de Supabase. Si vence, ejecuta `select public.portal_staff_create_setup_key();` desde el SQL Editor. [Abrir Administración](https://www.jeycee.shop/admin)
3. En **Equipo → Cuentas**, crea cada cuenta con nombre, cargo o departamento y permisos. Al crear una cuenta o renovar su acceso, elige un PIN de seis dígitos y confírmalo. Puedes dejar ambos campos vacíos para que el portal lo genere. El PIN aparece una vez al guardar y lo puedes compartir directamente con la persona.
4. Usa **Equipo → Actividad** para revisar quién gestionó solicitudes, propuestas y tareas, publicó contenido o modificó accesos. El portal firma con el perfil asociado al PIN. Renovar un PIN o desactivar una cuenta cierra sus sesiones.

Si una instalación existente muestra una referencia `GUARDADO-21000` al activar la cuenta del jefe, ejecuta [el ajuste de activación](../database/portal-staff-activation-fix.sql) en Supabase → SQL Editor y vuelve a enviar el formulario. El ajuste conserva la clave de activación vigente y las cuentas existentes.

La contraseña anterior sigue operativa hasta completar el paso 2. Después, el portal la reserva para una recuperación iniciada desde Supabase. Conserva `ADMIN_PASSWORD` y `ADMIN_SESSION_SECRET` en Vercel como secretos. Si necesitas recuperar la cuenta del jefe por pérdida del PIN, primero asigna una nueva contraseña de recuperación en Vercel y despliega. Luego, en el SQL Editor del proyecto, desactiva la cuenta anterior y revoca las sesiones en una sola transacción:

```sql
begin;
update public.portal_staff
set active = false
where owner and active;
delete from public.portal_staff_sessions;
commit;
select public.portal_staff_create_setup_key() as clave_de_activacion;
```

Vuelve a entrar con la nueva contraseña de recuperación y activa la cuenta del jefe desde Equipo. Si hay despliegues antiguos accesibles con la contraseña compartida, restringe su acceso en Vercel al migrar el portal.

## 3. Comprobar el flujo completo

1. Abre `/admin` e inicia sesión. La sesión dura hasta ocho horas y se puede cerrar desde el portal.
2. Crea un pedido de prueba desde un plan de la web, usando datos propios. Guarda el número y el enlace de seguimiento que aparecen al finalizar. Si indicaste correo, se intenta enviar allí también el acceso.
3. Abre `/seguimiento` en otro navegador y usa únicamente el número y responde el antispam. Los números cortos permiten ver el estado; para abrir su conversación se confirma el correo o teléfono ya indicado en la solicitud, sin crear una clave adicional.
4. En `/admin`, filtra por pedidos/tickets, abre el registro y actualiza estado, responsable o fecha objetivo. Los estados se cambian manualmente y no verifican pagos.
5. Envía una respuesta pública y una nota interna. Confirma que la respuesta aparece en Seguimiento y que la nota interna solo aparece en administración. La fecha objetivo es visible al cliente; el responsable interno no.
6. Responde como cliente desde Seguimiento y comprueba el mensaje en la bandeja del equipo. La bandeja se actualiza con el botón **Actualizar bandeja**; no hay notificaciones push ni sincronización automática en tiempo real.
7. Si activas **Notificar por correo**, revisa el resultado de la notificación y el buzón. La escritura en el portal se conserva aunque SMTP falle; la interfaz distingue ese caso y no invita a repetir una respuesta ya guardada.

## Archivo de solicitudes

Ejecuta [database/portal-request-archive.sql](../database/portal-request-archive.sql) en Supabase → SQL Editor para habilitar **Archivar solicitud**. Desde **Archivadas** puedes consultar el historial o devolver la solicitud a la bandeja. El cliente conserva su número de seguimiento y una respuesta nueva la devuelve a la bandeja. Las cuentas con permiso de Solicitudes pueden archivarlas y restaurarlas. La actividad queda registrada en las cuentas individuales.

## Qué se puede gestionar

- Bandeja con búsqueda, filtros por tipo/estado, métricas y paginación de 50 registros.
- Brief original, datos de contacto, plan, base estimada, cupón y referencia de un proyecto previo cuando el cliente la indicó.
- Estado: Solicitud recibida, Confirmado, En proceso, Esperando al cliente, En revisión, Finalizado y Cancelado.
- Responsable interno, fecha objetivo y actualizaciones públicas.
- Respuestas públicas, notas internas y últimos 200 mensajes por conversación.
- Notificaciones opcionales por correo; si el pedido no tiene email, se responde desde Seguimiento o se abre WhatsApp para coordinar manualmente.

El portal permite asignar el acceso a las solicitudes, la agenda, las propuestas, la confirmación de pagos y la edición del catálogo. Compartir por WhatsApp abre la conversación para continuar manualmente.

## Pedidos y consultas anteriores

Las solicitudes previas a la activación se enviaban solo por correo y no tienen registro central. No se importan ni se les atribuye un estado automáticamente. El equipo debe consultarlas en los buzones existentes; si necesitas incorporarlas masivamente será necesaria una importación específica. Indica a esos clientes que contacten al equipo con su referencia.

## Correo e historial

Los pedidos nuevos siguen notificándose a `business@jeycee.shop`. Los tickets mantienen el alias que corresponde a su motivo: soporte, facturación, ventas, RRHH, etc. El cliente recibe una confirmación con el número y el enlace de seguimiento si indicó email y SMTP acepta el envío.

Las respuestas y estados del administrador se guardan primero. La casilla de correo es una notificación adicional y muestra si falló. Los correos recibidos o respondidos fuera del portal **no se importan** al historial. Registra en el portal las respuestas y acuerdos que quieras que vea el cliente.

## Protección y operación

La sesión de administración usa cookie HttpOnly, SameSite Strict y Secure en producción, con firma del servidor. Las operaciones de escritura verifican el origen. El login y las consultas públicas tienen límites de intentos persistentes en PostgreSQL; si la base falla, el acceso no omite esa protección.

El cliente consulta el estado con su número y el antispam. Para abrir o responder la conversación de una referencia corta, debe confirmar el correo o teléfono completo de su solicitud. Este dato viaja por POST, no se devuelve en la respuesta ni se guarda en localStorage, sessionStorage o historial. Las comprobaciones de contacto tienen límites persistentes por solicitud e IP. No se crea ni se pide una clave adicional de seguimiento. Las referencias largas de la versión anterior mantienen su comportamiento compatible. Las notas internas y los datos de contacto permanecen en administración.

Las referencias anteriores con un sufijo de 8 caracteres permiten ver el estado y las fechas, pero no publican sus conversaciones previas ni permiten escribir en ellas. El historial completo sigue disponible para el administrador. El cliente puede continuar por contacto o WhatsApp.

### Actualizar una instalación existente

Si ya ejecutaste la versión anterior de `portal.sql`, aplica [database/portal-number-only.sql](../database/portal-number-only.sql) en Supabase SQL Editor. La actualización conserva datos, admite los números nuevos y deja de exigir la columna heredada de clave. No requiere secretos nuevos. En instalaciones nuevas ejecuta directamente la versión actual de `portal.sql`.

Mientras una instalación anterior no aplique ese SQL, la captura conserva compatibilidad: registra referencias cortas que muestran solo estado, sin interrumpir el envío de formularios. Tras actualizar, las nuevas referencias largas admiten también conversación desde Seguimiento.

Se usa versión de registro para evitar sobrescribir cambios de otra pestaña. Los formularios tienen identificadores de envío estables durante el intento, y la base evita duplicar la misma solicitud o mensaje por un reintento. El contenido se muestra como texto, sin ejecutar HTML de clientes o administradores.

No incluyas datos sensibles en notas o respuestas. Mantén una política de conservación y atiende solicitudes de acceso/eliminación de datos desde `hello@jeycee.shop`. Las solicitudes públicas solo devuelven servicio, plan, estado, fechas y mensajes públicos; no devuelven datos de contacto ni notas internas. El brief de un pedido permanece en administración; la consulta original de un ticket solo se muestra en su conversación después de comprobar el contacto.

## Validación realizada

Pruebas automatizadas de autenticación, expiración/revocación, cookies, origen, límites, separación de mensajes públicos y notas internas, estados, errores SMTP, captura idempotente y rutas de correo. Migración y funciones verificadas en PostgreSQL local mediante PGlite, sin credenciales de producción. Los flujos visuales se revisan con navegador local y datos de prueba. La activación y una prueba con tus buzones reales siguen requiriendo la configuración de Vercel y Supabase descrita arriba.

## Si aparece «pendiente de configuración»

Abre `/admin` en el dominio de producción del proyecto donde guardaste las variables (el que aparece en Vercel → Domains, seguido de `/admin`). El mensaje de acceso enumera únicamente las variables faltantes o inválidas, sin mostrar sus valores. Se comprueban `PORTAL_ENABLED=true`, URL HTTPS de Supabase sin rutas adicionales, clave `service_role`, contraseña de 12 a 1024 caracteres y clave interna de sesión de al menos 32 caracteres. Corrige solo las variables indicadas para Production y vuelve a desplegar. Si sigues viendo el texto genérico anterior, espera al despliegue del último commit de main y recarga la página.

## Numeración JC-0001, JC-0002…

Para activar el contador en una base existente, ejecuta todo [database/portal-sequential-numbers.sql](../database/portal-sequential-numbers.sql) en Supabase → SQL Editor → Run. En instalaciones nuevas, `portal.sql` ya incluye esa configuración. No hacen falta variables ni contraseñas nuevas.

El contador de PostgreSQL es compartido por pedidos y tickets nuevos. Empieza en 1, muestra un mínimo de cuatro dígitos y crece según hace falta: JC-0001, JC-0002, JC-9999, JC-10000… hasta ocho dígitos. No se reinicia al desplegar ni al repetir el SQL, y no reutiliza números después de fallos; por eso puede haber saltos. Las solicitudes anteriores conservan sus referencias y sus enlaces siguen funcionando.

La referencia interna se guarda con ocho dígitos para respetar las restricciones de las tablas existentes; la web, correos y WhatsApp usan la versión corta. La función asigna el contador en una transacción, conserva el número al reintentar el mismo envío y salta cualquier referencia ya existente. Solo el servidor con `service_role` puede solicitar numeración.

Hasta que se ejecute el SQL, el backend mantiene la recepción actual con las referencias largas. Después utiliza el contador automáticamente, sin cambios adicionales en Vercel. La página pública muestra el estado por número; la conversación de los códigos cortos requiere confirmar un dato de contacto existente.

## Centro de ayuda y firma del equipo

Si todavía no activaste las firmas de atención, ejecuta todo [database/support-tickets.sql](../database/support-tickets.sql) en Supabase → SQL Editor → New query → Run. Si ejecutaste la actualización anterior de soporte, no hace falta repetirlo. Se puede ejecutar de nuevo sin borrar datos ni reiniciar el contador; incluye la numeración JC-0001.

En `/soporte` el cliente abre su ticket. En `/seguimiento`, indica número y email/teléfono para conversar; el contacto es opcional para consultar solo el estado. En `/admin`, completa **Tu firma de atención** con nombre y cargo antes de responder. Las respuestas y actualizaciones públicas conservan esa firma; las notas internas siguen privadas. Marca la casilla de correo para notificar al cliente.

Si ya existe un ticket, responde en su conversación para conservar el historial. Los mensajes enviados fuera del portal por email o WhatsApp no se incorporan automáticamente. El acceso sigue usando una contraseña del equipo; las firmas no crean cuentas ni permisos individuales.

La campaña de cupones fue retirada del registro, checkout y administración. Su endpoint devuelve 410 y no envía correos. Los registros antiguos permanecen privados en Supabase si se llegó a activar esa campaña; no se eliminan automáticamente. No hace falta ejecutar SQL nuevo para retirar la campaña ni modificar las variables de Vercel.

## Cotizaciones y editor de contenido

Para añadir estas funciones al portal existente, ejecuta todo [database/admin-proposals-content.sql](../database/admin-proposals-content.sql) en Supabase → SQL Editor → Run. No requiere nuevas variables ni cambiar la contraseña. Se conserva la información actual. Consulta [las instrucciones de publicación y aceptación](cotizaciones-y-contenido.md).

### Confirmación manual de pagos

Si el portal ya estaba instalado, ejecuta `database/portal-payment-confirmation.sql` completo en Supabase → SQL Editor. Las instalaciones nuevas con `database/portal.sql` ya incluyen esta función.

En Administración abre la propuesta aceptada y usa **Confirmar pago** después de verificar en Yappy que recibiste el importe total acordado. Seguimiento muestra **Pago confirmado** cuando el cliente confirma su contacto. El portal conserva la aceptación original y registra la fecha de verificación. La confirmación del portal es un registro manual y no emite una factura.

### Agenda y tareas

Instala o actualiza la agenda ejecutando [portal-agenda.sql](../database/portal-agenda.sql) en el SQL Editor de Supabase después de instalar el portal y las propuestas comerciales.

En Administración **Agenda y tareas** muestra la semana, el mes o **Mi trabajo**. Los pedidos y tickets con fecha objetivo aparecen automáticamente y se siguen editando desde el detalle de la solicitud. Las tareas internas admiten responsable, fecha, hora de Panamá, etiquetas, tipo, prioridad, estado y referencias vinculadas. Sus datos no aparecen en el seguimiento público. Desde cada tarea puedes ponerla en curso, completarla, reabrirla o eliminarla con confirmación.

Para habilitar **Archivos adjuntos**, ejecuta [portal-task-attachments.sql](../database/portal-task-attachments.sql) en Supabase después de instalar la agenda. Desde **Nueva tarea**, **Editar** o **Archivos** puedes adjuntar varios archivos de hasta 50 MB cada uno. El portal carga los archivos directamente al bucket privado de Supabase y emite enlaces de descarga temporales para el personal con acceso a la agenda.

Al crear o editar una tarea puedes elegir a cualquier integrante con cuenta activa en Equipo. **Mi trabajo** muestra las tareas del perfil actual o del responsable elegido. En la demostración los cambios se conservan hasta recargar.

Para habilitar las calificaciones, ejecuta [portal-task-ratings.sql](../database/portal-task-ratings.sql) en Supabase después de instalar la agenda y las cuentas del equipo. Desde una tarea completada, el jefe puede abrir **Calificar**, guardar de 1 a 5 estrellas y cambiar la nota después. La calificación es visible para el jefe y se vuelve a mostrar al completar una tarea reabierta.


### Ganancias de tareas y control financiero

En Supabase → SQL Editor, ejecuta completo [database/portal-finances.sql](../database/portal-finances.sql) después de instalar la agenda y las cuentas individuales.

- En **Agenda y tareas → Nueva tarea**, el jefe puede asignar la tarea a una cuenta activa y guardar el importe junto con ella. En una tarea existente usa **Importe y pago**. El importe se genera al completar la tarea. En **Control financiero → Registrar pago al equipo → Pago de tarea**, el jefe selecciona a la persona, una tarea completada y la fecha del pago. Si la tarea aún no tiene importe, puede definirlo al registrarla.
- **Control financiero → Registrar pago al equipo → Pago directo (sin tarea)** permite registrar un pago con persona, concepto, importe y fecha. El jefe puede corregirlo desde **Editar pago**.
- **Mis ganancias** muestra los importes propios. Las tareas se añaden a **Generado** por fecha de finalización en Panamá y a **Pagado** por fecha de pago. Los pagos directos se incluyen en ambos totales según su fecha. **Pendiente por cobrar** incluye las tareas del mes aún pendientes de pago.
- En **Control financiero**, el jefe registra ingresos por trabajos y otros gastos. **Saldo registrado** resta los otros gastos y los pagos al equipo del mes a los ingresos registrados. Los pagos de tareas ya se descuentan en ese cálculo.
- El historial de ganancias generadas permanece disponible después de eliminar la tarea. Para tareas completadas antes de instalar esta función, se toma como fecha de finalización la última actualización que registra la agenda. Para reasignar una tarea con importe, primero corrige su importe desde la cuenta del jefe.
