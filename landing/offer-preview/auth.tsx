import { createContext, useContext, useState } from 'react'
const Context=createContext<any>(null)
const clearError=()=>{}
export function PreviewAuth({children}:any){
 const [email,setEmail]=useState<string|null>(null)
 const user={id:999,name:'Alex Morgan',email:email||'alex@example.com',has_selected_plan:false,subscription:{status:'none'},credits:{minutes_remaining:0}}
 return <Context.Provider value={{user,isAuthenticated:false,loading:false,error:null,clearError,pendingVerificationEmail:email,
 registerWithEmail:async(e:string)=>{setEmail(e);return {success:true}},
 loginWithEmail:async()=>({success:true,user}),authenticateWithGoogle:async()=>({success:true,user}),
 verifyEmailOtp:async()=>({success:true,user}),
 resendVerificationEmail:async()=>({success:true}),refreshUserData:async()=>{},logout:()=>{},
 }}>{children}</Context.Provider>
}
export function useAuth(){return useContext(Context)}
