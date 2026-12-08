import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {DownloadChoices} from './marketing/DownloadLink'
import {trackLandingEvent} from '@/services/landingAnalytics'
export function CTA(){
 const section = useRef<HTMLElement>(null)
 const { hash } = useLocation()
 useEffect(() => {
   if (hash === "#download") section.current?.scrollIntoView()
 }, [hash])
 return <section ref={section} className="page-section download-section" id="download"><p className="eyebrow">YOUR NEXT MOMENT STARTS HERE</p><h2>Ready to make the cut?</h2><p>Clippster is in open beta. Available for macOS and Windows.</p><p className="publish-note">Publish to TikTok, YouTube Shorts, Instagram Reels, and X.</p><DownloadChoices /><Link to="/pricing" onClick={()=>trackLandingEvent('landing_pricing_click',{source:'cta_pricing_link',button_label:'View pricing plans'})}>View pricing plans ↗</Link></section>
}