const socket=io(); let state=null, myId=null, currentGame="blackjack";
const $=id=>document.getElementById(id);
function notice(t){$("notice").textContent=t;$("notice").hidden=false;setTimeout(()=>$("notice").hidden=true,2800)}
function enter(name,code){socket.emit(code?"joinRoom":"createRoom",code?{name,code}:{name});}
$("create").onclick=()=>enter($("name").value||"Player");
$("join").onclick=()=>{const c=$("code").value.trim();if(!/^\d{4}$/.test(c))return notice("4桁のルームコードを入力してください。");enter($("name").value||"Player",c)};
socket.on("connect",()=>myId=socket.id);
socket.on("joined",({code})=>{$("lobby").hidden=true;$("casino").hidden=false;$("roomcode").textContent=code;});
socket.on("notice",notice);
socket.on("state",s=>{state=s;render()});
function render(){
 if(!state)return;
 $("count").textContent=`${state.players.length}/9`;
 $("players").innerHTML=state.players.map(p=>`<div class="player"><span>${esc(p.name)}${p.id===myId?" (YOU)":""}</span><b>${p.coins.toLocaleString()}</b></div>`).join("");
 const me=state.players.find(p=>p.id===myId);$("balance").textContent=(me?.coins||0).toLocaleString();
 const g=state.game;
 if(g?.type==="blackjack"){
  $("dealerCards").innerHTML=g.dealer.map(c=>cardHtml(c)).join("");$("dealerScore").textContent=g.phase==="result"?` · ${score(g.dealer)}`:"";
  const hand=g.hands[myId]||[];$("myCards").innerHTML=hand.map(cardHtml).join("");$("myScore").textContent=hand.length?` · ${score(hand)}`:"";
  const res=g.results?.[myId];$("bjResult").textContent=res?({win:"YOU WIN · PAYOUT 2×",lose:"DEALER WINS",push:"PUSH · BET RETURNED"}[res]):g.phase==="playing"?"あなたの番です":"ラウンドを開始してください";
  const active=g.phase==="playing"&&!!g.hands[myId];$("hit").disabled=!active;$("stand").disabled=!active;$("deal").disabled=g.phase==="playing";
 } else if(g?.type==="roulette"){
  $("wheelNumber").textContent=g.wheel?g.wheel.number:"?";
  $("rouletteResult").textContent=g.wheel?`RESULT: ${g.wheel.number} · ${g.wheel.color.toUpperCase()} · ${g.results?.[myId]||"NO PAYOUT"}`:g.phase==="betting"?"ベット受付中":"ラウンドを開始してください";
  $("bet").disabled=g.phase!=="betting";$("spin").disabled=g.phase!=="betting";
  const mine=g.bets?.[myId]||[];$("betsList").textContent=mine.length?"あなたのベット："+mine.map(b=>`${b.pick} (${b.amount})`).join(" / "):"まだベットしていません";
 } else {$("bjResult").textContent="ラウンドを開始してください";}
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function cardHtml(c){return `<div class="card ${["♥","♦"].includes(c.s)?"red":""}"><small>${c.s}</small>${c.r}</div>`}
function score(h){let n=0,a=0;h.forEach(c=>{if(c.r==="A"){n+=11;a++}else n+=["K","Q","J"].includes(c.r)?10:Number(c.r)});while(n>21&&a){n-=10;a--}return n}
$("deal").onclick=()=>socket.emit("startBlackjack");$("hit").onclick=()=>socket.emit("hit");$("stand").onclick=()=>socket.emit("stand");
$("openBets").onclick=()=>socket.emit("startRoulette");
$("bet").onclick=()=>socket.emit("bet",{pick:$("betPick").value,amount:Number($("betAmount").value)});
$("spin").onclick=()=>socket.emit("spin");
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{currentGame=b.dataset.game;document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));$("blackjack").hidden=currentGame!=="blackjack";$("roulette").hidden=currentGame!=="roulette";});
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(state.code);notice("ルームコードをコピーしました。")}catch{notice("ルームコード："+state.code)}};
$("leave").onclick=()=>location.reload();