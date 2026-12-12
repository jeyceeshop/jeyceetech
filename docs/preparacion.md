# Jey Cee · Revisión de salida de las fases 1 y 2

**Dictamen del 12 de diciembre de 2026. Mantener en pruebas.** Revisión local de la rama `pruebas/auditoria-jey-cee`, con las dos fases y las correcciones de cierre. El diagnóstico se realizó antes de integrar en `main`, con datos ficticios y sin cambiar registros externos. La autorización posterior para integrar el código en GitHub no verifica por sí sola el despliegue ni activa las migraciones.

La lectura ordinaria de la portada pública se detuvo en el proxy de esta red (CONNECT 403). Es un resultado del entorno de revisión. No demuestra que jeycee.shop responda con error. La revisión de la parte pública corresponde al código y al catálogo predeterminado renderizado localmente. El gestor instalado, los servicios alojados, las métricas de visitantes y el posicionamiento real no se pudieron cotejar.

## Decisión y cálculo

**68 de 100 puntos.** Se definieron 50 controles de aceptación de igual valor, dos puntos si hay evidencia y cero cuando falta. Pasaron 34 controles locales. Los 16 controles de operación y validación externa conservan cero puntos hasta obtener evidencia. Una prueba de contrato solo suma en su propio control local. Cada verificación de proveedor se exige por separado. El porcentaje es una valoración interna de preparación, sin valor estadístico sobre fiabilidad o seguridad. Ninguna puntuación compensa un crítico abierto.

| Área | Evidencia local | Pendientes | Identificadores |
| --- | ---: | ---: | --- |
| Marca y experiencia | 5 | 1 | I1 |
| Cotización y contratación | 6 | 1 | C1 |
| Operación y finanzas | 5 | 2 | C2, I2 |
| Seguridad y privacidad | 5 | 3 | C3, C4, I3 |
| Supabase y archivos | 4 | 3 | C5, C6, C7 |
| Canales y pagos | 3 | 3 | C8, C9, I4 |
| SEO, velocidad y accesibilidad | 4 | 1 | I5 |
| Entrega y continuidad | 2 | 2 | C10, I6 |
| Total | 34 | 16 | 10 críticos y 6 importantes |

Para considerar operativa la plataforma completa se recomienda resolver los diez críticos, corregir los fallos de aceptación que surjan y acordar el tratamiento de los seis importantes. Por prioridad técnica, empezar por C10 y C5 en aislamiento. A continuación ejecutar C4, C6, C7, C8 y C1. Dirección puede resolver C2, C3 y C9 en paralelo. La integración en la rama principal puede activar el despliegue automático de Vercel. Las operaciones con datos reales se gestionan por separado.

## Lista de aceptación pendiente

Registrar por control fecha, responsable, entorno, resultado, referencia a la evidencia protegida y cualquier desviación. No copiar contraseñas, números de cuenta, archivos ni información de clientes a este documento.

### Críticos

- [ ] **C1 · Recorrido integrado** (Comercial y QA). En una instancia aislada, crear una consulta y llevarla a propuesta, solicitud de cambios, aceptación y pago manual ficticio. Cotejar referencias, importes y estados desde dos cuentas.

- [ ] **C2 · Datos legales y facturación** (Dirección y contabilidad). Confirmar razón social, RUC y DV si proceden, emisor, impuestos y mecanismo de facturación. Aprobar los textos y una factura de muestra con datos ficticios.

- [ ] **C3 · Privacidad y conservación** (Dirección y asesoría legal). Identificar al responsable de los datos. Aprobar proveedores, plazos de conservación, eliminación, atención de derechos e incidentes. Revisar privacidad y condiciones para Panamá.

- [ ] **C4 · Acceso y recuperación** (Dirección y TI). Validar altas, baja y revocación en el alojamiento privado. Probar recuperación de dirección, segundo factor en proveedores y control adicional para el acceso privilegiado. Documentar el acceso alternativo autorizado.

- [ ] **C5 · Supabase aislado** (TI). Preparar un proyecto exclusivo de pruebas. Confirmar esquema, roles, RLS, funciones y permisos efectivos. Ensayar las dos migraciones nuevas con datos ficticios y verificar el acceso del servidor.

- [ ] **C6 · Archivos privados** (TI y operaciones). Subir y descargar un PDF de prueba. Comprobar límite de 50 MB, acceso permitido y denegado por rol, caducidad de enlaces firmados y eliminación en Storage. Revisar dominio y CORS.

