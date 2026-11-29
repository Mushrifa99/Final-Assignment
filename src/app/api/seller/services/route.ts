import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { ResultSetHeader,RowDataPacket } from "mysql2";
export const runtime="nodejs";
export async function POST(request:Request){
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:"Sign in first."},{status:401});
 if(!user.roles.includes("seller"))return NextResponse.json({error:"Seller access must be approved by an admin."},{status:403});
 let body:{title?:string;summary?:string;price?:number;category?:string;deliveryDays?:number;currency?:string};try{body=await request.json();}catch{return NextResponse.json({error:"Invalid request."},{status:400});}
 const title=String(body.title??"").trim(),summary=String(body.summary??"").trim(),category=String(body.category??"");
 const price=Number(body.price),days=Number(body.deliveryDays),currency=String(body.currency??"USD").toUpperCase();
 if(!["USD","LKR","INR","EUR","GBP"].includes(currency))return NextResponse.json({error:"Unsupported currency."},{status:400});
 if(title.length<4||title.length>200||summary.length<15||summary.length>500||!Number.isFinite(price)||price<1||price>10000||!Number.isInteger(days)||days<1||days>365)return NextResponse.json({error:"Check the service details, price and delivery time."},{status:400});
 try{
  const [cats]=await db().execute<(RowDataPacket&{id:number})[]>("SELECT id FROM categories WHERE slug=? LIMIT 1",[category]);
  if(!cats[0])return NextResponse.json({error:"Choose a valid service category."},{status:400});
  const slug=`${title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,120)}-${Date.now()}`;
  const [insert]=await db().execute<ResultSetHeader>("INSERT INTO services (seller_id,category_id,slug,title,summary,status) VALUES (?,?,?,?,?,'pending')",[user.id,cats[0].id,slug,title,summary]);
  await db().execute("INSERT INTO service_tiers (service_id,name,price,currency,delivery_days,features) VALUES (?,'Basic',?,?,?,'[]')",[insert.insertId,price,currency,days]);
  return NextResponse.json({ok:true,id:insert.insertId,status:"pending"},{status:201});
 }catch(error){console.error("Service submission error",error);return NextResponse.json({error:"Could not save service."},{status:500});}
}
