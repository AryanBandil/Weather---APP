const $ = id => document.getElementById(id);
const STATES = `Andhra Pradesh,Amaravati,16.51,80.52;Arunachal Pradesh,Itanagar,27.08,93.61;Assam,Dispur,26.14,91.79;Bihar,Patna,25.59,85.14;Chhattisgarh,Raipur,21.25,81.63;Goa,Panaji,15.49,73.83;Gujarat,Gandhinagar,23.22,72.65;Haryana,Chandigarh,30.73,76.78;Himachal Pradesh,Shimla,31.10,77.17;Jharkhand,Ranchi,23.34,85.31;Karnataka,Bengaluru,12.97,77.59;Kerala,Thiruvananthapuram,8.52,76.94;Madhya Pradesh,Bhopal,23.26,77.41;Maharashtra,Mumbai,19.08,72.88;Manipur,Imphal,24.82,93.94;Meghalaya,Shillong,25.58,91.89;Mizoram,Aizawl,23.73,92.72;Nagaland,Kohima,25.67,94.11;Odisha,Bhubaneswar,20.30,85.82;Punjab,Chandigarh,30.73,76.78;Rajasthan,Jaipur,26.91,75.79;Sikkim,Gangtok,27.33,88.61;Tamil Nadu,Chennai,13.08,80.27;Telangana,Hyderabad,17.39,78.49;Tripura,Agartala,23.83,91.29;Uttar Pradesh,Lucknow,26.85,80.95;Uttarakhand,Dehradun,30.32,78.03;West Bengal,Kolkata,22.57,88.36;Delhi,New Delhi,28.61,77.21`
  .split(';').map(s => s.split(','));
STATES.forEach((s,i) => $('state').add(new Option(s[0], i)));

let current = null, unit = 'celsius', request = 0, saved = [];
try { saved = JSON.parse(localStorage.getItem('cities')) || []; } catch {}

function describe(c){
  if(c===0) return ['☀️','Clear'];
  if(c<=3) return ['⛅','Cloudy'];
  if(c<=48) return ['🌫️','Fog'];
  if(c<=67 || (c>=80 && c<=82)) return ['🌧️','Rain'];
  if(c<=86) return ['❄️','Snow'];
  return ['⛈️','Thunderstorm'];
}
const deg = v => Math.round(v) + '°';
function el(tag, cls, ...lines){
  const e = document.createElement(tag); e.className = cls;
  lines.forEach(t => { const d = document.createElement('span'); d.style.display='block'; d.textContent = t; e.append(d); });
  return e;
}
async function getJSON(url){
  const r = await fetch(url);
  if(!r.ok) throw new Error(r.status);
  return r.json();
}

async function search(){
  const name = $('q').value.trim();
  if(!name) return;
  $('msg').textContent = 'Searching…';
  $('results').replaceChildren();
  try{
    const d = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=6&name=${encodeURIComponent(name)}`);
    if(!d.results){ $('msg').textContent = 'No city found. Check the spelling and try again.'; return; }
    $('msg').textContent = 'Choose a place:';
    d.results.forEach(p => {
      const label = [p.name, p.admin1, p.country].filter(Boolean).join(', ');
      const b = el('button', '', label);
      b.onclick = () => { $('results').replaceChildren(); show({label, lat:p.latitude, lon:p.longitude}); };
      $('results').append(b);
    });
  }catch{ $('msg').textContent = 'Search failed. Check your internet connection.'; }
}

async function show(place){
  current = place;
  const id = ++request;
  $('msg').textContent = 'Loading weather…';
  try{
    const d = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&timezone=auto&temperature_unit=${unit}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`);
    if(id !== request) return;
    const c = d.current, [icon, text] = describe(c.weather_code);
    $('msg').textContent = '';
    $('sky').hidden = false;
    $('sky').className = c.weather_code > 48 ? 'rain' : !c.is_day ? 'night' : c.weather_code > 1 ? 'cloud' : '';
    $('place').textContent = place.label;
    $('temp').textContent = deg(c.temperature_2m);
    $('desc').textContent = `${icon} ${text}, local time ${c.time.slice(11)}`;
    $('stats').replaceChildren(...[
      ['Feels like', deg(c.apparent_temperature)],
      ['Humidity', c.relative_humidity_2m + '%'],
      ['Wind', Math.round(c.wind_speed_10m) + ' km/h']
    ].map(([k,v]) => { const e = el('div','',k); const b = document.createElement('b'); b.textContent = v; e.append(b); return e; }));
    const start = Math.max(0, d.hourly.time.findIndex(t => t >= c.time.slice(0,13)));
    $('hours').replaceChildren(...d.hourly.time.slice(start, start+24).map((t,i) =>
      el('div','hour', t.slice(11), describe(d.hourly.weather_code[start+i])[0], deg(d.hourly.temperature_2m[start+i]))));
    const day = d.daily;
    $('days').replaceChildren(...day.time.map((t,i) => {
      const row = document.createElement('div'); row.className = 'day';
      const [ic, tx] = describe(day.weather_code[i]);
      [new Date(t+'T12:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric'}),
       `${ic} ${tx}, rain ${day.precipitation_probability_max[i] ?? 0}%`,
       `${deg(day.temperature_2m_max[i])} / ${deg(day.temperature_2m_min[i])}`
      ].forEach(v => { const s = document.createElement('span'); s.textContent = v; row.append(s); });
      return row;
    }));
  }catch{ if(id === request) $('msg').textContent = 'Could not load weather. Check your internet and try again.'; }
}

function drawSaved(){
  $('saved').replaceChildren(...saved.map((p,i) => {
    const wrap = el('div','hour');
    const open = el('button','',p.label.split(',')[0]); open.onclick = () => show(p);
    const del = el('button','','Remove'); del.onclick = () => { saved.splice(i,1); store(); };
    wrap.append(open, del); return wrap;
  }));
  if(!saved.length) $('saved').textContent = 'Search a city, then press "Save city".';
}
function store(){ try{ localStorage.setItem('cities', JSON.stringify(saved)); }catch{} drawSaved(); }

$('go').onclick = search;
$('q').onkeydown = e => { if(e.key === 'Enter') search(); };
$('state').onchange = e => {
  const s = STATES[e.target.value];
  if(s) show({label:`${s[1]}, ${s[0]}, India`, lat:+s[2], lon:+s[3]});
};
$('save').onclick = () => { if(current && !saved.some(p => p.label === current.label)){ saved.push(current); store(); } };
$('unit').onclick = () => {
  unit = unit === 'celsius' ? 'fahrenheit' : 'celsius';
  $('unit').textContent = unit === 'celsius' ? 'Show °F' : 'Show °C';
  if(current) show(current);
};

drawSaved();
show({label:'Bhopal, Madhya Pradesh, India', lat:23.26, lon:77.41});
