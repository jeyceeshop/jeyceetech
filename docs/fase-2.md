# Jey Cee · Fase 2 de la experiencia comercial

Pruebas del 12 de diciembre de 2026. Rama local `pruebas/auditoria-jey-cee`, sobre `48f9c75`. Sin publicación, cambios en Supabase alojado, consultas a datos de clientes, cobros ni envíos externos.

## Recorrido de aceptación

1. Desde la portada, entrar en **Calcular la inversión de mi proyecto**. También hay entradas en `/planes` y las 21 fichas. En `/servicios#cotizador` se elige el objetivo, el servicio y el alcance. El catálogo de esa publicación aporta precios, periodicidad, inclusiones y exclusiones.
2. Con las tarifas de prueba, elegir Desarrollo web VIP y escribir 550 USD. El importe de 981 USD supera el límite en 431 USD. Desplegar la alternativa muestra qué incluye Pro. Solo al elegir el cambio se selecciona Pro por 531 USD, con el descuento del 10 % aplicado una vez a 590 USD. Verificar que Business se cotiza a medida y que un importe mensual se reconoce como tal.
3. Abrir el enlace compartido. Conserva el servicio y el plan, muestra el precio vigente y omite el presupuesto. Este valor permanece en el formulario y se vacía al cambiar la modalidad de cobro. El botón de WhatsApp prepara el servicio y el plan. La solicitud formal usa el formulario existente y el servidor vuelve a calcular el precio. Las tarifas de terceros e impuestos se acuerdan en la propuesta.
4. Tras enviar el formulario, guardar la referencia. En `/admin`, con una cuenta individual autorizada, abrir **Comercial → Agendar**. Verificar referencia, responsable sugerido y etiqueta Comercial antes de guardar la tarea. Abrir la ficha existente para preparar y enviar la propuesta.
5. En `/seguimiento`, recuperar la última referencia de este navegador o escribirla. Confirmar el contacto para acceder a la propuesta. Revisar importe y vigencia, enviar un mensaje y aceptar la versión correspondiente o solicitar ajustes. Actualizar el estado desde el botón o mediante la lectura automática firmada. Al cerrar la consulta, el portal limpia la conversación y el contacto de la pantalla.
6. Registrar con el permiso de pagos una confirmación de prueba sobre la propuesta aceptada. Confirmar que cliente y equipo ven el cambio. El envío de la propuesta y la aceptación tienen estados propios. El registro de una confirmación no ejecuta un cargo al cliente.

El cotizador usa reglas deterministas. Muestra el plan elegido o el de menor precio publicado, compara centavos y propone el de mayor precio que cabe en el presupuesto cuando la selección lo supera. Expone los entregables de la alternativa porque el alcance varía. El cliente decide el cambio. Si ningún importe cabe o el plan requiere una propuesta a medida, evita inventar una tarifa.

## Criterios del panel Comercial

- La unidad es una **referencia**. Una empresa con dos solicitudes genera dos oportunidades. Entran pedidos, consultas de cotización, asesoramiento, marketing y VIP, así como cualquier solicitud con propuesta. Soporte ordinario sin propuesta, visitas y clics de WhatsApp se excluyen.
- El mes se determina por la fecha de ingreso en `America/Panama`. El historial incluye las archivadas y canceladas para conservar el denominador. Los filtros de etapa afectan la lista de 20 resultados por página. Los indicadores resumen todo el período seleccionado.
- Se considera enviada una referencia con al menos un envío. Una referencia con varias versiones cuenta una vez. Se prioriza la propuesta aceptada, después una enviada vigente y después el borrador. El informe distingue casos cancelados, pendientes y que requieren revisión.
- **Conversión a pago** divide las referencias con propuesta aceptada y pago confirmado entre todas las oportunidades del período. Sin oportunidades se muestra un guion. El importe suma el total de esas propuestas por mes de captación. El módulo Finanzas mantiene su criterio contable por fecha de movimiento. El 50 % y los $531 de las capturas se calcularon con dos oportunidades ficticias y una venta simulada.
- Se señalan ajustes, seguimientos pendientes de hoy o vencidos, propuestas a 48 horas del vencimiento y casos inactivos durante 48 horas sin seguimiento visible. La actividad considera la fecha más reciente de la ficha y la propuesta seleccionada. Se excluyen de las alertas las fichas archivadas, pagadas y canceladas. Validar estos criterios con dirección antes de publicar.
- La vista de lectura reutiliza `portal_entries`, `portal_quotes`, `portal_tasks` y las sesiones. Solo se guarda una nueva tarea al confirmar el formulario de agenda. El flujo conserva los módulos actuales de mensajes, archivos, equipo, pagos, finanzas, contenido y reseñas.

