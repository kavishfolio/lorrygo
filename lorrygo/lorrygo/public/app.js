let T=localStorage.t,U,CFG,rd,routes=[],sel=0,mk,tm;const $=s=>document.querySelector(s),A=$('#app');
const api=async(p,m='GET',b)=>{const r=await fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+T},body:b&&JSON.stringify(b)});const d=await r.json();if(!r.ok)throw d.error;return d};
const val=i=>document.getElementById(i).value,fail=e=>alert(e||'Something went wrong');
async function go(){try{U=await api('me');CFG=await api('config')}catch{return login()}
 $('#who').innerHTML=`${U.name} (${U.role}) <button class="g" onclick="localStorage.clear();location.reload()">Logout</button>`;({customer,driver,manager}[U.role])()}
function login(reg){A.innerHTML=`<div class="card"><h3>${reg?'Create account':'Welcome! Please log in'}</h3>${reg?'<input id=n placeholder=Name><select id=ro><option value=customer>Customer</option><option value=driver>Driver</option></select><input id=ex type=number placeholder="Years of driving experience">':''}
 <input id=e placeholder=Email><input id=p type=password placeholder=Password><br><button onclick="${reg?'reg()':'doLogin()'}">${reg?'Sign up':'Log in'}</button><button class=g onclick="login(${!reg})">${reg?'I have an account':'New here? Sign up'}</button></div>`}
async function doLogin(){try{T=(await api('login','POST',{email:val('e'),password:val('p')})).token;localStorage.t=T;go()}catch(e){fail(e)}}
async function reg(){try{await api('register','POST',{name:val('n'),email:val('e'),password:val('p'),role:val('ro'),exp:val('ex')});await doLogin()}catch(e){fail(e)}}
function maps(){return new Promise(ok=>{if(!CFG.mapsKey)return ok(0);if(window.google)return ok(1);window.cb=()=>ok(1);const s=document.createElement('script');s.src=`https://maps.googleapis.com/maps/api/js?key=${CFG.mapsKey}&callback=cb`;document.head.append(s)})}
const bk=b=>`<div class="card"><b>#${b.id} ${b.pickup} → ${b.dropoff}</b> <span class=tag>${b.status}</span><br>${b.km} km · ${b.weight} t · ⛽ ${b.fuel} L ≈ ₹${b.cost}`;
async function customer(){A.innerHTML=`<div class=card><h3>Book a lorry</h3><input id=pu placeholder="Pickup city"><input id=dr placeholder="Drop city"><input id=w type=number placeholder="Load (tonnes)">
 <button onclick="routesFind()">Find routes</button><div id=ro></div><div id=map style="display:none"></div><span id=man></span><br><button onclick="book()">Book now</button></div><div id=list></div>`;
 if(!await maps())$('#man').innerHTML='<p class=warn>Add a Google Maps key to see routes. For now enter distance: <input id=km type=number placeholder="km"></p>';list();clearInterval(tm);tm=setInterval(list,5000)}
async function routesFind(){if(!await maps())return;$('#map').style.display='block';const m=new google.maps.Map($('#map'),{center:{lat:11,lng:78},zoom:6});rd=new google.maps.DirectionsRenderer({map:m});
 new google.maps.DirectionsService().route({origin:val('pu'),destination:val('dr'),travelMode:'DRIVING',provideRouteAlternatives:true},(r,s)=>{if(s!='OK')return fail('No route found');routes=r.routes;rd.setDirections(r);pick(0)})}
function pick(i){sel=i;rd.setRouteIndex(i);$('#ro').innerHTML=routes.map((r,j)=>{const l=r.legs[0];return `<button class="${j==i?'':'g'}" onclick="pick(${j})">Route ${j+1}${j==0?' ⭐ best':''}: ${l.distance.text}, ${l.duration.text}</button>`}).join('')}
async function book(){let km,mins=0;if(routes.length){const l=routes[sel].legs[0];km=l.distance.value/1000;mins=l.duration.value/60}else km=+val('km');
 try{await api('bookings','POST',{pickup:val('pu'),dropoff:val('dr'),weight:+val('w')||1,km:Math.round(km),mins:Math.round(mins)});list()}catch(e){fail(e)}}
async function list(){const l=await api('bookings');$('#list').innerHTML='<h3>My bookings</h3>'+l.map(b=>bk(b)+(b.lat?`<br>📍 Live: <a target=_blank href="https://maps.google.com/?q=${b.lat},${b.lng}">view lorry on map</a>`:'')+'</div>').join('')}
async function manager(){const[l,b]=await Promise.all([api('lorries'),api('bookings')]);
 A.innerHTML=`<div class=card><h3>Fleet</h3>${l.map(x=>`<p><b>${x.plate}</b> · ${x.cap} t · condition <b class="${x.condition<30?'bad':''}">${x.condition}%</b> · ${x.trips} trips · ${Math.round(x.km)} km${x.alerts.map(a=>`<br><span class=warn>⚠ ${a}</span>`).join('')}</p>`).join('')}
 <input id=pl placeholder=Plate><input id=cp type=number placeholder="Capacity t"><input id=mi type=number placeholder="Mileage km/L">Insurance <input id=ins type=date> Permit <input id=pe type=date><button onclick="addL()">Add lorry</button></div>
 <h3>Bookings</h3>${b.map(x=>bk(x)+`<br>Customer: ${x.customer}${x.status=='Pending'?` <button onclick="rank(${x.id},this)">Suggest best lorry &amp; driver</button><span></span>`:''}</div>`).join('')}`}
async function addL(){try{await api('lorries','POST',{plate:val('pl'),cap:val('cp'),mileage:val('mi'),insurance:val('ins'),permit:val('pe')});manager()}catch(e){fail(e)}}
async function rank(id,btn){const r=await api('ranking'),o=a=>a.map(x=>`<option value=${x.id}>${x.label} (score ${x.score})</option>`).join('');
 btn.nextSibling.innerHTML=`<br>Lorry <select id=sl>${o(r.lorries)}</select> Driver <select id=sd>${o(r.drivers)}</select><button onclick="asg(${id})">Assign</button><br><small>Sorted best first: lorry condition, driver experience.</small>`}
async function asg(id){try{await api(`bookings/${id}/assign`,'POST',{lorry_id:val('sl'),driver_id:val('sd')});manager()}catch(e){fail(e)}}
async function driver(){const b=await api('bookings');A.innerHTML='<div class=card><h3>My trips</h3>GPS is shared while a trip is In Transit. Keep this page open.</div>'+b.map(x=>bk(x)+`<br>${x.status=='Assigned'?`<button onclick="st(${x.id},'In Transit')">Start trip</button>`:''}${x.status=='In Transit'?`<button onclick="st(${x.id},'Delivered')">Delivered</button>`:''}</div>`).join('');
 const t=b.find(x=>x.status=='In Transit');if(t&&navigator.geolocation&&!window.gw)window.gw=navigator.geolocation.watchPosition(p=>api(`bookings/${t.id}/status`,'POST',{lat:p.coords.latitude,lng:p.coords.longitude}),()=>{},{enableHighAccuracy:true})}
async function st(id,s){await api(`bookings/${id}/status`,'POST',{status:s});if(s=='Delivered'&&window.gw){navigator.geolocation.clearWatch(gw);gw=0}driver()}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');go();
