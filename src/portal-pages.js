export function adminPage(demo=false){
 return `<div class="admin-view">
  <div class="admin-masthead">
   <a class="admin-wordmark" href="/admin"><img src="/mark.svg" width="26" height="29" alt=""> <span>JEY CEE</span></a>
   <a class="text-link" href="/">Volver al sitio <span aria-hidden="true">↗</span></a>
  </div>
  ${demo?`<aside class="admin-demo-notice"><p><strong>Demostración</strong> · Datos ficticios. Los cambios se borran al recargar.</p><a class="text-link" href="/admin">Ir al acceso privado <span aria-hidden="true">↗</span></a></aside>`:''}
  <div id="admin-app" data-demo="${demo}">
   <section class="admin-sign-in">
    <div class="admin-sign-in-intro">
     <h1>Administración</h1>
     <p>Gestiona solicitudes, organiza las tareas del equipo y mantén al día la web de Jey Cee.</p>
    </div>
    ${demo?'<p role="status">Cargando demostración…</p>':`<div class="panel admin-sign-in-card">
     <h2>Entrar al portal</h2>
     <form id="admin-login" data-portal-form hidden>
      <label>Contraseña de administración
       <input name="password" type="password" required autocomplete="current-password" maxlength="1024" aria-describedby="admin-login-status">
      </label>
      <button type="button" class="portal-small-button" id="admin-show-password" data-reveal="password" aria-pressed="false">Mostrar contraseña</button>
      <button class="button light" type="submit">Iniciar sesión <span aria-hidden="true">↗</span></button>
     </form>
     <form id="admin-pin-login" data-portal-form hidden>
      <label>Usuario<input name="username" required autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40"></label>
      <label>PIN<input type="password" name="pin" inputmode="numeric" pattern="(?:[0-9]{6}|[0-9]{8})" required autocomplete="current-password" maxlength="8" aria-describedby="admin-login-status"></label>
      <button type="button" class="portal-small-button" data-reveal="pin" aria-pressed="false">Mostrar PIN</button>
      <details class="staff-second-factor">
       <summary>Código de autenticación del jefe</summary>
       <label>Código de la aplicación<input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"></label>
      </details>
      <button class="button light" type="submit">Iniciar sesión <span aria-hidden="true">↗</span></button>
     </form>
     <p id="admin-login-status" role="status">Comprobando acceso…</p>
     <a class="text-link" href="/admin/demo">Explorar la demostración <span aria-hidden="true">↗</span></a>
    </div>`}
   </section>
  </div>
 </div>`;
}
export function trackingPage(){return `<div class="page-intro portal-intro"><span class="eyebrow">SEGUIMIENTO / TU PROYECTO, MÁS CERCA</span><h1>Tu servicio.<br><em>En cada paso.</em></h1><p>Consulta el estado de tu solicitud con tu número de pedido o ticket.</p></div><div class="support-navigation"><a href="/soporte">Abrir un ticket</a><a href="/seguimiento" aria-current="page">Ver mis tickets o pedidos</a></div><div class="tracking-layout"><section><form id="tracking-lookup" data-portal-form class="panel"><h2>Consulta tu solicitud.</h2><label>Número de pedido o ticket *<input name="reference" required maxlength="60" autocomplete="off" spellcheck="false" placeholder="Ej.: JC-0001"></label><label>Correo o teléfono de la solicitud (conversación y cotizaciones)<input name="contact" type="text" maxlength="254" autocomplete="off" placeholder="El correo o teléfono que indicaste"></label><p class="form-note">Con tu número puedes ver el estado. Añade tu contacto para leer la conversación y revisar o aceptar tus cotizaciones en una sola consulta.</p><button type="submit" class="button light">Consultar seguimiento ↗</button><p id="tracking-lookup-status" role="status"></p></form><section id="tracking-result" hidden tabindex="-1" aria-label="Estado de tu solicitud"><div id="tracking-summary"></div><p id="tracking-refresh-status" class="form-note" role="status"></p><button type="button" class="portal-small-button" id="tracking-change">Actualizar / consultar otra solicitud</button><h2 class="portal-thread-title">Historial y conversación.</h2><div id="tracking-messages" class="portal-thread" tabindex="0" aria-label="Mensajes de tu solicitud"></div><p class="form-note">Las notas internas del equipo permanecen en administración.</p><aside id="tracking-legacy-help" class="panel" hidden><p>Esta referencia permite consultar el estado. Para continuar la conversación, contacta al equipo con tu número de solicitud.</p><a class="text-link" href="/soporte">Contactar al equipo ↗</a></aside><form id="tracking-verify" data-portal-form class="panel" hidden><h3>Conversación y cotizaciones.</h3><p>Confirma el correo o teléfono de tu solicitud para leer los mensajes y revisar tus cotizaciones.</p><label>Correo o teléfono de la solicitud *<input name="contact" required type="text" autocomplete="off" maxlength="254" aria-describedby="tracking-contact-help"></label><p id="tracking-contact-help" class="form-note">Usa el correo que indicaste o tu teléfono completo con código de país. Este dato no se muestra en el seguimiento.</p><button type="submit" class="button light">Confirmar contacto ↗</button><p id="tracking-verify-status" role="status"></p></form><form id="tracking-message" data-portal-form class="panel"><h3>Escribe al equipo.</h3><label>Tu mensaje *<textarea name="message" required minlength="2" maxlength="3000" rows="4" placeholder="Comparte una consulta, un avance o la información que te solicitamos."></textarea></label><p class="form-note">El mensaje quedará en el historial de esta solicitud, accesible con su número. No incluyas contraseñas, códigos de verificación ni información bancaria.</p><button type="submit" class="button light">Enviar al equipo ↗</button><p id="tracking-message-status" role="status"></p></form></section></section><aside class="panel tracking-help"><span class="eyebrow">TU SERVICIO, AL DÍA</span><h3>Solo necesitas tu número.</h3><p>Usa la referencia que aparece al crear tu pedido o ticket. También puedes abrir el enlace de seguimiento de tu confirmación.</p><h3>¿No encuentras tu solicitud?</h3><p>Revisa que hayas copiado el número completo. Las solicitudes anteriores a la activación del portal pueden no tener seguimiento. Contacta al equipo para que lo revise.</p><a class="text-link" href="/soporte">Pedir ayuda con mi seguimiento ↗</a><p class="form-note">Un estado de servicio no es un comprobante de pago ni una factura.</p></aside></div>`;}