## Revisión defensiva del acceso

| Perfil | Resultado esperado |
| --- | --- |
| Visitante o cliente | Acceso por los formularios y la API. Propuesta privada hasta verificar el contacto. Las notas internas permanecen fuera del portal del cliente. |
| `anon` y `authenticated` en la base | Sin acceso directo a las tablas, secuencias ni funciones de aplicación del esquema de prueba. Seguridad por fila en las 16 tablas. |
| Cuenta sin sesión, sesión revocada o sin ambos permisos | Sin acceso a Comercial. La operación exige una cuenta individual válida incluso si existe el acceso antiguo. |
| Solicitudes y Propuestas | Consulta referencias, valores de propuestas y conversión. Sin permiso de Agenda, se omiten las fechas de seguimiento y la acción de agendar. |
| Con Agenda adicional | Puede programar una tarea sobre la referencia. La confirmación del pago conserva su permiso independiente. |
| Dirección | Acceso al resumen, las fichas y los controles de equipo y finanzas vigentes. |
| `service_role` | Permiso de ejecución de la función comercial desde el servidor. La función comprueba de nuevo la sesión y el perfil. Las claves de este rol deben permanecer únicamente en el servidor. |

La API protege el método y los filtros. La función SQL fija la ruta de búsqueda, utiliza las tablas con su esquema explícito y recibe el identificador de sesión procesado por el servidor. Comercial omite correo, teléfono, contenido, credenciales y texto de mensajes en su respuesta. Se simuló una concesión adicional a los roles públicos y se comprobó su retirada. Se revisaron el carácter privado del contenedor de tareas y la política restrictiva del script. El simulador reproduce el contrato SQL de Storage. Las políticas efectivas del proyecto remoto y sus posibles personalizaciones siguen pendientes de verificación.

## Evidencias y repetición

Usar Node.js 24 y un ejecutable de Chromium. El ensayo privado carga los controladores del repositorio y PGlite en memoria. Intercepta las peticiones del navegador y simula los servicios externos. Se puede indicar otra ruta con `CHROMIUM_PATH` y guardar capturas con `JC_SCREENSHOTS`.

```sh
npm ci
npm test
npm run test:browser
```

