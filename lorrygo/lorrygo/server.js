require('dotenv').config();
const express=require('express'),DB=require('better-sqlite3'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken');
const db=new DB('lorry.db'),app=express(),S=process.env.JWT_SECRET||'dev-secret',DIESEL=+process.env.DIESEL_PRICE||95;
app.use(express.json());app.use(express.static('public'));
db.exec(`create table if not exists users(id integer primary key,name,email unique,password,role,exp integer default 0);
create table if not exists lorries(id integer primary key,plate unique,cap real,mileage real,km real default 0,insurance text,permit text);
create table if not exists parts(id integer primary key,lorry_id integer,name,since real default 0,life real);
create table if not exists bookings(id integer primary key,customer_id integer,pickup,dropoff,weight real,km real,mins real,status default 'Pending',lorry_id integer,driver_id integer,fuel real,cost real,lat real,lng real);`);
const PARTS={Tyres:40000,'Engine oil':10000,Brakes:30000,Clutch:60000,Battery:80000};
function addLorry(p,c,m,i,pm){const id=db.prepare('insert into lorries(plate,cap,mileage,insurance,permit) values(?,?,?,?,?)').run(p,c,m,i,pm).lastInsertRowid;
 for(const[n,l]of Object.entries(PARTS))db.prepare('insert into parts(lorry_id,name,life) values(?,?,?)').run(id,n,l);}
if(!db.prepare('select 1 from users').get()){
 const h=bcrypt.hashSync('manager123',8);db.prepare('insert into users(name,email,password,role) values(?,?,?,?)').run('Manager','manager@demo.com',h,'manager');
 addLorry('TN01AB1234',10,4,'2027-06-01','2027-03-01');addLorry('TN02CD5678',16,3.5,'2027-01-10','2027-02-15');}
const auth=(...roles)=>(q,r,n)=>{try{q.u=jwt.verify((q.headers.authorization||'').slice(7),S);if(roles.length&&!roles.includes(q.u.role))throw 0;n()}catch{r.status(401).json({error:'Not allowed'})}};
const cond=id=>Math.max(0,Math.round(Math.min(...db.prepare('select since,life from parts where lorry_id=?').all(id).map(p=>100*(1-p.since/p.life)))));
const alerts=l=>{const a=db.prepare('select * from parts where lorry_id=?').all(l.id).filter(p=>p.since/p.life>.8).map(p=>`Service ${p.name}: ${Math.round(p.since)}/${p.life} km used`);
 for(const[k,v]of[['Insurance',l.insurance],['Permit',l.permit]]){const d=Math.ceil((new Date(v)-Date.now())/864e5);if(d<=30)a.push(`${k} renewal ${d<0?'EXPIRED':'in '+d+' days'}`)}return a};
const busy=(col,id)=>!!db.prepare(`select 1 from bookings where ${col}=? and status in('Assigned','In Transit')`).get(id);
app.post('/api/register',(q,r)=>{const{name,email,password,role,exp}=q.body;if(!['customer','driver'].includes(role)||!email||!password)return r.status(400).json({error:'Fill all fields'});
 try{db.prepare('insert into users(name,email,password,role,exp) values(?,?,?,?,?)').run(name,email,bcrypt.hashSync(password,8),role,+exp||0);r.json({ok:1})}catch{r.status(400).json({error:'Email already used'})}});
app.post('/api/login',(q,r)=>{const u=db.prepare('select * from users where email=?').get(q.body.email);
 if(!u||!bcrypt.compareSync(q.body.password||'',u.password))return r.status(400).json({error:'Wrong email or password'});r.json({token:jwt.sign({id:u.id,role:u.role,name:u.name},S,{expiresIn:'7d'})})});
app.get('/api/me',auth(),(q,r)=>r.json(q.u));
app.get('/api/config',auth(),(q,r)=>r.json({mapsKey:process.env.GOOGLE_MAPS_KEY||''}));
app.get('/api/lorries',auth('manager'),(q,r)=>r.json(db.prepare('select * from lorries').all().map(l=>({...l,condition:cond(l.id),alerts:alerts(l),trips:db.prepare("select count(*) c from bookings where lorry_id=? and status='Delivered'").get(l.id).c}))));
app.post('/api/lorries',auth('manager'),(q,r)=>{try{const b=q.body;addLorry(b.plate,+b.cap,+b.mileage,b.insurance,b.permit);r.json({ok:1})}catch{r.status(400).json({error:'Invalid or duplicate plate'})}});
app.get('/api/drivers',auth('manager'),(q,r)=>r.json(db.prepare("select id,name,email,exp from users where role='driver'").all()));
app.post('/api/bookings',auth('customer'),(q,r)=>{const{pickup,dropoff,weight,km,mins}=q.body;if(!pickup||!dropoff||!(km>0))return r.status(400).json({error:'Enter route details'});
 const avg=db.prepare('select avg(mileage) m from lorries').get().m||4,fuel=+(km/avg*(1+.2*weight/12)).toFixed(1);
 db.prepare('insert into bookings(customer_id,pickup,dropoff,weight,km,mins,fuel,cost) values(?,?,?,?,?,?,?,?)').run(q.u.id,pickup,dropoff,weight,km,mins||0,fuel,Math.round(fuel*DIESEL));r.json({ok:1})});
app.get('/api/bookings',auth(),(q,r)=>{const c={customer:'customer_id',driver:'driver_id'}[q.u.role];
 r.json(c?db.prepare(`select * from bookings where ${c}=? order by id desc`).all(q.u.id):db.prepare('select b.*,u.name customer from bookings b join users u on u.id=b.customer_id order by b.id desc').all())});
app.get('/api/ranking',auth('manager'),(q,r)=>{
 const lorries=db.prepare('select * from lorries').all().filter(l=>!busy('lorry_id',l.id)).map(l=>({id:l.id,label:l.plate,condition:cond(l.id),score:cond(l.id)})).sort((a,b)=>b.score-a.score);
 const drivers=db.prepare("select * from users where role='driver'").all().filter(d=>!busy('driver_id',d.id)).map(d=>({id:d.id,label:d.name,exp:d.exp,score:Math.min(d.exp*10,100)})).sort((a,b)=>b.score-a.score);r.json({lorries,drivers})});
app.post('/api/bookings/:id/assign',auth('manager'),(q,r)=>{db.prepare("update bookings set lorry_id=?,driver_id=?,status='Assigned' where id=?").run(q.body.lorry_id,q.body.driver_id,q.params.id);r.json({ok:1})});
app.post('/api/bookings/:id/status',auth('driver'),(q,r)=>{const b=db.prepare('select * from bookings where id=? and driver_id=?').get(q.params.id,q.u.id);if(!b)return r.status(404).json({error:'Not found'});
 const{status,lat,lng}=q.body;if(status){db.prepare('update bookings set status=? where id=?').run(status,b.id);
  if(status==='Delivered'){db.prepare('update lorries set km=km+? where id=?').run(b.km,b.lorry_id);db.prepare('update parts set since=since+? where lorry_id=?').run(b.km,b.lorry_id)}}
 if(lat)db.prepare('update bookings set lat=?,lng=? where id=?').run(lat,lng,b.id);r.json({ok:1})});
app.listen(process.env.PORT||3000,()=>console.log('LorryGo running on http://localhost:'+(process.env.PORT||3000)));
