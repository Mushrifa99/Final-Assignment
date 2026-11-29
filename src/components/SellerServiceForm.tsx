"use client";
import { useState,type FormEvent } from "react";
export default function SellerServiceForm(){
 const [title,setTitle]=useState("");const [summary,setSummary]=useState("");const [price,setPrice]=useState("25");const [category,setCategory]=useState("web-development");const [delivery,setDelivery]=useState("5");const [currency,setCurrency]=useState("USD");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setMessage("");try{
  const r=await fetch("/api/seller/services",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:title.trim(),summary:summary.trim(),price:Number(price),category,deliveryDays:Number(delivery),currency})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to submit service.");setMessage("Service submitted for admin review.");setTitle("");setSummary("");
 }catch(e){setMessage(e instanceof Error?e.message:"Something went wrong.");}finally{setBusy(false);}}
 return <form className="panel" onSubmit={submit}><h3>Submit a digital service</h3><p>Web development, design, AI services and other digital work.</p>
  <div className="field"><label htmlFor="service-title">Service title</label><input id="service-title" className="input" required minLength={4} maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></div>
  <div className="field"><label htmlFor="service-summary">Short description</label><textarea id="service-summary" className="input" required minLength={15} maxLength={500} rows={3} value={summary} onChange={e=>setSummary(e.target.value)}/></div>
  <div className="row-2"><div className="field"><label htmlFor="service-category">Category</label><select id="service-category" className="input" value={category} onChange={e=>setCategory(e.target.value)}><option value="web-development">Web Development</option><option value="design">Design Services</option><option value="digital-marketing">Digital Marketing</option></select></div>
  <div className="field"><label htmlFor="service-currency">Currency</label><select id="service-currency" className="input" value={currency} onChange={e=>setCurrency(e.target.value)}><option>USD</option><option>LKR</option><option>INR</option><option>EUR</option><option>GBP</option></select></div><div className="field"><label htmlFor="service-price">Starting price ({currency})</label><input id="service-price" type="number" min="1" step=".01" className="input" value={price} onChange={e=>setPrice(e.target.value)}/></div></div>
  <div className="field"><label htmlFor="service-delivery">Delivery days</label><input id="service-delivery" type="number" min="1" max="365" className="input" value={delivery} onChange={e=>setDelivery(e.target.value)}/></div>
  {message&&<p className="form-success" role="status">{message}</p>}<button className="btn btn-primary" disabled={busy}>{busy?"Submitting...":"Submit service for approval"}</button>
 </form>;
}
