# Jey Cee Impulsa Panamá

La ruta es `/impulsa`. La convocatoria está cerrada al público por defecto. Sin campañas publicadas, la ruta indica que aún no hay una disponible. Los borradores, sus bases y las postulaciones permanecen fuera de la respuesta pública. El formulario es una página auxiliar con `noindex` y requiere JavaScript.

## Preparación en Vercel y Supabase

1. Usa el mismo proyecto de Supabase que el portal. Si partes de cero, completa la [instalación del portal y las cuentas individuales](portal-administracion.md), incluida la cuenta del jefe. Se requieren las funciones de `portal.sql` y `portal-staff-accounts.sql`.
2. Ejecuta [database/impulsa.sql](../database/impulsa.sql) completo en el editor SQL de Supabase. La migración es repetible, habilita RLS, revoca acceso público y habilita la función solo para el servidor. No crea participantes, fechas ni campañas abiertas. En una instalación con permisos personalizados revisa también [portal-access.sql](../database/portal-access.sql).
3. Verifica las variables del servidor en Vercel. Reutiliza las configuradas para el portal y el buzón. Guarda los secretos solo en la configuración del servidor. Nunca utilices prefijos `VITE_` ni pegues claves en un repositorio o chat.
4. Instala con `npm ci` en Node 24, incluyendo las dependencias opcionales de Sharp para la plataforma de destino. Usa `npm run check:release -- --production` en un entorno con las variables del despliegue. Comprueba presencia y formato. Para probar entrega y acceso reales, usa primero un despliegue de pruebas con base aislada y buzón controlado. Despliega de nuevo si cambiaste variables.
5. En `/admin` entra con la cuenta individual del jefe. Abre **Impulsa Panamá** y guarda **Crear borrador**. La plantilla propone $2,000 en servicios y deja las fechas vacías. El botón de vista previa abre la versión guardada, con el envío deshabilitado. Ninguna prueba local publica una convocatoria.

| Variable | Configuración |
| --- | --- |
| PORTAL_ENABLED | `true` tras instalar las funciones |
| SUPABASE_URL | URL HTTPS del proyecto del portal |
| SUPABASE_SERVICE_ROLE_KEY | Clave privada del servidor del mismo proyecto |
| ADMIN_PASSWORD | Contraseña segura del portal, mínimo 12 caracteres |
| ADMIN_SESSION_SECRET | Secreto aleatorio independiente, mínimo 32 caracteres |
| SMTP_HOST, SMTP_PORT | Servidor del buzón, puerto 465 con TLS o 587 con STARTTLS |
| SMTP_USER, SMTP_PASS | Dirección del remitente y contraseña SMTP |
| ANTISPAM_SECRET | Clave aleatoria independiente recomendada. Si se omite, se usa el secreto del servidor de Supabase con un contexto propio |
| PUBLIC_SITE_URL | `https://www.jeycee.shop` en producción para los enlaces del portal |

No hacen falta una cuenta de Resend, un bucket público ni otro proveedor de autenticación.

## Publicación bajo control del jefe

- Configura inicio y cierre en hora de Panamá. Revisa y adapta las bases y el aviso con quien corresponda antes de aprobarlos. Define elegibilidad, tratamiento de datos y fotografías, plazos de conservación y eliminación, contacto, criterios y comunicación de resultados. Comprueba que el presupuesto y las preguntas frecuentes concuerden con las condiciones. La plantilla es un borrador de trabajo.
- Marca la revisión, elige activar, guarda y confirma. La convocatoria se publica en `/impulsa` y queda fuera del menú principal. El banner de inicio está desactivado temporalmente, incluso con una convocatoria activa. Para recuperarlo, cambia `showImpulsaBanner` a `true` en `src/home.js`. Si la fecha inicial es futura, el contador muestra cuánto falta para abrir. La base acepta envíos desde el inicio y hasta antes del cierre.
- Pausar interrumpe las postulaciones. Al llegar el cierre, la base rechaza envíos incluso desde pestañas antiguas. **Finalizar** cierra definitivamente la edición y permite publicar beneficiarios. Puedes crear más borradores y mantener una sola edición activa o pausada. La página pública representa la última edición publicada.
- Tras revisar una solicitud, registra tus observaciones y puntúa necesidad, viabilidad e impacto de 1 a 5. La decisión es manual. Para marcar Seleccionada o Servicio entregado, asigna al menos un servicio y su valor. Ambos estados consumen presupuesto, sin doble cargo al cambiar de estado. La base valida el saldo bajo bloqueo y rechaza versiones obsoletas.
- Pide autorización explícita por escrito. Guarda el respaldo en un lugar privado y registra la fecha y el medio en la ficha. Al finalizar, marca publicar y confirma. Solo aparecen nombre comercial y servicios. Desmarca y guarda para retirar el anuncio. Para testimonios, imágenes o un caso de estudio solicita un permiso adicional.

## Tratamiento de los datos

Cada edición admite una postulación por correo, WhatsApp o Instagram normalizados. Las respuestas pasan por validación del servidor, reto firmado con uso único al registrar, campo trampa y límites de frecuencia. La base conserva una copia de las bases y del aviso aceptados. Los dos permisos de marketing son independientes. Usa los filtros de permiso por canal para las exportaciones y registra las bajas en la ficha. Actualiza también las listas externas tras una baja.

Hasta tres imágenes de 8 MB cada una en el navegador. Se reducen antes del envío y se validan y recodifican como JPEG sin metadatos en el servidor. La base guarda hasta 850 KB por imagen en una tabla privada. Dimensiona el espacio y las copias de seguridad antes de abrir. La descarga Excel o CSV respeta los filtros, incluye información personal y observaciones y excluye el contenido de las fotos. Limita el acceso a los archivos exportados y elimínalos cuando ya no se necesiten. Establece una rutina de limpieza de registros, adjuntos, copias y exportaciones acorde al aviso aprobado. La eliminación de una postulación en la base elimina sus imágenes en cascada.

El código JC-IMP se genera en la base. La inscripción persiste aunque falle SMTP. La ficha permite reenviar al correo registrado. La aceptación del servidor SMTP no garantiza llegada a la bandeja de entrada.

## Métricas y pruebas

La tasa usa postulaciones recibidas entre cargas registradas durante el periodo abierto. Una recarga puede contar otra vez y una visita bloqueada puede faltar. El informe muestra la fecha local de postulación, solicitudes por servicio, provincia, categoría, estado y UTM. Los permisos por canal pueden coincidir en una misma persona.

Usa enlaces etiquetados como `https://www.jeycee.shop/impulsa?utm_source=instagram&utm_medium=social&utm_campaign=impulsa`. Para otras publicaciones cambia la fuente a `facebook` o `whatsapp` y usa el medio que corresponda. No incluyas nombres, teléfonos o correos en esos parámetros. La procedencia se toma de la URL, sin adivinarla.

- `npm test` prueba el esquema SQL, permisos, validaciones, duplicados, cambios de estado, presupuesto, archivos, consentimiento y separación de información pública.
- `npm run test:browser` compila y recorre el portal y la postulación con Chromium, PostgreSQL local y transporte SMTP aislado. Vite solo no sirve funciones Vercel.
