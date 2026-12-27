import type { Region } from "./regions";
import type { CATEGORIES } from "./categorizer";

type Category=typeof CATEGORIES[number];
export const kinds:Record<Category,string[]> = {
  Groceries:["shop=supermarket|convenience|greengrocer|bakery|grocery"],
  Dining:["amenity=restaurant|cafe|fast_food|food_court"],
  Gas:["amenity=fuel|charging_station"],
  Travel:["tourism=hotel|hostel|motel|guest_house","shop=travel_agency"],
  Delivery:["amenity=courier|post_office","office=courier","delivery=yes|only"],
  Transit:["amenity=taxi|bus_station|car_rental|parking","railway=station"],
  Shopping:["shop=department_store|mall|clothes|electronics|shoes|hardware|furniture"],
  Drugstores:["amenity=pharmacy","shop=chemist"],
  Entertainment:["amenity=cinema|theatre|arts_centre","leisure=bowling_alley|amusement_arcade","tourism=museum"],
  Utilities:["office=telecommunication|energy_supplier|water_utility|utility","shop=mobile_phone"],
  Streaming:["shop=music|video|media|electronics"],
  "Online Shopping":["shop=outpost","amenity=parcel_locker|post_office"],
  General:["shop=department_store|variety_store|general|convenience"],
  Other:["shop"]
};
type Point={lat:number;lon:number};
type Element=Partial<Point>&{id:number;type:string;center?:Point;tags?:Record<string,string>};
export type Place={name:string;address:string;url:string;mapsUrl:string;km:number};
const valid=(p:Partial<Point>):p is Point=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat!)<=90&&Math.abs(p.lon!)<=180;
export function distance(a:Point,b:Point){
  const rad=Math.PI/180;
  const h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(h,1)));
}
export function nearby(origin:Point,elements:Element[],radius:number){
  const result:Place[]=[];
  for(const e of elements){
    const p=e.center??e,t=e.tags,name=t?.name?.trim()||t?.brand?.trim();
    if(!t||!name||!valid(p)||!Number.isSafeInteger(e.id)||!["node","way","relation"].includes(e.type)||t.shop==="vacant"||t.access==="private") continue;
    const km=distance(origin,p);
    if(km>radius) continue;
    const address=["addr:housenumber","addr:street","addr:city","addr:postcode"].map(k=>t[k]).filter(Boolean).join(" ");
    const mapsUrl="https://maps.google.com/?q="+p.lat+","+p.lon;
    result.push({name,address,km,mapsUrl,url:"https://www.openstreetmap.org/"+e.type+"/"+e.id});
  }
  const seen=new Set<string>();
  return result.sort((a,b)=>a.km-b.km).filter(place=>{
    const key=place.name.toLowerCase()+"|"+(place.address||place.km.toFixed(2));
    if(seen.has(key))return false;
    seen.add(key);return true;
  }).slice(0,20);
}
async function get<T>(url:string,body?:string):Promise<T>{
  const response=await fetch(url,{method:body?"POST":"GET",body:body?new URLSearchParams({data:body}):undefined,
    credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store",signal:AbortSignal.timeout(body||url.includes("overpass.")?24000:9000)});
  if(!response.ok)throw Error("Lookup failed");
  return response.json();
}
export function locationInput(region:Region,area:string){
  const value=area.trim().replace(/\s+/g," ");
  const code=value.toUpperCase().replaceAll(" ","");
  if(region==="US"&&/^\d{5}(-\d{4})?$/.test(code))return {postal:true,value:code.slice(0,5)};
  if(region==="IN"&&/^[1-9]\d{5}$/.test(code))return {postal:true,value:code};
  if(region==="GB"&&/^(?:[A-Z]{1,2}\d[\dA-Z]?|GIR)\d[A-Z]{2}$/.test(code))return {postal:true,value:code};
  if(!new RegExp("^[\\p{L}\\p{M} .,'’-]{2,70}$","u").test(value))throw Error("Enter a city or a valid postal code for the selected country.");
  return {postal:false,value};
}
async function locate(region:Region,area:string){
  const {postal,value}=locationInput(region,area);
  const q=encodeURIComponent(value);
  if(postal){
    try{
      if(region==="GB"){
        const {result}=await get<{result:{latitude:number;longitude:number;admin_district:string}}>("https://api.postcodes.io/postcodes/"+q);
        const p={lat:result.latitude,lon:result.longitude,label:result.admin_district};
        if(valid(p))return p;
      }else if(region==="IN"){
        type Office={latitude:number;longitude:number;officeName:string;deliveryStatus:string};
        const {offices,district}=await get<{offices:Office[];district:string}>(
          "https://aniket-thapa.github.io/india-pincode-api/pincodes/"+q+".json");
        const points=offices.filter(o=>o.latitude>=6&&o.latitude<=38&&o.longitude>=68&&o.longitude<=98);
        const office=points.find(o=>o.deliveryStatus==="Delivery")??points[0];
        if(office)return {lat:office.latitude,lon:office.longitude,label:office.officeName+", "+district};
      }else{
        const {places}=await get<{places:{"place name":string;latitude:string;longitude:string}[]}>("https://api.zippopotam.us/"+region.toLowerCase()+"/"+q);
        const first=places[0];
        const p={lat:parseFloat(first.latitude),lon:parseFloat(first.longitude),label:first["place name"]};
        if(valid(p))return p;
      }
    }catch{/* Try the regional geocoder below. */}
  }
  const {results}=await get<{results?:{latitude:number;longitude:number;name:string;admin1?:string;country_code:string;postcodes?:string[]}[]}>(
    "https://geocoding-api.open-meteo.com/v1/search?count=10&countryCode="+region+"&name="+q);
  const match=results?.find(x=>x.country_code===region&&(!postal||x.postcodes?.some(code=>code.replaceAll(" ","")===value)));
  if(!match)throw Error("Location not found. Try a nearby city or check the country and postal code.");
  const point={lat:match.latitude,lon:match.longitude,label:[match.name,match.admin1].filter(Boolean).join(", ")};
  if(!valid(point))throw Error("Location coordinates unavailable.");
  return point;
}
export async function discover(region:Region,area:string,kind:Category,radius:number){
  if(![1,3,5,10].includes(radius))throw Error("Invalid distance.");
  const origin=await locate(region,area);
  const filters=kinds[kind].map(tag=>{
    const [key,values]=tag.split("=");
    const selector=values?'["'+key+'"~"^('+values+')$"]':'["'+key+'"]';
    return 'nwr(around:'+radius*1000+','+origin.lat+','+origin.lon+')'+selector+'[~"^(name|brand)$"~"."];';
  }).join("");
  const query="[out:json][timeout:18];("+filters+");out tags center 1500;";
  type ResponseData={elements:Element[];remark?:string};
  const data=await get<ResponseData>("https://overpass.openstreetmap.fr/api/interpreter?data="+encodeURIComponent(query))
    .catch(()=>get<ResponseData>("https://overpass-api.de/api/interpreter",query));
  if(data.remark||!Array.isArray(data.elements))throw Error("Map service busy. Try a smaller radius.");
  return {label:origin.label,places:nearby(origin,data.elements,radius)};
}
