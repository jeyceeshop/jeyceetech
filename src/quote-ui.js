import {esc,dateLabel} from './portal-ui.js';
import {centsLabel,quoteStatusLabels,quoteStatus} from './proposals.js';
export function quoteCard(q,{admin=false}={}){const d=q.document,status=quoteStatus(q);return `<article class="quote-card"><div class="admin-detail-head"><div><span class="eyebrow">${esc(q.number)}</span><h3>${esc(d.title)}</h3></div><span class="portal-badge">${q.paid_at?'Pago confirmado':quoteStatusLabels[status]||esc(status)}</span></div>${d.summary?'<p>'+esc(d.summary)+'</p>':''}<div class="quote-table-scroll" tabindex="0" role="region" aria-label="Entregables y precios de ${esc(q.number)}"><table class="quote-table"><thead><tr><th>Entregable</th><th>Cant.</th><th>Precio unitario</th><th>Importe</th></tr></thead><tbody>${d.items.map(i=>`<tr><td>${esc(i.description)}</td><td>${i.quantity}</td><td>${centsLabel(i.unitPriceCents)}</td><td>${centsLabel(i.quantity*i.unitPriceCents)}</td></tr>`).join('')}</tbody></table></div><dl class="quote-totals"><div><dt>Subtotal</dt><dd>${centsLabel(d.subtotalCents)}</dd></div><div><dt>Impuestos (${d.taxBasisPoints/100}%)</dt><dd>${centsLabel(d.taxCents)}</dd></div><div><dt>Total USD</dt><dd><strong>${centsLabel(d.totalCents)}</strong></dd></div></dl><p><strong>Plazo:</strong> ${esc(d.deliveryTime)}</p><p><strong>Válida hasta:</strong> ${dateLabel(d.validUntil)} · 23:59:59, hora de Panamá.</p><p class="quote-terms"><strong>Condiciones</strong><br>${esc(d.terms)}</p><p class="form-note">Preparada por ${esc(q.staff_name)} · ${esc(q.staff_role)}. La aceptación no confirma pago ni genera una factura.</p>${q.accepted_at?`<p class="quote-accepted">Aceptada por ${esc(q.accepted_by)} · ${dateLabel(q.accepted_at)}. Esta versión se conserva como constancia del acuerdo.</p>`:''}${q.paid_at?`<p class="quote-accepted">Pago verificado por Jey Cee · ${dateLabel(q.paid_at)}.</p>`:''}${q.decision_note?'<p class="quote-terms"><strong>Ajustes solicitados</strong><br>'+esc(q.decision_note)+'</p>':''}${admin?`<p class="form-note">Correo: ${esc({not_requested:'No solicitado · cliente sin correo',pending:'Pendiente de confirmación',sent:'Aceptado por el servidor de correo',failed:'No se pudo confirmar el envío'}[q.mail_status]||q.mail_status)}</p>`:''}</article>`;}

// Only the selected public version is printed, never the thread or the portal forms.
export function printQuote(quote,reference){
 if(!quote)return;
 document.getElementById('print-proposal')?.remove();
 const copy=document.createElement('div');
 copy.id='print-proposal';
 copy.innerHTML=`<div class="print-heading"><b>✦ JEY CEE</b><i>Luxury in Every Detail</i></div>
  <p>Propuesta comercial · Solicitud ${esc(reference)} · ${dateLabel(quote.sent_at)}</p>
  ${quoteCard(quote)}
  <p class="print-contact">Jey Cee · Panamá · business@jeycee.shop · www.jeycee.shop</p>`;
 document.body.append(copy);
 const cleanup=()=>copy.remove();
 window.addEventListener('afterprint',cleanup,{once:true});
 try{window.print();}catch(error){cleanup();throw error;}
}
