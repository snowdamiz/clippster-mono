import {AdminMessagingPage} from '../src/pages/admin/AdminMessagingPage'
import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter,Routes,Route,useNavigate,useLocation} from 'react-router-dom'
import {LoginPage} from '../src/pages/auth/LoginPage'
import {SignupPage} from '../src/pages/auth/SignupPage'
import {VerifyEmailPage} from '../src/pages/auth/VerifyEmailPage'
import {AccountBilling} from '../src/pages/account/AccountBilling'
import {AccountLayout} from '../src/layouts/AccountLayout'
import {PreviewAuth} from './auth'
import '../src/index.css'
const offer='/account/billing?promo=START-PREVIEW'
function Preview(){const navigate=useNavigate(),location=useLocation();const [checkout,setCheckout]=useState(false),[paid,setPaid]=useState(false)
useEffect(()=>{const listener=()=>setCheckout(true);window.addEventListener('preview-checkout',listener);return()=>window.removeEventListener('preview-checkout',listener)},[])
useEffect(()=>{if(location.pathname==='/account/billing'&&!location.search.includes('promo'))navigate(offer,{replace:true})},[location,navigate])
return <><div className="bg-zinc-900 border-b border-zinc-700 text-zinc-300 px-4 py-3 text-sm flex flex-wrap items-center gap-3"><strong>Clippster · Local design preview</strong><span className="text-zinc-500">Actual platform components · Auth and payments simulated</span>{[['Sign in','/login'],['Create account','/signup'],['Billing',offer],['Messaging','/admin/messaging']].map(([label,url])=><button key={label} className="text-cyan-400" onClick={()=>{setCheckout(false);navigate(url,{state:{from:{pathname:'/account/billing',search:'?promo=START-PREVIEW'}}})}}>{label}</button>)}</div>
{!location.pathname.startsWith('/account') && !location.pathname.startsWith('/admin')&&<div className="bg-cyan-950 text-cyan-200 text-center text-sm p-3">20% off your first month saved · Continue with Google or email · Demo verification code: 123456</div>}
<Routes><Route path="/admin/messaging" element={<div className="bg-[#0a0a0b] min-h-screen"><AdminMessagingPage/></div>}/><Route path="/login" element={<LoginPage/>}/><Route path="/signup" element={<SignupPage/>}/><Route path="/verify-email" element={<VerifyEmailPage/>}/><Route path="/account" element={<AccountLayout/>}><Route path="billing" element={<AccountBilling/>}/></Route><Route path="*" element={<LoginPage/>}/></Routes>
{checkout&&<div className="fixed inset-0 z-[500] bg-black/80 flex items-center justify-center p-4"><div className="max-w-md w-full rounded-xl border border-zinc-700 bg-[#141416] p-8 text-white"><img src="/logo.svg" className="h-5 mb-6"/>{paid?<><h2 className="text-2xl font-bold">Your subscription is active</h2><p className="text-zinc-400 mt-4">Sign in with the same account on web or desktop. Your subscription is linked to your account.</p><button className="mt-6 bg-cyan-400 text-black rounded-lg px-4 py-3" onClick={()=>{setCheckout(false);setPaid(false)}}>Back to account preview</button></>:<><h2 className="text-2xl font-bold">Continue to Stripe checkout</h2><p className="text-zinc-400 mt-4">The actual billing page would open Stripe with the selected plan and your 20% discount already applied.</p><p className="text-zinc-500 text-sm mt-3">This preview does not open a payment session.</p><button className="mt-6 bg-cyan-400 text-black rounded-lg px-4 py-3" onClick={()=>setPaid(true)}>Preview confirmed account access</button><button className="block mt-4 text-zinc-400" onClick={()=>setCheckout(false)}>Back to plans</button></>}</div></div>}</>}
createRoot(document.getElementById('root')!).render(<PreviewAuth><MemoryRouter initialEntries={[{pathname:'/signup',state:{from:{pathname:'/account/billing',search:'?promo=START-PREVIEW'}}}]}><Preview/></MemoryRouter></PreviewAuth>)
