import {priceLabel} from './pricing.js';
import {orderPhone} from './phone.js';
import {projectBriefContent} from './brief-schema.js';
export const officialWhatsApp={number:'50760913544',display:'+507 6091-3544'};
export function whatsappUrl(message){return 'https://wa.me/'+officialWhatsApp.number+'?text='+encodeURIComponent(message);}
export function requestWhatsApp(reference){
 return whatsappUrl('Hola, equipo de Jey Cee. Quisiera consultar el estado y los próximos pasos de mi solicitud '+reference+'.');
}
export function quoteWhatsApp(service='',tier=''){
 return whatsappUrl(`Hola, equipo de Jey Cee. Quisiera una cotización gratis${service?' de '+service:''}${tier?' para el plan '+tier:''}.\n\nMe gustaría confirmar el alcance, el calendario y el importe final.\n\nMi idea: `);
}
export function briefMessage(product,data,reference){
 if(!product)throw Error('Selecciona un servicio y un plan.');
 const name=String(data.name||'').trim(),brief=String(data.brief||'').trim(),email=String(data.email||'').trim(),company=String(data.company||'').trim();
 if(!name||name.length>100||brief.length<10||brief.length>1500||email.length>200||company.length>150||email&&!/^\S+@\S+\.\S+$/.test(email))throw Error('Revisa tu nombre, correo y el brief (de 10 a 1500 caracteres).');
 const phone=orderPhone(data),project=projectBriefContent(product,data);

 return `*PEDIDO — JEY CEE*\nNúmero de pedido: ${reference}\nEstado: solicitud de pedido pendiente de confirmación y pago.\n\n*Servicio:* ${product.serviceName}\n*Plan:* ${product.tierName}\n*Precio base:* ${priceLabel(product.price,product.cadence)}${product.price===null&&product.discount?` (descuento de lanzamiento del ${product.discount}% en la propuesta)`:product.discount?` (incluye descuento de lanzamiento del ${product.discount}%)`:''}\n\n*Nombre:* ${name}\n*Teléfono de contacto:* ${phone}${company?'\n*Empresa:* '+company:''}${email?'\n*Correo de contacto:* '+email:''}\n\n*Mi proyecto:*\n${project}\n\nQuisiera solicitar una cotización gratis y confirmar alcance, disponibilidad, impuestos y monto final antes de contratar.\n\nEntiendo que esta consulta no confirma una compra ni acredita un pago. El pago es únicamente por Yappy, coordinado por este WhatsApp oficial o correos con dominio exacto @jeycee.shop.`;
}
export function paymentNotice(){return `<aside class="official-payment-notice" aria-label="Privacidad y pagos oficiales"><span class="eyebrow">ANTES DE CONTINUAR / TU SEGURIDAD</span><h3>No compartas información confidencial.</h3><p>Incluye solo tus datos básicos de contacto y la idea del proyecto. <strong>No escribas contraseñas, PIN, códigos de verificación, datos de tarjetas o cuentas bancarias, documentos de identidad ni otros datos privados.</strong></p><p><strong>El pago es únicamente por Yappy.</strong> Confirma el beneficiario y el monto final solo mediante nuestro WhatsApp oficial <strong>${officialWhatsApp.display}</strong> o correos cuyo dominio sea exactamente <strong>@jeycee.shop</strong>. No realizamos cobros desde este formulario ni pedimos tus códigos de seguridad.</p><p>Yappy de la agencia: <strong>6827-4965</strong>. WhatsApp sirve para coordinar y verificar el pago; enviar el brief no confirma una contratación ni un pago.</p></aside>`;}
