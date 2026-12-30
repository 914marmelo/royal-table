const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const rooms = new Map();
const START_COINS = 1000;
const COLORS = n => n === 0 ? "green" : (n % 2 ? "red" : "black");
const card = () => ({s:["♠","♥","♦","♣"][Math.floor(Math.random()*4)], r:["A","2","3","4","5","6","7","8","9","10","J","Q","K"][Math.floor(Math.random()*13)]});
const value = hand => {
  let total=0, aces=0;
  for(const c of hand){ if(c.r==="A"){total+=11;aces++;} else total += ["K","Q","J"].includes(c.r)?10:Number(c.r); }
  while(total>21 && aces){total-=10;aces--;}
  return total;
};
function roomView(room){
  return {code:room.code, players:[...room.players.values()].map(p=>({id:p.id,name:p.name,coins:p.coins,online:true})),
    game:room.game ? {type:room.game.type,phase:room.game.phase,round:room.game.round, dealer:room.game.dealer,
      hands:room.game.hands, bets:room.game.bets, results:room.game.results, wheel:room.game.wheel} : null};
}
function emitRoom(room){io.to(room.code).emit("state",roomView(room));}
function msg(socket,text){socket.emit("notice",text);}
function getPlayer(room,socket){return room.players.get(socket.id);}
function finishBlackjack(room){
  const g=room.game, dv=value(g.dealer);
  g.phase="result"; g.results={};
  for(const [id,hand] of Object.entries(g.hands)){
    const p=room.players.get(id); if(!p) continue;
    const pv=value(hand), bet=g.bets[id]||0;
    let outcome;
    if(pv>21) outcome="lose";
    else if(dv>21 || pv>dv) outcome="win";
    else if(pv===dv) outcome="push";
    else outcome="lose";
    if(outcome==="win"){p.coins+=bet*2;} else if(outcome==="push"){p.coins+=bet;}
    g.results[id]=outcome;
  }
}
function startBlackjack(room){
  const ids=[...room.players.keys()];
  room.game={type:"blackjack",phase:"playing",round:(room.game?.round||0)+1,dealer:[card(),card()],hands:{},bets:{},results:{}};
  for(const id of ids){
    const p=room.players.get(id), bet=Math.min(100,p.coins);
    if(bet<=0) continue;
    p.coins-=bet; room.game.bets[id]=bet; room.game.hands[id]=[card(),card()];
  }
  if(!Object.keys(room.game.hands).length){room.game.phase="waiting";return;}
  emitRoom(room);
}
function spin(room){
  const g=room.game, n=Math.floor(Math.random()*37), color=COLORS(n);
  g.wheel={number:n,color}; g.phase="result"; g.results={};
  for(const [id, entries] of Object.entries(g.bets)){
    const p=room.players.get(id); if(!p) continue;
    let payout=0;
    for(const b of entries){
      const won=b.pick==="red"||b.pick==="black" ? color===b.pick : Number(b.pick)===n;
      if(won) payout += b.amount*(b.pick==="red"||b.pick==="black"?2:36);
    }
    p.coins+=payout; g.results[id]=payout>0?`win:${payout}`:"lose";
  }
  emitRoom(room);
}
io.on("connection", socket=>{
  socket.on("createRoom",({name})=>{
    const code=String(Math.floor(1000+Math.random()*9000));
    const room={code,players:new Map(),game:null};
    room.players.set(socket.id,{id:socket.id,name:String(name||"Player").slice(0,18),coins:START_COINS});
    rooms.set(code,room); socket.join(code); socket.emit("joined",{code}); emitRoom(room);
  });
  socket.on("joinRoom",({code,name})=>{
    const room=rooms.get(String(code||"").trim());
    if(!room){msg(socket,"ルームが見つかりません。コードを確認してください。");return;}
    if(room.players.size>=9){msg(socket,"このルームは満員です（最大9人）。");return;}
    room.players.set(socket.id,{id:socket.id,name:String(name||"Player").slice(0,18),coins:START_COINS});
    socket.join(room.code); socket.emit("joined",{code:room.code}); emitRoom(room);
  });
  socket.on("startBlackjack",()=>{
    const room=[...rooms.values()].find(r=>r.players.has(socket.id)); if(!room)return;
    if(room.game?.type==="blackjack"&&room.game.phase==="playing"){msg(socket,"現在ラウンド進行中です。");return;}
    startBlackjack(room);
  });
  socket.on("hit",()=>{
    const room=[...rooms.values()].find(r=>r.players.has(socket.id)); if(!room?.game||room.game.type!=="blackjack"||room.game.phase!=="playing")return;
    const hand=room.game.hands[socket.id]; if(!hand)return;
    if(value(hand)>=21)return;
    hand.push(card());
    if(Object.entries(room.game.hands).every(([id,h])=>value(h)>=21 || room.game.stood?.[id])) finishBlackjack(room);
    emitRoom(room);
  });
  socket.on("stand",()=>{
    const room=[...rooms.values()].find(r=>r.players.has(socket.id)); if(!room?.game||room.game.type!=="blackjack"||room.game.phase!=="playing")return;
    room.game.stood=room.game.stood||{}; room.game.stood[socket.id]=true;
    if(Object.entries(room.game.hands).every(([id,h])=>value(h)>=21 || room.game.stood[id])) finishBlackjack(room);
    emitRoom(room);
  });
  socket.on("startRoulette",()=>{
    const room=[...rooms.values()].find(r=>r.players.has(socket.id)); if(!room)return;
    if(room.game?.type==="roulette"&&room.game.phase==="betting"){msg(socket,"ベット受付中です。");return;}
    room.game={type:"roulette",phase:"betting",round:(room.game?.round||0)+1,bets:{},results:{},wheel:null};
    emitRoom(room);
  });
  socket.on("bet",({pick,amount})=>{
    const room=[...rooms.values()].find(r=>r.players.has(socket.id)); if(!room?.game||room.game.type!=="roulette"||room.game.phase!=="betting")return;
    const p=getPlayer(room,socket), a=Math.floor(Number(amount));
    if(!p||!Number.isFinite(a)||a<1||a>p.coins||!["red","black",...Array.from({length:37},(_,i)=>String(i))].includes(String(pick))){msg(socket,"ベット内容を確認してください。");return;}
    p.coins-=a; room.game.bets[socket.id]=room.game.bets[socket.id]||[];
    room.game.bets[socket.id].push({pick:String(pick),amount:a}); emitRoom(room);
  });
  socket.on("spin",()=>{
    const room=[...rooms.values()].find(r=>r.players.has(socket.id)); if(!room?.game||room.game.type!=="roulette"||room.game.phase!=="betting")return;
    spin(room);
  });
  socket.on("disconnect",()=>{
    for(const room of rooms.values()){if(room.players.delete(socket.id))emitRoom(room);}
  });
});
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log(`Casino running on ${PORT}`));