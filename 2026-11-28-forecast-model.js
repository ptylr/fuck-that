'use strict';
const FT = (() => {
  const clamp=(n,a=0,b=100)=>Math.max(a,Math.min(b,n));
  const round=n=>Math.round(n*10)/10;
  const severeConditions=w=>w.wind>=30||w.gust>=45||w.feels<=-5||w.feels>=38||(w.codes||[]).some(c=>[56,57,66,67,71,73,75,77,85,86,95,96,99].includes(c));
  // Piecewise-linear preference curves: amounts are daytime mm; speeds are mph.
  const scales={
    rainAmount:[[0,0],[.2,.5],[.5,1.5],[1,3],[2,5],[4,7],[6,8],[10,9],[20,10]],
    wetHours:[[0,0],[1,1],[2,2.5],[3,4],[4,6],[5,7],[6,8],[7,8.5]],
    wind:[[0,0],[12,0],[18,.5],[25,2],[30,4],[40,6],[60,10]],
    gust:[[0,0],[25,0],[35,.5],[45,3],[70,10]],
    comfort:[[-10,6],[-5,4],[0,2],[5,.5],[10,0],[26,0],[30,.5],[35,2],[40,5],[45,8]]
  };
  function interpolate(n,anchors){
    if(n<=anchors[0][0])return anchors[0][1];
    for(let i=1;i<anchors.length;i++){
      const [hi,yhi]=anchors[i],[lo,ylo]=anchors[i-1];
      if(n<=hi)return ylo+(yhi-ylo)*(n-lo)/(hi-lo);
    }
    return anchors[anchors.length-1][1];
  }
  const display=n=>n>0?Math.max(.1,round(n)):0;
  function combine(weatherPoints,fieldFactor=6,severe=false,rainMinimum=0){
    if(!Number.isFinite(weatherPoints)||weatherPoints<0||weatherPoints>30||!Number.isFinite(fieldFactor)||fieldFactor<0||fieldFactor>10||!Number.isFinite(rainMinimum)||rainMinimum<0||rainMinimum>10)return null;
    const coursePoints=.5*fieldFactor;
    const unclamped=weatherPoints+coursePoints;
    const combined=clamp(unclamped,0,10);
    const final=Math.max(combined,rainMinimum,severe?9.5:0);
    return {value:display(final),fieldFactor,coursePoints,weatherPoints,unclamped,combined,final,rainMinimum,severe,rainMinimumApplied:!severe&&rainMinimum>combined};
  }
  const wetHours=amounts=>amounts.filter(mm=>mm>=.2).length;
  function score(w,fieldFactor=6){
    const required=['wind','gust','rain','prob','temp','feels','wetHours'];
    if(!required.every(k=>Number.isFinite(w[k]))||['wind','gust','rain'].some(k=>w[k]<0)||w.prob<0||w.prob>100||!Number.isInteger(w.wetHours)||w.wetHours<0||w.wetHours>7)return null;
    const rainAmount=interpolate(w.rain,scales.rainAmount);
    const rainDuration=interpolate(w.wetHours,scales.wetHours);
    const rainChance=w.prob/100;
    const rain=clamp(Math.max(rainAmount,rainDuration)+rainChance,0,10);
    const windSteady=interpolate(w.wind,scales.wind),windGust=interpolate(w.gust,scales.gust);
    const wind=Math.max(windSteady,windGust);
    const temp=interpolate(w.temp,scales.comfort),feels=interpolate(w.feels,scales.comfort);
    const bbcTemp=w.bbc&&Number.isFinite(w.bbc.temp)?interpolate(w.bbc.temp,scales.comfort):null;
    const blendedTemp=bbcTemp===null?temp:.75*temp+.25*bbcTemp;
    const temperature=Math.max(blendedTemp,feels);
    const weatherPoints=rain+wind+temperature;
    // Count forecasts, not severe hours/hazards or the blended union of weather codes.
    const severeSources=(w.sources||[w]).filter(severeConditions).map(s=>s.model||'Open-Meteo automatic fallback');
    if(/thunder|snow|sleet|ice|hail/i.test(w.bbc?.condition||''))severeSources.push('BBC Weather');
    const severe=severeSources.length>=2;
    const rainMinimum=w.rain>=10||(w.rain>=6&&w.wetHours>=4)?8:w.wetHours>=4?6.5:0;
    const combined=combine(weatherPoints,fieldFactor,severe,rainMinimum);
    if(!combined)return null;
    return {...combined,rain,rainAmount,rainDuration,rainChance,wind,windSteady,windGust,temp:blendedTemp,feels,temperature,severeSources,bbcTemp,disagree:!!w.modelDisagree||(bbcTemp!==null&&Math.abs(w.temp-w.bbc.temp)>=5)};
  }
  const band=value=>value<5?'good':value<8?'mid':'bad';
  function reason(w,s){
    if(s.severe)return 'The weather’s properly fucked. Even your all-weather mate can sit this bastard out.';
    if(s.rainMinimumApplied)return s.rainMinimum>=8?'Properly wet. Too much rain to talk us into a round. The clubs can stay put.':'Rain for much of the day. We’d need some convincing, and a very good set of waterproofs.';
    if(s.disagree)return 'The forecasters can’t agree worth a fuck. Check the individual forecasts before deciding.';
    if(s.coursePoints>0&&s.weatherPoints<8&&s.value>=8)return 'The weather is already a hard sell, and this course’s Field Factor tips the verdict to Fuck That!.';
    if(s.value<5)return s.rain>=2?'Some rain is in the deal, but this course still makes a round tempting. Pack the waterproofs.':'This round gets a yes. Grab a hat if you need one and get the clubs in.';
    const worst=[['rain',s.rain],['course',s.coursePoints],['wind',s.wind],['temperature',s.temperature]].sort((a,b)=>b[1]-a[1])[0][0];
    if(s.value<8){
      if(worst==='rain')return 'Rain is wank. Wet grips, wet gloves, and a round we’d need convincing to play.';
      if(worst==='course')return 'The weather could be playable, but this course’s Field Factor isn’t helping the argument.';
      return 'Could be a round. Could be the pub. Check the conditions before committing.';
    }
    if(worst==='rain')return 'Rain is wank. You can’t grip shit. The clubs can stay put.';
    if(worst==='course')return 'This course is a hard sell, and the conditions aren’t helping. We’d give this one a miss.';
    if(worst==='wind')return 'The wind is doing its best to cancel the round. We’d give this one a miss.';
    return (s.temp>=s.feels?w.temp:w.feels)>26?'Hot as fuck. Our enthusiasm has melted. We’d give this round a miss.':'Cold as fuck. We’re voting for somewhere with a roof and a kettle.';
  }
  const ukDate=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
  function bbcRecords(xml,now=new Date()){
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.querySelector('parsererror'))throw Error('BBC returned invalid XML');
    const issued=doc.querySelector('channel > pubDate')?.textContent;
    const issue=new Date(issued);
    if(!Number.isFinite(+issue)||now-issue>36*3600000||issue-now>3600000)throw Error('BBC feed is out of date');
    return [...doc.querySelectorAll('item')].map(item=>{
      const title=item.querySelector('title')?.textContent||'';
      const description=item.querySelector('description')?.textContent||'';
      const guid=item.querySelector('guid')?.textContent||'';
      const match=guid.match(/-(\d)-(\d{4}-\d{2}-\d{2})T/);
      if(!match)return null;
      const date=new Date(match[2]+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+Number(match[1]));
      const tempMatch=description.match(/Maximum Temperature:\s*(-?\d+(?:\.\d+)?)\s*°?C/i);
      const condition=title.replace(/^[^:]+:\s*/,'').split(',')[0];
      return {date:date.toISOString().slice(0,10),temp:tempMatch?Number(tempMatch[1]):null,condition,issued:issue.toISOString()};
    }).filter(Boolean);
  }
  function normalise(data,bbc=[],now=new Date()){
    const h=data.hourly,d=data.daily;
    if(!h?.time||!d?.time)throw Error('Forecast is missing hourly data');
    const keys=['temperature_2m','apparent_temperature','precipitation','precipitation_probability','wind_speed_10m','wind_gusts_10m','weather_code'];
    const fields=['temp','feels','rain','prob','wind','gust','code'];
    return d.time.slice(0,7).map(date=>{
      const ids=h.time.map((t,i)=>({t,i})).filter(({t})=>t.startsWith(date)&&Number(t.slice(11,13))>=9&&Number(t.slice(11,13))<16).map(x=>x.i);
      if(ids.length!==7)return {date,error:'Incomplete daytime forecast'};
      const values={};
      for(let k=0;k<keys.length;k++){
        const arr=ids.map(i=>h[keys[k]]?.[i]);
        if(!arr.every(x=>typeof x==='number'&&Number.isFinite(x)))return {date,error:'Missing weather measurements'};
        values[fields[k]]=arr;
      }
      // Some model outputs contain tiny negative precipitation artefacts.
      values.rain=values.rain.map(mm=>Math.max(0,mm));
      const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
      return {date,temp:mean(values.temp),feels:mean(values.feels),rain:values.rain.reduce((x,y)=>x+y,0),hourlyRain:values.rain,wetHours:wetHours(values.rain),prob:Math.max(...values.prob),wind:Math.max(...values.wind),gust:Math.max(...values.gust),codes:values.code,bbc:bbc.find(x=>x.date===date),fetched:now.toISOString()};
    });
  }
  const models=[{id:'ukmo_seamless',name:'UK Met Office'},{id:'ecmwf_ifs025',name:'ECMWF IFS'},{id:'gfs_seamless',name:'NOAA GFS'},{id:'icon_seamless',name:'DWD ICON'}];
  function multiNormalise(data,bbc=[],now=new Date()){
    if(!data.hourly||!data.daily?.time)throw Error('Forecast is missing hourly data');
    // Explicit model families only: do not count best_match again alongside its inputs.
    const available=models.filter(m=>Object.hasOwn(data.hourly,'temperature_2m_'+m.id));
    const sourceModels=available.length?available:[{id:'best_match',name:'Open-Meteo automatic fallback'}];
    const series=sourceModels.map(m=>{
      const hourly={time:data.hourly.time};
      for(const k of ['temperature_2m','apparent_temperature','precipitation','precipitation_probability','wind_speed_10m','wind_gusts_10m','weather_code'])hourly[k]=data.hourly[m.id==='best_match'?k:k+'_'+m.id];
      return {model:m,days:normalise({...data,hourly},[],now)};
    });
    return data.daily.time.slice(0,7).map(date=>{
      const sources=series.map(x=>({...x.days.find(d=>d.date===date),model:x.model.name})).filter(w=>score(w));
      if(!sources.length)return {date,error:'No complete model forecast for this day'};
      const w={date,sources,bbc:bbc.find(b=>b.date===date),fetched:now.toISOString(),codes:[...new Set(sources.flatMap(s=>s.codes))]};
      for(const k of ['temp','feels','rain','prob','wind','gust'])w[k]=sources.reduce((n,s)=>n+s[k],0)/sources.length;
      w.hourlyRain=sources[0].hourlyRain.map((_,i)=>sources.reduce((sum,s)=>sum+s.hourlyRain[i],0)/sources.length);
      w.wetHours=wetHours(w.hourlyRain);
      const spread=k=>Math.max(...sources.map(s=>s[k]))-Math.min(...sources.map(s=>s[k]));
      w.modelDisagree=spread('temp')>=5||spread('wind')>=10||spread('rain')>=4;
      w.severeSources=sources.filter(severeConditions).map(s=>s.model);
      w.missingModels=models.filter(m=>!sources.some(s=>s.model===m.name)).map(m=>m.name);
      return w;
    });
  }
  return {models,scales,interpolate,severeConditions,combine,score,reason,band,round,ukDate,bbcRecords,normalise,multiNormalise};
})();
