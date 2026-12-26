// Only public catalog data and authenticated proposal operations use these methods.
export function managedStore({request,rpc}){
 const optional=async operation=>{try{return await operation();}catch(error){if(error.portalCode==='PORTAL_DATABASE_SETUP_REQUIRED')return null;throw error;}};
 async function result(name,args){const data=await rpc(name,args);if(!data){const error=Error('No encontramos la propuesta.');error.status=404;throw error;}for(const [key,message] of Object.entries({conflict:'Otro cambio actualizó este registro. Recarga antes de continuar.',locked:'La solicitud ya tiene una propuesta aceptada. Se conserva el acuerdo original.',expired:'La propuesta venció. Prepara una nueva versión.',payment_not_accepted:'El cliente debe aceptar la propuesta antes de confirmar el pago.'}))if(data[key]){const error=Error(message);error.status=409;throw error;}return data;}
 return {
  impulsa:(action,data={},token=null)=>rpc("impulsa",{p_action:action,p_data:data,p_token:token}),
  async agenda({from,to,assignee,includeOverdue}){return rpc('portal_agenda',{p_from:from,p_to:to,p_assignee:assignee,p_include_overdue:includeOverdue});},
  async saveTask(id,version,task){return rpc('portal_save_task',{p_id:id,p_version:version,p_task:task});},
  async taskAttachmentKeys(id,file,deleted=false){return rpc('portal_task_attachment_keys',{p_task:id,p_file:file,p_deleted:deleted});},
  async getContent(){const rows=await optional(()=>request('site_content?id=eq.main&select=*&limit=1'));return rows?.[0]||{version:0,setupRequired:true};},
  async publishContent(version,document){return result('portal_publish_content',{p_version:version,p_document:document});},
  async quotes(reference){return await optional(()=>request('portal_quotes?entry_reference=eq.'+encodeURIComponent(reference)+'&select=*&order=created_at.desc&limit=100'))||[];},
  async saveQuote(reference,data){return result('portal_save_quote',{p_reference:reference,p_id:data.id,p_version:data.version,p_document:data.document,p_hash:data.hash,p_name:data.staffName,p_role:data.staffRole});},
  async sendQuote(reference,data){return result('portal_send_quote',{p_reference:reference,p_id:data.id,p_version:data.version,p_name:data.staffName,p_role:data.staffRole});},
  async withdrawQuote(reference,data){return result('portal_withdraw_quote',{p_reference:reference,p_id:data.id,p_version:data.version});},
  async decideQuote(reference,data){return result('portal_decide_quote',{p_reference:reference,p_id:data.id,p_version:data.version,p_decision:data.decision,p_name:data.name,p_note:data.note||''});},
  async confirmQuotePayment(reference,data){return result('portal_confirm_quote_payment',{p_reference:reference,p_id:data.id,p_version:data.version,p_name:data.staffName,p_role:data.staffRole});},
  async quoteMail(id,status){return request('portal_quotes?id=eq.'+encodeURIComponent(id),{method:'PATCH',body:{mail_status:status},prefer:'return=minimal'});}
 };
}

export function staffStore({request,rpc}) {
 return {
  salesPipeline: (token,month,stage,page) => rpc('portal_sales_pipeline',{
   p_token:token,p_month:month,p_stage:stage,p_page:page
  }),
  staffAccess: token => rpc('portal_staff_access', {p_token: token}),
  staffPinCredential: lookup => rpc('portal_staff_pin_credential', {p_lookup: lookup}),
  legacyPins: includeInactive => rpc('portal_staff_legacy_pins', {p_owner_only: false, p_include_inactive: includeInactive}),
  openStaffSession: (id, version, token, lookup) => rpc('portal_staff_open_pin', {p_id: id, p_version: version, p_token: token, p_lookup: lookup}),
  closeStaffSession: token => rpc('portal_staff_close', {p_token: token}),
  createOwner: owner => rpc('portal_staff_bootstrap', {p_owner: owner}),
  staffDirectory: () => rpc('portal_staff_directory', {}),
  staffHistory: page => rpc('portal_staff_history', {p_page: page}),
  taskRatingsForAgenda: (token,ids) => rpc('portal_task_ratings_for_agenda',{p_token:token,p_tasks:ids}),
  setTaskRating: (token,id,taskVersion,version,stars) => rpc('portal_set_task_rating',{
   p_token:token,p_id:id,p_task_version:taskVersion,p_version:version,p_stars:stars
  }),
  taskCompensationForAgenda: (token,ids) => rpc('portal_task_compensation_for_agenda',{p_token:token,p_tasks:ids}),
  setTaskCompensation: (token,id,taskVersion,version,staff,amount) => rpc('portal_set_task_compensation',{
   p_token:token,p_task:id,p_task_version:taskVersion,p_version:version,p_staff:staff,p_amount:amount
  }),
  setTaskPayment: (token,id,version,paid,date) => rpc('portal_set_task_payment',{p_token:token,p_id:id,p_version:version,p_paid:paid,p_date:date}),
  financeReport: (token,month) => rpc('portal_finance_report',{p_token:token,p_month:month}),
  savePricedTask: (token,id,task,staff,amount) => rpc('portal_save_priced_task',{
   p_token:token,p_id:id,p_task:task,p_staff:staff,p_amount:amount
  }),
  financePaymentOptions: token => rpc('portal_finance_payment_options',{p_token:token}),
  registerTaskPayment: (token,id,version,staff,amount,date) => rpc('portal_register_task_payment',{
   p_token:token,p_id:id,p_version:version,p_staff:staff,p_amount:amount,p_date:date
  }),
  saveManualPayment: (token,id,version,payment) => rpc('portal_save_manual_payment',{p_token:token,p_id:id,p_version:version,p_payment:payment}),
  saveFinanceEntry: (token,id,version,entry) => rpc('portal_save_finance_entry',{p_token:token,p_id:id,p_version:version,p_entry:entry}),
  changeStaff: (token, action, changes) => rpc('portal_staff_change', {p_token: token, p_action: action, p_changes: changes}),
  asStaff(token) {
   async function operation(name, data) {
    const result = await rpc('portal_staff_operation', {p_token: token, p_operation: name, p_data: data});
    if (result?.forbidden) throw Object.assign(Error('Tu cuenta no tiene acceso a esta opción.'), {status: 403});
    return result;
   }
   const writes = new Set([
    'portal_save_task', 'portal_publish_content', 'portal_save_quote',
    'portal_send_quote', 'portal_withdraw_quote', 'portal_confirm_quote_payment'
   ]);
   return {
    ...managedStore({request, rpc: (name, args) => writes.has(name) ? operation(name, args) : rpc(name, args)}),
    async action(reference, version, action, payload) {
     const result = await operation('portal_admin_action', {p_reference: reference, p_version: version, p_action: action, p_payload: payload});
     if (result?.conflict) throw Object.assign(Error('Otro cambio actualizó este registro. Recarga el detalle y vuelve a intentarlo.'), {status: 409});
     return result;
    },
    recordQuoteResend: number => operation('quote-resend', {number})
   };
  }
 };
}
