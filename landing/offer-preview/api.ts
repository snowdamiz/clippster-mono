export const api={
 async get<T=any>(url:string):Promise<any>{
 if(url==='/admin/messaging/campaigns') return {campaigns:[]}
 if(url==='/subscription/tiers')return {success:true,tiers:[{id:'starter',name:'Starter',price_usd:24.99,monthly_credits:600},{id:'creator',name:'Creator',price_usd:49.99,monthly_credits:1800},{id:'pro',name:'Pro',price_usd:99.99,monthly_credits:4200}]}
 return {success:true,profile:null,feature_flags:{},restrictions:{},data:[]}
 },
 async post<T=any>(url:string, payload?:any):Promise<any>{
 if(url==='/admin/messaging/preview') {
   const base=Array.from({length:120},(_,i)=>({user_id:i+1,name:`Sample user ${i+1}`,email:`sample${i+1}@example.com`,previous_plan:['starter','creator','pro'][i%3],ended_at:'2026-11-20T00:00:00Z',subscription_status:i%2?'expired':'cancelled'}))
   const extra=[...new Set<string>((payload?.recipient_emails??'').split(/[\s,;]+/).filter(Boolean))].map(email=>({email,name:null,user_id:null,source:'additional'}))
   const recipients=[...base,...extra]
   return {success:true,recipients,recipient_count:recipients.length,suppressed_count:0,requested_count:recipients.length,sample:[],plans:[{id:'starter',price_usd:24.99},{id:'creator',price_usd:49.99},{id:'pro',price_usd:99.99}]}
 }
 if(url.startsWith('/admin/messaging/')) return {success:false,error:'Preview only. No emails are sent.'}
 if(url==='/subscription/offer')return {success:true,offer:{code:'START-PREVIEW',percent:20,months:1,tiers:['starter','creator','pro']}}
 if(url==='/subscription/checkout'){window.dispatchEvent(new Event('preview-checkout'));return {success:false,error:'Preview only — no payment has been taken.'}}
 return {success:true}
 }
}