| Control | Resultado local |
| --- | --- |
| Instalación | Node.js 24.22.3. Instalación limpia con `npm ci` en modo sin conexión usando caché, sin modificar el catálogo. |
| Pruebas de Node | 73 aprobadas, 0 fallidas y 0 omitidas. Incluyen idempotencia, precios, caducidad, antispam, sesiones, autorizaciones, propuestas, archivo, pagos, tareas, archivos y contenido. |
| Base desechable | Se ejercitaron los 17 archivos SQL del repositorio, incluidos scripts históricos. Se repitieron los dos nuevos scripts. Se comprobó la restricción de lectura y ejecución con los roles de prueba. |
| Compilación incluida en `test:browser` | `npm run build` generó 49 HTML y 39 URL indexables. Pasaron enlaces, recursos, canónicas, exclusiones, mapa del sitio y datos estructurados. |
| Pantallas públicas | 39 rutas × 320, 390, 768, 1024 y 1440 px. Un H1 en cada página y 195 combinaciones sin desbordamiento horizontal. |
| Chromium privado | 84 combinaciones accesibles desde el cotizador, enlace sin presupuesto, selección de plan y recorrido de solicitud a pago. Contacto, soporte, consulta, mensajes, envío de reseña pendiente, agenda y filtros. Se comprobó la apertura de Contenido, Finanzas y Equipo, y la salida del portal. |
| Accesibilidad automática | axe sin infracciones detectadas en portada, cotizador, seguimiento verificado y Comercial a 390 y 1440 px. También se revisaron ocho rutas públicas en esos dos anchos. La tabla de entregables permite enfocar su área desplazable. |
| Rendimiento de portada | Medianas locales de tres cargas por tamaño con 1,6 Mbps, latencia de 100 ms y CPU 4 veces más lenta. LCP de 1,144 s a 390 px y 1,180 s a 1440 px. CLS 0 en las seis cargas. Cuerpos de recursos codificados de 132 504 y 218 356 bytes. |
| Demostración HTML | Verificados comparación y cambio de plan, tres destinos simulados y nueve capturas, sin conexión, a 320, 390, 768 y 1440 px. |

Los ensayos de navegador se encuentran en [private-browser.mjs](../tests/private-browser.mjs). Los casos de permisos y cálculos se encuentran en [sales.test.js](../tests/sales.test.js) y [workspace-fixture.js](../tests/workspace-fixture.js). El comando de navegador reproduce el recorrido y el control de anchos. Las mediciones de rendimiento y la demostración se realizaron por separado. Estos resultados de laboratorio no certifican accesibilidad ni rendimiento de campo.

## Antes de una publicación

1. En un proyecto Supabase de pruebas aislado y sin datos reales, comprobar la versión de solicitudes, propuestas, cuentas individuales, archivo, confirmación de pagos y agenda. Revisar permisos personalizados, dependencias y respaldo. Evitar reproducir los scripts históricos sobre un proyecto existente.
2. Para ese esquema actualizado, las dos migraciones nuevas son [portal-access.sql](../database/portal-access.sql) y [portal-sales.sql](../database/portal-sales.sql). La primera activa seguridad por fila y limita concesiones directas en los objetos de Jey Cee. La segunda agrega la función de consulta y dos índices. La modificación de [reviews.sql](../database/reviews.sql) da el mismo tratamiento a instalaciones nuevas. No hace falta repetir ese archivo si Reseñas ya existe.
3. Probar desde un servidor privado que apunte únicamente al proyecto de ensayo. Validar permisos reales de tablas, secuencias, columnas y funciones, políticas del contenedor privado, caducidad de URL firmadas, entrega SMTP a buzón de prueba, contenido de WhatsApp en dispositivo y navegación en Safari, Android y lector de pantalla. Verificar los controles de cuentas, finanzas y permisos con distintos empleados de prueba. No se ha efectuado una transferencia bancaria ni una entrega real de mensajes.
4. La salida a producción requiere aprobación independiente. Antes de cualquier despliegue conservar el artefacto previo y el estado de los permisos. Si hay incidencias, volver al artefacto anterior y revisar permisos de servidor con el responsable de la base. Mantener las restricciones públicas y los registros existentes.

## Siguiente oportunidad de diferenciación

- **Expediente de proveedor** a partir de una propuesta aceptada, con versión, hitos y comprobantes autorizados para el área de compras del cliente. Medir tiempo de aceptación a pago.
- **Revisión visual de entregas** con comentarios anclados a una captura y asociados al ticket ya abierto. Medir rondas hasta aprobación. Requiere definir permisos de archivos de cliente antes de activarlo.

Estas dos posibilidades quedan para evaluación posterior. La versión actual permite comparar el alcance, compartir una selección sin presupuesto y dar seguimiento desde la misma referencia.