- [ ] **C7 · Restauración** (TI). Restaurar una copia del entorno de pruebas en otra instancia aislada. Recuperar registros y archivos, comprobar integridad, tiempos y punto de recuperación aceptables.

- [ ] **C8 · Private Email** (TI y comercial). Usar buzones controlados para verificar recepción, respuesta, remitente, destinatario de cada área, propuesta, reenvío y avisos. Revisar SPF, DKIM y DMARC en cabeceras de entrega.

- [ ] **C9 · Yappy y beneficiario** (Dirección y tesorería). Confirmar por canal oficial titular, número receptor y responsable de conciliación. Ensayar con comprobante ficticio y registrar una sola confirmación. No transferir fondos en esta revisión.

- [ ] **C10 · Entorno y reversión** (TI). Aislar el despliegue privado y sus secretos, comprobar dominios, rutas, descarga de recursos y redirecciones. Repetir la instalación e inspeccionar los avisos. Ensayar la vuelta a la versión previa y confirmar compatibilidad con el esquema.

### Importantes

- [ ] **I1 · Contenido y permisos** (Dirección creativa). Aprobar el contenido publicado del gestor, tarifas, logotipo, vacantes y autorización de Alheir. Conservar constancia de los recursos y textos autorizados.

- [ ] **I2 · Conciliación mensual** (Finanzas). Cruzar una venta ficticia con su registro de caja y los pagos al equipo. Documentar anticipos, devoluciones y el control manual del crédito de asesoría para impedir un segundo uso.

- [ ] **I3 · Revisión del despliegue** (TI). Comprobar cabeceras entregadas, cookies Secure, permisos del equipo, límites distribuidos de abuso y avisos de dependencias vigentes. Registrar versión, fecha y medidas adoptadas.

- [ ] **I4 · WhatsApp** (Comercial). Abrir los enlaces desde móvil y escritorio con cuentas de prueba. Confirmar número, acentos, servicio, nivel y referencia. No incluir presupuesto ni datos del brief en la consulta de estado.

- [ ] **I5 · Dispositivos físicos** (Diseño y QA). Repetir el recorrido en iPhone con Safari, Android con Chrome, tablet y escritorio. Probar lector de pantalla, teclado, ampliación, PDF y regreso del navegador. Documentar incidencias y resolución.

- [ ] **I6 · Monitorización y capacidad** (TI y dirección). Probar alertas de errores de formularios, fallos de correo y disponibilidad. Ensayar carga en aislamiento, fijar umbrales, horario y responsable de respuesta. Preparar Search Console y la revisión de métricas de campo.

## Evidencia de la versión candidata

### Marca y experiencia

- [x] La portada conserva la identidad visual y «Luxury in Every Detail».
- [x] El menú separa la captación del acceso de clientes.
- [x] Las fichas exponen alcance, exclusiones y precio por período.
- [x] El portafolio distingue el caso publicado de los cuatro conceptos.
- [x] Las reseñas piden una valoración explícita y admiten moderación sin sesgo por estrellas.

### Cotización y contratación

- [x] Se verificaron las 84 combinaciones y el destino de cada selección.
- [x] El descuento se aplica una vez. Business admite cotización a medida.
- [x] La alternativa conserva el alcance elegido hasta que el usuario acepta cambiar. El enlace omite el presupuesto.
- [x] El servidor valida el brief, vuelve a calcular la tarifa y controla reintentos.
- [x] El borrador propone la base guardada y el crédito de asesoría queda pendiente de revisión.
- [x] El cliente verificado puede responder, consultar el pago e imprimir solo su propuesta.

### Operación y finanzas

- [x] El panel agrupa oportunidades por referencia y mes de ingreso en Panamá.
- [x] Se verificaron los filtros, la paginación y la exclusión de soporte ordinario.
- [x] El seguimiento comercial genera una tarea vinculada en la agenda actual.
- [x] El cálculo de la propuesta redondea impuestos en centavos. La aceptación y el pago son pasos distintos.
- [x] Se probó registrar y retirar movimientos y un pago directo de $38 con visibilidad limitada al empleado asignado.

### Seguridad y privacidad

- [x] La sesión utiliza cookie HttpOnly y SameSite Strict. La configuración de producción solicita Secure.
- [x] Las cuentas individuales usan PIN protegido, límites de intentos y permisos por función.
- [x] Las solicitudes con referencia corta sin contacto reciben solo referencia y estado, sin plan ni fechas.
- [x] La interfaz permite olvidar la referencia y retira el panel tras recibir sesión caducada.
- [x] El navegador de prueba aplicó la política de contenido y validó scripts, formularios y navegación.

