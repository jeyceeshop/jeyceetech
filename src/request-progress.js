import {esc} from './portal-ui.js';

const milestones = [
 {label:'Solicitud recibida', next:'Te toca a ti guardar la referencia. Jey Cee revisará el alcance y preparará los próximos pasos.'},
 {label:'Propuesta enviada', next:'Te toca a ti revisar la propuesta y aceptarla o pedir ajustes.'},
 {label:'Propuesta aceptada', next:'Te toca a ti seguir las condiciones de pago acordadas. Jey Cee verificará el pago.'},
 {label:'Pago confirmado', next:'Jey Cee te indicará los próximos pasos según las condiciones acordadas.'}
];

export function requestProgress(reference, {quote, verifyContact=false, emailOnly=false, showReference=true,showQuote=true}={}) {
 const current = quote?.status === 'accepted' ? (quote.paid_at ? 3 : 2)
  : quote?.sent_at ? 1 : 0;
 let next = milestones[current].next;
 if (quote?.status === 'changes_requested') next = 'Jey Cee revisará los ajustes que solicitaste y te indicará cuándo hay una nueva propuesta.';
 if (['expired','withdrawn','superseded'].includes(quote?.status)) next = 'La propuesta anterior ya no está disponible para aceptar. Consulta con Jey Cee para confirmar los próximos pasos.';
 if (verifyContact) next = 'Confirma tu correo o teléfono para revisar la propuesta y los próximos pasos.';
 if (emailOnly) next = 'Guarda la referencia. Jey Cee revisará tu solicitud. Si quieres consultar los próximos pasos, usa WhatsApp.';
 return `<section class="request-progress" aria-label="Etapas de tu solicitud">
  <p><strong>Siguiente paso:</strong> ${next}</p>
  ${showReference ? '<p><strong>Referencia:</strong> '+esc(reference)+'</p>' : ''}
  ${showQuote&&quote ? '<p><strong>Propuesta:</strong> '+esc(quote.number)+'</p>' : ''}
  <ol>${milestones.map(({label},index)=>`<li${verifyContact ? '' : index === current ? ' aria-current="step"' : index < current ? ' class="is-complete"' : ''}>${label}</li>`).join('')}</ol>
 </section>`;
}
