(function(root){
'use strict';
// Retrieval and itinerary estimates run locally; no model or live routing service.
const themes={han:{label:'两汉文化',words:['汉文化','两汉','汉代','汉墓','兵马俑','圣旨'],ids:['museum','han','guishan','dishi','shengzhi']},history:{label:'历史人文',words:['历史','人文','博物馆','古迹','文化'],cats:['history']},nature:{label:'湖山风景',words:['风景','自然','看湖','湖边','湖景','山水','日落','散步','拍照','湿地','公园','动物园','植物园'],cats:['nature']},street:{label:'老城街巷',words:['老城','街巷','逛街','街区','咖啡','夜游','商圈','乐园'],cats:['street']},food:{label:'徐州味道',words:['美食','吃','地锅','烙馍','早餐','小吃','卷饼','烧烤','羊肉','米线','辣饼','砂锅','甜品','素面'],cats:['food']}};
const aliases={museum:['徐州博物馆','博物馆'],lake:['云龙湖'],mountain:['云龙山'],huilong:['回龙窝'],hubu:['户部山'],xima:['戏马台'],han:['汉文化景区','狮子山','兵马俑'],guishan:['龟山汉墓','龟山'],shengzhi:['圣旨博物馆'],baolian:['宝莲寺'],huanglou:['黄楼'],huaita:['淮海战役','淮塔'],nanhu:['小南湖'],dishi:['点石园'],fuguo:['富国街'],pengcheng:['彭城广场'],kuaizaiting:['快哉亭'],dalonghu:['大龙湖'],jinlonghu:['金龙湖'],pananhu:['潘安湖'],quanshan:['泉山森林公园'],zoo:['徐州动物园','动物园'],botanical:['徐州植物园','植物园'],leyuan:['徐州乐园'],olebao:['欧乐堡'],dazhang:['大张','烙馍村'],diguo:['地锅鸡','百味地锅鸡'],juanbing:['闫二姐'],lianglaifeng:['两来风'],lianglaifeng_wenting:['文亭街两来风'],mashijie:['马市街','饣它汤'],jiaqing:['贾青','羊肉串'],jiaqing_yuanqiao:['袁桥贾青'],azhe:['阿喆米线','米线'],sanzhiyang:['三只羊'],sanzhiyang_minxiang:['民祥园三只羊'],shiyi:['什一餐厅'],shiyi_kuangshan:['矿山东路什一'],sugongwashe:['苏公瓦舍','东坡肉'],jiuli_yangtang:['九里羊汤'],laoliuzhong:['老六中米线'],chenyidao:['陈一道','辣椒炒肉'],xiangjian:['乡间小酒馆'],qibaisui:['七百岁'],heiniuwushuang:['黑牛无双','烤肉'],jiayoumeiwei:['家有美味','烧饼鸡'],yihong:['奕宏饺子'],lejianshan:['乐见山'],chenyang_yangrou:['晨阳羊肉'],gaohuang:['高皇羊肉','羊肉馆'],guoji:['郭际','辣饼'],liuji:['刘记米线'],laojiadiguo:['老家地锅'],suanbaoyu:['蒜爆鱼'],baoliansumian:['宝莲寺素面','素面'],baoshifu:['鲍师傅'],yijiamixian:['壹家米线'],chenjiatamo:['沓馍'],duofulin:['多福临','砂锅居']};
const stays={museum:120,lake:120,mountain:90,huilong:60,hubu:60,xima:45,han:120,guishan:90,shengzhi:60,baolian:60,huanglou:45,huaita:60,nanhu:60,dishi:45,fuguo:60,pengcheng:60,kuaizaiting:45,dalonghu:90,jinlonghu:60,pananhu:120,quanshan:90,zoo:120,botanical:90,leyuan:240,olebao:120,dazhang:60,diguo:60,juanbing:25,lianglaifeng:30,lianglaifeng_wenting:35,mashijie:35,jiaqing:60,jiaqing_yuanqiao:60,azhe:35,sanzhiyang:60,sanzhiyang_minxiang:60,shiyi:60,shiyi_kuangshan:60,sugongwashe:75,jiuli_yangtang:60,laoliuzhong:30,chenyidao:60,xiangjian:75,qibaisui:60,heiniuwushuang:75,jiayoumeiwei:60,yihong:30,lejianshan:35,chenyang_yangrou:50,gaohuang:50,guoji:20,liuji:30,laojiadiguo:60,suanbaoyu:60,baoliansumian:35,baoshifu:15,yijiamixian:30,chenjiatamo:25,duofulin:50};
const modes={walk:'步行',transit:'公共交通',car:'打车 / 自驾'};
function offset(lng,lat){const x=lng-105,y=lat-35,pi=Math.PI;let a=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x));let b=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x));a+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3;a+=(20*Math.sin(y*pi)+40*Math.sin(y*pi/3))*2/3;a+=(160*Math.sin(y*pi/12)+320*Math.sin(y*pi/30))*2/3;b+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3;b+=(20*Math.sin(x*pi)+40*Math.sin(x*pi/3))*2/3;b+=(150*Math.sin(x*pi/12)+300*Math.sin(x*pi/30))*2/3;const rad=lat*pi/180,magic=1-.006693421622965943*Math.sin(rad)**2,rr=Math.sqrt(magic);return[a*180/((6378245*(1-.006693421622965943)/(magic*rr))*pi),b*180/(6378245/rr*Math.cos(rad)*pi)];}
function coords(p){if(p.crs==='wgs84')return[p.lat,p.lng];let lat=p.lat,lng=p.lng;for(let i=0;i<3;i++){const d=offset(lng,lat);lat=p.lat-d[0];lng=p.lng-d[1];}return[lat,lng];}
function distance(a,b){const [la,lo]=coords(a),[lb,ln]=coords(b),r=Math.PI/180;const h=Math.sin((lb-la)*r/2)**2+Math.cos(la*r)*Math.cos(lb*r)*Math.sin((ln-lo)*r/2)**2;return 6371*2*Math.asin(Math.min(1,Math.sqrt(h)));}
function travel(a,b,mode){if(!a||a.id===b.id)return{minutes:0,km:0};const km=distance(a,b)*1.35;return{km,minutes:Math.ceil(mode==='walk'?km/4*60:mode==='car'?km/22*60+10:km/15*60+18)};}
function parse(query,places){
 const q=String(query||'').trim().slice(0,500),warnings=[],excluded=[],named=[];let origin='';
 for(const p of places){const terms=[p.name,...(aliases[p.id]||[])].sort((a,b)=>b.length-a.length);for(const term of terms){const at=q.indexOf(term);if(at<0)continue;const pre=q.slice(Math.max(0,at-7),at);if(/(?:不去|不要|排除|不想去|避开|不吃)[^，。；,、]{0,3}$/.test(pre)){excluded.push(p.id);}else if(/(?:从|起点[是为：:]?)[^，。；,]{0,2}$/.test(pre)){origin=p.id;}else named.push(p.id);break;}}
 let minutes=240;const digits={一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};const duration=q.match(/(\d+(?:\.\d+)?|[一二两三四五六七八九十])\s*(小时|分钟)/);
 if(duration)minutes=(Number(duration[1])||digits[duration[1]])*(duration[2]==='小时'?60:1);else if(/一整天|一天|全天|1天/.test(q))minutes=480;else if(/半天|下午|上午/.test(q))minutes=240;
 if(/半小时/.test(q))minutes=30;
 if(/(?:[二两三四五六七八九十]|[2-9])天|周末两天/.test(q)){warnings.push('目前支持单日规划，多日需求先按一天 8 小时估算。');minutes=480;}
 if(minutes>720){minutes=720;warnings.push('单日规划最多 12 小时，请拆分更长行程。');}
 const mode=/自驾|打车|开车|出租/.test(q)?'car':/公交|地铁|公共交通/.test(q)?'transit':'walk';
 const lowWalk=/少走|不爬|不登|轻松|老人|长辈|轮椅|推车/.test(q);
 let positive=q.replace(/(?:不要|不想|不去|不吃|避开)[^，。；,\s]{0,8}/g,'');
 if(origin){for(const term of [places.find(p=>p.id===origin).name,...(aliases[origin]||[])])positive=positive.replace(term,'');}
 let interests=Object.keys(themes).filter(k=>themes[k].words.some(w=>positive.includes(w)));
 if(interests.includes('han'))interests=interests.filter(k=>k!=='history');
 if(!origin&&/(?:从.+(?:出发|开始)|起点)/.test(q))warnings.push('未识别出发点，可在下方手动选择。');
 if(lowWalk)warnings.push('已开启少走路模式，将控制步行距离并避开云龙山、戏马台。');
 const keywords=['项羽','苏轼','石刻','寺庙','建筑','玉器','陶俑','古民居','民俗','红色','缅怀','园林','蒜爆鱼','卷饼','烙馍','咖啡','黄河','登高','水岸'].filter(k=>positive.includes(k));
 return{query:q,minutes,mode,lowWalk,origin,interests,keywords,excluded:[...new Set(excluded)],named:[...new Set(named)],warnings};
}
function plan(places,input){
 const c={...input},budget=Number(c.minutes),warnings=[...(c.warnings||[])];
 if(!Number.isFinite(budget)||budget<15||budget>720||!modes[c.mode])return{stops:[],warnings:['请设置 15–720 分钟的时长和有效交通方式。'],total:0,travelMinutes:0,km:0};
 const excluded=new Set(c.excluded||[]),origin=places.find(p=>p.id===c.origin);let candidates=[];
 for(const p of places){if(excluded.has(p.id)||c.lowWalk&&['mountain','xima'].includes(p.id))continue;
  const hits=(c.interests||[]).filter(k=>themes[k]&&(themes[k].ids?.includes(p.id)||themes[k].cats?.includes(p.cat)));
  const text=[p.name,p.tag,p.desc,p.tip].join(' '),terms=(c.keywords||[]).filter(k=>text.includes(k));
  const named=c.named?.includes(p.id);const reasons=hits.map(k=>themes[k].label);if(named)reasons.unshift('提到的地点');if(terms.length)reasons.push('资料匹配：'+terms.join('、'));
  if((c.interests?.length||c.named?.length||c.keywords?.length)&&!reasons.length)continue;
  candidates.push({p,reasons:reasons.length?reasons:['初访徐州参考'],score:4+hits.length*4+terms.length*5+(named?12:0),stay:stays[p.id]||60});
 }
 if(!c.interests?.length&&!c.named?.length&&!c.keywords?.length){
  const common=/随便|推荐|规划|徐州|半天|一天|逛|游|小时|分钟|出发|走走|玩|行程/.test(c.query||'');
  if(!common){warnings.push('没有识别到地点或旅行主题。试试“两汉文化”“湖边散步”“老城美食”，或直接输入地点名。');return{stops:[],warnings,total:0,travelMinutes:0,km:0};}
  warnings.push('未指定兴趣，按初访徐州的常见地点推荐；可在需求中补充偏好。');
  candidates=candidates.filter(x=>['museum','lake','huilong','hubu','huanglou','fuguo','diguo'].includes(x.p.id));
 }
 // Beam search explores ordered subsets under the complete time budget.
 let beam=[{stops:[],total:0,travelMinutes:0,km:0,score:0}],best=beam[0];
 for(let depth=0;depth<6;depth++){
  const next=[];
  for(const path of beam)for(const item of candidates){if(path.stops.some(s=>s.p.id===item.p.id))continue;
   const previous=path.stops.at(-1)?.p||origin,leg=travel(previous,item.p,c.mode);
   if(c.lowWalk&&c.mode==='walk'&&path.km+leg.km>2.5)continue;
   if(c.mode==='walk'&&path.km+leg.km>8)continue;
   const total=path.total+leg.minutes+item.stay;if(total>budget)continue;
   const sameTheme=path.stops.some(s=>s.p.cat===item.p.cat);
   const value={stops:[...path.stops,{...item,leg}],total,travelMinutes:path.travelMinutes+leg.minutes,km:path.km+leg.km,score:path.score+item.score+(sameTheme?0:2)-leg.minutes*.06};
   next.push(value);if(value.score>best.score||value.score===best.score&&value.total<best.total)best=value;
  }
  next.sort((a,b)=>b.score-a.score||a.total-b.total);beam=next.slice(0,250);if(!beam.length)break;
 }
 if(!best.stops.length)warnings.push('当前条件下没有可安排的行程。可增加时间、更换交通方式，或放宽排除条件。');
 const missing=(c.named||[]).filter(id=>!best.stops.some(s=>s.p.id===id)&&!excluded.has(id));
 if(missing.length)warnings.push('未能安排提到的地点：'+missing.map(id=>places.find(p=>p.id===id)?.name||id).join('、')+'。请增加时间或调整条件。');
 return{...best,warnings};
}
root.XuzhouPlanner={parse,plan,coords,distance,travel,themes,modes};
})(typeof window!=='undefined'?window:globalThis);