### Supabase y archivos

- [x] Los 17 scripts se ejercitaron en una base PGlite desechable, sin usar datos reales.
- [x] Las 16 tablas del esquema público de prueba tienen seguridad por fila.
- [x] Los roles públicos de la prueba carecen de permisos directos de aplicación. El acceso comercial se comprueba en API y SQL.
- [x] Se probó el contrato de adjuntos privados, límite de 50 MB y separación por tarea mediante respuestas simuladas.

### Canales y pagos

- [x] El formato de correo se generó localmente con HTML, texto alternativo, marca y rutas por área.
- [x] Los ensayos de error separan el registro en el portal de la entrega SMTP.
- [x] Se verificaron el texto y el destino de WhatsApp y la recepción de una reseña pendiente en un adaptador local.

### SEO, velocidad y accesibilidad

- [x] La compilación auditó 49 HTML, 39 rutas indexables, enlaces, mapa del sitio y datos estructurados.
- [x] Las 39 rutas se comprobaron en cinco anchos sin desbordamiento horizontal.
- [x] Se ejecutó axe en dos tamaños sobre las rutas públicas y las pantallas clave de la aplicación.
- [x] Se midieron LCP y CLS en seis cargas de portada en un laboratorio local.

### Entrega y continuidad

- [x] Se reprodujo la instalación limpia, compilación y ejecución de la suite en Node.js 24.
- [x] Se probó el verificador local de configuración con valores ficticios y se ensayaron contingencias de catálogo.

## Cambios y límites

- **Precio y propuesta.** Un borrador nuevo de un pedido toma la base registrada y el nombre del plan. Se permite editarlo y el equipo tiene que concretar los entregables, impuestos y condiciones. Un pedido Business sin tarifa necesita una cotización manual. El descuento no se repite. La asesoría de $20 se solicita para revisión. El crédito no se descuenta automáticamente. Ejemplo local con Desarrollo web Pro de $590 a $531 y saldo posible de $511 si se acredita la asesoría. El sistema todavía necesita conciliación manual para impedir reutilizaciones entre propuestas.
- **Acceso y datos.** El nuevo atajo de navegador solo guarda la última referencia corta. La opción de olvido elimina la clave de referencias guardadas por este sitio. No borra el historial del navegador, los registros del portal ni los correos. Al recibir una respuesta 401 de una operación de trabajo, el panel descarta su vista privada. La caducidad no implica borrado instantáneo en otra pantalla sin actividad. Verificar un correo o teléfono por coincidencia de dato tampoco prueba posesión del canal. Para proyectos de mayor sensibilidad conviene una confirmación temporal por correo o autenticación reforzada.
- **Ventas y caja.** Comercial mide el porcentaje de solicitudes de la cohorte de captación en Panamá con propuesta aceptada y pago confirmado. Los importes corresponden a esas propuestas. La fecha y el movimiento de caja se gestionan aparte en Finanzas. No equiparar visitas, clics, clientes únicos e ingresos. Los mensajes de WhatsApp y las respuestas por correo no se importan automáticamente. Los pagos por Yappy requieren confirmación manual. El portal no emite facturas fiscales.
- **Disponibilidad y marca.** Ante fallo de lectura del contenido publicado, la página de contingencia responde 503 con reintento y contacto directo. Si falla la actualización de catálogo en la solicitud, se retiran el formulario y el precio de reserva. Queda un riesgo de dependencia de la base en las rutas públicas. Medir consultas y tiempos antes de añadir caché. Cualquier caché debe invalidarse al publicar y separar contenido público y privado.
- **Controles del navegador.** La política de contenido limita scripts y formularios al mismo origen. Se mantienen estilos en línea por la interfaz existente. Las conexiones del navegador permiten el dominio propio y proyectos HTTPS bajo Supabase. Si el almacenamiento usa un dominio personalizado habrá que autorizar su origen exacto y volver a probar archivos. Se restringieron las redirecciones de solicitudes del servidor que llevan credenciales de almacenamiento.
- **Opiniones.** El cliente elige las estrellas. La compilación evita presentar el modo de desarrollo como alternativa pública y ofrece contacto privado si no hay servicio. La moderación se mantiene en Supabase. Evitar reseñas inventadas o métricas sin autorización.

## Pruebas del 12 de diciembre

| Ejecución | Evidencia |
| --- | --- |
| Node.js 24.22.3 y `npm ci` | Instalación limpia sin red desde caché. npm avisó del script de instalación de esbuild. Revisarlo al mantener las dependencias. Sin evaluación en línea de avisos de seguridad vigentes. |
| `npm test` | 78 pruebas aprobadas, sin fallos ni omisiones. Incluyen precios, redondeo, idempotencia, antispam, generación MIME, RLS, autorizaciones, propuestas, seguimiento, adjuntos, calificaciones de tareas y finanzas. |
| `npm run test:browser` | Incluye `npm run build` y la auditoría SEO. Chromium con peticiones interceptadas, controladores de la aplicación, PostgreSQL local en PGlite, adaptadores simulados de PostgREST y correo. Ningún envío externo. |
| Recorrido de navegador | Cotizador, 84 destinos de planes, solicitud de crédito, pedido, agenda, propuesta, verificación, mensaje, aceptación, confirmación ficticia e impresión de una propuesta. Alta y baja de un movimiento y un pago directo. Visibilidad por empleado, salida de sesión en otra pestaña, contacto, soporte, reseña moderada pendiente y contingencias. |
| Interfaz | 39 rutas a 320, 390, 768, 1024 y 1440 px. 195 combinaciones sin desbordamiento, con un H1 por ruta. El ensayo adicional tampoco registró imágenes rotas ni errores de ejecución. |
| axe | Sin infracciones detectadas en la selección de reglas WCAG A y AA sobre 39 rutas públicas a 390 y 1440 px y 12 estados de interfaz en los mismos anchos. Algunas vistas se solapan. Se corrigieron el nombre del botón de impresión y la descripción de días de agenda. Requiere validación manual. |
| Portada en laboratorio | Chromium, tres cargas por ancho, 1,6 Mbps, latencia de 100 ms y CPU 4 veces más lenta. LCP móvil de 1072, 1116 y 1076 ms, mediana 1076. Escritorio de 1180, 1140 y 1112 ms, mediana 1140. CLS móvil 0 y escritorio 0,00019. Cuerpos codificados de 132 501 y 218 353 bytes. Artefactos servidos en local con compresión, sin tiempo real de Vercel ni Supabase. No se midió INP de visitantes. |
| `npm run check:release` | Resultado pendiente esperado en este entorno. No dispone de configuración de portal, proyecto Supabase, acceso administrativo, correo ni dominio de pruebas. No se infiere cuál es la configuración de producción. |

### Repetición y despliegue futuro

1. En Node 24, ejecutar `npm ci`, `npm test` y `npm run test:browser`. Se necesita Chromium. `CHROMIUM_PATH` permite cambiar su ruta y `JC_SCREENSHOTS` guarda capturas y una propuesta de prueba fuera del repositorio. El navegador prueba los recorridos y los anchos. La campaña ampliada de axe en las 39 rutas y las mediciones de velocidad se ejecutaron por separado.
2. En el servidor privado de integración y solo con secretos de ensayo, ejecutar `npm run check:release`. Comprueba variables sin imprimir sus valores ni conectar con proveedores. Su variante `npm run check:release -- --production` contrasta el origen canónico en un entorno autorizado. Ambos comandos son diagnósticos. Un resultado correcto no acredita entrega, acceso, proveedor o publicación.
3. Sobre una base aislada con el esquema existente actualizado, contrastar [portal-access.sql](../database/portal-access.sql) y [portal-sales.sql](../database/portal-sales.sql) con las políticas personalizadas. Ver dependencias en [Fase 2](fase-2.md). El cierre no introduce otra migración. No reproducir en bloque los 17 archivos históricos sobre una instalación existente.
4. Conservar el artefacto previo y una copia recuperable de permisos y datos, definir responsable y ventana de reversión. Si la prueba falla en recepción de solicitudes, privacidad o importes, detener la salida y volver al artefacto anterior solo en el entorno de prueba. Comprobar compatibilidad de la base por separado. No restablecer permisos públicos ni descartar operaciones legítimas automáticamente.

## Después del cierre

**Recomendables.** Reunir dos casos reales con permiso y resultados medidos, detallar entregables de cada propuesta antes de enviarla, medir tiempo a primera respuesta y a aceptación, y preparar atribución de origen con consentimiento. En Search Console revisar cobertura, páginas canónicas y consultas locales de Panamá. Confirmar el presupuesto de carga con datos de campo una vez autorizada la salida.

**Opcionales.** Piloto bilingüe para compras regionales, comentarios anclados a entregables y expediente de proveedor. La integración bancaria, bandeja unificada y chat en vivo requieren cada uno responsable, disponibilidad y controles propios. Evaluarlos tras comprobar la demanda.
