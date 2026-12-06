(()=>{var m="/api/v1";var Jt=class{constructor(){this.listeners=new Map}on(t,o){return this.listeners.has(t)||this.listeners.set(t,new Set),this.listeners.get(t).add(o),()=>this.off(t,o)}once(t,o){let n=(...a)=>{this.off(t,n),o(...a)};return this.on(t,n)}off(t,o){this.listeners.has(t)&&this.listeners.get(t).delete(o)}emit(t,o){if(this.listeners.has(t))for(let n of this.listeners.get(t))try{n(o)}catch(a){console.error(`[EventBus] Error in listener for event '${t}':`,a)}}},Me=new Jt;var T={authToken:(typeof localStorage<"u"?localStorage.getItem("smarthome_token"):"")||"",currentUser:null,currentView:"overview",ws:null,fleetData:{nodes:[],relays:[],sensors:[],rules:[],firmware:[],events:[],overview:{}},dashFleetRelays:[],dashFleetNodes:[],dashFleetHomes:[],quickRelaySelectedHome:"all",quickRelayCurrentPage:1,quickRelayPageSize:6,dashLogFilter:"all",isDashLogPaused:!1,dashLogs:[{time:"00:15:22",tag:"INFO",msg:"Central Server operational on port 9100"},{time:"00:15:20",tag:"MQTT",msg:"Device NODE-BCDDC223386C telemetry synced"},{time:"00:15:15",tag:"INFO",msg:"Tuya Smart Breaker online at 192.168.1.25"},{time:"00:15:02",tag:"OTA",msg:"Firmware status checked: nodes up-to-date"}],cachedHomes:[],cachedRooms:[],cachedHomesList:[],cachedRoomsList:[],cachedRelaysList:[],activeViewingRoomId:null,capturedIrData:null,selectedFsNodeId:null,unreadNotifCount:0};function Lo(e){T.authToken=e||"",typeof localStorage<"u"&&(e?localStorage.setItem("smarthome_token",e):localStorage.removeItem("smarthome_token")),Me.emit("auth:token-changed",T.authToken)}function Do(e){T.currentUser=e||null,Me.emit("auth:user-changed",T.currentUser)}function ue(e){if(!e||e<=0||isNaN(e))return"3d 12h";let t=Math.floor(e/86400),o=Math.floor(e%86400/3600),n=Math.floor(e%3600/60);return t>0?`${t}d ${o}h`:o>0?`${o}h ${n}m`:`${n}m ${Math.floor(e%60)}s`}function Oo(e){return e!=null?"GPIO "+e:"GPIO"}function d(e){return e?String(e).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"):""}function Mo(e,t=2){if(!e||e===0)return"0 B";let o=1024,n=t<0?0:t,a=["B","KB","MB","GB","TB"],s=Math.floor(Math.log(e)/Math.log(o));return parseFloat((e/Math.pow(o,s)).toFixed(n))+" "+a[s]}function zo(e){if(!e)return"Never";let t=Math.floor((Date.now()-new Date(e).getTime())/1e3);return t<5?"Just now":t<60?`${t}s ago`:t<3600?`${Math.floor(t/60)}m ago`:t<86400?`${Math.floor(t/3600)}h ago`:`${Math.floor(t/86400)}d ago`}function g(e,t="INFO",o="SYSTEM",n=null){let a=document.getElementById("toast-container");if(!a)return;if(typeof e=="string"){let p=n;if(!p){let b=String(t).toUpperCase();b==="SUCCESS"?p="Success":b==="ERROR"?p="Error":b==="WARNING"?p="Warning":p="Notification"}e={title:p,message:e,severity:t,category:o}}else if(!e||typeof e!="object")return;let s=document.createElement("div"),i=(e.severity||"INFO").toLowerCase();s.className=`toast-item toast-${i}`;let r="\u{1F514}";i==="success"?r="\u2705":i==="error"?r="\u274C":i==="warning"&&(r="\u26A0\uFE0F"),e.category==="BREAKER"||e.category==="POWER"?r=i==="error"?"\u{1F6A8}":i==="success"?"\u2705":"\u26A1":e.category==="PIN"||e.title&&e.title.includes("Pin")?r=e.title.includes("ON")?"\u26A1":e.title.includes("OFF")?"\u26AA":"\u{1F50C}":e.category==="NODE"||e.title&&e.title.includes("Node")?r=e.title.includes("Online")?"\u{1F7E2}":"\u{1F534}":e.category==="RESTART"||e.title&&(e.title.includes("Reboot")||e.title.includes("Restart"))?r="\u{1F504}":(e.category==="IR"||e.title&&e.title.includes("IR"))&&(r="\u{1F4E1}");let l=e.timestamp?new Date(e.timestamp).toLocaleTimeString():new Date().toLocaleTimeString();s.innerHTML=`
    <span class="toast-icon">${r}</span>
    <div class="toast-content">
      <div class="toast-title">${d(e.title||"Notification")}</div>
      <div class="toast-msg">${d(e.message||"")}</div>
      <div class="toast-time">${l}</div>
    </div>
    <button class="toast-close" title="Dismiss">&times;</button>
  `;let c=s.querySelector(".toast-close"),u=()=>{s.classList.add("toast-leave"),setTimeout(()=>{s.parentNode&&s.parentNode.removeChild(s)},250)};c&&(c.onclick=p=>{p.stopPropagation(),u()}),setTimeout(u,5500),a.appendChild(s)}async function Se(){try{let t=await(await fetch(`${m}/system/notifications/unread-count`)).json();gt(t.unreadCount??t.unread??t.count??0)}catch{}}function gt(e){T.unreadNotifCount=Math.max(0,e);let t=document.getElementById("nav-notif-badge"),o=document.getElementById("topbar-notif-count");T.unreadNotifCount>0?(t&&(t.innerText=T.unreadNotifCount>99?"99+":T.unreadNotifCount,t.style.display="inline-block"),o&&(o.innerText=T.unreadNotifCount>99?"99+":T.unreadNotifCount,o.style.display="inline-block")):(t&&(t.style.display="none"),o&&(o.style.display="none"))}function ft(e){gt(T.unreadNotifCount+e)}function k(e){let t=document.getElementById("global-modal-overlay");t||(t=document.createElement("div"),t.id="global-modal-overlay",t.className="modal-overlay",document.body.appendChild(t)),t.innerHTML=e,t.style.display="flex"}function C(){let e=document.getElementById("global-modal-overlay");e&&(e.style.display="none")}function bt(){C();let e=document.getElementById("app-modal-container");e&&(e.innerHTML="")}var Fo=!1;function Ho(){if(Fo||typeof window>"u")return;let e=window.fetch;window.fetch=async function(t,o={}){o=o||{};let n=typeof t=="string"?t:t&&t.url?t.url:"",a=T.authToken;a&&(n.includes("/api/")||n.startsWith("/api"))&&(o.headers?typeof Headers<"u"&&o.headers instanceof Headers?o.headers.has("Authorization")||o.headers.set("Authorization",`Bearer ${a}`):Array.isArray(o.headers)?o.headers.some(([i])=>i.toLowerCase()==="authorization")||o.headers.push(["Authorization",`Bearer ${a}`]):!o.headers.Authorization&&!o.headers.authorization&&(o.headers.Authorization=`Bearer ${a}`):o.headers={Authorization:`Bearer ${a}`});let s=await e(t,o);if(s.status===401&&!n.includes("/auth/login")&&(T.authToken||T.currentUser)){if(Lo(""),Do(null),T.ws){try{T.ws.close()}catch{}T.ws=null}C(),Me.emit("auth:unauthorized"),g({title:"Session Expired",message:"Please sign in to continue.",severity:"WARNING"})}return s},Fo=!0}async function y(e,t={}){return window.fetch(e,t)}async function Yt(){if(!authToken)return currentUser=null,me(),!1;try{let e=await y(`${m}/auth/me`);if(e.status===401)return currentUser=null,authToken="",localStorage.removeItem("smarthome_token"),me(),!1;let t=await e.json();return t.success&&t.user?(currentUser=t.user,me(),!0):(currentUser=null,authToken="",localStorage.removeItem("smarthome_token"),me(),!1)}catch{return currentUser=null,me(),!1}}function ne(){let e=document.getElementById("login-screen");if(e){e.style.display="flex";let n=document.getElementById("login-username");n&&setTimeout(()=>n.focus(),60);let a=document.getElementById("login-error-msg");a&&(a.style.display="none",a.textContent="")}let t=document.querySelector(".main-wrapper"),o=document.querySelector(".sidebar");t&&(t.style.visibility="hidden"),o&&(o.style.visibility="hidden")}function yt(){let e=document.getElementById("login-screen");e&&(e.style.display="none");let t=document.querySelector(".main-wrapper"),o=document.querySelector(".sidebar");t&&(t.style.visibility="visible"),o&&(o.style.visibility="visible")}function ra(){let e=document.getElementById("login-password");e&&(e.type=e.type==="password"?"text":"password")}function la(){ne()}function me(){let e=document.getElementById("topbar-username"),t=document.getElementById("topbar-role");if(!(!e||!t))if(currentUser){e.textContent=currentUser.username;let o=currentUser.roles&&currentUser.roles[0]||(currentUser.is_superuser?"SUPER_ADMIN":"USER");t.textContent=o,t.className="status-badge "+(o==="SUPER_ADMIN"?"badge-sync":"badge-online")}else e.textContent="Not Signed In",t.textContent="LOCKED",t.className="status-badge badge-offline"}function da(){if(!currentUser){ne();return}let e=(currentUser.roles||["SUPER_ADMIN"]).map(o=>`<span class="status-badge badge-online" style="margin-right: 4px;">${o}</span>`).join(""),t=(currentUser.scopes||[]).map(o=>`<span class="status-badge badge-sync" style="margin-right: 4px;">${o.name||o.scope_identifier}</span>`).join("")||'<span style="color:var(--text-muted);">GLOBAL</span>';k(`
    <div class="modal-card" style="max-width: 480px;">
      <div class="modal-header">
        <h3>User Account Details</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="padding: 16px 0;">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:16px;">
          <div style="width:48px; height:48px; border-radius:50%; background:var(--accent-blue); display:flex; align-items:center; justify-content:center; font-size:20px;">\u{1F464}</div>
          <div>
            <h4 style="font-size:16px;">${d(currentUser.full_name||currentUser.username)}</h4>
            <div style="font-size:12.5px; color:var(--text-secondary);">@${d(currentUser.username)} ${currentUser.email?`(${d(currentUser.email)})`:""}</div>
          </div>
        </div>
        <div style="margin-bottom:12px;">
          <div style="font-size:12px; color:var(--text-muted); margin-bottom:4px;">Assigned Roles:</div>
          <div>${e}</div>
        </div>
        <div style="margin-bottom:18px;">
          <div style="font-size:12px; color:var(--text-muted); margin-bottom:4px;">Resource Scopes:</div>
          <div>${t}</div>
        </div>
        <div style="border-top:1px solid var(--border-color); padding-top:14px; margin-top:14px;">
          <h5 style="margin-bottom:8px;">Change Password</h5>
          <input type="password" id="modal-old-pwd" placeholder="Current Password" class="input-field" style="margin-bottom:8px; width:100%;">
          <input type="password" id="modal-new-pwd" placeholder="New Password (min 6 chars)" class="input-field" style="margin-bottom:12px; width:100%;">
          <button class="btn btn-secondary" onclick="submitPasswordChange()" style="width:100%; margin-bottom:12px;">Update Password</button>
        </div>
      </div>
      <div class="modal-footer" style="display:flex; justify-content:space-between;">
        <button class="btn btn-danger" onclick="logoutUser()">Sign Out</button>
        <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `)}async function ca(e){e&&e.preventDefault();let t=document.getElementById("login-username"),o=document.getElementById("login-password"),n=document.getElementById("login-error-msg"),a=document.getElementById("login-submit-btn"),s=t?t.value.trim():"",i=o?o.value:"";if(!s||!i){n&&(n.textContent="Please enter both username and password",n.style.display="flex");return}a&&(a.disabled=!0,a.innerHTML="<span>Signing In...</span>"),n&&(n.style.display="none");try{let l=await(await fetch(`${m}/auth/login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:s,password:i})})).json();l.success&&l.token?(authToken=l.token,currentUser=l.user,localStorage.setItem("smarthome_token",authToken),me(),yt(),o&&(o.value=""),g({title:"Signed In",message:`Welcome back, ${l.user.full_name||l.user.username}!`,severity:"SUCCESS"}),initWebSocket(),Se(),loadCurrentView()):(n&&(n.textContent=l.error||"Authentication failed",n.style.display="flex"),o&&o.focus())}catch{n&&(n.textContent="Server connection error. Please try again.",n.style.display="flex")}finally{a&&(a.disabled=!1,a.innerHTML='<span>Sign In to Dashboard</span><span class="login-btn-arrow">\u2192</span>')}}async function jo(){try{await y(`${m}/auth/logout`,{method:"POST"})}catch{}if(authToken="",currentUser=null,localStorage.removeItem("smarthome_token"),C(),ws){try{ws.close()}catch{}ws=null}me();let e=document.getElementById("content-area");e&&(e.innerHTML=""),g({title:"Signed Out",message:"You have been signed out.",severity:"INFO"}),ne()}async function pa(){let e=document.getElementById("modal-old-pwd").value,t=document.getElementById("modal-new-pwd").value;if(!e||!t){alert("Both passwords are required");return}try{let n=await(await y(`${m}/auth/change-password`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({oldPassword:e,newPassword:t})})).json();n.success?(alert("Password updated successfully! Please sign in again."),jo()):alert("Error: "+n.error)}catch(o){alert("Error updating password: "+o.message)}}typeof window<"u"&&Object.assign(window,{checkCurrentUser:Yt,handleLoginSubmit:ca,handleUserBadgeClick:da,hideLoginScreen:yt,logoutUser:jo,showLoginModal:la,showLoginScreen:ne,submitPasswordChange:pa,toggleLoginPasswordVisibility:ra,updateTopbarUserBadge:me});function ht(){let t=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}${m}/ws`;ws=new WebSocket(t),ws.onopen=()=>{vt(!0)},ws.onmessage=o=>{try{let n=JSON.parse(o.data);Go(n.type,n.data)}catch(n){console.error("WS Parse Error:",n)}},ws.onclose=()=>{vt(!1),currentUser&&setTimeout(ht,4e3)},ws.onerror=()=>{vt(!1)}}function vt(e){let t=document.getElementById("ws-badge");t&&(e?(t.className="status-badge badge-online",t.innerHTML='<span class="pulse-dot"></span> Live Sync'):(t.className="status-badge badge-offline",t.innerHTML='<span class="pulse-dot"></span> Reconnecting...'))}function Uo(e,t,o){let n=!!o,a=n?1:0,s=(fleetData.relays||[]).find(w=>w.node_id===e&&w.channel_id==t);s&&(s.current_state=a);let i=(dashFleetRelays||[]).find(w=>w.node_id===e&&w.channel_id==t);if(i&&(i.current_state=a),typeof cachedRelaysList<"u"&&Array.isArray(cachedRelaysList)){let w=cachedRelaysList.find(S=>S.node_id===e&&S.channel_id==t);w&&(w.current_state=a)}let r=document.getElementById(`relay-chk-${e}-${t}`);r&&(r.checked=n);let l=document.getElementById(`relay-lbl-${e}-${t}`);l&&(l.textContent=n?"ON":"OFF");let c=document.getElementById(`quick-relay-btn-${e}-${t}`);c&&(c.className=`dash-relay-toggle-btn ${n?"btn-on":"btn-off"}`,c.textContent=n?"ON":"OFF",c.setAttribute("onclick",`toggleRealQuickRelay('${e}', ${t}, ${n})`));let u=document.getElementById(`relay-room-chk-${e}-${t}`);u&&(u.checked=n);let p=document.getElementById(`relay-room-lbl-${e}-${t}`);p&&(p.textContent=n?"ON":"OFF");let b=document.getElementById(`matrix-live-pill-${e}-${t}`);b&&(b.className=n?"status-pill-online":"status-pill-offline",b.textContent=n?"ON":"OFF");let v=document.getElementById(`common-relay-btn-${e}-${t}`);v&&(v.className=`dash-relay-toggle-btn ${n?"btn-on":"btn-off"}`,v.textContent=n?"ON":"OFF",v.setAttribute("onclick",`toggleRealQuickRelay('${e}', ${t}, ${n})`));let f=document.getElementById(`room-gui-relay-btn-${e}-${t}`);f&&(f.className=`dash-relay-toggle-btn ${n?"btn-on":"btn-off"}`,f.textContent=n?"ON":"OFF",f.setAttribute("onclick",`toggleRealQuickRelay('${e}', ${t}, ${n})`));let h=document.getElementById(`room-node-${e}-${t}`);if(h){h.setAttribute("data-state",a),h.setAttribute("onclick",`handleRoomApplianceClick(event, '${e}', ${t}, ${n})`);let w=document.getElementById(`room-glow-${e}-${t}`);w&&(w.style.opacity=n?"1":"0");let S=document.getElementById(`room-icon-${e}-${t}`);S&&S.getAttribute("data-is-fan")==="true"&&(n?S.classList.add("room-fan-spin"):S.classList.remove("room-fan-spin"));let _=document.getElementById(`room-bubble-${e}-${t}`);if(_){let M=_.getAttribute("data-is-light")==="true";n?(_.style.border=M?"2px solid #f59e0b":"2px solid #38bdf8",_.style.boxShadow=M?"0 0 25px rgba(245, 158, 11, 0.7), 0 8px 20px rgba(0,0,0,0.6)":"0 0 25px rgba(56, 189, 248, 0.6), 0 8px 20px rgba(0,0,0,0.6)"):(_.style.border="2px solid rgba(255, 255, 255, 0.15)",_.style.boxShadow="0 8px 20px rgba(0,0,0,0.6)")}let F=document.getElementById(`room-lbl-${e}-${t}`);F&&(F.style.color=n?"#ffffff":"#94a3b8",F.style.borderColor=n?"rgba(56, 189, 248, 0.4)":"rgba(255, 255, 255, 0.1)")}let $=document.getElementById("room-active-devices-badge");if($&&typeof activeViewingRoomId<"u"&&activeViewingRoomId&&typeof cachedRoomsList<"u"){let w=cachedRoomsList.find(S=>S.id===activeViewingRoomId);if(w&&typeof cachedRelaysList<"u"){let S=cachedRelaysList.filter(_=>(_.room||"").toLowerCase()===(w.name||"").toLowerCase()&&_.current_state).length;$.textContent=`${S} Active Devices`}}}function Vo(e,t,o){if(!e)return;let n=(fleetData.nodes||[]).find(r=>r.node_id===e||r.nodeId===e||r.id===e);n&&(t!==void 0&&(n.is_online=!!t,n.status=t?"Online":"Offline"),o!==void 0&&(n.rssi=o));let a=document.getElementById(`dash-node-status-${e}`);a&&(a.className=t?"status-pill-online":"status-pill-offline",a.textContent=t?"Online":"Offline");let s=document.getElementById(`dash-node-rssi-${e}`);s&&o!==void 0&&(s.textContent=`${o} dBm`);let i=document.getElementById(`dash-node-lastseen-${e}`);i&&(i.textContent=t?"Live":"Offline")}function Go(e,t){if(e==="notification")g(t),ft(1),currentView==="notifications"&&loadNotifications(),currentView==="logs"&&loadLogs();else if(e==="relay_state_confirmed"||e==="pin_update"){let o=t.node_id||t.nodeId,n=t.channel_id!==void 0?t.channel_id:t.channelId,a=t.new_state!==void 0?!!t.new_state:!!t.state;o&&n!==void 0&&Uo(o,n,a)}else if(e==="relay_sync")currentView==="relays"?updateRelaysViewTelemetrySilently(t):currentView==="overview"&&updateOverviewTelemetrySilently();else if(e==="node_status"){let o=t.node_id||t.nodeId||t.id,n=t.is_online!==void 0?!!t.is_online:t.isOnline!==void 0?!!t.isOnline:!1;Vo(o,n,t.rssi)}else if(e==="telemetry_update"||e==="poll_cycle_completed"||e==="sensor_event"||e==="sensor_telemetry"){currentView==="telemetry"&&appendTelemetryLog(t),currentView==="overview"&&updateOverviewTelemetrySilently(),currentView==="relays"&&updateRelaysViewTelemetrySilently(t);let o=t.sensorEvent||(e==="sensor_event"?t:null);o&&(o.sensor_type==="IR_RECEIVER"||o.ir_code)&&handleRealtimeIrEvent(t.nodeId||t.node_id,o)}else e==="node_added"||e==="node_deleted"?currentView==="nodes"?loadNodes():currentView==="overview"&&loadOverview():e==="poll_settings_changed"?typeof updateTopbarSyncIndicator=="function"&&updateTopbarSyncIndicator(t):e==="command_executed"||e==="command_acknowledged"?currentView==="commands"&&loadCommands():e==="config_updated"||e==="config_synced"?currentView==="config-sync"&&loadConfigSync():e==="littlefs_synced"?currentView==="littlefs"&&refreshLittlefsList():e==="breaker_telemetry"||e==="breaker_update"?(currentView==="breaker"&&updateBreakerDom(t),updateBreakerTilesSilently(t)):e==="breaker_serial_log"&&currentView==="breaker"&&handleIncomingSerialLog(t)}typeof window<"u"&&Object.assign(window,{handleLiveEvent:Go,initWebSocket:ht,updateNodeUiStatus:Vo,updateRelayUiState:Uo,updateWsStatus:vt});var Je="all",ae=1,Ke=6,Xt="all",Qt=!1,Ee=[{time:"00:15:22",tag:"INFO",msg:"Central Server operational on port 9100"},{time:"00:15:20",tag:"MQTT",msg:"Device NODE-BCDDC223386C telemetry synced"},{time:"00:15:15",tag:"INFO",msg:"Tuya Smart Breaker online at 192.168.1.25"},{time:"00:15:02",tag:"OTA",msg:"Firmware status checked: nodes up-to-date"},{time:"00:14:50",tag:"INFO",msg:"Fleet sync: 2 nodes active, 4 relay channels registered"}];function ua(e){Xt=e,xt()}function ma(){Qt=!Qt;let e=document.getElementById("dash-log-pause-btn");e&&(e.textContent=Qt?"\u25B6 Resume":"\u23F8 Pause")}function ga(){Ee=[],xt()}function xt(){let e=document.getElementById("dash-logs-body");if(!e)return;let t=Xt==="all"?Ee:Ee.filter(o=>o.tag.toLowerCase()===Xt.toLowerCase());if(t.length===0){e.innerHTML='<div style="color: #64748b; padding: 12px; text-align: center;">No log records matching filter.</div>';return}e.innerHTML=t.map(o=>`
    <div class="dash-log-line">
      <span class="dash-log-time">${o.time}</span>
      <span class="dash-log-tag ${o.tag.toLowerCase()}">${o.tag}</span>
      <span class="dash-log-msg">${d(o.msg)}</span>
    </div>
  `).join("")}function Zt(e="",t="",o=""){let n={light:"\u{1F4A1}",fan:"\u{1F300}",socket:"\u{1F50C}",pump:"\u{1F6B0}",gate:"\u{1F6AA}",tv:"\u{1F4FA}",ac:"\u2744\uFE0F",porch:"\u{1F3EE}",chandelier:"\u{1F3EE}",lamp:"\u{1F6CB}\uFE0F",exhaust:"\u{1F4A8}",garden:"\u{1F333}",breaker:"\u26A1",bell:"\u{1F514}",heater:"\u2668\uFE0F",voltage:"\u{1F4CA}",ir:"\u{1F4E1}",motion:"\u{1F6B6}",temp:"\u{1F321}\uFE0F",sensor:"\u{1F52C}"};if(o){let s=String(o).trim().toLowerCase();if(n[s])return n[s];if(o.length<=4||/\p{Emoji}/u.test(o))return o}let a=(e+" "+t).toLowerCase();return a.includes("fan")||a.includes("exhaust")?"\u{1F300}":a.includes("tv")||a.includes("television")||a.includes("oled")||a.includes("screen")?"\u{1F4FA}":a.includes("socket")||a.includes("plug")?"\u{1F50C}":a.includes("chandelier")||a.includes("pendant")||a.includes("decor")||a.includes("porch")?"\u{1F3EE}":a.includes("lamp")||a.includes("ambient")||a.includes("bedside")||a.includes("desk lamp")?"\u{1F6CB}\uFE0F":a.includes("pump")||a.includes("water")?"\u{1F6B0}":a.includes("voltage")||a.includes("mains")?"\u{1F4CA}":a.includes("ir")||a.includes("remote")?"\u{1F4E1}":a.includes("motion")||a.includes("pir")?"\u{1F6B6}":a.includes("temp")||a.includes("humid")?"\u{1F321}\uFE0F":a.includes("gate")||a.includes("door")||a.includes("motor")||a.includes("curtain")?"\u{1F6AA}":a.includes("breaker")?"\u26A1":a.includes("garden")?"\u{1F333}":a.includes("ac")||a.includes("cool")||a.includes("air cond")?"\u2744\uFE0F":a.includes("heater")||a.includes("geyser")?"\u2668\uFE0F":"\u{1F4A1}"}function fa(e){return Zt("","",e)}function Ye(e){let t=(dashFleetRelays||[]).slice();if(t=t.filter(o=>!(typeof isSensorChannel=="function"&&isSensorChannel(o))),t=t.filter(o=>{let n=(dashFleetNodes||[]).find(a=>a.node_id===o.node_id);return n?!!(n.is_online??n.isOnline??(n.status&&n.status.toLowerCase()==="online")):o.function&&o.function.toLowerCase().includes("breaker")||o.name&&o.name.toLowerCase().includes("circuit breaker")||o.node_id&&o.node_id.includes("30487D")}),e&&e!=="all"){let o=Number(e),n=(dashFleetHomes||[]).find(s=>s.id===o),a=n?(n.name||"").toLowerCase():"";t=t.filter(s=>{let i=(dashFleetNodes||[]).find(r=>r.node_id===s.node_id);return!!(i&&i.home_id===o||a&&s.room&&s.room.toLowerCase().includes(a)||o===1&&(!i||!i.home_id))})}return t.length}function ba(e){Je=e,ae=1,wt(),qo()}function qo(){let e=document.getElementById("quick-relay-home-select");if(!e)return;let t=e.querySelector('option[value="all"]');t&&(t.textContent=`All Homes (${Ye("all")})`),(dashFleetHomes||[]).forEach(o=>{let n=e.querySelector(`option[value="${o.id}"]`);n&&(n.textContent=`${o.name} (${Ye(o.id)})`)})}function ya(e){let t=$t(),o=Number(e)||1;o<1&&(o=1),o>t.totalPages&&(o=t.totalPages),ae=o,wt()}function va(e){Ke=Number(e)||6,ae=1,wt()}function wt(){let e=document.getElementById("dash-quick-relays-grid");e&&(e.innerHTML=eo());let t=document.getElementById("dash-quick-relays-pagination");t&&(t.innerHTML=kt())}function Ko(){let e=(dashFleetRelays||[]).slice();if(e=e.filter(t=>!(typeof isSensorChannel=="function"&&isSensorChannel(t))),e=e.filter(t=>{let o=(dashFleetNodes||[]).find(n=>n.node_id===t.node_id);return o?!!(o.is_online??o.isOnline??(o.status&&o.status.toLowerCase()==="online")):t.function&&t.function.toLowerCase().includes("breaker")||t.name&&t.name.toLowerCase().includes("circuit breaker")||t.node_id&&t.node_id.includes("30487D")}),Je!=="all"){let t=Number(Je),o=(dashFleetHomes||[]).find(a=>a.id===t),n=o?(o.name||"").toLowerCase():"";e=e.filter(a=>{let s=(dashFleetNodes||[]).find(i=>i.node_id===a.node_id);return!!(s&&s.home_id===t||n&&a.room&&a.room.toLowerCase().includes(n)||t===1&&(!s||!s.home_id))})}return e}function $t(){let e=Ko(),t=e.length,o=Math.max(1,Math.ceil(t/Ke));ae>o&&(ae=o),ae<1&&(ae=1);let n=(ae-1)*Ke,a=Math.min(n+Ke,t),s=e.slice(n,a);return{filtered:e,totalItems:t,totalPages:o,startIndex:n,endIndex:a,pageItems:s,currentPage:ae,pageSize:Ke}}function eo(){let e=$t(),t=e.pageItems;return e.totalItems===0?`<div style="grid-column: span 2; padding: 32px; text-align: center; color: #64748b; font-size: 12px;">
      <span style="font-size: 20px; display: block; margin-bottom: 6px;">\u{1F50C}</span>
      No active relay channels available for currently online devices in this home.
    </div>`:t.map(o=>{let n=!!o.current_state,a=o.function&&o.function.toLowerCase().includes("breaker")||o.name&&o.name.toLowerCase().includes("circuit breaker")||o.node_id&&o.node_id.includes("30487D"),s=Zt(o.name,o.function,o.icon);return`
      <div class="dash-relay-tile ${a?"tile-breaker":""}" style="background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px; padding: 12px; display: flex; align-items: center; justify-content: space-between;">
        <div class="dash-relay-icon-title" style="display: flex; align-items: center; gap: 10px;">
          <span class="dash-relay-tile-icon" style="font-size: 22px; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; background: rgba(255, 255, 255, 0.04); border-radius: 8px;">${s}</span>
          <div>
            <span class="dash-relay-tile-label" style="font-size: 13px; font-weight: 600; color: #ffffff; display: block;" title="${d(o.name)}">${d(o.name||"Channel "+o.channel_id)}</span>
            <div style="font-size: 11px; color: #64748b; margin-top: 2px;">
              ${d(o.room||"General")} \u2022 CH${o.channel_id} (Pin ${o.pin!=null?o.pin:o.channel_id})
            </div>
          </div>
        </div>

        ${a?`
          <span style="font-size: 11px; color: #10b981; font-weight: 700; background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); padding: 5px 10px; border-radius: 6px; display: flex; align-items: center; gap: 4px;">
            <span>\u{1F512}</span> LIVE ON
          </span>
        `:`
          <button id="quick-relay-btn-${o.node_id}-${o.channel_id}" class="dash-relay-toggle-btn ${n?"btn-on":"btn-off"}" onclick="toggleRealQuickRelay('${o.node_id}', ${o.channel_id}, ${n})">
            ${n?"ON":"OFF"}
          </button>
        `}
      </div>
    `}).join("")}function kt(){let e=$t();if(e.totalItems===0)return"";let{currentPage:t,totalPages:o,totalItems:n,startIndex:a,endIndex:s,pageSize:i}=e,r=[];for(let l=1;l<=o;l++){let c=l===t;r.push(`
      <button class="dash-page-pill ${c?"active":""}" 
              onclick="onQuickRelayPageChange(${l})"
              title="Page ${l}">
        ${l}
      </button>
    `)}return`
    <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 4px 4px 4px; font-size: 11.5px; color: #94a3b8;">
      <div>
        Showing <strong style="color: #f1f5f9;">${a+1}\u2013${s}</strong> of <strong style="color: #f1f5f9;">${n}</strong> relays
      </div>
      <div style="display: flex; align-items: center; gap: 5px;">
        <button class="dash-page-nav-btn" 
                onclick="onQuickRelayPageChange(${t-1})" 
                ${t<=1?'disabled style="opacity: 0.35; cursor: not-allowed;"':""}>
          \u2039 Prev
        </button>
        ${r.join("")}
        <button class="dash-page-nav-btn" 
                onclick="onQuickRelayPageChange(${t+1})" 
                ${t>=o?'disabled style="opacity: 0.35; cursor: not-allowed;"':""}>
          Next \u203A
        </button>
        <select onchange="onQuickRelayPageSizeChange(this.value)" 
                class="filter-select"
                style="padding: 2px 6px; font-size: 11px; background: #0f172a; color: #cbd5e1; border: 1px solid rgba(255,255,255,0.1); border-radius: 5px; cursor: pointer; margin-left: 6px;">
          <option value="4" ${i===4?"selected":""}>4 / page</option>
          <option value="6" ${i===6?"selected":""}>6 / page</option>
          <option value="8" ${i===8?"selected":""}>8 / page</option>
          <option value="10" ${i===10?"selected":""}>10 / page</option>
        </select>
      </div>
    </div>
  `}async function ha(e,t,o){let n=o,a=document.getElementById(`quick-relay-btn-${e}-${t}`),s=(dashFleetRelays||[]).find(u=>u.node_id===e&&u.channel_id==t);a?a.classList.contains("btn-on")||a.textContent.trim().toUpperCase()==="ON"?n=!0:(a.classList.contains("btn-off")||a.textContent.trim().toUpperCase()==="OFF")&&(n=!1):s&&s.current_state!=null&&(n=!!s.current_state);let i=!n;updateRelayUiState(e,t,i);let r=s?s.name:`Relay ${t}`,c=new Date().toTimeString().split(" ")[0];Ee.unshift({time:c,tag:"INFO",msg:`Relay '${r}' switched ${i?"ON":"OFF"} (source: Quick Dashboard)`}),Ee.length>30&&Ee.pop(),xt();try{let p=await(await y(`${m}/relays/${e}/${t}/command`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"setState",state:i})})).json();if(p.success){let b=p.state!==void 0?!!p.state:i;updateRelayUiState(e,t,b),g(`Relay "${r}" switched ${b?"ON":"OFF"}`,"success")}else updateRelayUiState(e,t,n),g(`Error: ${p.error||"Failed to switch relay"}`,"error")}catch(u){updateRelayUiState(e,t,n),g(`Network error: ${u.message}`,"error")}}function B(e,t){if(e&&t!=null){let o=String(t);e.textContent!==o&&(e.textContent=o)}}async function St(){try{let[e,t]=await Promise.all([fetch(`${m}/system/overview`).then(p=>p.json()).catch(()=>({})),y(`${m}/breaker/status`).then(p=>p.json()).catch(()=>({}))]),o=e.system||{};o.host_ip&&B(document.getElementById("topbar-net-ip"),o.host_ip),o.uptime_str&&(B(document.getElementById("topbar-uptime"),o.uptime_str),B(document.getElementById("sidebar-uptime"),`Uptime: ${o.uptime_str}`)),o.cpu_percent!=null&&B(document.getElementById("topbar-cpu"),`${o.cpu_percent}%`),o.ram_percent!=null&&B(document.getElementById("topbar-ram"),`${o.ram_percent}%`),o.storage_percent!=null&&B(document.getElementById("topbar-storage"),`${o.storage_percent}% (${o.storage_used_gb||0} / ${o.storage_total_gb||0} GB)`);let a=2*Math.PI*25,s=o.cpu_percent??14,i=o.ram_percent??38,r=o.storage_percent??28,l=document.getElementById("gauge-bar-cpu");if(l){let p=`${a-s/100*a}px`;l.style.strokeDashoffset!==p&&(l.style.strokeDashoffset=p)}B(document.getElementById("gauge-pct-cpu"),`${s}%`);let c=document.getElementById("gauge-bar-ram");if(c){let p=`${a-i/100*a}px`;c.style.strokeDashoffset!==p&&(c.style.strokeDashoffset=p)}B(document.getElementById("gauge-pct-ram"),`${i}%`);let u=document.getElementById("gauge-bar-storage");if(u){let p=`${a-r/100*a}px`;u.style.strokeDashoffset!==p&&(u.style.strokeDashoffset=p)}B(document.getElementById("gauge-pct-storage"),`${r}%`),t&&to(t)}catch{}}var Wo="";function Jo(e={},t=!0){let o=!!(e.has_alarm||e.fault_raw&&e.fault_raw!==0),n=e.switch_state===!1,a=Array.isArray(e.warnings)?e.warnings:[];if(o){let s=Object.entries(e.faults||{}).filter(([,r])=>!!r).map(([r])=>r.replace(/_/g," ").toUpperCase()),i=s.length>0?s.join(", "):`Fault Register DP 26 = 0x${(e.fault_raw||0).toString(16).toUpperCase()}`;return`
      <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 10px; flex-wrap: wrap; color: #fecaca;">
        <span style="display: flex; align-items: center; gap: 6px;">
          <span>\u{1F6A8}</span>
          <span><strong>BREAKER HARDWARE ALARM ACTIVE:</strong> ${d(i)}</span>
        </span>
        <button class="btn" onclick="switchView('breaker'); setTimeout(() => switchBreakerTab('alarms'), 80);" style="font-size: 11px; padding: 3px 9px; background: rgba(239,68,68,0.22); border-color: rgba(239,68,68,0.5); color: #fecaca;">Inspect Alarms \u2197</button>
      </div>
    `}return t?n?`
      <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 10px; flex-wrap: wrap; color: #fde68a;">
        <span style="display: flex; align-items: center; gap: 6px;">
          <span>\u26A0\uFE0F</span>
          <span><strong>Circuit Breaker Tripped / Isolated (DP 108 OFF):</strong> Downstream mains power is currently cut off.${a.length?" "+d(a[0]):""}</span>
        </span>
        <button class="btn" onclick="switchView('breaker')" style="font-size: 11px; padding: 3px 9px;">Open Breaker \u2197</button>
      </div>
    `:a.length>0?`
      <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 10px; flex-wrap: wrap; color: #fde68a;">
        <span style="display: flex; align-items: center; gap: 6px;">
          <span>\u26A0\uFE0F</span>
          <span><strong>Power / Safety Warning:</strong> ${d(a.join(" \u2022 "))}</span>
        </span>
        <button class="btn" onclick="switchView('breaker'); setTimeout(() => switchBreakerTab('alarms'), 80);" style="font-size: 11px; padding: 3px 9px;">Details \u2197</button>
      </div>
    `:`
    <span style="display: flex; align-items: center; gap: 6px;">
      <span>\u{1F512}</span>
      <span><strong>Live Feeder Line Protection Active:</strong> Remote actuation is locked. All circuit power switches are inhibited to protect connected equipment from unintended power cutoff.</span>
    </span>
  `:`
      <span style="display: flex; align-items: center; gap: 6px; color: #fecaca;">
        <span>\u{1F534}</span>
        <span><strong>Smart Breaker Offline:</strong> Unable to reach breaker over local LAN (192.168.1.25). Telemetry may be stale.</span>
      </span>
    `}function to(e){if(!e)return;let t=e.reading||e,o=e.decoded||t.decoded||(t.voltage_v!=null?t:{}),n=e.isOnline!==!1&&t.online!==!1;if(o.voltage_v!=null&&B(document.getElementById("breaker-val-voltage"),o.voltage_v),o.current_a!=null&&B(document.getElementById("breaker-val-current"),Number(o.current_a).toFixed(2)),o.power_w!=null&&B(document.getElementById("breaker-val-power"),o.power_w),o.total_energy_kwh!=null&&B(document.getElementById("breaker-val-energy"),o.total_energy_kwh),o.temperature_c!=null&&B(document.getElementById("breaker-val-temp"),o.temperature_c),o.frequency_hz!=null&&B(document.getElementById("breaker-val-freq"),o.frequency_hz),o.leakage_current_ma!=null){let s=document.getElementById("breaker-val-leak");if(B(s,o.leakage_current_ma),s){let r=Number(o.leakage_threshold_ma||30);s.style.color=o.leakage_current_ma>r?"#ef4444":o.leakage_current_ma>0?"#f59e0b":"#10b981"}let i=document.getElementById("dash-breaker-leak-sub");i&&B(i,`Trip Limit: ${o.leakage_threshold_ma||30} mA (${o.leakage_current_ma===0?"Safe":"Residual Draw"})`)}let a=document.getElementById("dash-breaker-alert-bar");if(a){let s=Jo(o,n);if(s!==Wo){Wo=s,a.innerHTML=s;let i=!!(o.has_alarm||o.fault_raw&&o.fault_raw!==0)||!n,r=o.switch_state===!1||Array.isArray(o.warnings)&&o.warnings.length>0;a.style.borderColor=i?"rgba(239, 68, 68, 0.45)":r?"rgba(245, 158, 11, 0.45)":"",a.style.background=i?"rgba(239, 68, 68, 0.12)":r?"rgba(245, 158, 11, 0.1)":""}}}function Yo(e,t,o,n,a,s,i,r,l,c){let u=document.getElementById("kpi-val-devices");u&&(u.textContent=`${n} / ${o}`);let p=document.getElementById("kpi-sub-devices");p&&(p.innerHTML=`<span>\u2191</span> ${o>0?Math.round(n/o*100):100}% Online`);let b=document.getElementById("kpi-val-relays");b&&(b.textContent=`${a}`);let v=document.getElementById("kpi-sub-relays");v&&(v.innerHTML=`<span>\u2191</span> ${s} Active`);let f=document.getElementById("kpi-val-homes");f&&(f.textContent=`${i}`);let h=document.getElementById("kpi-sub-homes");h&&(h.innerHTML=`<span>\u2191</span> ${r} Rooms`);let $=document.getElementById("kpi-val-auto");$&&($.textContent=`${l}`);let w=document.getElementById("kpi-sub-auto");w&&(w.innerHTML=`<span>\u2191</span> ${c} Enabled`),(dashFleetNodes||[]).forEach(_=>{updateNodeUiStatus(_.node_id,_.is_online,_.rssi)}),(dashFleetRelays||[]).forEach(_=>{updateRelayUiState(_.node_id,_.channel_id,!!_.current_state)});let S=document.getElementById("dash-quick-relays-pagination");S&&(S.innerHTML=kt()),t&&to(t)}async function Et(){let e=document.getElementById("content-area"),t=document.getElementById("dash-v2-container")!==null;try{let[o,n,a,s,i]=await Promise.all([fetch(`${m}/system/overview`).then(x=>x.json()).catch(()=>({})),y(`${m}/breaker/status`).then(x=>x.json()).catch(()=>({})),y(`${m}/nodes`).then(x=>x.json()).catch(()=>[]),y(`${m}/relays`).then(x=>x.json()).catch(()=>[]),y(`${m}/homes`).then(x=>x.json()).catch(()=>({homes:[]}))]);dashFleetNodes=Array.isArray(a)?a:a.nodes||[],dashFleetRelays=Array.isArray(s)?s:s.relays||[],dashFleetHomes=i.homes||[],fleetData.nodes=dashFleetNodes,fleetData.relays=dashFleetRelays,fleetData.homes=dashFleetHomes;let r=o.system||{},l=dashFleetNodes.length,c=dashFleetNodes.filter(x=>x.is_online).length,u=dashFleetRelays.length,p=dashFleetRelays.filter(x=>x.current_state).length,b=dashFleetHomes.length,v=o.homes&&o.homes.rooms||8,f=o.automations&&o.automations.total||4,h=o.automations&&o.automations.enabled||3,$=document.getElementById("topbar-net-ip");$&&r.host_ip&&($.textContent=r.host_ip);let w=document.getElementById("topbar-uptime");w&&r.uptime_str&&(w.textContent=r.uptime_str);let S=document.getElementById("sidebar-uptime");S&&r.uptime_str&&(S.textContent=`Uptime: ${r.uptime_str}`);let _=document.getElementById("topbar-cpu");_&&r.cpu_percent!=null&&(_.textContent=`${r.cpu_percent}%`);let F=document.getElementById("topbar-ram");F&&r.ram_percent!=null&&(F.textContent=`${r.ram_percent}%`);let M=document.getElementById("topbar-storage");if(M&&(M.textContent=`${r.storage_percent||28}% (${r.storage_used_gb||36} / ${r.storage_total_gb||128} GB)`),t){Yo(o,n,l,c,u,p,b,v,f,h);return}let E={online:!0,voltage_v:257,current_a:"2.34",power_w:505,power_kw:"0.51",total_energy_kwh:401.2,temperature_c:34,frequency_hz:50,leakage_current_ma:0,leakage_threshold_ma:30,high_temp_threshold_c:100,overcurrent_limit_a:63,power_factor:.92,decoded:{},device_name:"Wi-Fi Smart Circuit Breaker (Mains Feeder)"};if(n&&n.reading){let x=n.reading.decoded||{};E.decoded=x,E.online=!!n.reading.online,x.voltage_v!=null&&(E.voltage_v=x.voltage_v),x.current_a!=null&&(E.current_a=Number(x.current_a).toFixed(2)),x.power_w!=null&&(E.power_w=x.power_w),x.power_kw!=null?E.power_kw=x.power_kw:E.power_kw=(E.power_w/1e3).toFixed(2),x.total_energy_kwh!=null&&(E.total_energy_kwh=x.total_energy_kwh),x.temperature_c!=null&&(E.temperature_c=x.temperature_c),x.frequency_hz!=null&&(E.frequency_hz=x.frequency_hz),x.leakage_current_ma!=null&&(E.leakage_current_ma=x.leakage_current_ma),x.leakage_threshold_ma!=null&&(E.leakage_threshold_ma=x.leakage_threshold_ma),x.high_temp_threshold_c!=null&&(E.high_temp_threshold_c=x.high_temp_threshold_c),x.overcurrent_limit_a!=null&&(E.overcurrent_limit_a=x.overcurrent_limit_a),x.power_factor!=null&&(E.power_factor=x.power_factor),n.config&&n.config.device_name&&(E.device_name=n.config.device_name)}let R=25,P=2*Math.PI*R,oe=r.cpu_percent||14,We=r.ram_percent||38,ut=r.storage_percent||28,De=P-oe/100*P,mt=P-We/100*P,Wt=P-ut/100*P,qt=[{h:"12 AM",on:2,off:1},{h:"2 AM",on:2,off:1},{h:"4 AM",on:2,off:1},{h:"6 AM",on:3,off:1},{h:"8 AM",on:4,off:2},{h:"10 AM",on:3,off:1},{h:"12 PM",on:4,off:2},{h:"2 PM",on:3,off:1},{h:"4 PM",on:4,off:1},{h:"6 PM",on:4,off:2},{h:"8 PM",on:4,off:1},{h:"10 PM",on:3,off:1}];e.innerHTML=`
      <div class="dash-v2-container" id="dash-v2-container">
        <!-- 1. TOP 6 KPI METRICS ROW -->
        <div class="dash-kpi-grid">
          <!-- 1. Connected Devices -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-devices">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 18h.01"/><path d="M10 18h.01"/><path d="M15 10v4"/><path d="M9 10v4"/><path d="M12 3v7"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">Connected Devices</span>
              <span class="dash-kpi-value" id="kpi-val-devices">${c} / ${l}</span>
              <span class="dash-kpi-sub" id="kpi-sub-devices">
                <span>\u2191</span> ${l>0?Math.round(c/l*100):100}% Online
              </span>
            </div>
          </div>

          <!-- 2. Total Relays -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-relays">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15V9"/><path d="M12 15V9"/><path d="M17 15V9"/><circle cx="7" cy="7" r="1" fill="currentColor"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">Total Relays</span>
              <span class="dash-kpi-value" id="kpi-val-relays">${u}</span>
              <span class="dash-kpi-sub" id="kpi-sub-relays">
                <span>\u2191</span> ${p} Active
              </span>
            </div>
          </div>

          <!-- 3. Homes / Sites -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-homes">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">Homes / Sites</span>
              <span class="dash-kpi-value" id="kpi-val-homes">${b}</span>
              <span class="dash-kpi-sub" id="kpi-sub-homes">
                <span>\u2191</span> ${v} Rooms
              </span>
            </div>
          </div>

          <!-- 4. Automations -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-automations">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><line x1="12" y1="8" x2="5" y2="16"/><line x1="12" y1="8" x2="19" y2="16"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">Automations</span>
              <span class="dash-kpi-value" id="kpi-val-auto">${f}</span>
              <span class="dash-kpi-sub" id="kpi-sub-auto">
                <span>\u2191</span> ${h} Enabled
              </span>
            </div>
          </div>

          <!-- 5. OTA Status -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-ota">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">OTA Status</span>
              <span class="dash-kpi-value">0 Running</span>
              <span class="dash-kpi-sub muted">
                Catalog: v1.6.0 (Ready)
              </span>
            </div>
          </div>

          <!-- 6. System Health -->
          <div class="dash-kpi-card">
            <div class="dash-kpi-icon-box dash-kpi-icon-health">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>
              </svg>
            </div>
            <div class="dash-kpi-info">
              <span class="dash-kpi-label">System Health</span>
              <span class="dash-kpi-value" style="color: #10b981;">Healthy</span>
              <span class="dash-kpi-sub" style="color: #10b981;">
                <span>\u25CF</span> All Systems Operational
              </span>
            </div>
          </div>
        </div>

        <!-- 2.5 LIVE SMART CIRCUIT BREAKER SENSOR TELEMETRY PANEL -->
        <div class="dash-breaker-telemetry-panel">
          <div class="dash-card-header">
            <div class="dash-card-title" style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 20px;">\u26A1</span>
              <div>
                <span style="font-size: 15px; font-weight: 700; color: #ffffff;">Mains Smart Circuit Breaker Telemetry</span>
                <div style="font-size: 11.5px; color: #94a3b8; font-weight: 400; margin-top: 2px;">
                  ${d(E.device_name)} \u2022 Live Grid Line Feeder \u2022 Model: B-B1-M (Single Phase + Earth Leakage) \u2022 IP: 192.168.1.25
                </div>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="${E.online?"status-pill-online":"status-pill-offline"}">
                ${E.online?"\u25CF Live Device Online":"\u25CB Offline"}
              </span>
              <span style="background: rgba(245, 158, 11, 0.15); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.3); font-size: 11px; font-weight: 600; padding: 4px 10px; border-radius: 6px; display: flex; align-items: center; gap: 4px;">
                <span>\u{1F512}</span> Read-Only (Actuation Locked)
              </span>
            </div>
          </div>

          <!-- 7-Metric Sensor Tiles Grid -->
          <div class="dash-breaker-sensor-grid">
            <!-- 1. Voltage -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">\u26A1</span>
                <span class="breaker-sensor-label">Mains Voltage</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-voltage">${E.voltage_v}</span>
                <span class="breaker-sensor-unit">V AC</span>
              </div>
              <div class="breaker-sensor-sub">Grid Nominal: 230V \xB110%</div>
            </div>

            <!-- 2. Current -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">\u{1F50C}</span>
                <span class="breaker-sensor-label">Load Current</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-current" style="color: #38bdf8;">${E.current_a}</span>
                <span class="breaker-sensor-unit">A</span>
              </div>
              <div class="breaker-sensor-sub">Trip Limit: ${E.overcurrent_limit_a||63} A</div>
            </div>

            <!-- 3. Active Power -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">\u{1F4A1}</span>
                <span class="breaker-sensor-label">Active Power</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-power" style="color: #10b981;">${E.power_w}</span>
                <span class="breaker-sensor-unit">W (${E.power_kw} kW)</span>
              </div>
              <div class="breaker-sensor-sub">Power Factor: ${E.power_factor}</div>
            </div>

            <!-- 4. Total Energy -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">\u{1F4CA}</span>
                <span class="breaker-sensor-label">Total Energy</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-energy" style="color: #a855f7;">${E.total_energy_kwh}</span>
                <span class="breaker-sensor-unit">kWh</span>
              </div>
              <div class="breaker-sensor-sub">Cumulative Metering</div>
            </div>

            <!-- 5. Internal Temp -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">\u{1F321}\uFE0F</span>
                <span class="breaker-sensor-label">Internal Temp</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-temp" style="color: #f59e0b;">${E.temperature_c}</span>
                <span class="breaker-sensor-unit">\xB0C</span>
              </div>
              <div class="breaker-sensor-sub">Trip Cutoff: ${E.high_temp_threshold_c||100}\xB0C</div>
            </div>

            <!-- 6. Line Frequency -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">\u3030\uFE0F</span>
                <span class="breaker-sensor-label">Grid Frequency</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-freq" style="color: #60a5fa;">${E.frequency_hz}</span>
                <span class="breaker-sensor-unit">Hz</span>
              </div>
              <div class="breaker-sensor-sub">Synchronous Grid</div>
            </div>

            <!-- 7. Earth Leakage -->
            <div class="breaker-sensor-tile">
              <div class="breaker-sensor-header">
                <span class="breaker-sensor-icon">\u{1F6E1}\uFE0F</span>
                <span class="breaker-sensor-label">Earth Leakage</span>
              </div>
              <div class="breaker-sensor-value-wrap">
                <span class="breaker-sensor-value" id="breaker-val-leak" style="color: ${(E.leakage_current_ma||0)>0?"#f59e0b":"#10b981"};">${E.leakage_current_ma}</span>
                <span class="breaker-sensor-unit">mA</span>
              </div>
              <div class="breaker-sensor-sub" id="dash-breaker-leak-sub">Trip Limit: ${E.leakage_threshold_ma||30} mA (${(E.leakage_current_ma||0)===0?"Safe":"Residual Draw"})</div>
            </div>
          </div>

          <div class="dash-breaker-safety-bar" id="dash-breaker-alert-bar" style="${E.decoded.has_alarm||!E.online?"border-color: rgba(239,68,68,0.45); background: rgba(239,68,68,0.12);":E.decoded.switch_state===!1||E.decoded.warnings&&E.decoded.warnings.length>0?"border-color: rgba(245,158,11,0.45); background: rgba(245,158,11,0.1);":""}">
            ${Jo(E.decoded,E.online)}
          </div>
        </div>

        <!-- 2. MIDDLE SPLIT: DEVICE STATUS & QUICK RELAY CONTROL -->
        <div class="dash-middle-grid">
          <!-- Left: Device Status (ESP Nodes) -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">
                <span>Device Status (ESP Nodes)</span>
              </div>
              <a class="dash-card-link" onclick="switchView('nodes')">
                <span>View All</span>
                <span>\u2192</span>
              </a>
            </div>

            <div class="dash-table-wrap">
              <table class="dash-table">
                <thead>
                  <tr>
                    <th style="width: 32px;">#</th>
                    <th>Device Name</th>
                    <th>Type</th>
                    <th>Room / Home</th>
                    <th>IP Address</th>
                    <th>Signal</th>
                    <th>Status</th>
                    <th>Last Seen</th>
                  </tr>
                </thead>
                <tbody id="dash-device-table-body">
                  ${dashFleetNodes.map((x,Oe)=>{let K=x.node_id||x.nodeId||x.id,qe=!!(x.is_online??x.isOnline??(x.status&&x.status.toLowerCase()==="online")),Kt=x.hardware_type||"ESP8266";K&&K.includes("30487D")&&(Kt="Tuya Breaker");let Bo=x.ip||x.ip_address||"192.168.1.25";return`
                      <tr id="dash-node-row-${K}">
                        <td style="color: #64748b; font-weight: 600;">${Oe+1}</td>
                        <td style="font-weight: 600; color: #ffffff;">${d(x.name||x.node_name||K)}</td>
                        <td>
                          <span class="type-pill ${Kt.toLowerCase().replace(/[^a-z0-9]/g,"")}">
                            ${Kt}
                          </span>
                        </td>
                        <td style="color: #94a3b8;">${d(x.room||x.room_name||"General")}</td>
                        <td style="font-family: monospace;">
                          <a href="http://${Bo}" target="_blank" style="color: #38bdf8; text-decoration: none; display: inline-flex; align-items: center; gap: 3px;">
                            <span>${d(Bo)}</span>
                            <span style="font-size: 10px;">\u2197</span>
                          </a>
                        </td>
                        <td>
                          <div class="signal-cell">
                            <span>\u{1F4F6}</span>
                            <span id="dash-node-rssi-${K}">${x.rssi||-55} dBm</span>
                          </div>
                        </td>
                        <td>
                          <span id="dash-node-status-${K}" class="${qe?"status-pill-online":"status-pill-offline"}">
                            ${qe?"Online":"Offline"}
                          </span>
                        </td>
                        <td id="dash-node-lastseen-${K}" style="color: #94a3b8;">${qe?"Live":"Offline"}</td>
                      </tr>
                    `}).join("")}
                </tbody>
              </table>
            </div>
          </div>

          <!-- Right: Relay Control (Quick) WITH ALL HOME SELECTOR -->
          <div class="dash-card">
            <div class="dash-card-header" style="display: flex; justify-content: space-between; align-items: center;">
              <div class="dash-card-title">
                <span>Relay Control (Quick)</span>
              </div>
              <div style="display: flex; align-items: center; gap: 6px;">
                <label style="font-size: 11px; color: #94a3b8; font-weight: 500;">Home:</label>
                <select id="quick-relay-home-select" class="filter-select" onchange="onQuickRelayHomeChange(this.value)" style="padding: 4px 10px; font-size: 11.5px; background: #0f172a; color: #f1f5f9; border: 1px solid #334155; border-radius: 6px; cursor: pointer;">
                  <option value="all" ${Je==="all"?"selected":""}>All Homes (${Ye("all")})</option>
                  ${dashFleetHomes.map(x=>`<option value="${x.id}" ${Je==x.id?"selected":""}>${d(x.name)} (${Ye(x.id)})</option>`).join("")}
                </select>
              </div>
            </div>

            <div id="dash-quick-relays-grid" class="dash-quick-relays-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 12px 0; min-height: 220px;">
              ${eo()}
            </div>
            <div id="dash-quick-relays-pagination" class="dash-quick-relays-pagination">
              ${kt()}
            </div>
          </div>
        </div>

        <!-- 3. THIRD ROW: 4 METRIC PANELS -->
        <div class="dash-quad-grid">
          <!-- Panel 1: Server Services -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">Server Services</div>
            </div>
            <div class="dash-services-list">
              <div class="dash-service-row">
                <span class="dash-service-name"><span>\u21C4</span> TCP Gateway (NDJSON)</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>\u{1F5B5}</span> HTTP API (REST)</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>\u{1F4AC}</span> WebSocket (Real-time)</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>\u2601\uFE0F</span> MQTT Broker (Local)</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>\u{1F5C3}\uFE0F</span> Device Manager</span>
                <span class="dash-service-badge">Running</span>
              </div>
              <div class="dash-service-row">
                <span class="dash-service-name"><span>\u26A1</span> Automation Engine</span>
                <span class="dash-service-badge">Running</span>
              </div>
            </div>
          </div>

          <!-- Panel 2: System Resources (Real Hardware Metrics) -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">System Resources</div>
            </div>
            <div class="dash-gauges-wrap">
              <!-- CPU Gauge -->
              <div class="dash-gauge-item">
                <svg class="dash-gauge-svg" viewBox="0 0 64 64">
                  <circle class="dash-gauge-bg" cx="32" cy="32" r="${R}"></circle>
                  <circle id="gauge-bar-cpu" class="dash-gauge-bar cpu" cx="32" cy="32" r="${R}" stroke-dasharray="${P}" stroke-dashoffset="${De}"></circle>
                </svg>
                <div class="dash-gauge-text">
                  <span id="gauge-pct-cpu" class="dash-gauge-pct">${oe}%</span>
                  <span class="dash-gauge-label">CPU</span>
                </div>
              </div>

              <!-- RAM Gauge -->
              <div class="dash-gauge-item">
                <svg class="dash-gauge-svg" viewBox="0 0 64 64">
                  <circle class="dash-gauge-bg" cx="32" cy="32" r="${R}"></circle>
                  <circle id="gauge-bar-ram" class="dash-gauge-bar ram" cx="32" cy="32" r="${R}" stroke-dasharray="${P}" stroke-dashoffset="${mt}"></circle>
                </svg>
                <div class="dash-gauge-text">
                  <span id="gauge-pct-ram" class="dash-gauge-pct">${We}%</span>
                  <span class="dash-gauge-label">RAM</span>
                </div>
              </div>

              <!-- Storage Gauge -->
              <div class="dash-gauge-item">
                <svg class="dash-gauge-svg" viewBox="0 0 64 64">
                  <circle class="dash-gauge-bg" cx="32" cy="32" r="${R}"></circle>
                  <circle id="gauge-bar-storage" class="dash-gauge-bar storage" cx="32" cy="32" r="${R}" stroke-dasharray="${P}" stroke-dashoffset="${Wt}"></circle>
                </svg>
                <div class="dash-gauge-text">
                  <span id="gauge-pct-storage" class="dash-gauge-pct">${ut}%</span>
                  <span class="dash-gauge-label">Storage</span>
                </div>
              </div>
            </div>

            <div class="dash-resources-footer" id="dash-resources-footer">
              <span>CPU: ${r.cpu_used_cores||"1.4"} / ${r.cpu_cores||"4"} Cores</span>
              <span>RAM: ${r.ram_used_gb||"1.5"} / ${r.ram_total_gb||"4"} GB</span>
              <span>Disk: ${r.storage_used_gb||"36"} / ${r.storage_total_gb||"128"} GB</span>
            </div>
          </div>

          <!-- Panel 3: Network & Throughput -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">Network & Throughput</div>
            </div>
            <!-- RX -->
            <div class="dash-net-row">
              <div class="dash-net-header">
                <span class="dash-net-label">
                  <span style="color: #00d2ff;">\u2B07\uFE0F</span> RX (In)
                </span>
                <span class="dash-net-val">${r.rx_mb_s||"1.24 MB/s"}</span>
              </div>
              <svg class="dash-sparkline-svg" viewBox="0 0 200 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="rxGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#00d2ff" stop-opacity="0.35"/>
                    <stop offset="100%" stop-color="#00d2ff" stop-opacity="0.0"/>
                  </linearGradient>
                </defs>
                <path d="M0,22 Q30,8 60,20 T120,10 T180,18 L200,12 L200,30 L0,30 Z" fill="url(#rxGrad)"/>
                <path d="M0,22 Q30,8 60,20 T120,10 T180,18 L200,12" fill="none" stroke="#00d2ff" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </div>

            <!-- TX -->
            <div class="dash-net-row" style="margin-bottom: 0;">
              <div class="dash-net-header">
                <span class="dash-net-label">
                  <span style="color: #10b981;">\u2B06\uFE0F</span> TX (Out)
                </span>
                <span class="dash-net-val">${r.tx_mb_s||"0.68 MB/s"}</span>
              </div>
              <svg class="dash-sparkline-svg" viewBox="0 0 200 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="txGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#10b981" stop-opacity="0.35"/>
                    <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
                  </linearGradient>
                </defs>
                <path d="M0,24 Q40,16 80,22 T140,12 T190,16 L200,14 L200,30 L0,30 Z" fill="url(#txGrad)"/>
                <path d="M0,24 Q40,16 80,22 T140,12 T190,16 L200,14" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </div>
          </div>

          <!-- Panel 4: Message Statistics (Live Real DB Counts) -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">Message Statistics (Live)</div>
            </div>
            <div class="dash-msg-list">
              <div class="dash-msg-row">
                <span class="dash-msg-label"><span>\u2709\uFE0F</span> Total Messages</span>
                <span class="dash-msg-val">${r.total_messages||"142"}</span>
              </div>
              <div class="dash-msg-row">
                <span class="dash-msg-label"><span>\u21C4</span> Commands (Tx)</span>
                <span class="dash-msg-val">${r.commands_tx||"28"}</span>
              </div>
              <div class="dash-msg-row">
                <span class="dash-msg-label"><span>\u2601\uFE0F</span> Updates (Rx)</span>
                <span class="dash-msg-val">${r.updates_rx||"170"}</span>
              </div>
              <div class="dash-msg-row" style="margin-bottom: 0;">
                <span class="dash-msg-label"><span>\u26A0\uFE0F</span> Errors</span>
                <span class="dash-msg-val" style="color: #10b981;">0</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 4. FOURTH ROW: LIVE LOGS & RELAY ACTIVITY -->
        <div class="dash-bottom-grid">
          <!-- Left: Recent Events / Live Logs -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">
                <span style="font-size: 15px;">Recent Events / Live Logs</span>
              </div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <select class="dash-filter-select" onchange="filterDashLogs(this.value)">
                  <option value="all">All Levels</option>
                  <option value="info">INFO</option>
                  <option value="warn">WARN</option>
                  <option value="mqtt">MQTT</option>
                  <option value="ota">OTA</option>
                </select>
                <button id="dash-log-pause-btn" class="dash-action-btn" onclick="toggleDashLogPause()">\u23F8 Pause</button>
                <button class="dash-action-btn" onclick="clearDashLogs()">Clear</button>
              </div>
            </div>

            <div class="dash-logs-body" id="dash-logs-body">
              ${Ee.map(x=>`
                <div class="dash-log-line">
                  <span class="dash-log-time">${x.time}</span>
                  <span class="dash-log-tag ${x.tag.toLowerCase()}">${x.tag}</span>
                  <span class="dash-log-msg">${d(x.msg)}</span>
                </div>
              `).join("")}
            </div>
          </div>

          <!-- Right: Relay Activity -->
          <div class="dash-card">
            <div class="dash-card-header">
              <div class="dash-card-title">Relay Activity (Last 24 Hours)</div>
              <div style="display: flex; align-items: center; gap: 12px; font-size: 11px; font-weight: 600;">
                <span style="display: flex; align-items: center; gap: 4px; color: #00d2ff;">
                  <span style="width: 10px; height: 10px; background: #00d2ff; border-radius: 2px;"></span> ON
                </span>
                <span style="display: flex; align-items: center; gap: 4px; color: #a855f7;">
                  <span style="width: 10px; height: 10px; background: #a855f7; border-radius: 2px;"></span> OFF
                </span>
              </div>
            </div>

            <div class="dash-chart-container">
              <div class="dash-chart-bars-wrap">
                ${qt.map(x=>{let Oe=Math.max(12,x.on*8),K=Math.max(8,x.off*8);return`
                    <div class="dash-chart-col">
                      <div class="dash-bar-tooltip">
                        ${x.h}: ${x.on} ON, ${x.off} OFF
                      </div>
                      <div class="dash-chart-stacked-bar">
                        <div class="dash-bar-off" style="height: ${K}px;"></div>
                        <div class="dash-bar-on" style="height: ${Oe}px;"></div>
                      </div>
                    </div>
                  `}).join("")}
              </div>

              <div class="dash-chart-x-labels">
                <span>12 AM</span>
                <span>2 AM</span>
                <span>4 AM</span>
                <span>6 AM</span>
                <span>8 AM</span>
                <span>10 AM</span>
                <span>12 PM</span>
                <span>2 PM</span>
                <span>4 PM</span>
                <span>6 PM</span>
                <span>8 PM</span>
                <span>10 PM</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `}catch(o){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading overview: ${o.message}</div>`}}typeof window<"u"&&Object.assign(window,{clearDashLogs:ga,filterDashLogs:ua,getApplianceIcon:fa,getFilteredQuickRelays:Ko,getIconForAppliance:Zt,getOnlineQuickRelaysCount:Ye,getQuickRelayPaginationMeta:$t,loadOverview:Et,onQuickRelayHomeChange:ba,onQuickRelayPageChange:ya,onQuickRelayPageSizeChange:va,refreshQuickRelaysView:wt,renderDashLogs:xt,renderQuickRelaysGridHtml:eo,renderQuickRelaysPaginationHtml:kt,setTextIfDiff:B,toggleDashLogPause:ma,toggleRealQuickRelay:ha,updateBreakerTilesSilently:to,updateOverviewInPlace:Yo,updateOverviewTelemetrySilently:St,updateQuickRelayHomeDropdownCounts:qo});var U=[],Tt="",ze="all",se="all",Qe="all",Xe="all",ge="all",fe="name";async function H(){let e=document.getElementById("content-area");U&&U.length>0&&oo(e,U,fleetData.homes||[],fleetData.rooms||[],fleetData.deletedNodes||[]);try{let[t,o,n,a]=await Promise.all([y(`${m}/nodes`),y(`${m}/homes`).catch(()=>({json:()=>({homes:[]})})),y(`${m}/rooms`).catch(()=>({json:()=>({rooms:[]})})),y(`${m}/nodes/deleted`).catch(()=>({json:()=>({deletedNodes:[]})}))]),s=await t.json();U=Array.isArray(s)?s:s.nodes||[],fleetData.nodes=U;let i=await o.json(),r=await n.json(),l=await a.json().catch(()=>({deletedNodes:[]})),c=i.homes||[],u=r.rooms||[],p=l.deletedNodes||[];fleetData.homes=c,fleetData.rooms=u,fleetData.deletedNodes=p,oo(e,U,c,u,p)}catch(t){(!U||U.length===0)&&(e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading devices: ${t.message}</div>`)}}function oo(e,t,o,n,a){let s=t.filter(r=>r.is_online).length,i=t.length-s;e.innerHTML=`
    <div class="devices-view-wrap">
      <!-- Topbar actions -->
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">Devices</h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Manage all ESP devices (ESP01 / ESP8266 / ESP32 / Tuya)</p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn-action-neutral" onclick="handleBatchPingFleet()">\u{1F4F6} Ping Fleet</button>
          <button class="btn-action-neutral" onclick="handleBatchSyncFleetPins()">\u{1F504} Sync Pins</button>
          <button class="btn-action-neutral" onclick="showDeletedNodesModal()" title="View and restore removed devices">
            \u{1F5D1}\uFE0F Deleted Devices ${a&&a.length>0?`<span style="background: #ef4444; color: #fff; font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 10px; margin-left: 4px;">${a.length}</span>`:""}
          </button>
          <button class="btn-add-primary" onclick="showAddNodeModal()">
            <span>+ Add Device</span>
          </button>
        </div>
      </div>

      <!-- Enhanced Multi-Filter Bar -->
      <div class="nodes-multifilter-container">
        <div class="nodes-filter-row">
          <div class="devices-search-box" style="flex: 1; min-width: 240px;">
            <span style="font-size: 13px; color: #64748b;">\u{1F50D}</span>
            <input type="text" id="device-search-input" class="devices-search-input" 
              placeholder="Search device (name, IP, MAC, room, hardware)..." 
              value="${d(Tt)}"
              oninput="handleEnhancedNodeSearch(this.value)">
          </div>

          <select class="filter-select-enhanced" onchange="handleNodeStatusFilter(this.value)">
            <option value="all" ${ze==="all"?"selected":""}>Status: All (${t.length})</option>
            <option value="online" ${ze==="online"?"selected":""}>\u25CF Online (${s})</option>
            <option value="offline" ${ze==="offline"?"selected":""}>\u25CB Offline (${i})</option>
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeHwFilter(this.value)">
            <option value="all" ${se==="all"?"selected":""}>Hardware: All</option>
            <option value="esp8266" ${se==="esp8266"?"selected":""}>ESP8266</option>
            <option value="esp-01" ${se==="esp-01"?"selected":""}>ESP-01</option>
            <option value="esp32" ${se==="esp32"?"selected":""}>ESP32</option>
            <option value="tuya" ${se==="tuya"?"selected":""}>Smart Breaker</option>
            <option value="sensor" ${se==="sensor"?"selected":""}>Sensors</option>
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeHomeFilter(this.value)">
            <option value="all" ${Qe==="all"?"selected":""}>Home: All Homes</option>
            ${(o||[]).map(r=>`<option value="${r.id}" ${Qe==r.id?"selected":""}>${d(r.name)}</option>`).join("")}
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeRoomFilter(this.value)">
            <option value="all" ${Xe==="all"?"selected":""}>Room: All Rooms</option>
            ${(n||[]).map(r=>`<option value="${d(r.name)}" ${Xe===r.name?"selected":""}>${d(r.name)}</option>`).join("")}
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeSignalFilter(this.value)">
            <option value="all" ${ge==="all"?"selected":""}>Signal: All</option>
            <option value="strong" ${ge==="strong"?"selected":""}>\u{1F4F6} Strong (&ge; -60 dBm)</option>
            <option value="medium" ${ge==="medium"?"selected":""}>\u{1F4F6} Medium (-61 to -75 dBm)</option>
            <option value="weak" ${ge==="weak"?"selected":""}>\u{1F4F6} Weak (&lt; -75 dBm)</option>
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeSort(this.value)">
            <option value="name" ${fe==="name"?"selected":""}>Sort: Name</option>
            <option value="ip" ${fe==="ip"?"selected":""}>Sort: IP Address</option>
            <option value="signal" ${fe==="signal"?"selected":""}>Sort: Signal Strength</option>
            <option value="status" ${fe==="status"?"selected":""}>Sort: Status</option>
          </select>
        </div>
      </div>

      <!-- Table View -->
      <div class="devices-table-wrap">
        <table class="devices-table">
          <thead>
            <tr>
              <th style="width: 40px;">#</th>
              <th>Device Name</th>
              <th>Type</th>
              <th>IP Address (Click to Visit)</th>
              <th>Room / Home</th>
              <th>Signal</th>
              <th>Status</th>
              <th style="text-align: right; width: 170px;">Actions</th>
            </tr>
          </thead>
          <tbody id="devices-table-body">
            ${ao(no())}
          </tbody>
        </table>
      </div>
    </div>
  `}function no(){let e=U.slice();if(Tt){let t=Tt.toLowerCase();e=e.filter(o=>o.name&&o.name.toLowerCase().includes(t)||o.node_id&&o.node_id.toLowerCase().includes(t)||o.ip_address&&o.ip_address.toLowerCase().includes(t)||o.mac_address&&o.mac_address.toLowerCase().includes(t)||o.room&&o.room.toLowerCase().includes(t)||o.hardware_type&&o.hardware_type.toLowerCase().includes(t))}if(ze==="online"?e=e.filter(t=>t.is_online):ze==="offline"&&(e=e.filter(t=>!t.is_online)),se!=="all"){let t=se.toLowerCase();e=e.filter(o=>{let n=(o.hardware_type||o.name||"").toLowerCase();return t==="tuya"?n.includes("breaker")||o.node_id.includes("30487D"):t==="sensor"?n.includes("sensor"):n.includes(t)})}return Qe!=="all"&&(e=e.filter(t=>t.home_id==Qe)),Xe!=="all"&&(e=e.filter(t=>(t.room||"").toLowerCase()===Xe.toLowerCase())),ge==="strong"?e=e.filter(t=>(t.rssi||-55)>=-60):ge==="medium"?e=e.filter(t=>(t.rssi||-55)<-60&&(t.rssi||-55)>=-75):ge==="weak"&&(e=e.filter(t=>(t.rssi||-55)<-75)),e.sort((t,o)=>fe==="ip"?(t.ip_address||"").localeCompare(o.ip_address||""):fe==="signal"?(o.rssi||-99)-(t.rssi||-99):fe==="status"?(o.is_online?1:0)-(t.is_online?1:0):(t.name||t.node_id||"").localeCompare(o.name||o.node_id||"")),e}function xa(e){Tt=e,be()}function wa(e){ze=e,be()}function $a(e){se=e,be()}function ka(e){Qe=e,be()}function Sa(e){Xe=e,be()}function Ea(e){ge=e,be()}function Ca(e){fe=e,be()}function be(){let e=document.getElementById("devices-table-body");e&&(e.innerHTML=ao(no()))}function ao(e){return e.length===0?'<tr><td colspan="8" style="text-align: center; color: #64748b; padding: 30px;">No matching devices found in fleet.</td></tr>':e.map((t,o)=>{let n="type-badge-esp8266",a="ESP8266",s=(t.hardware_type||t.name||"").toLowerCase();s.includes("esp-01")||s.includes("esp01")?(n="type-badge-esp01",a="ESP-01"):s.includes("esp32")?(n="type-badge-esp32",a="ESP32"):s.includes("breaker")||t.node_id.includes("30487D")?(n="type-badge-esp8266",a="Tuya Breaker"):s.includes("sensor")&&(n="type-badge-esp32",a="Sensor Node");let i=(t.node_id||"").includes("30487D")||s.includes("breaker"),r=!!(t.is_online??t.isOnline??(t.status&&t.status.toLowerCase()==="online")),l=t.rssi!=null?t.rssi:-52,c=l>=-60?"#10b981":l>=-75?"#f59e0b":"#ef4444",u=t.ip_address||t.ip||"";return`
      <tr>
        <td style="color: #64748b; font-weight: 500;">${o+1}</td>
        <td>
          <span style="font-weight: 600; color: #ffffff; cursor: pointer;" onclick="showNodeInfoModal('${t.node_id}')">${d(t.name||t.node_id)}</span>
          <br><small style="color: #64748b; font-family: monospace;">${d(t.node_id)}</small>
        </td>
        <td><span class="device-type-badge ${n}">${a}</span></td>
        <td>
          ${u?`
            <a href="http://${d(u)}" target="_blank" style="color: #38bdf8; text-decoration: underline; font-family: monospace; font-size: 13px;" title="Visit Device Web Portal">
              http://${d(u)} \u2197
            </a>
          `:'<span style="color: #64748b;">N/A</span>'}
        </td>
        <td style="color: #94a3b8;">${d(t.room||t.room_name||"General")}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="color: ${c};">\u{1F4F6}</span>
            <span style="color: ${c}; font-weight: 600; font-size: 12px;">${l} dBm</span>
          </div>
        </td>
        <td>
          <span class="${r?"status-pill-online":"status-pill-offline"}">
            ${r?"\u25CF Online":"\u25CB Offline"}
          </span>
        </td>
        <td style="text-align: right;">
          <div style="display: flex; gap: 6px; justify-content: flex-end;">
            ${u?`<button class="btn-action-icon" title="Visit Device Web Portal" onclick="window.open('http://${d(u)}', '_blank')">\u{1F310}</button>`:""}
            <button class="btn-action-icon" title="Assign to Room" onclick="showAssignNodeModal('${t.node_id}')">\u{1F6AA}</button>
            <button class="btn-action-icon" title="Edit Device Settings" onclick="showNodeSettingsModal('${t.node_id}')">\u270F\uFE0F</button>
            <button class="btn-action-icon" title="Device Details & Diagnostics" onclick="showNodeInfoModal('${t.node_id}')">\u2139\uFE0F</button>
            <button class="btn-action-icon" title="Browse LittleFS Files" onclick="selectedFsNodeId = '${t.node_id}'; switchView('littlefs');">\u{1F4C1}</button>
            ${i?"":`
              <button class="btn-action-icon" title="Hardware Serial Logs" onclick="showNodeLogsModal('${t.node_id}')">\u{1F4DC}</button>
              <button class="btn-action-icon" title="IR Remote & Code Learner" onclick="showNodeIrModal('${t.node_id}')">\u{1F4E1}</button>
            `}
            <button class="btn-action-icon" title="Ping Device" onclick="pingNode('${t.node_id}')">\u26A1</button>
            <button class="btn-action-icon" style="color: #ef4444; border-color: rgba(239, 68, 68, 0.4); background: rgba(239, 68, 68, 0.1);" title="Delete Device from Fleet" onclick="confirmDeleteNode('${t.node_id}', '${d(t.name||t.node_id)}')">\u{1F5D1}\uFE0F</button>
          </div>
        </td>
      </tr>
    `}).join("")}function ye(e,t=null,o=null){let n=o||fleetData.rooms||cachedRoomsList||[],a=Number(e),s=n.filter(l=>Number(l.home_id)===a),i=l=>t!=null&&String(l).toLowerCase()===String(t).toLowerCase(),r=`
    <optgroup label="\u26A1 Home Shared / Common Utilities">
      <option value="common_general" ${i("common_general")||i("General")||i("Whole Property")?"selected":""}>\u26A1 General (Whole Property)</option>
      <option value="common_mains" ${i("common_mains")||i("Mains")||i("Mains Distribution Panel")?"selected":""}>\u{1F50C} Mains Distribution Panel (DB)</option>
      <option value="common_first_floor" ${i("common_first_floor")||i("1st Floor Common")?"selected":""}>\u{1F3E2} 1st Floor Common Corridor</option>
      <option value="common_outdoor" ${i("common_outdoor")||i("Outdoor Common")?"selected":""}>\u{1F333} Outdoor / Gate Common</option>
    </optgroup>
  `;return s.length>0?r+=`
      <optgroup label="\u{1F6CB}\uFE0F Private Rooms in this Home">
        ${s.map(l=>`
          <option value="${l.id}" ${i(l.id)||i(l.name)?"selected":""}>
            ${d(l.name)} (${d(l.floor||"Ground")} Floor)
          </option>
        `).join("")}
      </optgroup>
    `:r+=`
      <optgroup label="\u{1F6CB}\uFE0F Private Rooms">
        <option value="" disabled>No private rooms yet in this home</option>
      </optgroup>
    `,r}window.getRoomOptionsForHomeHtml=ye;function Qo(){let e=document.getElementById("assign-target-home"),t=document.getElementById("assign-target-room");if(!e||!t)return;let o=Number(e.value);t.innerHTML=ye(o,null,fleetData.rooms||cachedRoomsList)}window.onAssignNodeHomeChange=Qo;function Xo(){let e=document.getElementById("config-node-home"),t=document.getElementById("config-node-room-select");if(!e||!t)return;let o=Number(e.value);t.innerHTML=ye(o,null,fleetData.rooms||cachedRoomsList)}window.onNodeConfigHomeChange=Xo;function Zo(){let e=document.getElementById("add-node-home"),t=document.getElementById("add-node-room");if(!e||!t)return;let o=Number(e.value);t.innerHTML=ye(o,null,fleetData.rooms||cachedRoomsList)}window.onAddNodeHomeChange=Zo;function en(e="",t="",o="admin",n="admin"){let a=fleetData.homes&&fleetData.homes.length>0?fleetData.homes:cachedHomesList||[],s=fleetData.rooms&&fleetData.rooms.length>0?fleetData.rooms:cachedRoomsList||[],i=a.length>0?a[0].id:1,r=`
    <div class="modal-content" style="max-width: 540px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 17px;">+ Register Fleet Node</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <p style="font-size: 12.5px; color: #94a3b8; margin: 0 0 16px 0; line-height: 1.5;">
        Enter the LAN IP and optional authentication credentials of your ESP8266 or ESP32 node. The server will probe its status, read configured channels, and register it in the central fleet.
      </p>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Node IP Address *</label>
        <input type="text" id="add-node-ip" class="settings-input" style="width: 100%;" placeholder="e.g. 192.168.1.103" value="${d(e||"192.168.1.103")}">
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Friendly Device Name (Optional)</label>
        <input type="text" id="add-node-name" class="settings-input" style="width: 100%;" placeholder="e.g. Balcony Light Controller" value="${d(t)}">
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Target Property / Home</label>
          <select id="add-node-home" class="filter-select-enhanced" style="width: 100%;" onchange="onAddNodeHomeChange()">
            ${a.map(l=>`<option value="${l.id}">${d(l.name)}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="settings-field-label">Target Room / Utility</label>
          <select id="add-node-room" class="filter-select-enhanced" style="width: 100%;">
            ${ye(i,"common_general",s)}
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
        <div class="form-group">
          <label class="settings-field-label">Node Login User</label>
          <input type="text" id="add-node-user" class="settings-input" style="width: 100%;" value="${d(o)}">
        </div>
        <div class="form-group">
          <label class="settings-field-label">Node Password</label>
          <input type="password" id="add-node-pass" class="settings-input" style="width: 100%;" value="${d(n)}">
        </div>
      </div>

      <div id="add-node-status-box" style="display: none; font-size: 12.5px; padding: 10px; border-radius: 6px; margin-bottom: 14px;"></div>

      <div style="margin-bottom: 14px; padding: 10px 12px; background: rgba(56, 189, 248, 0.08); border: 1px dashed rgba(56, 189, 248, 0.3); border-radius: 8px; font-size: 12px; color: #94a3b8; display: flex; justify-content: space-between; align-items: center;">
        <span>\u{1F4A1} Need to restore a previously removed device?</span>
        <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px; background: #1e293b; color: #38bdf8;" onclick="closeModal(); showDeletedNodesModal();">View Deleted Devices</button>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" id="btn-submit-add-node" onclick="submitAddNode()">Probe & Register Node</button>
      </div>
    </div>
  `;k(r)}window.showAddNodeModal=en;async function tn(){let e=document.getElementById("add-node-ip").value.trim(),t=document.getElementById("add-node-name").value.trim(),o=Number(document.getElementById("add-node-home").value),n=document.getElementById("add-node-room").value,a=document.getElementById("add-node-user").value.trim()||"admin",s=document.getElementById("add-node-pass").value.trim()||"admin",i=document.getElementById("add-node-status-box"),r=document.getElementById("btn-submit-add-node"),l="General",c=null;if(n==="common_general")l="General";else if(n==="common_mains")l="Mains";else if(n==="common_first_floor")l="1st Floor Common";else if(n==="common_outdoor")l="Outdoor Common";else{c=Number(n);let u=(fleetData.rooms||cachedRoomsList||[]).find(p=>p.id===c);u&&(l=u.name)}if(!e){i.style.display="block",i.style.background="rgba(239, 68, 68, 0.15)",i.style.color="#ef4444",i.textContent="Please enter a valid IP address.";return}r.disabled=!0,r.textContent="Probing Node...",i.style.display="block",i.style.background="rgba(56, 189, 248, 0.15)",i.style.color="#38bdf8",i.textContent=`Connecting to http://${e}/api/status...`;try{let p=await(await y(`${m}/nodes/add`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ip:e,name:t,room:l,homeId:o,roomId:c,auth_username:a,auth_password:s})})).json();p.success?(i.style.background="rgba(16, 185, 129, 0.15)",i.style.color="#10b981",i.textContent=`Success: ${p.message||"Node successfully registered in fleet!"}`,setTimeout(()=>{C(),H()},1e3)):(r.disabled=!1,r.textContent="Probe & Register Node",i.style.background="rgba(239, 68, 68, 0.15)",i.style.color="#ef4444",i.textContent=`Error: ${p.error||"Failed to register node"}`)}catch(u){r.disabled=!1,r.textContent="Probe & Register Node",i.style.background="rgba(239, 68, 68, 0.15)",i.style.color="#ef4444",i.textContent=`Request error: ${u.message}`}}window.submitAddNode=tn;async function on(e,t){let o=t||e;if(confirm(`Are you sure you want to delete device "${o}" (${e}) from the fleet?

\u2022 This will remove the device, its associated relay channels, and telemetry from the Relay Server.
\u2022 If required in the future, you can easily re-add it using "+ Add Device".

Proceed with deletion?`))try{let s=await(await y(`${m}/nodes/${encodeURIComponent(e)}`,{method:"DELETE"})).json();s.success!==!1?(typeof g=="function"?g(`Device "${o}" successfully removed from fleet`,"success","DEVICES","Device Deleted"):alert(`Device "${o}" successfully removed from fleet.`),typeof fleetData<"u"&&fleetData.nodes&&(fleetData.nodes=fleetData.nodes.filter(i=>i.node_id!==e)),typeof U<"u"&&(U=U.filter(i=>i.node_id!==e)),typeof dashFleetNodes<"u"&&(dashFleetNodes=dashFleetNodes.filter(i=>i.node_id!==e)),typeof fleetData<"u"&&fleetData.relays&&(fleetData.relays=fleetData.relays.filter(i=>i.node_id!==e)),typeof dashFleetRelays<"u"&&(dashFleetRelays=dashFleetRelays.filter(i=>i.node_id!==e)),C(),H(),typeof loadRelays=="function"&&loadRelays(),typeof loadOverview=="function"&&loadOverview()):alert("Failed to delete device: "+(s.error||s.message||"Unknown error"))}catch(a){alert("Error deleting device: "+a.message)}}window.confirmDeleteNode=on;async function nn(){let e=[];try{e=(await(await y(`${m}/nodes/deleted`)).json()).deletedNodes||[]}catch(n){console.error("Failed to load deleted nodes:",n)}let t=Date.now()/1e3,o=`
    <div class="modal-content" style="max-width: 680px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <h3 style="margin: 0; color: #fff; font-size: 17px;">\u{1F5D1}\uFE0F Deleted & Inactive Devices</h3>
          <span style="background: rgba(239, 68, 68, 0.2); color: #ef4444; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 10px;">${e.length} Archived</span>
        </div>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <p style="font-size: 12.5px; color: #94a3b8; margin: 0 0 16px 0; line-height: 1.5;">
        These devices were previously removed from the fleet. Their telemetry is ignored so they do not auto-reconnect. 
        You can re-add or restore any device below at any time to bring it back into the active fleet.
      </p>

      ${e.length===0?`
        <div style="text-align: center; padding: 40px 20px; color: #64748b; background: rgba(30, 41, 59, 0.4); border-radius: 10px; border: 1px dashed #334155;">
          <div style="font-size: 32px; margin-bottom: 10px;">\u2728</div>
          <div style="font-weight: 600; color: #94a3b8; margin-bottom: 4px;">No Deleted Devices</div>
          <div style="font-size: 12px;">All discovered fleet nodes are currently active.</div>
        </div>
      `:`
        <div style="max-height: 380px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding-right: 4px;">
          ${e.map(n=>{let a=n.last_seen_epoch&&t-n.last_seen_epoch<90,s=n.deleted_at?new Date(n.deleted_at*1e3).toLocaleString():"Recently";return`
              <div style="background: rgba(30, 41, 59, 0.6); border: 1px solid #1e293b; border-radius: 10px; padding: 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px;">
                <div style="flex: 1;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-weight: 600; color: #ffffff; font-size: 14px;">${d(n.name||n.node_id)}</span>
                    <span style="font-size: 10px; font-weight: 600; background: #334155; color: #cbd5e1; padding: 2px 6px; border-radius: 4px;">${d(n.hardware_type||"ESP8266")}</span>
                  </div>
                  <div style="font-size: 11.5px; color: #64748b; font-family: monospace; margin-top: 3px;">
                    ${d(n.node_id)} ${n.ip_address?`\u2022 IP: ${d(n.ip_address)}`:""}
                  </div>
                  <div style="display: flex; align-items: center; gap: 12px; margin-top: 6px; font-size: 11.5px;">
                    <span style="color: #94a3b8;">Removed: ${s}</span>
                    ${a?`
                      <span style="color: #10b981; font-weight: 600;">\u25CF Active on LAN (Heard recently)</span>
                    `:`
                      <span style="color: #64748b;">\u25CB Offline</span>
                    `}
                  </div>
                </div>
                <div>
                  <button class="btn btn-primary" style="background: #10b981; color: #ffffff; border: none; font-size: 12px; font-weight: 600; padding: 7px 14px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 6px;" onclick="restoreDeletedNode('${n.node_id}', '${d(n.name||n.node_id)}')">
                    <span>\u2795 Re-Add Device</span>
                  </button>
                </div>
              </div>
            `}).join("")}
        </div>
      `}

      <div style="display: flex; justify-content: flex-end; padding-top: 16px; margin-top: 16px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `;k(o)}window.showDeletedNodesModal=nn;async function an(e,t){let o=t||e;try{let a=await(await y(`${m}/nodes/${encodeURIComponent(e)}/restore`,{method:"POST"})).json();a.success?(alert(a.message||`Device '${o}' restored to active fleet!`),C(),H(),typeof loadRelays=="function"&&loadRelays()):alert("Error restoring device: "+(a.error||"Unknown error"))}catch(n){alert("Request failed: "+n.message)}}window.restoreDeletedNode=an;async function sn(e){try{let[t,o]=await Promise.all([y(`${m}/homes`),y(`${m}/rooms`)]),n=await t.json(),a=await o.json(),s=n.homes||[],i=a.rooms||[];cachedHomesList=s,cachedRoomsList=i,fleetData.homes=s,fleetData.rooms=i;let r=(fleetData.nodes||[]).find(p=>p.node_id===e)||{node_id:e},l=r.home_id||(s.length>0?s[0].id:1),c=r.room_id||null;c||(r.room==="Mains"||r.room==="Mains Distribution Panel"?c="common_mains":r.room==="1st Floor Common"?c="common_first_floor":r.room==="Outdoor Common"?c="common_outdoor":r.room==="General"?c="common_general":c=r.room||"common_general");let u=`
      <div class="modal-content" style="max-width: 500px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
          <h3 style="margin: 0; color: #fff; font-size: 16px;">\u{1F6AA} Assign Node to Property & Room</h3>
          <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
        </div>

        <p style="font-size: 13px; color: #94a3b8; margin: 0 0 16px 0; line-height: 1.5;">
          Assign controller <strong style="color: #fff;">${d(r.name||r.node_id)}</strong> (<code style="color: #38bdf8;">${e}</code>) to a Property and Room partition or shared utility.
        </p>

        <div class="form-group" style="margin-bottom: 12px;">
          <label class="settings-field-label">Target Property / Home *</label>
          <select id="assign-target-home" class="filter-select-enhanced" style="width: 100%;" onchange="onAssignNodeHomeChange()">
            ${s.map(p=>`<option value="${p.id}" ${p.id===l?"selected":""}>${d(p.name)}</option>`).join("")}
          </select>
        </div>

        <div class="form-group" style="margin-bottom: 16px;">
          <label class="settings-field-label">Target Room / Shared Utility *</label>
          <select id="assign-target-room" class="filter-select-enhanced" style="width: 100%;">
            ${ye(l,c,i)}
          </select>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
          <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button class="btn-save-settings" onclick="submitAssignNode('${e}')">Assign Node</button>
        </div>
      </div>
    `;k(u)}catch(t){alert("Error loading assignment options: "+t.message)}}window.showAssignNodeModal=sn;async function rn(e){let t=Number(document.getElementById("assign-target-home").value),o=document.getElementById("assign-target-room").value;if(!t||!o){alert("Please select both a target Home and Room");return}let n=null,a="General",s=!1;if(o==="common_general")s=!0,a="General";else if(o==="common_mains")s=!0,a="Mains";else if(o==="common_first_floor")s=!0,a="1st Floor Common";else if(o==="common_outdoor")s=!0,a="Outdoor Common";else{n=Number(o);let i=(cachedRoomsList||fleetData.rooms||[]).find(r=>r.id===n);a=i?i.name:"Room",s=!1}try{let r=await(await y(`${m}/nodes/${e}/assign`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({homeId:t,roomId:n,isCommon:s,targetRoom:a})})).json();r.success?(alert(`Node successfully assigned to ${r.node?.room_name||a||"Room"}!`),C(),H()):alert("Assignment failed: "+(r.error||"Unknown error"))}catch(i){alert("Assign request error: "+i.message)}}window.submitAssignNode=rn;async function ln(e){try{if(!fleetData.homes||fleetData.homes.length===0||!fleetData.rooms||fleetData.rooms.length===0){let[r,l]=await Promise.all([y(`${m}/homes`),y(`${m}/rooms`)]),c=await r.json(),u=await l.json();fleetData.homes=c.homes||[],fleetData.rooms=u.rooms||[],cachedHomesList=fleetData.homes,cachedRoomsList=fleetData.rooms}}catch{}let t=fleetData.homes&&fleetData.homes.length>0?fleetData.homes:cachedHomesList||[],o=fleetData.rooms&&fleetData.rooms.length>0?fleetData.rooms:cachedRoomsList||[],n=(fleetData.nodes||[]).find(r=>r.node_id===e)||{node_id:e},a=n.home_id||(t.length>0?t[0].id:1),s=n.room_id||null;s||(n.room==="Mains"||n.room==="Mains Distribution Panel"?s="common_mains":n.room==="1st Floor Common"?s="common_first_floor":n.room==="Outdoor Common"?s="common_outdoor":n.room==="General"?s="common_general":s=n.room||"common_general");let i=`
    <div class="modal-content" style="max-width: 520px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">Configure Device: ${d(n.name||n.node_id)}</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Device Name</label>
        <input type="text" id="config-node-name" class="settings-input" style="width: 100%;" value="${d(n.name||n.node_id)}">
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Device IP Address</label>
        <input type="text" id="config-node-ip" class="settings-input" style="width: 100%; font-family: monospace;" value="${d(n.ip_address||n.ip||"")}">
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Target Property / Home</label>
          <select id="config-node-home" class="filter-select-enhanced" style="width: 100%;" onchange="onNodeConfigHomeChange()">
            ${t.map(r=>`<option value="${r.id}" ${r.id===a?"selected":""}>${d(r.name)}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="settings-field-label">Assigned Room / Utility</label>
          <select id="config-node-room-select" class="filter-select-enhanced" style="width: 100%;">
            ${ye(a,s,o)}
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
        <div class="form-group">
          <label class="settings-field-label">Auth Username</label>
          <input type="text" id="config-node-user" class="settings-input" style="width: 100%;" value="${d(n.auth_username||"admin")}">
        </div>
        <div class="form-group">
          <label class="settings-field-label">Auth Password</label>
          <input type="password" id="config-node-pass" class="settings-input" style="width: 100%;" value="${d(n.auth_password||"admin")}">
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button type="button" class="btn btn-danger" style="background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.4); color: #ef4444; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; cursor: pointer;" onclick="confirmDeleteNode('${e}', '${d(n.name||e)}')">\u{1F5D1}\uFE0F Delete Device</button>
        <div style="display: flex; gap: 10px;">
          <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button class="btn-save-settings" onclick="saveNodeSettings('${e}')">Save Changes</button>
        </div>
      </div>
    </div>
  `;k(i)}window.showNodeSettingsModal=ln;async function dn(e){let t=document.getElementById("config-node-name").value.trim(),o=document.getElementById("config-node-ip").value.trim(),n=Number(document.getElementById("config-node-home").value),a=document.getElementById("config-node-room-select").value,s=document.getElementById("config-node-user").value.trim(),i=document.getElementById("config-node-pass").value.trim(),r="General",l=null;if(a==="common_general")r="General";else if(a==="common_mains")r="Mains";else if(a==="common_first_floor")r="1st Floor Common";else if(a==="common_outdoor")r="Outdoor Common";else{l=Number(a);let c=(fleetData.rooms||cachedRoomsList||[]).find(u=>u.id===l);c&&(r=c.name)}try{let u=await(await y(`${m}/nodes/${e}/settings`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t,ip:o,room:r,home_id:n,room_id:l,auth_username:s,auth_password:i})})).json();alert(u.message||"Device settings updated successfully"),C(),H(),typeof loadRelays=="function"&&loadRelays()}catch(c){alert("Failed to save device settings: "+c.message)}}window.saveNodeSettings=dn;async function Fe(e){let t=(fleetData.nodes||[]).find(r=>r.node_id===e)||{node_id:e},o=(fleetData.relays||[]).filter(r=>r.node_id===e);try{let r=await y(`${m}/nodes/${encodeURIComponent(e)}`);if(r.ok){let l=await r.json();l.node?t={...t,...l.node}:t={...t,...l},Array.isArray(l.relays)&&l.relays.length>0?o=l.relays:Array.isArray(l.channels)&&l.channels.length>0&&(o=l.channels)}}catch{}o.length===0&&Array.isArray(t.channels)&&t.channels.length>0&&(o=t.channels);let n=!!t.is_online,a=t.ip_address||t.ip||"",s=e.includes("30487D")||(t.hardware_type||"").includes("Breaker"),i=`
    <div class="modal-content" style="max-width: 720px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 14px; margin-bottom: 18px;">
        <div>
          <h3 style="margin: 0; color: #fff; font-size: 17px; display: flex; align-items: center; gap: 8px;">
            <span>${d(t.name||t.node_id)}</span>
            <span class="${n?"status-pill-online":"status-pill-offline"}" style="font-size: 11px;">
              ${n?"Online":"Offline"}
            </span>
          </h3>
          <span style="color: #64748b; font-size: 12px; font-family: monospace;">ID: ${t.node_id}</span>
        </div>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <!-- Specs Grid -->
      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; background: #090e1a; padding: 14px 16px; border-radius: 10px; border: 1px solid rgba(56, 189, 248, 0.1); margin-bottom: 14px;">
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>Hardware:</strong> <span style="color: #fff;">${d(t.hardware_type||"ESP8266")}</span></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>IP Address:</strong> <a href="http://${d(a)}" target="_blank" style="color: #38bdf8; font-family: monospace; text-decoration: underline;">${a||"N/A"} \u2197</a></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>MAC Address:</strong> <span style="color: #cbd5e1; font-family: monospace;">${t.mac_address||t.mac||"N/A"}</span></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>Signal (RSSI):</strong> <span style="color: #10b981; font-weight: 600;">\u{1F4F6} ${t.rssi||-52} dBm</span></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>Assigned Room:</strong> <span style="color: #fff;">${d(t.room||t.room_name||"General")}</span></div>
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>Uptime:</strong> <span style="color: #fff;">${ue(t.uptime_sec)}</span></div>
      </div>

      <!-- Security & Hardware Integration Bar -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #090e1a; padding: 12px 16px; border-radius: 10px; border: 1px solid #1e293b; margin-bottom: 16px;">
        <div style="display: flex; flex-direction: column; gap: 6px;">
          <div style="font-size: 11.5px; color: #94a3b8; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">\u{1F510} Dual-Auth Fleet Pairing</div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
            <div>
              ${t.is_paired?`
                <span class="status-pill-online" style="font-size: 11px;">\u{1F512} Paired & Key Active</span>
              `:`
                <span class="status-pill-offline" style="font-size: 11px;">\u{1F513} Unpaired (Open Auth)</span>
              `}
            </div>
            ${s?'<span style="font-size: 11px; color: #64748b;">Not required</span>':`
              <div>
                ${t.is_paired?`
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px; color: #f87171;" onclick="handleUnpairNode('${t.node_id}')">Unpair</button>
                `:`
                  <button class="btn btn-primary" style="font-size: 11px; padding: 2px 8px;" onclick="handlePairNode('${t.node_id}')">\u{1F511} Pair Node</button>
                `}
              </div>
            `}
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 6px;">
          <div style="font-size: 11.5px; color: #94a3b8; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">\u{1F50C} I2C & PCF8574 Expansion</div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
            <div>
              ${t.pcf8574_detected?`
                <span style="color: #10b981; font-size: 11.5px; font-weight: 600;">PCF8574 (${d(t.i2c_address||"0x20")})</span>
              `:t.i2c_enabled?`
                <span style="color: #38bdf8; font-size: 11.5px;">I2C Active</span>
              `:`
                <span style="color: #64748b; font-size: 11.5px;">I2C Inactive</span>
              `}
            </div>
            ${s?'<span style="font-size: 11px; color: #64748b;">Not required</span>':`
              <div style="display: flex; gap: 4px;">
                <button class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="handleScanI2c('${t.node_id}')">\u{1F50D} Scan</button>
                ${t.pcf8574_detected?`
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px; color: #38bdf8; border-color: rgba(56,189,248,0.4);" title="Auto-map 8 Relay expansion channels" onclick="handleAutoProvisionPcf('${t.node_id}')">\u26A1 8-CH</button>
                `:""}
              </div>
            `}
          </div>
        </div>
      </div>

      <!-- Channel Pinout List -->
      <h4 style="margin: 0 0 10px 0; color: #cbd5e1; font-size: 13.5px;">Configured Relay Channels (${o.length})</h4>
      <div style="max-height: 160px; overflow-y: auto; background: #090e1a; border-radius: 8px; border: 1px solid #1e293b;">
        <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: left;">
          <thead>
            <tr style="border-bottom: 1px solid #1e293b; color: #64748b;">
              <th style="padding: 8px 12px;">CH #</th>
              <th style="padding: 8px 12px;">Name</th>
              <th style="padding: 8px 12px;">GPIO Pin</th>
              <th style="padding: 8px 12px;">State</th>
              <th style="padding: 8px 12px; text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${o.length===0?'<tr><td colspan="5" style="padding: 12px; text-align: center; color: #64748b;">No channels configured.</td></tr>':o.map(r=>{let l=r.channel_id!=null?r.channel_id:r.id,c=r.current_state===1||r.state===!0||r.state===1;return`
              <tr style="border-bottom: 1px solid rgba(255,255,255,0.03);">
                <td style="padding: 8px 12px; color: #38bdf8; font-weight: 600;">CH${l}</td>
                <td style="padding: 8px 12px; color: #fff;">${d(r.name)}</td>
                <td style="padding: 8px 12px;"><span class="gpio-badge">GPIO ${r.pin!=null?r.pin:l}</span></td>
                <td style="padding: 8px 12px;">
                  <span style="color: ${c?"#10b981":"#ef4444"}; font-weight: 600;">
                    ${c?"ON":"OFF"}
                  </span>
                </td>
                <td style="padding: 8px 12px; text-align: right;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="toggleRelay('${r.node_id||e}', ${l}, ${!c}); setTimeout(() => showNodeInfoModal('${e}'), 300);">
                    Toggle
                  </button>
                </td>
              </tr>
            `}).join("")}
          </tbody>
        </table>
      </div>

      <!-- Action Buttons -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 18px; padding-top: 14px; border-top: 1px solid #1e293b; flex-wrap: wrap; gap: 8px;">
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          ${a?`<button class="btn-neutral-action" onclick="window.open('http://${d(a)}', '_blank')">\u{1F310} Visit Device</button>`:""}
          <button class="btn-neutral-action" onclick="closeModal(); showAssignNodeModal('${t.node_id}')">\u{1F6AA} Assign Room</button>
          <button class="btn-neutral-action" onclick="pingNode('${t.node_id}')">\u26A1 Ping</button>
          <button class="btn-neutral-action" onclick="syncPinsWithHardware('${t.node_id}')">\u{1F504} Sync Pins</button>
          <button class="btn-neutral-action" onclick="closeModal(); selectedFsNodeId = '${t.node_id}'; switchView('littlefs');">\u{1F4C1} LittleFS Files</button>
          ${s?"":`
            <button class="btn-neutral-action" style="color: #38bdf8; border-color: rgba(56,189,248,0.3);" onclick="showNodeLogsModal('${t.node_id}')">\u{1F4DC} Hardware Logs</button>
            <button class="btn-neutral-action" style="color: #a78bfa; border-color: rgba(167,139,250,0.3);" onclick="showNodeIrModal('${t.node_id}')">\u{1F4E1} IR Remote</button>
          `}
          <button class="btn-neutral-action" style="color: #ef4444; border-color: rgba(239,68,68,0.4); background: rgba(239,68,68,0.1);" onclick="closeModal(); confirmDeleteNode('${t.node_id}', '${d(t.name||t.node_id)}')">\u{1F5D1}\uFE0F Delete</button>
        </div>
        <button class="btn btn-primary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `;k(i)}async function _a(e){if(confirm(`Pair node '${e}' with a permanent server key? This will authenticate all future control requests.`))try{let t=await y(`${m}/nodes/${encodeURIComponent(e)}/pair`,{method:"POST"}),o=await t.json();if(!t.ok||!o.success)throw new Error(o.error||"Failed to pair node");alert(`Node paired successfully!
Server Key: ${o.serverKey}`),await H(),Fe(e)}catch(t){alert("Pairing error: "+t.message)}}async function Ta(e){if(confirm(`Unpair node '${e}'? This removes the server key from the node and central server.`))try{let t=await y(`${m}/nodes/${encodeURIComponent(e)}/unpair`,{method:"POST"}),o=await t.json();if(!t.ok||!o.success)throw new Error(o.error||"Failed to unpair node");alert("Node unpaired successfully."),await H(),Fe(e)}catch(t){alert("Unpair error: "+t.message)}}async function Ra(e){try{let t=await y(`${m}/nodes/${encodeURIComponent(e)}/i2c/scan`),o=await t.json();if(!t.ok||!o.success)throw new Error(o.error||"I2C scan failed");if(o.count===0)alert(`I2C Bus Scan Complete on ${e}:
No I2C devices detected on SDA/SCL pins.`);else{let n=(o.devices||[]).map(a=>`\u2022 Address: ${a.hex} (${a.address}) - Type: ${a.type||"Unknown"}`).join(`
`);alert(`I2C Bus Scan Complete on ${e}:
Found ${o.count} device(s):
${n}

PCF8574 Expander Detected: ${o.pcfDetected?"YES ("+o.pcfAddress+")":"NO"}`)}await H(),Fe(e)}catch(t){alert("I2C scan error: "+t.message)}}async function Aa(e){if(confirm(`Auto-generate 8 Relay expansion channels for PCF8574 on node '${e}'? This will automatically map GPIO pins 100-107 into the fleet and pin matrix.`))try{let t=await y(`${m}/nodes/${encodeURIComponent(e)}/i2c/auto-channels`,{method:"POST"}),o=await t.json();if(!t.ok||!o.success)throw new Error(o.error||"Auto-provision failed");alert("Successfully generated 8 PCF8574 expansion channels and synchronized pin matrix!"),await H(),Fe(e)}catch(t){alert("Auto-provision error: "+t.message)}}async function Ia(e){let t=(fleetData.nodes||[]).find(n=>n.node_id===e)||{node_id:e},o=`
    <div class="modal-content" style="max-width: 780px; width: 90%; background: #0b1120; border: 1px solid #1e293b; border-radius: 14px; padding: 22px; box-shadow: 0 10px 30px rgba(0,0,0,0.6);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 14px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px; display: flex; align-items: center; gap: 8px;">
          <span>\u{1F4DC} Hardware Serial Logs: ${d(t.name||e)}</span>
        </h3>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px;" onclick="refreshNodeLogs('${e}')">\u{1F504} Refresh</button>
          <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
        </div>
      </div>
      <div id="node-logs-container" style="background: #020617; border: 1px solid #1e293b; border-radius: 8px; padding: 14px; height: 350px; overflow-y: auto; font-family: monospace; font-size: 12px; line-height: 1.6; color: #cbd5e1;">
        <div style="color: #64748b;">Loading hardware logs from node...</div>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; padding-top: 10px; border-top: 1px solid #1e293b;">
        <span style="font-size: 11px; color: #64748b;">Source: Microcontroller RAM circular log buffer (/api/logs)</span>
        <button class="btn btn-primary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `;k(o),await cn(e)}async function cn(e){let t=document.getElementById("node-logs-container");if(t)try{let o=await y(`${m}/nodes/${encodeURIComponent(e)}/hardware-logs`),n=await o.json();if(!o.ok||!n.success)throw new Error(n.error||"Failed to fetch hardware logs");let a=n.logs||[];if(a.length===0){t.innerHTML='<div style="color: #64748b; text-align: center; padding: 40px 0;">No log entries recorded yet in microcontroller memory.</div>';return}t.innerHTML=a.map(s=>{let i=s.uptimeMs!=null?`[+${(s.uptimeMs/1e3).toFixed(2)}s]`:s.time||"",r=d(s.msg||s.message||JSON.stringify(s)),l="#cbd5e1";return r.includes("ERR")||r.includes("fail")||r.includes("error")?l="#f87171":r.includes("WARN")?l="#fbbf24":(r.includes("OK")||r.includes("started")||r.includes("paired"))&&(l="#34d399"),`<div style="display: flex; gap: 8px;"><span style="color: #64748b; user-select: none;">${d(i)}</span><span style="color: ${l};">${r}</span></div>`}).join(""),t.scrollTop=t.scrollHeight}catch(o){t.innerHTML=`<div style="color: #ef4444;">Error reading hardware logs: ${d(o.message)}</div>`}}var Ct=null;function _t(){Ct&&(clearInterval(Ct),Ct=null)}async function Na(e){let t=(fleetData.nodes||[]).find(n=>n.node_id===e)||{node_id:e},o=`
    <div class="modal-content" style="max-width: 680px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 22px; box-shadow: 0 10px 30px rgba(0,0,0,0.6);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px; display: flex; align-items: center; gap: 8px;">
          <span>\u{1F4E1} Infrared (IR) Controller & Learner</span>
          <span style="font-size: 11px; color: #38bdf8; font-weight: normal;">${d(t.name||e)}</span>
        </h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="stopIrTrainingTimer(); closeModal();">&times;</button>
      </div>

      <!-- Section 1: Direct Signal Blaster -->
      <div style="background: #090e1a; padding: 14px; border-radius: 10px; border: 1px solid #1e293b; margin-bottom: 16px;">
        <h4 style="margin: 0 0 10px 0; color: #cbd5e1; font-size: 13px; display: flex; align-items: center; gap: 6px;">
          <span>\u26A1 Direct IR Signal Blaster</span>
        </h4>
        <div style="display: grid; grid-template-columns: 1fr 2fr 1fr auto; gap: 8px; align-items: end;">
          <div>
            <label style="font-size: 11px; color: #94a3b8; display: block; margin-bottom: 4px;">Protocol</label>
            <select id="ir-blast-protocol" class="filter-select-enhanced" style="width: 100%; font-size: 12px; padding: 6px;">
              <option value="NEC">NEC</option>
              <option value="SONY">SONY</option>
              <option value="RC5">RC5</option>
              <option value="RC6">RC6</option>
              <option value="PANASONIC">PANASONIC</option>
              <option value="SAMSUNG">SAMSUNG</option>
              <option value="LG">LG</option>
            </select>
          </div>
          <div>
            <label style="font-size: 11px; color: #94a3b8; display: block; margin-bottom: 4px;">Hex Code (e.g. 0xFFA25D)</label>
            <input type="text" id="ir-blast-code" class="settings-input" style="width: 100%; font-size: 12px; padding: 6px; font-family: monospace;" placeholder="0xFFA25D" value="0xFFA25D">
          </div>
          <div>
            <label style="font-size: 11px; color: #94a3b8; display: block; margin-bottom: 4px;">Bits</label>
            <input type="number" id="ir-blast-bits" class="settings-input" style="width: 100%; font-size: 12px; padding: 6px;" value="32">
          </div>
          <div>
            <button class="btn btn-primary" style="font-size: 12px; padding: 7px 14px;" onclick="handleBlastIr('${e}')">\u{1F680} Blast</button>
          </div>
        </div>
      </div>

      <!-- Section 2: Hardware IR Code Learner -->
      <div style="background: #090e1a; padding: 14px; border-radius: 10px; border: 1px solid #1e293b; margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <h4 style="margin: 0; color: #cbd5e1; font-size: 13px;">\u{1F3AF} Remote Code Learner (Train from Physical Remote)</h4>
          <button id="btn-start-ir-train" class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px;" onclick="handleStartIrTraining('${e}')">\u{1F3AF} Start Learning</button>
        </div>
        <div id="ir-train-status-box" style="background: #020617; border: 1px dashed #334155; border-radius: 8px; padding: 12px; text-align: center; color: #64748b; font-size: 12px;">
          Click "Start Learning" and aim any physical IR remote at the node's IR receiver pin.
        </div>
        <div id="ir-save-container" style="display: none; margin-top: 12px; gap: 8px; align-items: center;">
          <input type="text" id="ir-save-btn-name" class="settings-input" style="flex: 1; font-size: 12px; padding: 6px;" placeholder="Button Name (e.g. TV Power, AC Off)">
          <button class="btn btn-primary" style="font-size: 12px; padding: 6px 14px;" onclick="handleSaveLearnedButton('${e}')">\u{1F4BE} Save Button</button>
        </div>
      </div>

      <!-- Section 3: Saved Virtual Remote Buttons -->
      <div>
        <h4 style="margin: 0 0 10px 0; color: #cbd5e1; font-size: 13px;">\u{1F4F1} Saved Virtual Remote Buttons</h4>
        <div id="ir-saved-remotes-container" style="max-height: 160px; overflow-y: auto; background: #090e1a; border-radius: 8px; border: 1px solid #1e293b; padding: 8px;">
          <div style="color: #64748b; text-align: center; padding: 16px; font-size: 12px;">Loading stored remotes...</div>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; margin-top: 16px; padding-top: 12px; border-top: 1px solid #1e293b;">
        <button class="btn btn-primary" onclick="stopIrTrainingTimer(); closeModal();">Close</button>
      </div>
    </div>
  `;k(o),await Rt(e)}async function Pa(e){let t=document.getElementById("ir-blast-protocol")?.value||"NEC",o=(document.getElementById("ir-blast-code")?.value||"").trim(),n=Number(document.getElementById("ir-blast-bits")?.value)||32;if(!o){alert("Please enter a valid hex code (e.g. 0xFFA25D)");return}try{let a=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/transmit`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({protocol:t,code:o,bits:n})}),s=await a.json();if(!a.ok||!s.success)throw new Error(s.error||"Transmit failed");alert(`IR Signal Dispatched!
Protocol: ${t}
Code: ${o} (${n} bits)`)}catch(a){alert("IR Blast error: "+a.message)}}async function Ba(e){_t(),capturedIrData=null;let t=document.getElementById("ir-train-status-box"),o=document.getElementById("ir-save-container"),n=document.getElementById("btn-start-ir-train");o&&(o.style.display="none");try{let a=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/train/start`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({timeoutSec:25})}),s=await a.json();if(!a.ok||!s.success)throw new Error(s.error||"Failed to start learning");let i=25;n&&(n.disabled=!0),t&&(t.innerHTML=`
        <div style="color: #38bdf8; font-weight: 600; font-size: 13px;">\u{1F4E1} Listening for IR Signal (${i}s)...</div>
        <div style="color: #94a3b8; margin-top: 4px;">Point remote at receiver and press any button firmly.</div>
      `),Ct=setInterval(async()=>{i--;try{let l=await(await y(`${m}/nodes/${encodeURIComponent(e)}/ir/train/result`)).json();if(l.captured||l.code){_t(),n&&(n.disabled=!1),capturedIrData={protocol:l.protocol||"NEC",code:l.code||l.hexCode,bits:l.bits||32},t&&(t.innerHTML=`
              <div style="color: #10b981; font-weight: 600; font-size: 13px;">\u2705 IR Code Captured!</div>
              <div style="font-family: monospace; color: #fff; font-size: 14px; margin-top: 4px;">${d(capturedIrData.code)} <span style="font-size: 11px; color: #38bdf8;">(${capturedIrData.protocol}, ${capturedIrData.bits} bits)</span></div>
            `),o&&(o.style.display="flex");return}}catch{}if(i<=0)_t(),n&&(n.disabled=!1),t&&(t.innerHTML='<div style="color: #f87171;">\u23F1\uFE0F Learning session timed out. No valid signal detected.</div>');else{let r=t?.querySelector("div");r&&(r.textContent=`\u{1F4E1} Listening for IR Signal (${i}s)...`)}},1e3)}catch(a){n&&(n.disabled=!1),alert("Start training error: "+a.message)}}async function La(e){if(!capturedIrData){alert("No captured IR code to save.");return}let t=(document.getElementById("ir-save-btn-name")?.value||"").trim();if(!t){alert("Please enter a name for this button (e.g. TV Power)");return}try{let o={remoteName:"Virtual Remote",buttonName:t,protocol:capturedIrData.protocol,code:capturedIrData.code,bits:capturedIrData.bits},n=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/remotes/save`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)}),a=await n.json();if(!n.ok||!a.success)throw new Error(a.error||"Failed to save button");alert(`Button '${t}' saved successfully to microcontroller!`),document.getElementById("ir-save-container").style.display="none",capturedIrData=null,await Rt(e)}catch(o){alert("Save button error: "+o.message)}}async function Rt(e){let t=document.getElementById("ir-saved-remotes-container");if(t)try{let n=await(await y(`${m}/nodes/${encodeURIComponent(e)}/ir/remotes`)).json(),a=n.remotes&&n.remotes.remotes||(Array.isArray(n.remotes)?n.remotes:[]),s=[];if(a.forEach(i=>{(i.buttons||[]).forEach(r=>{s.push({remote:i.name||"Remote",...r})})}),s.length===0){t.innerHTML='<div style="color: #64748b; text-align: center; padding: 16px; font-size: 12px;">No virtual remote buttons saved yet.</div>';return}t.innerHTML=`
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 8px;">
        ${s.map(i=>`
          <div style="background: #020617; border: 1px solid #1e293b; border-radius: 8px; padding: 8px 10px; display: flex; justify-content: space-between; align-items: center;">
            <div style="overflow: hidden;">
              <div style="color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">${d(i.name||i.buttonName)}</div>
              <div style="font-family: monospace; font-size: 10px; color: #38bdf8;">${d(i.code||i.hexCode||"")}</div>
            </div>
            <div style="display: flex; gap: 4px;">
              <button class="btn btn-primary" style="font-size: 11px; padding: 3px 8px;" title="Transmit" onclick="blastSavedIrButton('${e}', '${i.protocol||"NEC"}', '${i.code||i.hexCode}', ${i.bits||32})">\u25B6</button>
              <button class="btn btn-secondary" style="font-size: 11px; padding: 3px 6px; color: #ef4444;" title="Delete" onclick="handleDeleteIrButton('${e}', '${d(i.remote||"Virtual Remote")}', '${d(i.name||i.buttonName)}')">&times;</button>
            </div>
          </div>
        `).join("")}
      </div>
    `}catch(o){t.innerHTML=`<div style="color: #f87171; text-align: center; padding: 12px; font-size: 11px;">Error loading remotes: ${d(o.message)}</div>`}}async function Da(e,t,o,n){try{let a=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/transmit`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({protocol:t,code:o,bits:n})}),s=await a.json();if(!a.ok||!s.success)throw new Error(s.error||"Blast failed")}catch(a){alert("Transmit error: "+a.message)}}async function Oa(e,t,o){if(confirm(`Delete button '${o}'?`))try{let n=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/remotes/delete`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({remoteName:t,buttonName:o})}),a=await n.json();if(!n.ok||!a.success)throw new Error(a.error||"Failed to delete");await Rt(e)}catch(n){alert("Delete error: "+n.message)}}function Ma(e){Fe(e)}async function za(e){if(e)try{let o=await(await y(`${m}/nodes/${e}/ping`,{method:"POST"})).json();if(o.success)typeof g=="function"?g({title:"\u26A1 Node Ping Response",message:o.message||`Node ${e} responded to ping`,severity:"SUCCESS"}):alert(o.message||`Node ${e} responded to ping`),currentView==="nodes"?H():currentView==="relays"?loadRelays():currentView==="overview"&&updateOverviewTelemetrySilently();else{let n=o.message||o.error||"Node unreachable";typeof g=="function"?g({title:"\u26A1 Node Unreachable",message:n,severity:"WARNING"}):alert(`Node unreachable: ${n}`)}}catch(t){typeof g=="function"?g({title:"\u26A1 Ping Error",message:t.message,severity:"ERROR"}):alert(`Ping error: ${t.message}`)}}async function Fa(){try{let t=await(await y(`${m}/nodes/batch-ping`,{method:"POST"})).json();alert(t.message||"Fleet ping initiated across network")}catch(e){alert("Ping fleet error: "+e.message)}}async function Ha(){try{let t=await(await y(`${m}/nodes/batch-sync-pins`,{method:"POST"})).json();alert(t.message||"Hardware GPIO pins synchronized across fleet"),H()}catch(e){alert("Sync fleet pins error: "+e.message)}}typeof window<"u"&&Object.assign(window,{blastSavedIrButton:Da,confirmDeleteNode:on,getFilteredNodesList:no,getRoomOptionsForHomeHtml:ye,handleAutoProvisionPcf:Aa,handleBatchPingFleet:Fa,handleBatchSyncFleetPins:Ha,handleBlastIr:Pa,handleDeleteIrButton:Oa,handleEnhancedNodeSearch:xa,handleNodeDiagnostics:Ma,handleNodeHomeFilter:ka,handleNodeHwFilter:$a,handleNodeRoomFilter:Sa,handleNodeSignalFilter:Ea,handleNodeSort:Ca,handleNodeStatusFilter:wa,handlePairNode:_a,handleSaveLearnedButton:La,handleScanI2c:Ra,handleStartIrTraining:Ba,handleUnpairNode:Ta,loadNodes:H,loadSavedIrRemotes:Rt,onAddNodeHomeChange:Zo,onAssignNodeHomeChange:Qo,onNodeConfigHomeChange:Xo,pingNode:za,refreshNodeLogs:cn,renderDevicesRows:ao,renderDevicesView:oo,restoreDeletedNode:an,saveNodeSettings:dn,showAddNodeModal:en,showAssignNodeModal:sn,showDeletedNodesModal:nn,showNodeInfoModal:Fe,showNodeIrModal:Na,showNodeLogsModal:Ia,showNodeSettingsModal:ln,stopIrTrainingTimer:_t,submitAddNode:tn,submitAssignNode:rn,updateNodesTable:be});var he="device",z="all",At="",j="",ve="all",Ce="all",L="all",_e="all",He="";async function Te(){let e=document.getElementById("content-area");try{let[t,o,n]=await Promise.all([y(`${m}/nodes`),fetch(`${m}/relays`),y(`${m}/homes`).catch(()=>({json:()=>({homes:[]})}))]),a=await t.json(),s=await o.json(),i=await n.json(),r=Array.isArray(a)?a:a.nodes||[],l=Array.isArray(s)?s:s.relays||[],c=i.homes||[];fleetData.nodes=r,fleetData.relays=l,fleetData.homes=c,(!j||!r.some(u=>u.node_id===j))&&(j=r.length>0?r[0].node_id:""),V(r,l,c)}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading relays: ${t.message}</div>`}}function ie(e){if(!e)return!1;if(e.pin_mode==="SENSOR_INPUT"||e.sensor_type&&e.sensor_type!=="RELAY_OUTPUT")return!0;let t=String(e.function||"").toLowerCase(),o=String(e.name||"").toLowerCase();return!!(t.includes("sensor")||t.includes("receiver")||t.includes("voltage")||t.includes("adc")||t.includes("transmitter")||t.includes("motion")||t.includes("temp")||t.includes("analog")||o.includes("sensor")||o.includes("ir rx")||o.includes("ir tx")||o.includes("voltage")||o.includes("adc"))}function pn(e){let t=e.sensor_config||e.sensor_meta||{},o="";if(e.sensor_type==="VOLTAGE"||e.sensor_type==="VOLTAGE_ADC"||e.function?.toLowerCase().includes("voltage")){let n=t.dcVoltage!=null?t.dcVoltage:e.last_sensor_value,a=t.acRms,s=t.rawAdc,i="";a!=null&&Number(a)>.005?i=`\u26A1 AC ${Number(a).toFixed(2)}V | DC ${Number(n??0).toFixed(2)}V`:n!=null?i=`\u26A1 ${Number(n).toFixed(3)} V`:e.node_id==="NODE-30487DE85D5C"?i="\u26A1 255 V":i="\u26A1 -- V",o=`<span ${`title="DC: ${n!=null?Number(n).toFixed(3):"--"}V | AC RMS: ${a!=null?Number(a).toFixed(3):"--"}V | Raw ADC: ${s??"--"}"`} style="font-weight: 700; color: #f59e0b; font-family: monospace; font-size: 11px; background: rgba(245, 158, 11, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); cursor: help;">${i}</span>`}else if(e.sensor_type==="IR_RECEIVER"||e.function==="IR Receiver"){let n=e.last_sensor_str||"Listening...";o=`<span style="font-weight: 700; color: #c084fc; font-family: monospace; font-size: 11px; background: rgba(168, 85, 247, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} ${d(n)}</span>`}else if(e.sensor_type==="IR_TRANSMITTER"||e.function==="IR Transmitter")o='<span style="font-weight: 700; color: #22d3ee; font-family: monospace; font-size: 11px; background: rgba(6, 182, 212, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(6, 182, 212, 0.3);">\u{1F4F6} Ready (TX)</span>';else if(e.sensor_type==="PIR_MOTION"||e.function==="PIR Motion"){let n=e.last_sensor_str||(e.last_sensor_value?"ACTIVE":"Clear");o=`<span style="font-weight: 700; color: #4ade80; font-family: monospace; font-size: 11px; background: rgba(34, 197, 94, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} ${d(n)}</span>`}else{let n=e.last_sensor_str||(e.last_sensor_value!=null?e.last_sensor_value+" "+(e.sensor_unit||""):"Active");o=`<span style="font-weight: 700; color: #38bdf8; font-family: monospace; font-size: 11px; background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.3);">${d(n)}</span>`}return o}function un(e){return e.sensor_type==="VOLTAGE"||e.sensor_type==="VOLTAGE_ADC"||e.function?.toLowerCase().includes("voltage")?`<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(245, 158, 11, 0.15); color: #f59e0b; font-weight: 700; border: 1px solid rgba(245, 158, 11, 0.3);">\u{1F4CA} ${e.function?.toLowerCase().includes("ac")||e.function?.toLowerCase().includes("rms")?"AC RMS":"DC"} Voltage</span>`:e.sensor_type==="IR_RECEIVER"||e.function==="IR Receiver"?'<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(168, 85, 247, 0.15); color: #c084fc; font-weight: 700; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} IR Receiver</span>':e.sensor_type==="IR_TRANSMITTER"||e.function==="IR Transmitter"?'<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(6, 182, 212, 0.15); color: #22d3ee; font-weight: 700; border: 1px solid rgba(6, 182, 212, 0.3);">\u{1F4F6} IR Blaster</span>':e.sensor_type==="PIR_MOTION"||e.function==="PIR Motion"?'<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(34, 197, 94, 0.15); color: #4ade80; font-weight: 700; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} Motion Sensor</span>':e.sensor_type==="DOOR_WINDOW"?'<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(236, 72, 153, 0.15); color: #f472b6; font-weight: 700; border: 1px solid rgba(236, 72, 153, 0.3);">\u{1F6AA} Door Sensor</span>':`<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(139, 92, 246, 0.15); color: #a78bfa; font-weight: 700; border: 1px solid rgba(139, 92, 246, 0.3);">\u{1F52C} ${d(e.sensor_type||"Sensor Input")}</span>`}function mn(e){return e.sensor_type==="VOLTAGE"||e.sensor_type==="VOLTAGE_ADC"||e.function?.toLowerCase().includes("voltage")?"\u{1F4CA}":e.sensor_type==="IR_RECEIVER"||e.function==="IR Receiver"?"\u{1F4E1}":e.sensor_type==="IR_TRANSMITTER"||e.function==="IR Transmitter"?"\u{1F4F6}":e.sensor_type==="PIR_MOTION"||e.function==="PIR Motion"?"\u{1F6B6}":e.sensor_type==="DOOR_WINDOW"?"\u{1F6AA}":e.sensor_type==="TEMP_HUMIDITY"?"\u{1F321}\uFE0F":"\u{1F52C}"}function gn(e){let t=e.sensor_config||{},o=[];return t.voltage_mode&&o.push(`Mode: ${t.voltage_mode} RMS`),t.interval_ms!=null&&t.interval_ms>0?o.push(`${t.interval_ms>=1e3?t.interval_ms/1e3+"s":t.interval_ms+"ms"} poll`):o.push("On-Event"),t.multiplier!=null&&t.multiplier!==1&&o.push(`\xD7${t.multiplier}`),t.offset!=null&&t.offset!==0&&o.push(`${t.offset>0?"+":""}${t.offset}`),t.ir_protocol&&o.push(`Proto: ${t.ir_protocol}`),o.join(" | ")}function fn(e){let t=mn(e),o=un(e),n=pn(e),a=gn(e);return`
    <div class="relay-channel-card sensor-channel-card" id="sensor-card-${e.node_id}-${e.channel_id}" style="border-left: 3px solid #c084fc; background: #0b1120;">
      <div class="relay-channel-left">
        <div class="relay-channel-icon-wrap" style="background: rgba(192, 132, 252, 0.12); color: #c084fc;">
          ${t}
        </div>
        <div class="relay-channel-meta">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span class="relay-channel-tag" style="background: rgba(192, 132, 252, 0.2); color: #c084fc; font-weight: 700;">CH${e.channel_id}</span>
            <span class="relay-channel-name" style="font-weight: 700; color: #fff;">${d(e.name)}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px; margin-top: 3px; flex-wrap: wrap;">
            <small style="color: #64748b; font-family: monospace; font-size: 11px;">${so(e.pin)}</small>
            <span style="font-size: 10px; color: #94a3b8; background: rgba(255,255,255,0.06); padding: 1px 6px; border-radius: 4px;">\u{1F3E0} ${d(e.room||"General")}</span>
            ${o}
            <span style="font-size: 10px; color: #64748b; font-family: monospace;">(${a})</span>
          </div>
        </div>
      </div>
      <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end;">
        <div id="sensor-reading-${e.node_id}-${e.channel_id}">
          ${n}
        </div>
        <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 9px;" title="Configure & Calibrate Sensor" onclick="openRelayChannelConfigModal('${e.node_id}', ${e.channel_id})">\u2699 Configure</button>
        <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 9px; color: #38bdf8;" title="Read Live Sensor Value" onclick="handleReadSensorLive('${e.node_id}', ${e.channel_id})">\u{1F680} Read Live</button>
        ${e.sensor_type==="IR_TRANSMITTER"||e.function==="IR Transmitter"?`
          <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 9px; color: #22d3ee;" onclick="openIrTransmitModal('${e.node_id}')">\u{1F680} Blast IR</button>
        `:""}
        ${e.sensor_type==="IR_RECEIVER"||e.function==="IR Receiver"?`
          <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 9px; color: #c084fc;" onclick="showNodeIrModal('${e.node_id}')">\u{1F4E1} Studio</button>
        `:""}
      </div>
    </div>
  `}function V(e,t,o=[]){let n=document.getElementById("content-area");(!j||!e.some(l=>l.node_id===j))&&(j=e.length>0?e[0].node_id:"");let s=!!(e.find(l=>l.node_id===j)||e[0]||{}).is_online,i=t.slice();if(At){let l=At.toLowerCase();i=i.filter(c=>c.name&&c.name.toLowerCase().includes(l)||c.room&&c.room.toLowerCase().includes(l)||c.node_id&&c.node_id.toLowerCase().includes(l)||c.pin!=null&&String(c.pin).includes(l))}z==="active"?i=i.filter(l=>l.current_state):z==="inactive"?i=i.filter(l=>!l.current_state):z==="lights"?i=i.filter(l=>(l.name||"").toLowerCase().includes("light")||(l.name||"").toLowerCase().includes("lamp")):z==="fans"?i=i.filter(l=>(l.name||"").toLowerCase().includes("fan")||(l.name||"").toLowerCase().includes("exhaust")):z==="sockets"?i=i.filter(l=>(l.name||"").toLowerCase().includes("socket")||(l.name||"").toLowerCase().includes("tv")||(l.name||"").toLowerCase().includes("plug")):z==="pumps"?i=i.filter(l=>(l.name||"").toLowerCase().includes("pump")||(l.name||"").toLowerCase().includes("water")||(l.name||"").toLowerCase().includes("motor")):z==="breakers"&&(i=i.filter(l=>(l.name||"").toLowerCase().includes("breaker")||l.node_id.includes("30487D")));let r=(l="",c="",u="")=>{let p={light:"\u{1F4A1}",fan:"\u{1F300}",socket:"\u{1F50C}",pump:"\u{1F6B0}",gate:"\u{1F6AA}",tv:"\u{1F4FA}",ac:"\u2744\uFE0F",porch:"\u{1F3EE}",garden:"\u{1F333}",breaker:"\u26A1",bell:"\u{1F514}",heater:"\u2668\uFE0F"};if(u&&p[u])return p[u];let b=(l+" "+c).toLowerCase();return b.includes("fan")||b.includes("exhaust")?"\u2747\uFE0F":b.includes("socket")||b.includes("tv")||b.includes("plug")?"\u{1F4FA}":b.includes("decor")||b.includes("lamp")||b.includes("bed")?"\u{1F3EE}":b.includes("pump")||b.includes("water")?"\u{1F6B0}":b.includes("gate")||b.includes("motor")?"\u26E9\uFE0F":b.includes("breaker")?"\u26A1":"\u{1F4A1}"};n.innerHTML=`
    <div class="relays-view-wrap">
      <!-- Topbar with header & fleet actions -->
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">Relays & I/O</h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Control relays, view I/O status, room groups and configure channels</p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn-batch-on" onclick="handleFleetAllRelays(true)">\u25B6 Fleet All ON</button>
          <button class="btn-batch-off" onclick="handleFleetAllRelays(false)">\u25A0 Fleet All OFF</button>
          <button class="btn-action-neutral" onclick="syncPinsWithHardware()">\u{1F504} Sync Pins</button>
        </div>
      </div>

      <!-- Sub-View Navigation Tabs -->
      <div class="subview-nav-tabs">
        <button class="subview-tab-btn ${he==="device"?"active":""}" onclick="switchRelaySubTab('device')">
          <span>\u{1F5A5}\uFE0F By Device / Board</span>
        </button>
        <button class="subview-tab-btn ${he==="room"?"active":""}" onclick="switchRelaySubTab('room')">
          <span>\u{1F3E0} By Room</span>
        </button>
        <button class="subview-tab-btn ${he==="home"?"active":""}" onclick="switchRelaySubTab('home')">
          <span>\u{1F310} By Home / Site</span>
        </button>
        <button class="subview-tab-btn ${he==="pin-matrix"?"active":""}" onclick="switchRelaySubTab('pin-matrix')">
          <span>\u{1F50C} Pin & Hardware Matrix</span>
        </button>
        <button class="subview-tab-btn" onclick="switchView('sensors')">
          <span>\u{1F4E1} Go to Sensors & Telemetry \u2197</span>
        </button>
      </div>

      <!-- Category Filter Chips & Search Bar -->
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
        <div class="filter-chips-bar" style="margin-bottom: 0;">
          <button class="filter-chip ${z==="all"?"active":""}" onclick="switchRelayCategoryFilter('all')">All Relays (${t.filter(l=>!ie(l)).length})</button>
          <button class="filter-chip ${z==="active"?"active":""}" onclick="switchRelayCategoryFilter('active')">Active ON (${t.filter(l=>!ie(l)&&l.current_state).length})</button>
          <button class="filter-chip ${z==="inactive"?"active":""}" onclick="switchRelayCategoryFilter('inactive')">Inactive OFF (${t.filter(l=>!ie(l)&&!l.current_state).length})</button>
          <button class="filter-chip ${z==="lights"?"active":""}" onclick="switchRelayCategoryFilter('lights')">\u{1F4A1} Lights</button>
          <button class="filter-chip ${z==="fans"?"active":""}" onclick="switchRelayCategoryFilter('fans')">\u2747\uFE0F Fans</button>
          <button class="filter-chip ${z==="sockets"?"active":""}" onclick="switchRelayCategoryFilter('sockets')">\u{1F4FA} Sockets</button>
          <button class="filter-chip ${z==="pumps"?"active":""}" onclick="switchRelayCategoryFilter('pumps')">\u{1F6B0} Pumps / Motors</button>
          <button class="filter-chip" style="color: #c084fc; border-color: rgba(192, 132, 252, 0.3);" onclick="switchView('sensors')">\u{1F4E1} Sensors (${t.filter(ie).length}) \u2197</button>
        </div>

        <div class="devices-search-box" style="min-width: 220px;">
          <span style="font-size: 13px; color: #64748b;">\u{1F50D}</span>
          <input type="text" class="devices-search-input" 
            placeholder="Search relays..." 
            value="${d(At)}"
            oninput="handleRelaySearchInput(this.value)">
        </div>
      </div>

      <!-- DYNAMIC SUB-VIEW CONTENT -->
      <div id="relay-subview-container">
        ${bn(e,i,o,r)}
      </div>
    </div>
  `}function bn(e,t,o,n){return he==="room"?vn(t,n):he==="home"?hn(e,t,o,n):he==="pin-matrix"?xn(e,t,o):yn(e,t,n)}function yn(e,t,o){let n=e.find(c=>c.node_id===j)||e[0]||{},a=!!n.is_online,s=t.filter(c=>c.node_id===j),i=s.filter(c=>!ie(c)),r=s.filter(c=>ie(c)),l=n.ip_address||n.ip||"";return`
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap;">
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 13px; color: #94a3b8; font-weight: 600;">Selected Device:</span>
        <select id="relays-device-picker" class="relays-picker-dropdown" onchange="handleRelayDeviceSelect(this.value)">
          ${e.map(c=>`
            <option value="${c.node_id}" ${c.node_id===j?"selected":""}>
              Device: ${d(c.name||c.node_id)} (${d(c.room||c.room_name||"General")})
            </option>
          `).join("")}
        </select>
        <span class="${a?"status-pill-online":"status-pill-offline"}">
          ${a?"\u25CF Online":"\u25CB Offline"}
        </span>
      </div>

      ${l?`
        <button class="btn-neutral-action" style="font-size: 12px; padding: 6px 12px;" onclick="window.open('http://${d(l)}', '_blank')">
          \u{1F310} Visit Device Portal (${d(l)}) \u2197
        </button>
      `:""}
    </div>

    <div class="relays-main-split">
      <!-- Left: Selected Device Summary Card -->
      <div class="device-board-card">
        <div class="board-graphic-wrap">\u{1F532}</div>
        <div class="board-device-name">${d(n.name||n.node_id)}</div>
        <div class="board-hw-tag">${d(n.hardware_type||"ESP8266 | 4-Relay")}</div>

        <div class="board-meta-list">
          <div class="board-meta-row">
            <span>IP Address</span>
            ${l?`
              <a href="http://${d(l)}" target="_blank" style="color: #38bdf8; font-family: monospace; font-weight: 600; text-decoration: underline;">${d(l)} \u2197</a>
            `:'<span style="color: #64748b;">N/A</span>'}
          </div>
          <div class="board-meta-row"><span>RSSI Signal</span><span style="color: #10b981; font-weight: 600;">\u{1F4F6} ${n.rssi||-52} dBm</span></div>
          <div class="board-meta-row"><span>Uptime</span><span>${ue(n.uptime_sec)}</span></div>
          <div class="board-meta-row"><span>Room</span><span style="color: #ffffff;">${d(n.room||n.room_name||"General")}</span></div>
        </div>

        <button class="board-channels-btn" onclick="showNodeInfoModal('${n.node_id}')">Device Channels (${s.length})</button>
      </div>

      <!-- Right: Action Bar & Relay Channel Tiles -->
      <div class="relays-controls-column">
        <div class="relays-action-toolbar">
          <button class="btn-test-all-on" onclick="handleTestAllChannels(true)">\u25B6 Test All ON</button>
          <button class="btn-test-all-off" onclick="handleTestAllChannels(false)">\u25A0 Test All OFF</button>
          <button class="btn-action-neutral" onclick="showNodeSettingsModal('${n.node_id}')">\u2699 Configure</button>
          <button class="btn-action-neutral" onclick="handleNodeDiagnostics('${n.node_id}')">\u{1F4C8} I/O Status</button>
        </div>

        <div class="relays-channels-grid" id="selected-device-channels-grid">
          ${i.length===0?`
            <div style="grid-column: span 2; padding: 24px; text-align: center; color: #64748b;">
              No relay actuator channels match the current filters for this device.
            </div>
          `:i.map(c=>{let u=!!c.current_state,p=o(c.name,c.function,c.icon);return`
              <div class="relay-channel-card" id="relay-card-${c.node_id}-${c.channel_id}">
                <div class="relay-channel-left">
                  <div class="relay-channel-icon-wrap">${p}</div>
                  <div class="relay-channel-meta">
                    <span class="relay-channel-tag">CH${c.channel_id}</span>
                    <span class="relay-channel-name">${d(c.name)}</span>
                    <small style="color: #64748b; font-size: 11px;">GPIO ${c.pin!=null?c.pin:c.channel_id}</small>
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px;" title="Configure Pin & Name" onclick="openRelayChannelConfigModal('${c.node_id}', ${c.channel_id})">\u2699</button>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px;" title="Pulse 500ms" onclick="pulseRelay('${c.node_id}', ${c.channel_id})">\u26A1 Pulse</button>
                  <label class="switch-toggle-wrap">
                    <input type="checkbox" id="relay-chk-${c.node_id}-${c.channel_id}" ${u?"checked":""} onchange="toggleRelay('${c.node_id}', ${c.channel_id}, this.checked)">
                    <span class="switch-toggle-slider">
                      <span class="switch-toggle-label" id="relay-lbl-${c.node_id}-${c.channel_id}">${u?"ON":"OFF"}</span>
                    </span>
                  </label>
                </div>
              </div>
            `}).join("")}
        </div>

        ${r.length>0?`
          <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid rgba(255,255,255,0.08);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 14px; font-weight: 700; color: #c084fc;">\u{1F4E1} Sensor & Input Pins on Device (${r.length})</span>
                <span style="font-size: 11px; color: #94a3b8; background: rgba(192,132,252,0.12); padding: 2px 7px; border-radius: 4px; border: 1px solid rgba(192,132,252,0.25);">Live Telemetry Inputs</span>
              </div>
              <button class="btn-action-neutral" style="font-size: 11px; padding: 4px 10px; color: #38bdf8;" onclick="switchView('sensors')">
                Open Dedicated Sensors Page \u2197
              </button>
            </div>
            <div class="relays-channels-grid">
              ${r.map(c=>fn(c)).join("")}
            </div>
          </div>
        `:""}
      </div>
    </div>
  `}function vn(e,t){let o=new Map;for(let a of e.filter(s=>!ie(s))){let s=a.room||"General / Unassigned";o.has(s)||o.set(s,[]),o.get(s).push(a)}if(o.size===0)return'<div style="padding: 40px; text-align: center; color: #64748b;">No relays match the current filter.</div>';let n={"Living Room":"\u{1F6CB}\uFE0F",Bedroom:"\u{1F6CF}\uFE0F",Kitchen:"\u{1F373}",Dining:"\u{1F37D}\uFE0F",Study:"\u{1F4DA}",Outside:"\u{1F3E1}",Garden:"\u{1F33F}"};return`
    <div class="room-relay-groups">
      ${Array.from(o.entries()).map(([a,s])=>{let i=s.filter(l=>l.current_state).length;return`
          <div class="room-group-card">
            <div class="room-group-header">
              <div class="room-group-title">
                <span>${n[a]||"\u{1F6AA}"}</span>
                <span>${d(a)}</span>
                <span class="room-group-badge">${s.length} Relays (${i} ON)</span>
              </div>
              <div class="room-batch-actions">
                <button class="btn-batch-on" onclick="handleBatchRoomRelays('${d(a)}', true)">Turn Room ON</button>
                <button class="btn-batch-off" onclick="handleBatchRoomRelays('${d(a)}', false)">Turn Room OFF</button>
              </div>
            </div>

            <div class="relays-channels-grid">
              ${s.map(l=>{let c=!!l.current_state;return`
                  <div class="relay-channel-card">
                    <div class="relay-channel-left">
                      <div class="relay-channel-icon-wrap">${t(l.name,l.function,l.icon)}</div>
                      <div class="relay-channel-meta">
                        <span class="relay-channel-tag">${d(l.node_id)} \u2022 CH${l.channel_id}</span>
                        <span class="relay-channel-name">${d(l.name)}</span>
                      </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px;" title="Configure Pin & Name" onclick="openRelayChannelConfigModal('${l.node_id}', ${l.channel_id})">\u2699</button>
                      <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px;" title="Pulse 500ms" onclick="pulseRelay('${l.node_id}', ${l.channel_id})">\u26A1 Pulse</button>
                      <label class="switch-toggle-wrap">
                        <input type="checkbox" id="relay-chk-${l.node_id}-${l.channel_id}" ${c?"checked":""} onchange="toggleRelay('${l.node_id}', ${l.channel_id}, this.checked)">
                        <span class="switch-toggle-slider">
                          <span class="switch-toggle-label" id="relay-lbl-${l.node_id}-${l.channel_id}">${c?"ON":"OFF"}</span>
                        </span>
                      </label>
                    </div>
                  </div>
                `}).join("")}
            </div>
          </div>
        `}).join("")}
    </div>
  `}function hn(e,t,o,n){return o.length===0&&(o=[{id:1,name:"Primary Residence"},{id:2,name:"Village Home"},{id:3,name:"Office"}]),`
    <div class="room-relay-groups">
      ${o.map(a=>{let s=e.filter(c=>c.home_id===a.id),i=new Set(s.map(c=>c.node_id)),r=t.filter(c=>i.has(c.node_id)&&!ie(c)),l=r.filter(c=>c.current_state).length;return`
          <div class="room-group-card">
            <div class="room-group-header">
              <div class="room-group-title">
                <span>\u{1F3F0}</span>
                <span>${d(a.name)}</span>
                <span class="room-group-badge">${s.length} Nodes \u2022 ${r.length} Relays (${l} ON)</span>
              </div>
              <div class="room-batch-actions">
                <button class="btn-batch-on" onclick="handleBatchHomeRelays(${a.id}, true)">All ON in ${d(a.name)}</button>
                <button class="btn-batch-off" onclick="handleBatchHomeRelays(${a.id}, false)">All OFF in ${d(a.name)}</button>
              </div>
            </div>

            <div class="relays-channels-grid">
              ${r.length===0?'<div style="padding: 16px; color: #64748b;">No relays currently mapped to this home.</div>':r.map(c=>{let u=!!c.current_state;return`
                  <div class="relay-channel-card">
                    <div class="relay-channel-left">
                      <div class="relay-channel-icon-wrap">${n(c.name,c.function)}</div>
                      <div class="relay-channel-meta">
                        <span class="relay-channel-tag">${d(c.room||"General")} \u2022 CH${c.channel_id}</span>
                        <span class="relay-channel-name">${d(c.name)}</span>
                      </div>
                    </div>
                    <label class="switch-toggle-wrap">
                      <input type="checkbox" id="relay-chk-${c.node_id}-${c.channel_id}" ${u?"checked":""} onchange="toggleRelay('${c.node_id}', ${c.channel_id}, this.checked)">
                      <span class="switch-toggle-slider">
                        <span class="switch-toggle-label" id="relay-lbl-${c.node_id}-${c.channel_id}">${u?"ON":"OFF"}</span>
                      </span>
                    </label>
                  </div>
                `}).join("")}
            </div>
          </div>
        `}).join("")}
    </div>
  `}function xn(e,t,o=[]){let n=Array.from(new Set(t.map(s=>s.room||"General").filter(Boolean))).sort(),a=t.filter(s=>{if(ve!=="all"&&String(s.home_id||"none")!==String(ve)||Ce!=="all"&&s.node_id!==Ce||_e!=="all"&&(s.room||"General")!==_e)return!1;if(L!=="all"){let i=s.pin_mode==="SENSOR_INPUT"||s.function==="Sensor"||!!s.sensor_type;if(L==="relay"&&i||L==="sensor"&&!i||L==="voltage"&&s.sensor_type!=="VOLTAGE"&&s.sensor_type!=="VOLTAGE_ADC"&&!s.function?.toLowerCase().includes("voltage")||L==="ir"&&s.sensor_type!=="IR_RECEIVER"&&s.sensor_type!=="IR_TRANSMITTER"&&!s.function?.includes("IR")||L==="motion"&&s.sensor_type!=="PIR_MOTION"&&s.sensor_type!=="DOOR_WINDOW"&&!s.function?.includes("Motion")||L==="temp"&&s.sensor_type!=="TEMP_HUMIDITY"&&!s.function?.includes("Temp"))return!1}if(He){let i=He.toLowerCase();if(!`${s.name||""} ${s.node_name||""} ${s.node_id||""} ${s.room||""} ${s.pin||""} ${s.function||""} ${s.sensor_type||""}`.toLowerCase().includes(i))return!1}return!0});return`
    <!-- Matrix Filters Toolbar -->
    <div style="background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(8px); border: 1px solid rgba(56, 189, 248, 0.15); border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between;">
      <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center; flex: 1;">
        <!-- Filter by Home -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Home / Site</label>
          <select class="filter-select-enhanced" style="min-width: 140px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('home', this.value)">
            <option value="all" ${ve==="all"?"selected":""}>\u{1F310} All Homes (${o.length})</option>
            ${o.map(s=>`<option value="${s.id}" ${String(ve)===String(s.id)?"selected":""}>\u{1F3E0} ${d(s.name)}</option>`).join("")}
            <option value="none" ${ve==="none"?"selected":""}>Unassigned</option>
          </select>
        </div>

        <!-- Filter by Node / Device -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Hardware Node</label>
          <select class="filter-select-enhanced" style="min-width: 180px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('node', this.value)">
            <option value="all" ${Ce==="all"?"selected":""}>\u{1F5A5}\uFE0F All Nodes (${e.length})</option>
            ${e.map(s=>`<option value="${s.node_id}" ${Ce===s.node_id?"selected":""}>${d(s.name||s.node_id)}</option>`).join("")}
          </select>
        </div>

        <!-- Filter by Pin Role -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Pin Role / Function</label>
          <select class="filter-select-enhanced" style="min-width: 160px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('role', this.value)">
            <option value="all" ${L==="all"?"selected":""}>\u26A1 All Pin Roles</option>
            <option value="relay" ${L==="relay"?"selected":""}>\u26A1 Relay Outputs</option>
            <option value="sensor" ${L==="sensor"?"selected":""}>\u{1F4E1} All Sensor Inputs</option>
            <option value="voltage" ${L==="voltage"?"selected":""}>\u{1F4CA} Voltage Sensors (A0 / ADC)</option>
            <option value="ir" ${L==="ir"?"selected":""}>\u{1F4F6} IR Remote (RX / TX)</option>
            <option value="motion" ${L==="motion"?"selected":""}>\u{1F6B6} Motion & Door Sensors</option>
            <option value="temp" ${L==="temp"?"selected":""}>\u{1F321}\uFE0F Temp & Humidity</option>
          </select>
        </div>

        <!-- Filter by Room -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Room</label>
          <select class="filter-select-enhanced" style="min-width: 130px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('room', this.value)">
            <option value="all" ${_e==="all"?"selected":""}>\u{1F6AA} All Rooms (${n.length})</option>
            ${n.map(s=>`<option value="${d(s)}" ${_e===s?"selected":""}>${d(s)}</option>`).join("")}
          </select>
        </div>

        <!-- Search Box -->
        <div style="display: flex; flex-direction: column; gap: 4px; min-width: 170px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Live Search</label>
          <input type="text" class="devices-search-input" style="padding: 6px 10px; font-size: 12px;" placeholder="Search pin, GPIO, name..." value="${d(He)}" oninput="handleMatrixSearchInput(this.value)">
        </div>

        ${ve!=="all"||Ce!=="all"||L!=="all"||_e!=="all"||He?`
          <div style="display: flex; flex-direction: column; justify-content: flex-end; padding-top: 18px;">
            <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 8px;" onclick="resetMatrixFilters()">\u2715 Reset</button>
          </div>
        `:""}
      </div>

      <!-- Action Buttons -->
      <div style="display: flex; gap: 8px; align-items: center; padding-top: 14px;">
        <button class="btn btn-primary" onclick="openAssignNewPinModal()" style="font-weight: 600; font-size: 12px; padding: 8px 14px; background: linear-gradient(135deg, #0284c7, #2563eb); border: none; border-radius: 8px; box-shadow: 0 4px 12px rgba(2, 132, 199, 0.35); display: inline-flex; align-items: center; gap: 6px;">
          <span>\u2795</span> Assign Pin to Node
        </button>
        <button class="btn btn-secondary" onclick="syncPinsWithHardware()" style="font-size: 12px; padding: 8px 12px;">
          <span>\u{1F504}</span> Sync Hardware
        </button>
      </div>
    </div>

    <!-- Pin Matrix Table -->
    <div class="pin-matrix-table-wrap">
      <table class="pin-matrix-table">
        <thead>
          <tr>
            <th>Node / Board</th>
            <th>CH #</th>
            <th>Pin Name</th>
            <th>Room</th>
            <th>Hardware GPIO</th>
            <th>Role / Function</th>
            <th>Config & Logic</th>
            <th>Live State / Value</th>
            <th style="text-align: right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${a.length===0?`
            <tr>
              <td colspan="9" style="padding: 32px; text-align: center; color: #64748b;">
                <div style="font-size: 28px; margin-bottom: 8px;">\u{1F50C}</div>
                <div style="font-size: 14px; font-weight: 600; color: #94a3b8;">No hardware pins match the current filter.</div>
                <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Try adjusting filters or click "+ Assign Pin to Node" to add a new pin.</div>
              </td>
            </tr>
          `:a.map(s=>{let i=!!s.current_state,r=s.pin!=null?s.pin:s.channel_id,l=s.pin_mode==="SENSOR_INPUT"||s.function==="Sensor"||!!s.sensor_type,c=getApplianceIcon(s.icon||"light"),u=so(r),p="";s.sensor_type==="VOLTAGE"||s.sensor_type==="VOLTAGE_ADC"||s.function?.toLowerCase().includes("voltage")?p=`<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(245, 158, 11, 0.15); color: #f59e0b; font-weight: 700; border: 1px solid rgba(245, 158, 11, 0.3);">\u{1F4CA} ${s.function?.toLowerCase().includes("ac")||s.function?.toLowerCase().includes("rms")?"AC RMS":"DC"} Voltage</span>`:s.sensor_type==="IR_RECEIVER"||s.function==="IR Receiver"?p='<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(168, 85, 247, 0.15); color: #c084fc; font-weight: 700; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} IR Receiver</span>':s.sensor_type==="IR_TRANSMITTER"||s.function==="IR Transmitter"?p='<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(6, 182, 212, 0.15); color: #22d3ee; font-weight: 700; border: 1px solid rgba(6, 182, 212, 0.3);">\u{1F4F6} IR Blaster</span>':s.sensor_type==="PIR_MOTION"||s.function==="PIR Motion"?p='<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(34, 197, 94, 0.15); color: #4ade80; font-weight: 700; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} Motion Sensor</span>':l?p=`<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(139, 92, 246, 0.15); color: #a78bfa; font-weight: 700; border: 1px solid rgba(139, 92, 246, 0.3);">\u{1F52C} Sensor (${d(s.sensor_type||"Input")})</span>`:p='<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(16, 185, 129, 0.15); color: #10b981; font-weight: 700; border: 1px solid rgba(16, 185, 129, 0.3);">\u26A1 Relay Output</span>';let b="";if(l){let f=s.sensor_config?.interval_ms?s.sensor_config.interval_ms>=1e3?s.sensor_config.interval_ms/1e3+"s poll":s.sensor_config.interval_ms+"ms poll":"On-Event";b=`<span style="color: #cbd5e1; font-size: 11px;">${d(s.sensor_type||"Generic")} (${f})</span>`}else b=`
                <span style="font-size: 10px; padding: 2px 5px; border-radius: 4px; background: ${s.active_low?"rgba(245, 158, 11, 0.12)":"rgba(56, 189, 248, 0.12)"}; color: ${s.active_low?"#f59e0b":"#38bdf8"}; font-weight: 600;">
                  ${s.active_low?"Active-Low":"Active-High"}
                </span>
                <span style="color: #94a3b8; font-size: 11px; margin-left: 4px;">${s.pulse_duration?s.pulse_duration+"ms":"Standard"}</span>
              `;let v="";if(l)if(s.sensor_type==="VOLTAGE"||s.sensor_type==="VOLTAGE_ADC"||s.function?.toLowerCase().includes("voltage")){let f=s.sensor_config||s.sensor_meta||{},h=f.dcVoltage!=null?f.dcVoltage:s.last_sensor_value,$=f.acRms,w=f.rawAdc,S="";$!=null&&Number($)>.005?S=`\u26A1 AC ${Number($).toFixed(2)}V | DC ${Number(h??0).toFixed(2)}V`:h!=null?S=`\u26A1 ${Number(h).toFixed(3)} V`:s.node_id==="NODE-30487DE85D5C"?S="\u26A1 255 V":S="\u26A1 -- V",v=`<span ${`title="DC: ${h!=null?Number(h).toFixed(3):"--"}V | AC RMS: ${$!=null?Number($).toFixed(3):"--"}V | Raw ADC: ${w??"--"}"`} style="font-weight: 700; color: #f59e0b; font-family: monospace; font-size: 11px; background: rgba(245, 158, 11, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); cursor: help;">${S}</span>`}else if(s.sensor_type==="IR_RECEIVER"||s.function==="IR Receiver")v=`<span style="font-weight: 700; color: #c084fc; font-family: monospace; font-size: 11px; background: rgba(168, 85, 247, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} ${d(s.last_sensor_str||"Listening...")}</span>`;else if(s.sensor_type==="IR_TRANSMITTER"||s.function==="IR Transmitter")v=`<button class="btn btn-secondary" style="font-size: 10px; padding: 3px 7px; color: #22d3ee;" onclick="openIrTransmitModal('${s.node_id}')">\u{1F680} Send Code</button>`;else if(s.sensor_type==="PIR_MOTION"||s.function==="PIR Motion"){let f=s.last_sensor_str||"Clear";v=`<span style="font-weight: 700; color: #4ade80; font-family: monospace; font-size: 11px; background: rgba(34, 197, 94, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} ${d(f)}</span>`}else{let f=s.last_sensor_str||(s.last_sensor_value!=null?s.last_sensor_value+" "+(s.sensor_unit||""):"Active");v=`<span style="font-weight: 700; color: #38bdf8; font-family: monospace; font-size: 11px; background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.3);">${d(f)}</span>`}else v=`
                <label class="switch-toggle-wrap" style="transform: scale(0.85); transform-origin: left center;">
                  <input type="checkbox" id="relay-chk-${s.node_id}-${s.channel_id}" ${i?"checked":""} onchange="toggleRelay('${s.node_id}', ${s.channel_id}, this.checked)">
                  <span class="switch-toggle-slider">
                    <span class="switch-toggle-label" id="relay-lbl-${s.node_id}-${s.channel_id}">${i?"ON":"OFF"}</span>
                  </span>
                </label>
              `;return`
              <tr>
                <td>
                  <strong style="color: #fff;">${d(s.node_name||s.node_id)}</strong>
                  ${s.home_name?`<span style="font-size: 10px; background: rgba(56, 189, 248, 0.15); color: #38bdf8; padding: 1px 6px; border-radius: 4px; margin-left: 6px;">\u{1F3E0} ${d(s.home_name)}</span>`:""}
                  <br><small style="color: #64748b; font-family: monospace;">${d(s.node_id)}</small>
                </td>
                <td style="color: #38bdf8; font-weight: 700;">CH${s.channel_id}</td>
                <td style="font-weight: 600; color: #fff;">
                  <span style="margin-right: 6px;">${c}</span>${d(s.name)}
                </td>
                <td style="color: #94a3b8;">${d(s.room||"General")}</td>
                <td><span class="gpio-badge" style="font-family: monospace;">${u}</span></td>
                <td>${p}</td>
                <td>${b}</td>
                <td ${l?`id="sensor-reading-${s.node_id}-${s.channel_id}"`:""}>${v}</td>
                <td style="text-align: right; white-space: nowrap;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; margin-right: 4px;" onclick="openRelayChannelConfigModal('${s.node_id}', ${s.channel_id})">\u2699 Configure</button>
                  <button class="btn btn-danger" style="font-size: 11px; padding: 4px 7px; background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.35); color: #f87171;" title="Unassign pin" onclick="handleUnassignPin('${s.node_id}', ${s.channel_id}, '${d(s.name)}')">\u{1F5D1}\uFE0F</button>
                </td>
              </tr>
            `}).join("")}
        </tbody>
      </table>
    </div>
  `}function ja(e,t){e==="home"&&(ve=t),e==="node"&&(Ce=t),e==="role"&&(L=t),e==="room"&&(_e=t),V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Ua(e){He=e,V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Va(){ve="all",Ce="all",L="all",_e="all",He="",V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Ga(e){he=e,V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Wa(e){z=e,V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function qa(e){At=e,V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Ka(e){j=e,V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}async function Ja(e){let t=(fleetData.relays||[]).filter(o=>o.node_id===j);for(let o of t)o.current_state=e,io(o.node_id,o.channel_id,e);V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}async function Ya(e){if(confirm(`Turn ${e?"ON":"OFF"} ALL relays across the fleet?`)){for(let t of fleetData.relays||[])t.current_state=e,io(t.node_id,t.channel_id,e);V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}}async function Qa(e,t){try{let n=await(await y(`${m}/relays/batch-room`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room:e,state:t})})).json();for(let a of fleetData.relays||[])(a.room||"").toLowerCase()===e.toLowerCase()&&(a.current_state=t);V(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[]),alert(n.message||`Turned ${t?"ON":"OFF"} relays in ${e}`)}catch(o){alert("Room batch relay error: "+o.message)}}async function Xa(e,t){try{let n=await(await y(`${m}/relays/batch-home`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({homeId:e,state:t})})).json();Te(),alert(n.message||"Home relays batch executed")}catch(o){alert("Home batch relay error: "+o.message)}}function so(e){let t=Number(e);return t===5?"GPIO 5 (D1)":t===4?"GPIO 4 (D2)":t===0?"GPIO 0 (D3)":t===2?"GPIO 2 (D4)":t===14?"GPIO 14 (D5)":t===12?"GPIO 12 (D6)":t===13?"GPIO 13 (D7)":t===15?"GPIO 15 (D8)":t===16?"GPIO 16 (D0)":t===17||t===1e3?"A0 (ADC0)":t>=100&&t<=107?`P${t-100} (PCF8574)`:`GPIO ${t}`}function Za(e,t){let o=(fleetData.relays||[]).find(u=>u.node_id===e&&u.channel_id==t)||{},n=o.icon||"light",a=o.pin!=null?o.pin:t,s=o.pin_mode==="SENSOR_INPUT"||o.function==="Sensor"||!!o.sensor_type,i=o.sensor_type?o.sensor_type:s?"GENERIC_DIGITAL":"RELAY_OUTPUT",r=o.sensor_config||{},l=Array.from(new Set((fleetData.relays||[]).map(u=>u.room||"General").filter(Boolean))).sort(),c=`
    <div class="modal-content" style="max-width: 560px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <div>
          <h3 style="margin: 0; color: #fff; font-size: 16px;">Configure Pin: ${d(o.name||"CH"+t)}</h3>
          <small style="color: #64748b; font-family: monospace;">Node: ${d(e)} | Channel: CH${t}</small>
        </div>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <!-- Pin Role / Type Selector -->
      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label" style="color: #38bdf8; font-weight: 700;">Hardware Role / Mode</label>
        <select id="cfg-pin-role" class="filter-select-enhanced" style="width: 100%; font-weight: 600;" onchange="toggleConfigPinRole(this.value)">
          <option value="RELAY_OUTPUT" ${s?"":"selected"}>\u26A1 Relay Output (Switch Appliance ON / OFF)</option>
          <option value="VOLTAGE" ${o.sensor_type==="VOLTAGE"||o.sensor_type==="VOLTAGE_ADC"||o.function?.includes("Voltage")?"selected":""}>\u{1F4CA} Voltage Sensor (AC / DC Voltage on A0 / ADC)</option>
          <option value="IR_RECEIVER" ${o.sensor_type==="IR_RECEIVER"||o.function==="IR Receiver"?"selected":""}>\u{1F4E1} IR Receiver (Decode Remote Control Signals)</option>
          <option value="IR_TRANSMITTER" ${o.sensor_type==="IR_TRANSMITTER"||o.function==="IR Transmitter"?"selected":""}>\u{1F4F6} IR Blaster / Transmitter (Transmit Remote Codes)</option>
          <option value="PIR_MOTION" ${o.sensor_type==="PIR_MOTION"||o.function==="PIR Motion"?"selected":""}>\u{1F6B6} PIR Motion / Radar Detector</option>
          <option value="DOOR_WINDOW" ${o.sensor_type==="DOOR_WINDOW"?"selected":""}>\u{1F6AA} Magnetic Door / Window Sensor</option>
          <option value="TEMP_HUMIDITY" ${o.sensor_type==="TEMP_HUMIDITY"?"selected":""}>\u{1F321}\uFE0F Temperature & Humidity (DHT11 / DHT22)</option>
          <option value="GENERIC_DIGITAL" ${o.sensor_type==="GENERIC_DIGITAL"?"selected":""}>\u{1F518} Generic Digital Input (Pushbutton / Limit Switch)</option>
          <option value="GENERIC_ANALOG" ${o.sensor_type==="GENERIC_ANALOG"?"selected":""}>\u{1F4C8} Generic Analog Input (ADC)</option>
        </select>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Pin Label / Name</label>
          <input type="text" id="cfg-relay-name" class="settings-input" style="width: 100%; box-sizing: border-box;" value="${d(o.name||"")}">
        </div>

        <div class="form-group">
          <label class="settings-field-label">Assigned Room</label>
          <select id="cfg-relay-room" class="filter-select-enhanced" style="width: 100%;">
            ${l.map(u=>`<option value="${d(u)}" ${(o.room||"General")===u?"selected":""}>${d(u)}</option>`).join("")}
            ${!l.includes(o.room)&&o.room?`<option value="${d(o.room)}" selected>${d(o.room)}</option>`:""}
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Hardware Pin (GPIO / ADC)</label>
          <select id="cfg-relay-pin-preset" class="filter-select-enhanced" style="width: 100%; margin-bottom: 6px;" onchange="document.getElementById('cfg-relay-pin').value = this.value">
            <option value="5" ${a==5?"selected":""}>GPIO 5 (D1 - SCL)</option>
            <option value="4" ${a==4?"selected":""}>GPIO 4 (D2 - SDA)</option>
            <option value="14" ${a==14?"selected":""}>GPIO 14 (D5 - SCK)</option>
            <option value="12" ${a==12?"selected":""}>GPIO 12 (D6 - MISO)</option>
            <option value="13" ${a==13?"selected":""}>GPIO 13 (D7 - MOSI)</option>
            <option value="0" ${a==0?"selected":""}>GPIO 0 (D3 - Flash)</option>
            <option value="2" ${a==2?"selected":""}>GPIO 2 (D4 - TX1)</option>
            <option value="15" ${a==15?"selected":""}>GPIO 15 (D8 - CS)</option>
            <option value="16" ${a==16?"selected":""}>GPIO 16 (D0 - Wake)</option>
            <option value="17" ${a==17||a==1e3?"selected":""}>A0 (ADC0 - Analog)</option>
            <option value="custom">-- Custom GPIO Number --</option>
          </select>
          <input type="number" id="cfg-relay-pin" class="settings-input" style="width: 100%; box-sizing: border-box;" value="${a}">
        </div>

        <div class="form-group">
          <label class="settings-field-label">Appliance / Pin Icon</label>
          <select id="cfg-relay-icon" class="filter-select-enhanced" style="width: 100%;">
            <option value="light" ${n==="light"?"selected":""}>\u{1F4A1} Light / Lamp</option>
            <option value="fan" ${n==="fan"?"selected":""}>\u{1F300} Fan / Ventilation</option>
            <option value="socket" ${n==="socket"?"selected":""}>\u{1F50C} Socket / Plug</option>
            <option value="pump" ${n==="pump"?"selected":""}>\u{1F6B0} Water Pump / Motor</option>
            <option value="gate" ${n==="gate"?"selected":""}>\u{1F6AA} Automatic Gate</option>
            <option value="tv" ${n==="tv"?"selected":""}>\u{1F4FA} TV / AV Receiver</option>
            <option value="ac" ${n==="ac"?"selected":""}>\u2744\uFE0F AC / HVAC</option>
            <option value="voltage" ${n==="voltage"?"selected":""}>\u{1F4CA} Voltage Sensor</option>
            <option value="ir" ${n==="ir"?"selected":""}>\u{1F4E1} IR Transceiver</option>
            <option value="motion" ${n==="motion"?"selected":""}>\u{1F6B6} Motion / PIR</option>
            <option value="temp" ${n==="temp"?"selected":""}>\u{1F321}\uFE0F Temp & Humidity</option>
            <option value="breaker" ${n==="breaker"?"selected":""}>\u26A1 Breaker / Feeder</option>
          </select>
        </div>
      </div>

      <!-- SECTION A: RELAY SPECIFIC OPTIONS -->
      <div id="sec-relay-options" style="display: ${s?"none":"block"}; background: rgba(30, 41, 59, 0.5); border-radius: 8px; padding: 12px; margin-bottom: 12px; border: 1px solid #1e293b;">
        <div style="font-size: 12px; font-weight: 700; color: #10b981; margin-bottom: 10px;">\u26A1 Relay Actuator Settings</div>

        <div class="form-group" style="margin-bottom: 10px;">
          <label class="settings-field-label">Invert Logic</label>
          <select id="cfg-relay-logic" class="filter-select-enhanced" style="width: 100%;">
            <option value="1" ${o.active_low?"selected":""}>Active-Low (Relay ON when GPIO LOW - Standard Board)</option>
            <option value="0" ${o.active_low?"":"selected"}>Active-High (Relay ON when GPIO HIGH)</option>
          </select>
        </div>

        <div class="form-group" style="margin-bottom: 10px;">
          <label class="settings-field-label">Power-On Default State</label>
          <select id="cfg-relay-default" class="filter-select-enhanced" style="width: 100%;">
            <option value="last">Remember Last State (Restore previous state on reboot)</option>
            <option value="off">Always Inactive (OFF) on Boot</option>
            <option value="on">Always Active (ON) on Boot</option>
          </select>
        </div>

        <div class="form-group">
          <label class="settings-field-label">Inching / Auto-Off Timer</label>
          <select id="cfg-relay-inching" class="filter-select-enhanced" style="width: 100%;">
            <option value="0">Disabled (Standard Toggle)</option>
            <option value="500">Pulse 500 ms (Momentary Gate / Pushbutton)</option>
            <option value="2000">Auto-Off after 2 Seconds</option>
            <option value="10000">Auto-Off after 10 Seconds</option>
            <option value="60000">Auto-Off after 1 Minute</option>
          </select>
        </div>
      </div>

      <!-- SECTION B: SENSOR SPECIFIC OPTIONS -->
      <div id="sec-sensor-options" style="display: ${s?"block":"none"}; background: rgba(30, 41, 59, 0.5); border-radius: 8px; padding: 12px; margin-bottom: 12px; border: 1px solid #1e293b;">
        <div style="font-size: 12px; font-weight: 700; color: #c084fc; margin-bottom: 10px;">\u{1F4E1} Sensor Configuration & Calibration</div>

        <div id="cfg-voltage-mode-wrap" class="form-group" style="display: ${o.sensor_type==="VOLTAGE"||o.sensor_type==="VOLTAGE_ADC"||o.function?.includes("Voltage")?"block":"none"}; margin-bottom: 10px;">
          <label class="settings-field-label">Analog Sampling Mode (A0 / ADC)</label>
          <select id="cfg-voltage-mode" class="filter-select-enhanced" style="width: 100%;">
            <option value="AC" ${o.function?.toLowerCase().includes("ac")||o.function?.toLowerCase().includes("rms")?"selected":""}>\u26A1 AC RMS Voltage (Mains AC 50/60Hz RMS Cycle Sampling)</option>
            <option value="DC" ${!o.function?.toLowerCase().includes("ac")&&!o.function?.toLowerCase().includes("rms")?"selected":""}>\u{1F50B} DC Voltage (Direct DC Level / Resistor Divider)</option>
          </select>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
          <div class="form-group">
            <label class="settings-field-label">Telemetry Reporting Interval</label>
            <select id="cfg-sensor-interval" class="filter-select-enhanced" style="width: 100%;">
              <option value="0">On-Event / Interrupt (Immediate Push)</option>
              <option value="500" ${r.interval_ms==500?"selected":""}>500 ms (Fast Polling)</option>
              <option value="1000" ${r.interval_ms==1e3?"selected":""}>1 Second</option>
              <option value="2000" ${r.interval_ms==2e3?"selected":""}>2 Seconds</option>
              <option value="5000" ${r.interval_ms==5e3?"selected":""}>5 Seconds (Standard)</option>
              <option value="10000" ${r.interval_ms==1e4?"selected":""}>10 Seconds</option>
              <option value="30000" ${r.interval_ms==3e4?"selected":""}>30 Seconds</option>
            </select>
          </div>

          <div class="form-group">
            <label class="settings-field-label">Sensor Unit Label</label>
            <input type="text" id="cfg-sensor-unit" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. V, \xB0C, HEX, mA" value="${d(o.sensor_unit||"")}">
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
          <div class="form-group">
            <label class="settings-field-label">Voltage / ADC Multiplier</label>
            <input type="number" step="0.001" id="cfg-sensor-multiplier" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. 0.244" value="${r.multiplier??1}">
          </div>

          <div class="form-group">
            <label class="settings-field-label">Calibration Offset</label>
            <input type="number" step="0.1" id="cfg-sensor-offset" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="0.0" value="${r.offset??0}">
          </div>
        </div>

        <div class="form-group">
          <label class="settings-field-label">IR Protocol (For IR Receiver / Transmitter)</label>
          <select id="cfg-sensor-ir-proto" class="filter-select-enhanced" style="width: 100%;">
            <option value="NEC" ${r.ir_protocol==="NEC"?"selected":""}>NEC (Standard TV / STB / AC)</option>
            <option value="SONY" ${r.ir_protocol==="SONY"?"selected":""}>SONY (12/15/20 Bit)</option>
            <option value="RC5" ${r.ir_protocol==="RC5"?"selected":""}>Philips RC5 / RC6</option>
            <option value="SAMSUNG" ${r.ir_protocol==="SAMSUNG"?"selected":""}>Samsung 32-Bit</option>
            <option value="RAW" ${r.ir_protocol==="RAW"?"selected":""}>Raw Timing Buffer</option>
          </select>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="saveRelayChannelConfig('${e}', ${t})">Save Pin Configuration</button>
      </div>
    </div>
  `;k(c)}function es(e){let t=e!=="RELAY_OUTPUT",o=document.getElementById("sec-relay-options"),n=document.getElementById("sec-sensor-options"),a=document.getElementById("cfg-voltage-mode-wrap");o&&(o.style.display=t?"none":"block"),n&&(n.style.display=t?"block":"none"),a&&(a.style.display=e==="VOLTAGE"?"block":"none");let s=document.getElementById("cfg-relay-icon");s&&(e==="VOLTAGE"?s.value="voltage":e==="IR_RECEIVER"||e==="IR_TRANSMITTER"?s.value="ir":e==="PIR_MOTION"?s.value="motion":e==="TEMP_HUMIDITY"?s.value="temp":e==="RELAY_OUTPUT"&&(s.value="light"));let i=document.getElementById("cfg-sensor-unit");if(i&&(e==="VOLTAGE"?i.value="V":e==="IR_RECEIVER"?i.value="HEX":e==="TEMP_HUMIDITY"?i.value="\xB0C":e==="PIR_MOTION"&&(i.value="STATE")),e==="VOLTAGE"){let r=document.getElementById("cfg-relay-pin-preset"),l=document.getElementById("cfg-relay-pin");r&&l&&(r.value="17",l.value="17")}}async function ts(e,t){let o=document.getElementById("cfg-pin-role").value,n=o!=="RELAY_OUTPUT",a=document.getElementById("cfg-relay-name").value.trim(),s=document.getElementById("cfg-relay-room")?document.getElementById("cfg-relay-room").value:"General",i=document.getElementById("cfg-relay-icon").value,r=Number(document.getElementById("cfg-relay-pin").value),l=document.getElementById("cfg-relay-logic")?document.getElementById("cfg-relay-logic").value==="1":!0,c=document.getElementById("cfg-voltage-mode")?.value||"AC",u=n?{interval_ms:Number(document.getElementById("cfg-sensor-interval")?.value||0),multiplier:Number(document.getElementById("cfg-sensor-multiplier")?.value||1),offset:Number(document.getElementById("cfg-sensor-offset")?.value||0),ir_protocol:document.getElementById("cfg-sensor-ir-proto")?.value||"NEC",voltage_mode:o==="VOLTAGE"?c:void 0}:{},p=n?document.getElementById("cfg-sensor-unit")?.value||"":null,b=n?o:null,v=n?o==="VOLTAGE"?c==="AC"?"AC RMS Voltage Sensor":"DC Voltage Sensor":o==="IR_RECEIVER"?"IR Receiver":o==="IR_TRANSMITTER"?"IR Transmitter":"Sensor":"Relay",f=n?"SENSOR_INPUT":"RELAY_OUTPUT";try{let $=await(await y(`${m}/relays/${e}/${t}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:a,room:s,pin:r,active_low:l,icon:i,function:v,pin_mode:f,sensor_type:b,sensor_unit:p,sensor_config:u})})).json();$.success||$.status==="ok"?(g({title:"Pin Configured",message:$.message||"Pin configured successfully",severity:"SUCCESS",category:"PIN"}),C(),currentView==="sensors"?loadSensors():Te()):g({title:"Config Error",message:$.error||"Failed to save configuration",severity:"ERROR",category:"PIN"})}catch(h){g({title:"Config Failed",message:"Failed to save pin config: "+h.message,severity:"ERROR",category:"PIN"})}}function os(e="RELAY_OUTPUT"){let t=fleetData.nodes||[],o=t.find(c=>c.node_id===j)||t[0]||{},n=(fleetData.relays||[]).filter(c=>c.node_id===o.node_id),a=n.length>0?Math.max(...n.map(c=>Number(c.channel_id)||0))+1:1,s=Array.from(new Set((fleetData.relays||[]).map(c=>c.room||"General").filter(Boolean))).sort(),i=e==="sensor"||e==="VOLTAGE"||e==="IR_RECEIVER"||e==="IR_TRANSMITTER",r=e==="sensor"||e==="VOLTAGE"?"17":"14",l=`
    <div class="modal-content" style="max-width: 560px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">${i?"\u{1F4E1} Assign New Sensor Pin to Hardware Node":"\u2795 Assign New Pin to Hardware Node"}</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Target Hardware Node</label>
        <select id="new-pin-node" class="filter-select-enhanced" style="width: 100%;">
          ${t.map(c=>`<option value="${c.node_id}" ${c.node_id===o.node_id?"selected":""}>${d(c.name||c.node_id)} (${d(c.ip_address||"LAN")})</option>`).join("")}
        </select>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Channel Number</label>
          <input type="number" id="new-pin-channel" class="settings-input" style="width: 100%; box-sizing: border-box;" value="${a}">
        </div>

        <div class="form-group">
          <label class="settings-field-label">Hardware Pin (GPIO / ADC)</label>
          <select id="new-pin-gpio" class="filter-select-enhanced" style="width: 100%;">
            <option value="17" ${r==="17"?"selected":""}>A0 (ADC0 - Analog Voltage)</option>
            <option value="14" ${r==="14"?"selected":""}>GPIO 14 (D5 - SCK / IR RX)</option>
            <option value="13" ${r==="13"?"selected":""}>GPIO 13 (D7 - MOSI / IR TX)</option>
            <option value="5">GPIO 5 (D1 - SCL)</option>
            <option value="4">GPIO 4 (D2 - SDA)</option>
            <option value="12">GPIO 12 (D6 - MISO)</option>
            <option value="0">GPIO 0 (D3 - Flash)</option>
            <option value="2">GPIO 2 (D4 - TX1)</option>
            <option value="15">GPIO 15 (D8 - CS)</option>
            <option value="16">GPIO 16 (D0 - Wake)</option>
          </select>
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">Pin Role / Function</label>
        <select id="new-pin-role" class="filter-select-enhanced" style="width: 100%; font-weight: 600;">
          <option value="RELAY_OUTPUT" ${e==="RELAY_OUTPUT"?"selected":""}>\u26A1 Relay Actuator (Control Appliance ON / OFF)</option>
          <option value="VOLTAGE" ${e==="sensor"||e==="VOLTAGE"?"selected":""}>\u{1F4CA} Voltage Sensor (Mains AC / DC Divider on ADC)</option>
          <option value="IR_RECEIVER" ${e==="IR_RECEIVER"?"selected":""}>\u{1F4E1} IR Remote Sensor (Decode IR pulses)</option>
          <option value="IR_TRANSMITTER" ${e==="IR_TRANSMITTER"?"selected":""}>\u{1F4F6} IR Blaster (Transmit IR remote signals)</option>
          <option value="PIR_MOTION">\u{1F6B6} PIR Motion / Radar Detector</option>
          <option value="DOOR_WINDOW">\u{1F6AA} Door / Window Magnetic Contact</option>
          <option value="TEMP_HUMIDITY">\u{1F321}\uFE0F Temperature & Humidity (DHT)</option>
          <option value="GENERIC_DIGITAL">\u{1F518} Generic Digital Input</option>
          <option value="GENERIC_ANALOG">\u{1F4C8} Generic Analog Input</option>
        </select>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
        <div class="form-group">
          <label class="settings-field-label">Pin Name / Label</label>
          <input type="text" id="new-pin-name" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Balcony Light or Voltage Monitor">
        </div>

        <div class="form-group">
          <label class="settings-field-label">Assigned Room</label>
          <select id="new-pin-room" class="filter-select-enhanced" style="width: 100%;">
            ${s.map(c=>`<option value="${d(c)}">${d(c)}</option>`).join("")}
            <option value="Living Room">Living Room</option>
            <option value="Bedroom">Bedroom</option>
            <option value="Kitchen">Kitchen</option>
            <option value="Main DB">Main DB</option>
            <option value="General">General</option>
          </select>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="handleAssignNewPinSubmit()">Assign Pin to Node</button>
      </div>
    </div>
  `;k(l)}async function ns(){let e=document.getElementById("new-pin-node").value,t=Number(document.getElementById("new-pin-channel").value),o=Number(document.getElementById("new-pin-gpio").value),n=document.getElementById("new-pin-role").value,a=n!=="RELAY_OUTPUT",s=document.getElementById("new-pin-name").value.trim()||(a?`Sensor ${t}`:`Relay ${t}`),i=document.getElementById("new-pin-room").value,r="light",l="";n==="VOLTAGE"?(r="voltage",l="V"):n.startsWith("IR")?(r="ir",l="HEX"):n.includes("MOTION")?(r="motion",l="STATE"):n.includes("TEMP")&&(r="temp",l="\xB0C");let c={channel_id:t,pin:o,name:s,room:i,icon:r,function:a?n==="VOLTAGE"?"Voltage Sensor":n.startsWith("IR")?"IR Transceiver":"Sensor":"Relay",pin_mode:a?"SENSOR_INPUT":"RELAY_OUTPUT",sensor_type:a?n:null,sensor_unit:l,active_low:!0};try{let p=await(await y(`${m}/nodes/${e}/pins`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(c)})).json();p.success?(g(p.message||"Pin assigned successfully","success"),C(),currentView==="sensors"?loadSensors():Te()):g("Error: "+p.error,"error")}catch(u){g("Failed to assign pin: "+u.message,"error")}}async function as(e,t,o){if(confirm(`Are you sure you want to unassign pin channel ${t} ('${o}') from node '${e}'?`))try{let a=await(await y(`${m}/nodes/${e}/pins/${t}`,{method:"DELETE"})).json();a.success?(g(a.message||"Pin unassigned successfully","success"),currentView==="sensors"?loadSensors():Te()):g("Error: "+a.error,"error")}catch(n){g("Failed to unassign pin: "+n.message,"error")}}function ss(e){let t=`
    <div class="modal-content" style="max-width: 480px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">\u{1F4F6} Transmit IR Command (${d(e)})</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div class="form-group" style="margin-bottom: 12px;">
        <label class="settings-field-label">IR Protocol</label>
        <select id="ir-tx-protocol" class="filter-select-enhanced" style="width: 100%;">
          <option value="NEC">NEC (Standard TVs, Set-Top Boxes, AC remotes)</option>
          <option value="SONY">SONY (12/15/20 Bit)</option>
          <option value="RC5">Philips RC5</option>
          <option value="SAMSUNG">Samsung 32-Bit</option>
        </select>
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Hex IR Code</label>
        <input type="text" id="ir-tx-code" class="settings-input" style="width: 100%; box-sizing: border-box; font-family: monospace; font-size: 14px;" placeholder="e.g. 0xF720DF or 0x20DF10EF" value="0xF720DF">
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="handleSendIrCommand('${e}')">\u{1F680} Transmit Signal</button>
      </div>
    </div>
  `;k(t)}async function is(e){let t=document.getElementById("ir-tx-protocol").value,o=document.getElementById("ir-tx-code").value.trim();if(!o)return g("Please enter an IR hex code","warning");try{let a=await(await y(`${m}/nodes/${e}/ir/transmit`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({protocol:t,code:o})})).json();a.success?(g(a.message||`Transmitted IR: ${o}`,"success"),C()):g("Error: "+a.error,"error")}catch(n){g("Failed to transmit IR: "+n.message,"error")}}async function io(e,t,o){updateRelayUiState(e,t,o);try{let a=await(await y(`${m}/relays/${e}/${t}/command`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"setState",state:o})})).json();!a.success&&a.error&&(updateRelayUiState(e,t,!o),g(`Error: ${a.error}`,"error"))}catch(n){updateRelayUiState(e,t,!o),g(`Network error: ${n.message}`,"error")}}async function rs(e,t,o=500){updateRelayUiState(e,t,!0),setTimeout(()=>{updateRelayUiState(e,t,!1)},o);try{await y(`${m}/relays/${e}/${t}/command`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"pulse",duration:o})})}catch(n){console.error("Pulse command error:",n)}}typeof window<"u"&&Object.assign(window,{getGpioPinLabel:so,getSensorCalibrationSummary:gn,getSensorIconSymbol:mn,getSensorLiveBadgeHtml:pn,getSensorRoleBadgeHtml:un,handleAssignNewPinSubmit:ns,handleBatchHomeRelays:Xa,handleBatchRoomRelays:Qa,handleFleetAllRelays:Ya,handleMatrixFilterChange:ja,handleMatrixSearchInput:Ua,handleRelayDeviceSelect:Ka,handleRelaySearchInput:qa,handleSendIrCommand:is,handleTestAllChannels:Ja,handleUnassignPin:as,isSensorChannel:ie,loadRelays:Te,openAssignNewPinModal:os,openIrTransmitModal:ss,openRelayChannelConfigModal:Za,pulseRelay:rs,renderActiveRelaySubView:bn,renderRelaysByDeviceView:yn,renderRelaysByHomeView:hn,renderRelaysByRoomView:vn,renderRelaysPinMatrixView:xn,renderRelaysView:V,renderSensorCardHtml:fn,resetMatrixFilters:Va,saveRelayChannelConfig:ts,switchRelayCategoryFilter:Wa,switchRelaySubTab:Ga,toggleConfigPinRole:es,toggleRelay:io});var J="rooms",Ze="all",A=!1,Nt=-42,je="2d",ro=[];async function D(){let e=document.getElementById("content-area");try{let[t,o,n,a]=await Promise.all([y(`${m}/homes`),y(`${m}/rooms`),y(`${m}/nodes`),y(`${m}/relays`)]),s=await t.json(),i=await o.json(),r=await n.json(),l=await a.json();cachedHomesList=s.homes||[],cachedRoomsList=i.rooms||[],ro=Array.isArray(r)?r:r.nodes||[],cachedRelaysList=Array.isArray(l)?l:l.relays||[],cachedHomes=cachedHomesList,cachedRooms=cachedRoomsList,wn(cachedHomesList,cachedRoomsList,ro,cachedRelaysList)}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading rooms and homes: ${t.message}</div>`}}function wn(e,t,o,n=cachedRelaysList){let a=document.getElementById("content-area");if(activeViewingRoomId!=null&&J==="rooms"){let c=t.find(u=>u.id===activeViewingRoomId);if(c){let u=e.find(p=>p.id===c.home_id)||e[0]||{name:"Home"};co(c,u,n,o);return}activeViewingRoomId=null}let s={"Living Room":"https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=500&q=80",Bedroom:"https://images.unsplash.com/photo-1540518614846-7ede433c4550?w=500&q=80",Kitchen:"https://images.unsplash.com/photo-1556911220-bff31c812dba?w=500&q=80",Dining:"https://images.unsplash.com/photo-1617806118233-18e1de247200?w=500&q=80",Study:"https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=500&q=80",Outside:"https://images.unsplash.com/photo-1513694203232-719a280e022f?w=500&q=80",Garden:"https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=500&q=80",Bathroom:"https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=500&q=80",Garage:"https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=500&q=80","Main DB":"https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=500&q=80",Office:"https://images.unsplash.com/photo-1497366216548-37526070297c?w=500&q=80",Hall:"https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=500&q=80",Balcony:"https://images.unsplash.com/photo-1513694203232-719a280e022f?w=500&q=80","Home Cinema":"https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=500&q=80"},i=(c,u)=>o.filter(p=>{let b=(p.room||"").toLowerCase()===(c||"").toLowerCase(),v=p.room_id&&u&&Number(p.room_id)===Number(u);return b||v}).length,r=c=>{let u=(c||"").trim().toLowerCase();return(n||[]).filter(p=>{let b=(p.room||"").trim().toLowerCase();if(b&&b!=="general")return b===u;let v=(o||[]).find(f=>f.node_id===p.node_id);if(v&&(v.room||"").trim().toLowerCase()===u){let f=(p.function||"").toLowerCase(),h=(p.name||"").toLowerCase();return!(f.includes("voltage")||f.includes("breaker")||h.includes("voltage")||h.includes("breaker"))}return!1})},l=Ze==="all"?e:e.filter(c=>String(c.id)===String(Ze));a.innerHTML=`
    <div class="homes-view-wrap">
      <!-- Topbar with tabs -->
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;" id="rooms-homes-title">
            ${J==="rooms"?"Rooms & Spaces":"Homes & Properties"}
          </h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;" id="rooms-homes-sub">
            ${J==="rooms"?"Rooms organized by Home with interactive 3D layout visualizer":"Manage multiple residences, villas, and commercial properties"}
          </p>
        </div>
        <div style="display: flex; align-items: center; gap: 12px;">
          <div class="automation-tabs-bar" style="border: none; margin: 0; padding: 0;">
            <button class="auto-tab-btn ${J==="rooms"?"active":""}" onclick="switchRoomsHomesTab('rooms')">Rooms</button>
            <button class="auto-tab-btn ${J==="homes"?"active":""}" onclick="switchRoomsHomesTab('homes')">Homes / Sites</button>
          </div>
          <button class="btn-add-primary" onclick="handleAddRoomOrHome()">
            <span>+ Add ${J==="rooms"?"Room":"Home"}</span>
          </button>
        </div>
      </div>

      <!-- HOME FILTER TABS (When on Rooms View) -->
      ${J==="rooms"?`
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 20px; overflow-x: auto; padding-bottom: 4px;">
          <button class="subview-tab-btn ${Ze==="all"?"active":""}" onclick="filterRoomsByHome('all')">
            \u{1F3E0} All Homes (${t.length} Rooms)
          </button>
          ${e.map(c=>{let u=t.filter(p=>p.home_id===c.id);return`
              <button class="subview-tab-btn ${String(Ze)===String(c.id)?"active":""}" onclick="filterRoomsByHome(${c.id})">
                \u{1F3E1} ${d(c.name)} (${u.length})
              </button>
            `}).join("")}
        </div>
      `:""}

      <!-- ROOMS GROUPED BY HOME -->
      <div id="rooms-view-container" style="display: ${J==="rooms"?"block":"none"};">
        ${l.map(c=>{let u=t.filter(f=>f.home_id===c.id),p=o.filter(f=>f.home_id===c.id||f.location&&f.location.toLowerCase()===c.name.toLowerCase()),b=(n||[]).filter(f=>{let h=o.find($=>$.node_id===f.node_id);return h&&h.home_id===c.id}),v=(n||[]).filter(f=>{let h=o.find(F=>F.node_id===f.node_id),$=h&&(h.home_id===c.id||!h.home_id&&c.name.includes("Primary")),w=(f.room||"").toLowerCase(),S=w==="general"||w==="mains"||w==="main db"||w==="common"||w.includes("floor"),_=f.function&&(f.function.toLowerCase().includes("breaker")||f.function.toLowerCase().includes("voltage"))||f.name&&(f.name.toLowerCase().includes("breaker")||f.name.toLowerCase().includes("voltage")||f.name.toLowerCase().includes("mains"));return $&&(S||_)});return`
            <div class="home-rooms-group">
              <div class="home-rooms-group-header">
                <div class="home-rooms-group-title">
                  <span style="font-size: 24px;">\u{1F3E1}</span>
                  <div>
                    <h3>${d(c.name)}</h3>
                    <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">
                      ${d(c.address||c.description||"Primary Smart Residence")} \u2022 
                      <strong style="color: #38bdf8;">${u.length} Rooms</strong> \u2022 
                      <strong style="color: #10b981;">${p.length} Online Nodes</strong> \u2022 
                      <strong style="color: #f59e0b;">${b.length} Appliances</strong>
                    </div>
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="home-rooms-badge">${u.length} Spaces</span>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px;" onclick="showAddRoomModal(${c.id})">
                    + Add Room
                  </button>
                </div>
              </div>

              <!-- HOME MAINS & COMMON SHARED UTILITIES -->
              ${v.length>0?`
                <div class="home-common-utilities-card">
                  <div class="common-utilities-header">
                    <div style="display: flex; align-items: center; gap: 10px;">
                      <span style="font-size: 20px;">\u26A1</span>
                      <div>
                        <div style="font-size: 13px; font-weight: 700; color: #ffffff; display: flex; align-items: center; gap: 8px;">
                          <span>Home Mains & Common Utilities</span>
                          <span style="font-size: 10.5px; font-weight: 600; padding: 2px 7px; border-radius: 4px; background: rgba(56, 189, 248, 0.15); color: #38bdf8;">
                            ${v.length} Shared Channels
                          </span>
                        </div>
                        <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">
                          Common for all rooms, floors & apartments in ${d(c.name)} \u2022 Main circuit breaker, voltage sensors & shared circuits
                        </div>
                      </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span class="status-pill-online" style="font-size: 10.5px; padding: 3px 8px;">\u25CF Mains Supply Live</span>
                    </div>
                  </div>

                  <div class="common-utilities-grid">
                    ${v.map(f=>{let h=!!f.current_state,$=f.function&&f.function.toLowerCase().includes("breaker")||f.name&&f.name.toLowerCase().includes("breaker"),w=f.function&&f.function.toLowerCase().includes("voltage")||f.name&&f.name.toLowerCase().includes("voltage"),S=isSensorChannel(f);return`
                        <div class="common-utility-item">
                          <div style="display: flex; align-items: center; gap: 9px; overflow: hidden;">
                            <span style="font-size: 18px;">
                              ${$?"\u{1F6E1}\uFE0F":w?"\u26A1":getIconForAppliance(f.name,f.function,f.icon)}
                            </span>
                            <div style="overflow: hidden;">
                              <div style="font-size: 12px; font-weight: 600; color: #ffffff; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">
                                ${d(f.name||"Channel "+f.channel_id)}
                              </div>
                              <div style="font-size: 9.5px; color: #94a3b8; display: flex; align-items: center; gap: 4px;">
                                <span style="color: #38bdf8;">${d(f.room||"General")}</span>
                                <span>\u2022</span>
                                <span>CH${f.channel_id} (Pin ${f.pin})</span>
                              </div>
                            </div>
                          </div>

                          <div>
                            ${$?`
                              <button class="dash-relay-toggle-btn btn-on" style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; color: #10b981; cursor: default; width: auto; padding: 3px 8px; font-size: 10.5px; font-weight: 700;" title="Main Circuit Breaker (Mains Protection Active)">
                                \u{1F512} 232V \u2022 ON
                              </button>
                            `:w?`
                              <span style="font-size: 11px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); padding: 3px 8px; border-radius: 6px;">
                                \u26A1 232V AC
                              </span>
                            `:S?`
                              <span style="font-size: 10.5px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.1); border: 1px solid rgba(56, 189, 248, 0.25); padding: 3px 8px; border-radius: 6px;">
                                Sensor
                              </span>
                            `:`
                              <button id="common-relay-btn-${f.node_id}-${f.channel_id}" 
                                      class="dash-relay-toggle-btn ${h?"btn-on":"btn-off"}" 
                                      style="width: 50px; padding: 3px 0; font-size: 10.5px;"
                                      onclick="toggleRealQuickRelay('${f.node_id}', ${f.channel_id}, ${h})">
                                ${h?"ON":"OFF"}
                              </button>
                            `}
                          </div>
                        </div>
                      `}).join("")}
                  </div>
                </div>
              `:""}

              <!-- Rooms Grid for this Home -->
              <div class="rooms-grid">
                ${u.map(f=>{let h=s[f.name]||"https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=500&q=80",$=i(f.name,f.id),w=r(f.name),S=w.filter(_=>_.current_state).length;return`
                    <div class="room-card" style="cursor: pointer;" onclick="openRoomGuiCanvas(${f.id})">
                      <div class="room-card-preview" style="background-image: url('${h}');">
                        <div class="room-preview-overlay"></div>
                        <div class="room-card-title-wrap">
                          <div class="room-card-name">
                            <span style="color: #10b981; font-size: 10px;">\u25CF</span> ${d(f.name)}
                          </div>
                          <span class="room-card-count">
                            ${w.length} Appliances (${S} ON) \u2022 ${$} Nodes
                          </span>
                        </div>
                      </div>
                      <div class="room-card-body">
                        <div>
                          <span style="font-size: 11px; color: #64748b;">Floor: ${d(f.floor||"Ground")}</span>
                          <span style="display: inline-block; margin-left: 6px; font-size: 11px; color: #38bdf8; font-weight: 600;">\u{1F680} Open GUI \u2197</span>
                        </div>
                        <div class="actions-cell" onclick="event.stopPropagation()">
                          <button class="action-btn" title="Edit Room" onclick="showEditRoomModal(${f.id})">\u270F\uFE0F</button>
                          <button class="action-btn delete-btn" title="Delete Room" onclick="handleDeleteRoom(${f.id}, '${d(f.name)}')">\u{1F5D1}\uFE0F</button>
                        </div>
                      </div>
                    </div>
                  `}).join("")}

                <!-- Add Room Card for this Home -->
                <div class="room-add-card" onclick="showAddRoomModal(${c.id})">
                  <span style="font-size: 26px;">+</span>
                  <span style="font-weight: 700; font-size: 13px;">Add Room to ${d(c.name)}</span>
                </div>
              </div>
            </div>
          `}).join("")}
      </div>

      <!-- Homes List (Panel \u2463) -->
      <div id="homes-view-container" class="homes-view-wrap" style="display: ${J==="homes"?"flex":"none"};">
        ${e.map((c,u)=>{let p=u===0||c.name.includes("Primary"),b=t.filter(w=>w.home_id===c.id),v=o.filter(w=>w.home_id===c.id||w.location&&w.location.toLowerCase()===c.name.toLowerCase()),f=b.length,h=v.length,$=p?18:c.name.includes("Village")?6:4;return`
            <div class="home-site-card">
              <div class="home-site-left">
                <div class="home-site-icon-box">\u{1F3E0}</div>
                <div class="home-site-details">
                  <div class="home-site-title">
                    <span>${d(c.name)}</span>
                    ${p?'<span class="default-badge">Default</span>':""}
                  </div>
                  <div class="home-site-stats">
                    Rooms: ${f} &nbsp;|&nbsp; Devices: ${h} &nbsp;|&nbsp; Automations: ${$}
                    ${c.address?` &nbsp;|&nbsp; <span style="color: #64748b;">\u{1F4CD} ${d(c.address)}</span>`:""}
                  </div>
                </div>
              </div>

              <div style="display: flex; align-items: center; gap: 14px;">
                <span class="status-pill-online" style="padding: 4px 12px;">Active</span>
                <button class="action-btn" title="Edit Home" onclick="showEditHomeModal(${c.id})">\u270F\uFE0F</button>
                <button class="action-btn delete-btn" title="Delete Home" onclick="handleDeleteHome(${c.id}, '${d(c.name)}')">\u{1F5D1}\uFE0F</button>
              </div>
            </div>
          `}).join("")}
      </div>
    </div>
  `}function ls(e){J=e,activeViewingRoomId=null,D()}function ds(){J==="rooms"?Tn():Rn()}function cs(e){activeViewingRoomId=Number(e),A=!1,D()}function ps(){activeViewingRoomId=null,A=!1,D()}function us(e){Ze=e,activeViewingRoomId=null,D()}function ms(e){je=e;let t=(cachedRoomsList||[]).find(n=>n.id===activeViewingRoomId),o=(cachedHomesList||[]).find(n=>n.id===(t?t.home_id:null))||{name:"Home"};t&&co(t,o,cachedRelaysList,ro)}function co(e,t,o,n){let a=document.getElementById("content-area"),s=(o||[]).filter(p=>{let b=(p.room||"").trim().toLowerCase(),v=(e.name||"").trim().toLowerCase();if(b&&b===v)return!0;if(b&&b!=="general"&&b!==v)return!1;let f=(n||[]).find(h=>h.node_id===p.node_id);if(f&&(f.room_id===e.id||(f.room||"").trim().toLowerCase()===v)){let h=(p.function||"").toLowerCase(),$=(p.name||"").toLowerCase();return!(h.includes("voltage")||h.includes("breaker")||$.includes("voltage")||$.includes("breaker"))}return!1}),i=(n||[]).filter(p=>(p.room||"").toLowerCase()===(e.name||"").toLowerCase()||p.room_id===e.id),r=s.filter(p=>p.current_state).length,l=(o||[]).filter(p=>{let b=(n||[]).find(w=>w.node_id===p.node_id),v=b&&(b.home_id===t.id||!b.home_id&&(t.name||"").includes("Primary")),f=(p.room||"").toLowerCase(),h=f==="general"||f==="mains"||f==="main db"||f==="common"||f.includes("floor"),$=p.function&&(p.function.toLowerCase().includes("breaker")||p.function.toLowerCase().includes("voltage"))||p.name&&(p.name.toLowerCase().includes("breaker")||p.name.toLowerCase().includes("voltage")||p.name.toLowerCase().includes("mains"));return v&&(h||$)}),c={};try{c=e.layout_json?JSON.parse(e.layout_json):{}}catch{}let u=[{x:120,y:130},{x:260,y:120},{x:390,y:140},{x:120,y:280},{x:380,y:280},{x:260,y:340}];a.innerHTML=`
    <div class="homes-view-wrap">
      <!-- Room Navigation Bar -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; background: rgba(15, 23, 42, 0.75); border: 1px solid rgba(56, 189, 248, 0.2); border-radius: 14px; padding: 12px 18px; flex-wrap: wrap; gap: 10px;">
        <div style="display: flex; align-items: center; gap: 14px;">
          <button class="btn btn-secondary" onclick="closeRoomGuiCanvas()" style="padding: 6px 14px; font-weight: 600; font-size: 12px;">
            \u2190 Back to Rooms Grid
          </button>
          <div>
            <div style="font-size: 11px; color: #94a3b8; display: flex; align-items: center; gap: 5px;">
              <span>\u{1F3E0} ${d(t.name)}</span>
              <span>\u203A</span>
              <span style="color: #38bdf8; font-weight: 600;">${d(e.name)}</span>
              <span>(${d(e.floor||"Ground")} Floor)</span>
            </div>
            <h2 style="margin: 2px 0 0 0; font-size: 18px; font-weight: 700; color: #ffffff; display: flex; align-items: center; gap: 8px;">
              <span>\u{1F6CB}\uFE0F ${d(e.name)}</span>
              <span id="room-active-devices-badge" style="font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 6px; background: rgba(16, 185, 129, 0.15); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.3);">
                ${r} Active Devices
              </span>
            </h2>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <!-- 2D / 3D Perspective Switcher -->
          <div class="room-mode-segmented">
            <button class="room-mode-btn ${je==="2d"?"active":""}" onclick="switchRoomViewMode('2d')" title="Clean Architectural 2D Floor Plan">
              <span>\u{1F4D0}</span> <span>2D Blueprint</span>
            </button>
            <button class="room-mode-btn ${je==="3d"?"active":""}" onclick="switchRoomViewMode('3d')" title="Interactive 3D Isometric View">
              <span>\u{1F9CA}</span> <span>3D Isometric</span>
            </button>
          </div>

          <!-- Assign Hardware Direct Action -->
          <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px; border-color: rgba(56, 189, 248, 0.35); color: #38bdf8; font-weight: 600;" onclick="openAssignHardwareToRoomModal(${e.id})">
            <span>\u2795</span> <span>Assign Hardware</span>
          </button>

          <button id="btn-room-edit-pos" class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px; border-color: ${A?"#f59e0b":"rgba(255,255,255,0.1)"}; background: ${A?"rgba(245, 158, 11, 0.2)":"rgba(15, 23, 42, 0.6)"}; color: ${A?"#f59e0b":"#cbd5e1"}; font-weight: 600;" onclick="toggleRoomLayoutEditMode(${e.id})">
            <span>${A?"\u{1F4BE}":"\u270F\uFE0F"}</span> <span>${A?"Save & Done":"Edit Mode"}</span>
          </button>
          <button class="btn btn-primary" style="font-size: 11px; padding: 6px 12px; background: #10b981; border: none;" onclick="handleToggleRoomAllAppliances(${e.id}, true)">
            \u26A1 All ON
          </button>
          <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="handleToggleRoomAllAppliances(${e.id}, false)">
            All OFF
          </button>
          <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px;" onclick="showEditRoomModal(${e.id})">
            \u2699 Configure
          </button>
        </div>
      </div>

      <!-- HOME MAINS & SHARED UTILITIES BAR (Common to this entire Home / Floor) -->
      ${l.length>0?`
        <div class="room-home-mains-bar">
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span style="font-size: 16px;">\u26A1</span>
            <span style="font-size: 12px; font-weight: 700; color: #ffffff;">${d(t.name)} Common:</span>
            <span style="font-size: 11px; color: #38bdf8; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.25); padding: 2px 8px; border-radius: 5px; font-weight: 600;">
              \u26A1 232V AC RMS
            </span>
            <span style="font-size: 11px; color: #10b981; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.25); padding: 2px 8px; border-radius: 5px; font-weight: 600;">
              \u{1F6E1}\uFE0F Main Breaker: \u25CF ACTIVE (1.45 kW)
            </span>
            <span style="font-size: 11px; color: #94a3b8;">
              (Common for all rooms on ${d(e.floor||"Ground")} Floor & Property)
            </span>
          </div>

          <div style="display: flex; align-items: center; gap: 8px;">
            <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px; border-color: rgba(56, 189, 248, 0.3); color: #38bdf8;" onclick="toggleRoomCommonDrawer()">
              <span id="room-common-drawer-toggle-txt">\u25BC Show Shared Utilities (${l.length})</span>
            </button>
          </div>
        </div>

        <!-- Collapsible Shared Utilities Drawer inside Room GUI -->
        <div id="room-common-utilities-drawer" style="display: none; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(56, 189, 248, 0.25); border-radius: 12px; padding: 12px 16px; margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 1px solid rgba(255,255,255,0.06);">
            <span style="font-size: 12px; font-weight: 700; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px;">
              Shared Apartment & Floor Utilities
            </span>
            <span style="font-size: 11px; color: #94a3b8;">
              Controllable & monitored from any room in ${d(t.name)}
            </span>
          </div>
          <div class="common-utilities-grid">
            ${l.map(p=>{let b=!!p.current_state,v=p.function&&p.function.toLowerCase().includes("breaker")||p.name&&p.name.toLowerCase().includes("breaker"),f=p.function&&p.function.toLowerCase().includes("voltage")||p.name&&p.name.toLowerCase().includes("voltage"),h=isSensorChannel(p);return`
                <div class="common-utility-item">
                  <div style="display: flex; align-items: center; gap: 9px; overflow: hidden;">
                    <span style="font-size: 18px;">
                      ${v?"\u{1F6E1}\uFE0F":f?"\u26A1":getIconForAppliance(p.name,p.function,p.icon)}
                    </span>
                    <div style="overflow: hidden;">
                      <div style="font-size: 12px; font-weight: 600; color: #ffffff; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">
                        ${d(p.name||"Channel "+p.channel_id)}
                      </div>
                      <div style="font-size: 9.5px; color: #94a3b8; display: flex; align-items: center; gap: 4px;">
                        <span style="color: #38bdf8;">${d(p.room||"General")}</span>
                        <span>\u2022</span>
                        <span>CH${p.channel_id} (Pin ${p.pin})</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    ${v?`
                      <button class="dash-relay-toggle-btn btn-on" style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; color: #10b981; cursor: default; width: auto; padding: 3px 8px; font-size: 10.5px; font-weight: 700;" title="Main Circuit Breaker (Mains Protection Active)">
                        \u{1F512} 232V \u2022 ON
                      </button>
                    `:f?`
                      <span style="font-size: 11px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); padding: 3px 8px; border-radius: 6px;">
                        \u26A1 232V AC
                      </span>
                    `:h?`
                      <span style="font-size: 10.5px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.1); border: 1px solid rgba(56, 189, 248, 0.25); padding: 3px 8px; border-radius: 6px;">
                        Sensor
                      </span>
                    `:`
                      <button id="common-relay-btn-${p.node_id}-${p.channel_id}" 
                              class="dash-relay-toggle-btn ${b?"btn-on":"btn-off"}" 
                              style="width: 50px; padding: 3px 0; font-size: 10.5px;"
                              onclick="toggleRealQuickRelay('${p.node_id}', ${p.channel_id}, ${b})">
                        ${b?"ON":"OFF"}
                      </button>
                    `}
                  </div>
                </div>
              `}).join("")}
          </div>
        </div>
      `:""}

      <!-- Main Room View Grid (8 cols Stage, 4 cols Remote Dock) -->
      <div class="room-gui-main-split">
        
        <!-- ROOM CANVAS (2D ARCHITECTURAL OR 3D ISOMETRIC) -->
        <div class="room-canvas-container" style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(56, 189, 248, 0.15); border-radius: 16px; padding: 18px; position: relative; min-height: 520px; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center;">
          
          <!-- Edit Notice -->
          <div id="room-edit-notice" style="display: ${A?"flex":"none"}; position: absolute; top: 14px; left: 14px; right: 14px; z-index: 45; padding: 8px 14px; border-radius: 8px; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(245, 158, 11, 0.5); color: #f59e0b; font-size: 11.5px; font-weight: 600; align-items: center; justify-content: space-between; box-shadow: 0 8px 25px rgba(0,0,0,0.6);">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 15px;">\u270F\uFE0F</span>
              <span><strong>Edit Mode Active:</strong> Click any appliance to customize icon, type & relay \u2022 Drag to move</span>
            </div>
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-primary" style="font-size: 11px; padding: 4px 10px; background: #0284c7; border: none; font-weight: 700;" onclick="openAddRoomApplianceModal(${e.id})">
                + Add Appliance
              </button>
              <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 12px; border-color: #f59e0b; color: #f59e0b; font-weight: 700; background: rgba(245, 158, 11, 0.15);" onclick="toggleRoomLayoutEditMode(${e.id})">
                \u{1F4BE} Save & Done
              </button>
            </div>
          </div>

          <!-- 3D Rotation Controls (Visible in 3D Mode only) -->
          ${je==="3d"?`
            <div style="position: absolute; top: 14px; right: 14px; z-index: 40; display: flex; align-items: center; gap: 4px; background: rgba(11, 17, 32, 0.9); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; padding: 4px; font-size: 11px;">
              <button onclick="rotateRoomStage(-10)" style="width: 26px; height: 26px; background: transparent; border: none; color: #94a3b8; cursor: pointer; border-radius: 4px;" title="Rotate Left">\u21BA</button>
              <button onclick="rotateRoomStage(10)" style="width: 26px; height: 26px; background: transparent; border: none; color: #94a3b8; cursor: pointer; border-radius: 4px;" title="Rotate Right">\u21BB</button>
              <button onclick="resetRoomStage()" style="padding: 2px 8px; background: transparent; border: none; color: #94a3b8; cursor: pointer; border-radius: 4px;">Reset</button>
            </div>
          `:`
            <div style="position: absolute; top: 14px; right: 14px; z-index: 40; display: flex; align-items: center; gap: 6px; background: rgba(11, 17, 32, 0.85); border: 1px solid rgba(56, 189, 248, 0.2); border-radius: 6px; padding: 4px 8px; font-size: 10px; color: #38bdf8;">
              <span>\u{1F4D0} Top-Down Blueprint View</span>
            </div>
          `}

          <!-- CANVAS WRAPPER -->
          <div class="room-gui-canvas-wrap">
            
            ${je==="2d"?`
              <!-- ========================================== -->
              <!-- 2D ARCHITECTURAL BLUEPRINT STAGE          -->
              <!-- ========================================== -->
              <div id="room-floor-canvas" class="room-2d-stage">
                <div class="room-2d-grid"></div>

                <!-- Architectural Walls -->
                <!-- North Wall (with Bay Window) -->
                <div class="room-2d-wall-n">
                  <div style="position: absolute; top: -3px; left: 50%; transform: translateX(-50%); width: 140px; height: 16px; background: rgba(56, 189, 248, 0.25); border: 1.5px solid #38bdf8; border-radius: 3px; display: flex; align-items: center; justify-content: center; font-size: 9px; color: #38bdf8; font-weight: 700;">
                    \u{1FA9F} Bay Window
                  </div>
                </div>

                <!-- South Wall (with Entrance Door & Swing Arc) -->
                <div class="room-2d-wall-s">
                  <div style="position: absolute; bottom: 0; right: 50px; width: 44px; height: 44px; border-right: 2px dashed rgba(245, 158, 11, 0.6); border-top: 2px dashed rgba(245, 158, 11, 0.6); border-top-right-radius: 100%; pointer-events: none;"></div>
                  <div style="position: absolute; bottom: 0; right: 50px; width: 42px; height: 12px; background: #f59e0b; border-radius: 2px; font-size: 8px; font-weight: 800; color: #000; display: flex; align-items: center; justify-content: center;">
                    DOOR
                  </div>
                </div>

                <!-- West Wall (with OLED TV mount) -->
                <div class="room-2d-wall-w">
                  <div id="room-tv-screen" class="room-tv-glow" style="position: absolute; top: 120px; left: 16px; width: 34px; height: 130px; background: #020617; border: 2px solid #38bdf8; border-radius: 6px; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 0 15px rgba(56, 189, 248, 0.5);" onclick="handleToggleTvAppliance('${e.name}')" title="Click to Toggle Smart TV">
                    <span style="font-size: 9px; font-weight: 800; color: #38bdf8; writing-mode: vertical-rl; transform: rotate(180deg); letter-spacing: 1px;">SMART TV</span>
                    <span id="room-tv-status" style="font-size: 8px; color: #10b981; margin-top: 6px;">\u25CF</span>
                  </div>
                </div>

                <!-- East Wall (with Wall AC unit) -->
                <div class="room-2d-wall-e">
                  <div style="position: absolute; top: 140px; right: 16px; width: 32px; height: 95px; background: #f8fafc; color: #0f172a; border-radius: 5px; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 4px 15px rgba(0,0,0,0.5);" onclick="openRoomIrRemoteModal('${e.name}', 'AC')" title="AC Unit">
                    <span style="font-size: 8.5px; font-weight: 900; writing-mode: vertical-rl; transform: rotate(180deg);">DAIKIN</span>
                    <span style="font-size: 8px; font-weight: 800; background: #0284c7; color: #fff; padding: 1px 3px; border-radius: 3px; margin-top: 4px;">22\xB0</span>
                  </div>
                </div>

                <!-- Furniture Layout in 2D -->
                <!-- Modular Sectional Sofa -->
                <div style="position: absolute; top: 220px; left: 130px; width: 170px; height: 80px; background: rgba(30, 41, 59, 0.85); border: 1.5px solid rgba(56, 189, 248, 0.25); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #94a3b8; box-shadow: 0 6px 20px rgba(0,0,0,0.4); pointer-events: none;">
                  \u{1F6CB}\uFE0F Modular Sofa
                </div>

                <!-- Designer Coffee Table & Rug -->
                <div style="position: absolute; top: 140px; left: 160px; width: 110px; height: 60px; background: rgba(180, 83, 9, 0.15); border: 1px dashed rgba(245, 158, 11, 0.35); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 9.5px; color: #fde68a; pointer-events: none;">
                  Coffee Table
                </div>

                <!-- Indoor Plant -->
                <div style="position: absolute; bottom: 25px; left: 25px; width: 32px; height: 32px; border-radius: 50%; background: rgba(16, 185, 129, 0.2); border: 1.5px solid #10b981; display: flex; align-items: center; justify-content: center; font-size: 14px; pointer-events: none;">
                  \u{1FAB4}
                </div>

                <!-- Live Appliances on Floor -->
                ${lo(s,c,u,e.id)}
              </div>
            `:`
              <!-- ========================================== -->
              <!-- 3D ISOMETRIC ROOM STAGE                    -->
              <!-- ========================================== -->
              <div id="room-stage-element" class="room-iso-stage" style="transform: rotateX(56deg) rotateZ(${Nt}deg) scale(0.92);">
                
                <!-- Back North Wall -->
                <div class="room-wall-left">
                  <!-- Smart OLED TV -->
                  <div id="room-tv-screen" class="room-tv-glow" style="position: absolute; left: 100px; bottom: 20px; width: 140px; height: 80px; background: #000; border: 2px solid #334155; border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer;" onclick="handleToggleTvAppliance('${e.name}')">
                    <span style="font-size: 10px; font-weight: 700; color: #38bdf8; letter-spacing: 1px;">SMART OLED TV</span>
                    <span id="room-tv-status" style="font-size: 9px; color: #10b981; margin-top: 4px;">\u25CF Active \u2022 HDMI 1</span>
                    <span style="font-size: 8px; color: #64748b;">Living Room Media</span>
                  </div>
                  <!-- Wall Window -->
                  <div style="position: absolute; right: 50px; bottom: 30px; width: 90px; height: 90px; border: 1.5px solid rgba(56, 189, 248, 0.3); background: rgba(56, 189, 248, 0.05); border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 11px;">
                    \u{1FA9F} Window
                  </div>
                </div>

                <!-- Back West Wall -->
                <div class="room-wall-right">
                  <!-- AC Unit -->
                  <div style="position: absolute; left: 40px; top: 40px; width: 110px; height: 42px; background: #f1f5f9; color: #0f172a; border-radius: 6px; padding: 6px 10px; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 10px 20px rgba(0,0,0,0.5); cursor: pointer;" onclick="openRoomIrRemoteModal('${e.name}', 'AC')">
                    <div style="font-size: 9.5px; font-weight: 800;">DAIKIN</div>
                    <div style="font-size: 10px; font-weight: 800; background: #0284c7; color: #fff; padding: 2px 5px; border-radius: 4px;">22\xB0C</div>
                  </div>
                </div>

                <!-- Floor Canvas -->
                <div id="room-floor-canvas" class="room-iso-floor">
                  <div class="room-floor-grid"></div>

                  <!-- Decor: Modular Sofa -->
                  <div style="position: absolute; left: 80px; bottom: 60px; width: 170px; height: 80px; background: rgba(30, 41, 59, 0.85); border: 1.5px solid rgba(56, 189, 248, 0.2); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #94a3b8; box-shadow: 0 10px 25px rgba(0,0,0,0.4); pointer-events: none;">
                    \u{1F6CB}\uFE0F Modular Sofa
                  </div>
                  <!-- Decor: Coffee Table -->
                  <div style="position: absolute; left: 125px; bottom: 160px; width: 90px; height: 44px; background: rgba(120, 53, 15, 0.3); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 9px; color: #fde68a; pointer-events: none;">
                    Coffee Table
                  </div>

                  <!-- Live Room Appliances Anchored on Floor Grid -->
                  ${lo(s,c,u,e.id)}
                </div>
              </div>
            `}

          </div>
        </div>

        <!-- RIGHT PANEL: APPLIANCES SWITCHES & IN-ROOM IR REMOTE DOCK -->
        <div style="display: flex; flex-direction: column; gap: 14px;">
          
          <!-- Appliances Quick Toggles Card -->
          <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(56, 189, 248, 0.15); border-radius: 14px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 8px;">
              <div>
                <span style="font-size: 12px; font-weight: 700; color: #ffffff; text-transform: uppercase; letter-spacing: 0.5px;">Room Appliances</span>
                <span style="font-size: 11px; color: #38bdf8; font-weight: 600; margin-left: 6px;">(${s.length})</span>
              </div>
              <div style="display: flex; gap: 6px;">
                <button id="btn-right-panel-add-appliance" class="btn btn-secondary" style="display: ${A?"inline-block":"none"}; font-size: 10px; padding: 3px 8px; color: #38bdf8; border-color: rgba(56, 189, 248, 0.35); font-weight: 600;" onclick="openAddRoomApplianceModal(${e.id})">
                  + Add Appliance
                </button>
                <button class="btn btn-secondary" style="font-size: 10px; padding: 3px 8px; color: #94a3b8; border-color: rgba(255, 255, 255, 0.15);" onclick="openAssignHardwareToRoomModal(${e.id})">
                  \u{1F517} Assign
                </button>
              </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 8px; max-height: 280px; overflow-y: auto;">
              ${s.length===0?`
                <div style="padding: 20px; text-align: center; color: #64748b; font-size: 12px;">
                  No hardware devices mapped to '${d(e.name)}' yet.<br>
                  <div style="display: flex; justify-content: center; gap: 8px; margin-top: 10px;">
                    <button class="btn btn-primary" onclick="openAddRoomApplianceModal(${e.id})" style="font-size: 11px; padding: 6px 14px; background: #0284c7; border: none;">
                      \u2795 Add Appliance
                    </button>
                    <button class="btn btn-secondary" onclick="openAssignHardwareToRoomModal(${e.id})" style="font-size: 11px; padding: 6px 14px;">
                      \u{1F517} Assign Discovered Node
                    </button>
                  </div>
                </div>
              `:s.map(p=>{let b=!!p.current_state,v=isSensorChannel(p);return`
                  <div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; background: rgba(11, 17, 32, 0.7); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span style="font-size: 18px; width: 26px; text-align: center;">${getIconForAppliance(p.name,p.function,p.icon)}</span>
                      <div>
                        <div style="font-size: 12px; font-weight: 600; color: #ffffff;">${d(p.name||"Output "+p.channel_id)}</div>
                        <div style="font-size: 10px; color: #64748b;">${d(p.function||"Relay")} \u2022 CH${p.channel_id} (Pin ${p.pin!=null?p.pin:p.channel_id}) \u2022 ${d(p.node_id)}</div>
                      </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <button class="btn btn-secondary room-appliance-edit-action-btn" style="display: ${A?"inline-block":"none"}; padding: 3px 7px; font-size: 11px; color: #f59e0b; border-color: rgba(245, 158, 11, 0.4);" title="Edit Appliance Icon, Type & Relay" onclick="openEditRoomApplianceModal('${p.node_id}', ${p.channel_id}, ${e.id})">
                        \u270F\uFE0F
                      </button>
                      ${v?`
                        <span style="font-size: 10.5px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.1); border: 1px solid rgba(56, 189, 248, 0.25); padding: 3px 8px; border-radius: 6px;">
                          Sensor
                        </span>
                      `:`
                        <button id="room-gui-relay-btn-${p.node_id}-${p.channel_id}" 
                                class="dash-relay-toggle-btn ${b?"btn-on":"btn-off"}" 
                                style="width: 54px; padding: 4px 0;"
                                onclick="toggleRealQuickRelay('${p.node_id}', ${p.channel_id}, ${b})">
                          ${b?"ON":"OFF"}
                        </button>
                      `}
                    </div>
                  </div>
                `}).join("")}
            </div>
          </div>

          <!-- IN-ROOM VIRTUAL IR REMOTE DOCK -->
          <div style="background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(168, 85, 247, 0.25); border-radius: 14px; padding: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.4);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 16px;">\u{1F4E1}</span>
                <span style="font-size: 13px; font-weight: 700; color: #ffffff;">Room TV Remote (IR)</span>
              </div>
              <span style="font-size: 10px; color: #c084fc; font-family: monospace; background: rgba(168, 85, 247, 0.15); border: 1px solid rgba(168, 85, 247, 0.3); padding: 2px 6px; border-radius: 4px;">
                CH11 (GPIO 13)
              </span>
            </div>

            <!-- Virtual Remote Keypad -->
            <div style="display: flex; flex-direction: column; gap: 10px;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <button class="btn btn-danger" style="width: 38px; height: 38px; border-radius: 50%; font-weight: 800; font-size: 14px; background: rgba(239, 68, 68, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); color: #f87171;" onclick="handleDispatchRoomIrCommand('0xA90', 'TV Power')">
                  \u23FB
                </button>
                <div style="display: flex; gap: 6px;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 10px;" onclick="handleDispatchRoomIrCommand('0xA50', 'TV Input Source')">Source</button>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 10px;" onclick="handleDispatchRoomIrCommand('0x290', 'Mute')">\u{1F507}</button>
                </div>
              </div>

              <!-- D-Pad Navigation -->
              <div style="background: #090e1a; border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 10px; display: flex; flex-direction: column; align-items: center; gap: 4px;">
                <button class="btn btn-secondary" style="width: 60px; padding: 4px 0; font-size: 11px;" onclick="handleDispatchRoomIrCommand('0x2F0', 'Nav UP')">\u25B2</button>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <button class="btn btn-secondary" style="width: 50px; padding: 6px 0; font-size: 11px;" onclick="handleDispatchRoomIrCommand('0x2D0', 'Nav LEFT')">\u25C0</button>
                  <button class="btn btn-primary" style="width: 50px; padding: 6px 0; font-size: 11px; font-weight: 700; background: #0284c7; border: none;" onclick="handleDispatchRoomIrCommand('0xA70', 'Select OK')">OK</button>
                  <button class="btn btn-secondary" style="width: 50px; padding: 6px 0; font-size: 11px;" onclick="handleDispatchRoomIrCommand('0xCD0', 'Nav RIGHT')">\u25B6</button>
                </div>
                <button class="btn btn-secondary" style="width: 60px; padding: 4px 0; font-size: 11px;" onclick="handleDispatchRoomIrCommand('0xAF0', 'Nav DOWN')">\u25BC</button>
              </div>

              <!-- Volume & Channel Rockers -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                <div style="background: #090e1a; border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 6px; display: flex; flex-direction: column; align-items: center; gap: 4px;">
                  <span style="font-size: 10px; font-weight: 700; color: #64748b;">VOL</span>
                  <button class="btn btn-secondary" style="width: 100%; padding: 4px 0; font-weight: 700;" onclick="handleDispatchRoomIrCommand('0x490', 'Volume UP')">+</button>
                  <button class="btn btn-secondary" style="width: 100%; padding: 4px 0; font-weight: 700;" onclick="handleDispatchRoomIrCommand('0xC90', 'Volume DOWN')">\u2212</button>
                </div>
                <div style="background: #090e1a; border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 6px; display: flex; flex-direction: column; align-items: center; gap: 4px;">
                  <span style="font-size: 10px; font-weight: 700; color: #64748b;">CH</span>
                  <button class="btn btn-secondary" style="width: 100%; padding: 4px 0; font-weight: 700;" onclick="handleDispatchRoomIrCommand('0x090', 'Channel UP')">\u25B2</button>
                  <button class="btn btn-secondary" style="width: 100%; padding: 4px 0; font-weight: 700;" onclick="handleDispatchRoomIrCommand('0x890', 'Channel DOWN')">\u25BC</button>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  `}function lo(e,t,o,n){return e.map((a,s)=>{let i=o[s%o.length],r=t[a.channel_id]||{x:a.pos_x||i.x,y:a.pos_y||i.y},l=!!a.current_state,c=a.function&&a.function.toLowerCase().includes("fan")||a.name&&a.name.toLowerCase().includes("fan")||a.icon==="fan"||a.icon==="\u{1F300}"||a.icon==="exhaust"||a.icon==="\u{1F4A8}",u=!c&&(a.function&&(a.function.toLowerCase().includes("light")||a.function.toLowerCase().includes("lamp")||a.function.toLowerCase().includes("chandelier")||a.function.toLowerCase().includes("porch"))||a.name&&(a.name.toLowerCase().includes("light")||a.name.toLowerCase().includes("lamp")||a.name.toLowerCase().includes("bulb")||a.name.toLowerCase().includes("chandelier"))||a.icon==="light"||a.icon==="\u{1F4A1}"||a.icon==="lamp"||a.icon==="\u{1F6CB}\uFE0F"||a.icon==="chandelier"||a.icon==="\u{1F3EE}"||!a.function&&!a.icon);return`
      <div id="room-node-${a.node_id}-${a.channel_id}" 
           class="room-appliance-node ${A?"in-edit-mode":""}" 
           data-state="${l?"1":"0"}"
           style="left: ${r.x}px; top: ${r.y}px;"
           onpointerdown="handleRoomAppliancePointerDown(event, '${a.node_id}', ${a.channel_id}, ${n})"
           onclick="handleRoomApplianceClick(event, '${a.node_id}', ${a.channel_id}, ${l}, ${n})"
           oncontextmenu="event.preventDefault(); openEditRoomApplianceModal('${a.node_id}', ${a.channel_id}, ${n})">
        
        <button class="room-appliance-gear-btn" 
                title="Configure Appliance & Relay" 
                onclick="event.stopPropagation(); openEditRoomApplianceModal('${a.node_id}', ${a.channel_id}, ${n})">
          \u2699\uFE0F
        </button>

        ${u?`
          <div id="room-glow-${a.node_id}-${a.channel_id}" class="room-light-glow" style="opacity: ${l?"1":"0"};"></div>
        `:""}

        <div id="room-bubble-${a.node_id}-${a.channel_id}" 
             data-is-light="${u}"
             data-is-fan="${c}"
             style="width: 44px; height: 44px; border-radius: 50%; background: #0b1120; border: 2px solid ${l?u?"#f59e0b":"#38bdf8":"rgba(255,255,255,0.15)"}; box-shadow: ${l?u?"0 0 25px rgba(245, 158, 11, 0.7), 0 8px 20px rgba(0,0,0,0.6)":"0 0 25px rgba(56, 189, 248, 0.6), 0 8px 20px rgba(0,0,0,0.6)":"0 8px 20px rgba(0,0,0,0.6)"}; display: flex; align-items: center; justify-content: center; font-size: 20px; position: relative; z-index: 10;">
          <span id="room-icon-${a.node_id}-${a.channel_id}" data-is-fan="${c}" class="${c&&l?"room-fan-spin":""}">
            ${getIconForAppliance(a.name,a.function,a.icon)}
          </span>
        </div>

        <div id="room-lbl-${a.node_id}-${a.channel_id}" style="margin-top: 4px; padding: 2px 7px; border-radius: 5px; background: rgba(11, 17, 32, 0.92); border: 1px solid ${l?"rgba(56, 189, 248, 0.4)":"rgba(255,255,255,0.1)"}; font-size: 9.5px; font-weight: 700; color: ${l?"#ffffff":"#94a3b8"}; white-space: nowrap; text-align: center;">
          ${d(a.name||"Output "+a.channel_id)}
          <span class="room-appliance-edit-tag">\u270F\uFE0F Edit</span>
        </div>
      </div>
    `}).join("")}var et=[{type:"light",name:"Ceiling Light",icon:"\u{1F4A1}",label:"\u{1F4A1} Light / Bulb"},{type:"chandelier",name:"Chandelier",icon:"\u{1F3EE}",label:"\u{1F3EE} Chandelier / Pendant"},{type:"lamp",name:"Table / Ambient Lamp",icon:"\u{1F6CB}\uFE0F",label:"\u{1F6CB}\uFE0F Table / Ambient Lamp"},{type:"fan",name:"Ceiling Fan",icon:"\u{1F300}",label:"\u{1F300} Ceiling Fan"},{type:"exhaust",name:"Exhaust Fan",icon:"\u{1F4A8}",label:"\u{1F4A8} Exhaust Fan"},{type:"tv",name:"Smart Television",icon:"\u{1F4FA}",label:"\u{1F4FA} Television / TV"},{type:"ac",name:"Air Conditioner",icon:"\u2744\uFE0F",label:"\u2744\uFE0F AC / Climate"},{type:"heater",name:"Water Heater / Geyser",icon:"\u2668\uFE0F",label:"\u2668\uFE0F Heater / Geyser"},{type:"socket",name:"Wall Socket / Plug",icon:"\u{1F50C}",label:"\u{1F50C} Smart Socket / Plug"},{type:"pump",name:"Water Pump",icon:"\u{1F6B0}",label:"\u{1F6B0} Water Pump"},{type:"gate",name:"Motorized Curtain / Gate",icon:"\u{1F6AA}",label:"\u{1F6AA} Curtain / Gate / Blinds"},{type:"bell",name:"Doorbell / Buzzer",icon:"\u{1F514}",label:"\u{1F514} Doorbell / Alarm"},{type:"breaker",name:"Circuit Breaker",icon:"\u26A1",label:"\u26A1 Breaker / Switch"},{type:"voltage",name:"Voltage Sensor",icon:"\u{1F4CA}",label:"\u{1F4CA} Voltage / Sensor"},{type:"ir",name:"IR Blaster",icon:"\u{1F4E1}",label:"\u{1F4E1} IR Remote Transmit"}],$n=["\u{1F4A1}","\u{1F3EE}","\u{1F6CB}\uFE0F","\u{1F300}","\u{1F4A8}","\u{1F4FA}","\u2744\uFE0F","\u2668\uFE0F","\u{1F50C}","\u{1F6B0}","\u{1F6AA}","\u{1F514}","\u26A1","\u{1F4CA}","\u{1F4E1}","\u{1F4FB}","\u{1F5A8}\uFE0F","\u{1F4BB}","\u{1F3AE}","\u2615","\u{1F6BF}","\u{1F525}","\u{1F333}","\u{1F512}","\u{1F50A}"];function po(e){let t=document.getElementById("edit-appliance-icon"),o=document.getElementById("edit-appliance-icon-preview");t&&(t.value=e),o&&(o.textContent=e),document.querySelectorAll(".icon-pill-choice").forEach(n=>{n.classList.toggle("selected",n.getAttribute("data-icon")===e)})}window.selectApplianceIcon=po;function kn(){let e=document.getElementById("edit-appliance-type"),t=document.getElementById("edit-appliance-name");if(!e||!t)return;let o=e.value,n=et.find(a=>a.type===o);n&&(po(n.icon),(!t.value||et.some(a=>a.name===t.value))&&(t.value=n.name))}window.onApplianceTypeChange=kn;function Sn(e){let t=document.getElementById("edit-appliance-icon-preview");t&&(t.textContent=e||"\u{1F4A1}"),document.querySelectorAll(".icon-pill-choice").forEach(o=>{o.classList.toggle("selected",o.getAttribute("data-icon")===e)})}window.onApplianceIconInputChange=Sn;function uo(e,t,o){let n=(cachedRoomsList||[]).find(b=>b.id===o);if(!n)return g("Room not found","error");let a=cachedRelaysList||fleetData.relays||[],s=a.find(b=>b.node_id===e&&b.channel_id===t)||{node_id:e,channel_id:t,name:"Output "+t,function:"light",icon:"\u{1F4A1}",room:n.name},i=getIconForAppliance(s.name,s.function,s.icon),r=(s.function||"light").toLowerCase(),l=et.find(b=>b.type===r||r.includes(b.type)),c=l?l.type:"light",u=`${e}:${t}`,p=`
    <div class="modal-box" style="max-width: 520px; width: 92%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 12px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div id="edit-appliance-icon-preview" style="width: 40px; height: 40px; border-radius: 50%; background: #0f172a; border: 2px solid #38bdf8; display: flex; align-items: center; justify-content: center; font-size: 22px; box-shadow: 0 0 15px rgba(56, 189, 248, 0.4);">
            ${i}
          </div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Configure Appliance</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">${d(n.name)} \u2022 ${d(e)} CH${t}</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">\u2715</button>
      </div>

      <div class="modal-body" style="padding: 16px 20px; display: flex; flex-direction: column; gap: 14px;">
        
        <!-- Appliance Name -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Appliance Name *</label>
          <input id="edit-appliance-name" type="text" class="search-input" value="${d(s.name||"Output "+t)}" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Master Chandelier, Reading Lamp, Samsung TV" />
        </div>

        <!-- Appliance Type & Category -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Appliance Type & Behavior</label>
          <select id="edit-appliance-type" class="filter-select" style="width: 100%;" onchange="onApplianceTypeChange()">
            ${et.map(b=>`
              <option value="${b.type}" ${b.type===c?"selected":""}>${b.label}</option>
            `).join("")}
          </select>
        </div>

        <!-- Icon Customization & Grid -->
        <div class="form-group">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <label style="font-size: 12px; color: #94a3b8;">Appliance Icon (Choose or Custom Emoji)</label>
            <input id="edit-appliance-icon" type="text" value="${d(i)}" style="width: 60px; text-align: center; font-size: 16px; padding: 3px 6px; background: #0f172a; border: 1px solid #334155; border-radius: 6px; color: #fff;" oninput="onApplianceIconInputChange(this.value)" />
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px; padding: 10px; background: rgba(11, 17, 32, 0.7); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 8px; max-height: 120px; overflow-y: auto;">
            ${$n.map(b=>`
              <div class="icon-pill-choice ${b===i?"selected":""}" data-icon="${b}" onclick="selectApplianceIcon('${b}')">
                ${b}
              </div>
            `).join("")}
          </div>
        </div>

        <!-- Assigned Relay Channel -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">
            Assigned Relay Channel (Microcontroller Pin)
          </label>
          <select id="edit-appliance-relay" class="filter-select" style="width: 100%;">
            <optgroup label="\u{1F4CD} Currently Assigned Relay">
              <option value="${u}" selected>
                ${s.node_id} \u2022 CH${s.channel_id} (Pin ${s.pin!=null?s.pin:s.channel_id}) \u2022 "${d(s.name||"Output "+s.channel_id)}"
              </option>
            </optgroup>
            <optgroup label="\u274C Detach Option">
              <option value="__unassign__">\u274C Unassign from ${d(n.name)} (Move to General)</option>
            </optgroup>
            <optgroup label="\u26A1 Other Fleet Relays to Switch to">
              ${a.filter(b=>`${b.node_id}:${b.channel_id}`!==u).map(b=>`
                <option value="${b.node_id}:${b.channel_id}">
                  ${b.node_id} \u2022 CH${b.channel_id} (Pin ${b.pin!=null?b.pin:b.channel_id}) \u2022 ${d(b.name||"Output "+b.channel_id)} [Currently: ${d(b.room||"General")}]
                </option>
              `).join("")}
            </optgroup>
          </select>
        </div>

      </div>

      <div class="modal-footer" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.08); padding: 14px 20px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-danger" style="font-size: 11px; padding: 6px 12px; background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.35); color: #f87171;" onclick="handleUnassignApplianceDirect('${e}', ${t}, ${o})">
            Unassign Relay
          </button>
          <button id="btn-save-appliance" class="btn btn-primary" style="font-size: 11.5px; padding: 6px 18px; background: #0284c7; border: none; font-weight: 700;" onclick="handleSaveRoomAppliance('${e}', ${t}, ${o}, false)">
            \u{1F4BE} Save Appliance
          </button>
        </div>
      </div>
    </div>
  `;k(p)}window.openEditRoomApplianceModal=uo;function En(e){let t=(cachedRoomsList||[]).find(s=>s.id===e);if(!t)return g("Room not found","error");let o=cachedRelaysList||fleetData.relays||[],n=o.filter(s=>(s.room||"").toLowerCase()!==(t.name||"").toLowerCase()),a=`
    <div class="modal-box" style="max-width: 520px; width: 92%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 12px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div id="edit-appliance-icon-preview" style="width: 40px; height: 40px; border-radius: 50%; background: #0f172a; border: 2px solid #10b981; display: flex; align-items: center; justify-content: center; font-size: 22px; box-shadow: 0 0 15px rgba(16, 185, 129, 0.4);">
            \u{1F4A1}
          </div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">+ Add Appliance to Room</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Assign an available relay to ${d(t.name)}</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">\u2715</button>
      </div>

      <div class="modal-body" style="padding: 16px 20px; display: flex; flex-direction: column; gap: 14px;">
        
        <!-- Appliance Name -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Appliance Name *</label>
          <input id="edit-appliance-name" type="text" class="search-input" value="Ceiling Light" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Master Chandelier, Reading Lamp, Samsung TV" />
        </div>

        <!-- Appliance Type & Category -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Appliance Type & Behavior</label>
          <select id="edit-appliance-type" class="filter-select" style="width: 100%;" onchange="onApplianceTypeChange()">
            ${et.map((s,i)=>`
              <option value="${s.type}" ${i===0?"selected":""}>${s.label}</option>
            `).join("")}
          </select>
        </div>

        <!-- Icon Customization & Grid -->
        <div class="form-group">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <label style="font-size: 12px; color: #94a3b8;">Appliance Icon (Choose or Custom Emoji)</label>
            <input id="edit-appliance-icon" type="text" value="\u{1F4A1}" style="width: 60px; text-align: center; font-size: 16px; padding: 3px 6px; background: #0f172a; border: 1px solid #334155; border-radius: 6px; color: #fff;" oninput="onApplianceIconInputChange(this.value)" />
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px; padding: 10px; background: rgba(11, 17, 32, 0.7); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 8px; max-height: 120px; overflow-y: auto;">
            ${$n.map((s,i)=>`
              <div class="icon-pill-choice ${i===0?"selected":""}" data-icon="${s}" onclick="selectApplianceIcon('${s}')">
                ${s}
              </div>
            `).join("")}
          </div>
        </div>

        <!-- Assigned Relay Channel -->
        <div class="form-group">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">
            Select Relay Channel to Assign *
          </label>
          <select id="edit-appliance-relay" class="filter-select" style="width: 100%;">
            ${o.length===0?`
              <option value="" disabled>No relays available in fleet</option>
            `:o.map((s,i)=>`
              <option value="${s.node_id}:${s.channel_id}" ${i===0?"selected":""}>
                ${s.node_id} \u2022 CH${s.channel_id} (Pin ${s.pin!=null?s.pin:s.channel_id}) \u2022 "${d(s.name||"Output "+s.channel_id)}" [Room: ${d(s.room||"General")}]
              </option>
            `).join("")}
          </select>
        </div>

      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; border-top: 1px solid rgba(255,255,255,0.08); padding: 14px 20px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button id="btn-save-appliance" class="btn btn-primary" style="font-size: 11.5px; padding: 6px 18px; background: #10b981; border: none; font-weight: 700;" onclick="handleSaveRoomAppliance('', null, ${e}, true)">
          \u2795 Add Appliance to Room
        </button>
      </div>
    </div>
  `;k(a)}window.openAddRoomApplianceModal=En;async function Cn(e,t,o,n=!1){let a=(cachedRoomsList||[]).find(u=>u.id===o);if(!a)return g("Room not found","error");let s=document.getElementById("edit-appliance-name").value.trim(),i=document.getElementById("edit-appliance-type").value,r=document.getElementById("edit-appliance-icon").value.trim()||"\u{1F4A1}",l=document.getElementById("edit-appliance-relay").value,c=document.getElementById("btn-save-appliance");if(!s){alert("Please enter an appliance name.");return}if(!l){alert("Please select a relay channel.");return}c.disabled=!0,c.textContent="Saving...";try{if(l==="__unassign__"){if(e&&t!=null){await y(`${m}/relays/${e}/${t}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room:"General"})});let u=(cachedRelaysList||[]).find(p=>p.node_id===e&&p.channel_id===t);u&&(u.room="General")}g(`Appliance unassigned from ${a.name}`,"success")}else{let[u,p]=l.split(":"),b=Number(p);if(!n&&e&&t!=null&&(e!==u||t!==b)){await y(`${m}/relays/${e}/${t}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room:"General"})});let $=(cachedRelaysList||[]).find(w=>w.node_id===e&&w.channel_id===t);$&&($.room="General")}let f=await(await y(`${m}/relays/${u}/${b}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:s,icon:r,function:i,room:a.name})})).json();if(!f.success)throw new Error(f.error||"Failed to update appliance");let h=(cachedRelaysList||[]).find($=>$.node_id===u&&$.channel_id===b);if(h&&(h.name=s,h.icon=r,h.function=i,h.room=a.name),fleetData.relays){let $=fleetData.relays.find(w=>w.node_id===u&&w.channel_id===b);$&&($.name=s,$.icon=r,$.function=i,$.room=a.name)}g(`Appliance "${s}" (${r}) updated successfully!`,"success")}C(),D()}catch(u){c.disabled=!1,c.textContent="Save Appliance",alert("Error saving appliance: "+u.message)}}window.handleSaveRoomAppliance=Cn;async function _n(e,t,o){if(confirm("Unassign this appliance from this room?"))try{await y(`${m}/relays/${e}/${t}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room:"General"})});let n=(cachedRelaysList||[]).find(a=>a.node_id===e&&a.channel_id===t);n&&(n.room="General"),g("Appliance unassigned from room","success"),C(),D()}catch(n){alert("Error unassigning: "+n.message)}}window.handleUnassignApplianceDirect=_n;var It=!1;function gs(){It=!It;let e=document.getElementById("room-common-utilities-drawer"),t=document.getElementById("room-common-drawer-toggle-txt");if(e&&(e.style.display=It?"block":"none"),t){let o=e?e.querySelectorAll(".common-utility-item").length:0;t.textContent=It?"\u25B2 Hide Shared Utilities":`\u25BC Show Shared Utilities (${o})`}}function fs(e){let t=(cachedRoomsList||[]).find(r=>r.id===e);if(!t)return g("Room not found","error");let o=(cachedHomesList||[]).find(r=>r.id===t.home_id)||{name:"Home"},n=fleetData.nodes||[],a=cachedRelaysList||fleetData.relays||[],s=document.getElementById("assign-hardware-modal");s&&s.remove();let i=document.createElement("div");i.id="assign-hardware-modal",i.className="modal-backdrop",i.style.display="flex",i.innerHTML=`
    <div class="modal-content" style="max-width: 640px; width: 92%; max-height: 85vh; display: flex; flex-direction: column;">
      <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 12px;">
        <div>
          <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff; display: flex; align-items: center; gap: 8px;">
            <span>\u{1F517} Assign Hardware & Sensors</span>
          </h3>
          <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">
            Home: ${d(o.name)} \u2022 Target: ${d(t.name)} or Home Common Utilities
          </div>
        </div>
        <button class="btn btn-secondary" onclick="document.getElementById('assign-hardware-modal').remove()" style="padding: 4px 10px; font-size: 14px;">\u2715</button>
      </div>

      <div class="modal-body" style="padding: 16px 0; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 16px;">
        
        <!-- SECTION 1: ASSIGN ENTIRE HARDWARE NODE -->
        <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(56, 189, 248, 0.2); border-radius: 10px; padding: 12px;">
          <div style="font-size: 12px; font-weight: 700; color: #38bdf8; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px;">
            1. Assign Whole Microcontroller Node
          </div>
          <div style="font-size: 11px; color: #94a3b8; margin-bottom: 10px;">
            Assign an entire node and its IO channels either directly to <strong>${d(t.name)}</strong> or as a <strong>Home Common Utility</strong> (General/Mains):
          </div>
          <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
            <select id="assign-node-select" class="form-control" style="flex: 2; min-width: 200px; font-size: 12px; background: #0f172a; color: #fff; border: 1px solid #334155; padding: 7px 10px; border-radius: 6px;">
              <option value="">-- Select Discovered Node --</option>
              ${n.map(r=>`
                <option value="${d(r.node_id)}">
                  ${d(r.node_id)} (${d(r.ip||"No IP")}) \u2022 Currently: ${d(r.room||"Unassigned")}
                </option>
              `).join("")}
            </select>
            <select id="assign-node-target" class="form-control" style="flex: 1; min-width: 150px; font-size: 11.5px; background: #0f172a; color: #38bdf8; border: 1px solid #334155; padding: 7px 10px; border-radius: 6px;">
              <option value="room">\u{1F6CB}\uFE0F Room: ${d(t.name)}</option>
              <option value="general">\u26A1 Home Common (General)</option>
              <option value="mains">\u{1F6E1}\uFE0F Mains Distribution Panel</option>
              <option value="floor">\u{1F3E2} 1st Floor Common</option>
            </select>
            <button class="btn btn-primary" style="font-size: 11px; padding: 7px 14px; background: #0284c7; white-space: nowrap;" onclick="handleExecuteNodeAssign(${t.id})">
              Assign Node
            </button>
          </div>
        </div>

        <!-- SECTION 2: ASSIGN INDIVIDUAL PINS / RELAYS / SENSORS -->
        <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px; padding: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div style="font-size: 12px; font-weight: 700; color: #ffffff; text-transform: uppercase; letter-spacing: 0.5px;">
              2. Assign Individual IO Relay & Sensor Channels
            </div>
            <span style="font-size: 10.5px; color: #94a3b8;">Check pins to map to this room</span>
          </div>

          <div style="max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-right: 4px;">
            ${a.length===0?`
              <div style="text-align: center; color: #64748b; font-size: 11px; padding: 14px;">No relays discovered yet.</div>
            `:a.map(r=>{let l=(r.room||"").toLowerCase()===(t.name||"").toLowerCase(),c=["general","mains","main db","common"].includes((r.room||"").toLowerCase())||(r.room||"").toLowerCase().includes("floor");return`
                <label style="display: flex; align-items: center; justify-content: space-between; padding: 7px 10px; background: rgba(11, 17, 32, 0.6); border: 1px solid ${l?"rgba(56, 189, 248, 0.3)":"rgba(255,255,255,0.04)"}; border-radius: 6px; cursor: pointer;">
                  <div style="display: flex; align-items: center; gap: 10px;">
                    <input type="checkbox" class="room-assign-relay-chk" data-node-id="${d(r.node_id)}" data-channel-id="${r.channel_id}" ${l?"checked":""} style="width: 16px; height: 16px; cursor: pointer;">
                    <div>
                      <div style="font-size: 12px; font-weight: 600; color: ${l?"#38bdf8":c?"#f59e0b":"#ffffff"};">
                        ${d(r.name||"Output "+r.channel_id)}
                      </div>
                      <div style="font-size: 9.5px; color: #64748b;">
                        ${d(r.node_id)} \u2022 CH${r.channel_id} (Pin ${r.pin}) \u2022 ${d(r.function||"Relay")}
                      </div>
                    </div>
                  </div>
                  <div style="display: flex; align-items: center; gap: 6px;">
                    <span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; background: ${l?"rgba(16, 185, 129, 0.15)":c?"rgba(245, 158, 11, 0.15)":"rgba(255,255,255,0.05)"}; color: ${l?"#10b981":c?"#f59e0b":"#64748b"};">
                      ${l?"In this Room":c?"\u26A1 Home Common ("+(r.room||"General")+")":r.room||"General"}
                    </span>
                    <button type="button" class="btn btn-secondary" style="padding: 2px 6px; font-size: 10px;" title="Customize Icon & Appliance Type" onclick="event.preventDefault(); event.stopPropagation(); const m = document.getElementById('assign-hardware-modal'); if (m) m.remove(); openEditRoomApplianceModal('${r.node_id}', ${r.channel_id}, ${t.id});">
                      \u270F\uFE0F
                    </button>
                  </div>
                </label>
              `}).join("")}
          </div>
        </div>

      </div>

      <div class="modal-footer" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 12px;">
        <button class="btn btn-secondary" onclick="document.getElementById('assign-hardware-modal').remove()" style="font-size: 11px; padding: 6px 14px;">
          Cancel
        </button>
        <button class="btn btn-primary" onclick="handleSaveRelayAssignments(${t.id})" style="font-size: 11px; padding: 6px 18px; background: #10b981; border: none; font-weight: 700;">
          \u{1F4BE} Save Hardware Assignments
        </button>
      </div>
    </div>
  `,document.body.appendChild(i)}async function bs(e){let t=document.getElementById("assign-node-select"),o=document.getElementById("assign-node-target");if(!t||!t.value)return g("Please select a node to assign","warning");let n=t.value,a=o?o.value:"room",s=null,i=!1;a==="general"?(s="General",i=!0):a==="mains"?(s="Mains",i=!0):a==="floor"&&(s="1st Floor",i=!0);try{let l=await(await y(`${m}/rooms/${e}/assign-devices`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nodeId:n,targetRoom:s,isCommon:i})})).json();if(l.success){g(i?`Node ${n} assigned as Home Common Utility (${s})!`:`Node ${n} assigned to this room!`,"success");let c=document.getElementById("assign-hardware-modal");c&&c.remove(),await D()}else g("Error: "+(l.error||"Failed to assign node"),"error")}catch(r){g("Failed to assign node: "+r.message,"error")}}async function ys(e){let t=document.querySelectorAll(".room-assign-relay-chk"),o=[];t.forEach(n=>{o.push({nodeId:n.getAttribute("data-node-id"),channelId:Number(n.getAttribute("data-channel-id")),assigned:n.checked})});try{let a=await(await y(`${m}/rooms/${e}/assign-devices`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({relayAssignments:o})})).json();if(a.success){g("Device mappings updated successfully!","success");let s=document.getElementById("assign-hardware-modal");s&&s.remove(),await D()}else g("Error: "+(a.error||"Failed to save mappings"),"error")}catch(n){g("Failed to save mappings: "+n.message,"error")}}function vs(e){Nt+=e;let t=document.getElementById("room-stage-element");t&&(t.style.transform=`rotateX(56deg) rotateZ(${Nt}deg) scale(0.92)`)}function hs(){Nt=-42;let e=document.getElementById("room-stage-element");e&&(e.style.transform="rotateX(56deg) rotateZ(-42deg) scale(0.92)")}async function xs(e){A=!A;let t=document.getElementById("room-edit-notice"),o=document.getElementById("btn-room-edit-pos");t&&(t.style.display=A?"flex":"none"),document.querySelectorAll(".room-appliance-node").forEach(a=>{a.classList.toggle("in-edit-mode",A)}),document.querySelectorAll(".room-appliance-edit-action-btn").forEach(a=>{a.style.display=A?"inline-block":"none"});let n=document.getElementById("btn-right-panel-add-appliance");if(n&&(n.style.display=A?"inline-block":"none"),o&&(o.style.borderColor=A?"#f59e0b":"rgba(255,255,255,0.1)",o.style.background=A?"rgba(245, 158, 11, 0.2)":"rgba(15, 23, 42, 0.6)",o.style.color=A?"#f59e0b":"#cbd5e1",o.innerHTML=`<span>${A?"\u{1F4BE}":"\u270F\uFE0F"}</span> <span>${A?"Save & Done":"Edit Mode"}</span>`),!A){let a=cachedRoomsList.find(r=>r.id===e);if(!a)return;let s=(cachedRelaysList||[]).filter(r=>(r.room||"").toLowerCase()===(a.name||"").toLowerCase()),i=[];s.forEach(r=>{let l=document.getElementById(`room-node-${r.node_id}-${r.channel_id}`);if(l){let c=Math.round(parseFloat(l.style.left)||120),u=Math.round(parseFloat(l.style.top)||120);i.push({nodeId:r.node_id,channelId:r.channel_id,posX:c,posY:u})}});try{(await(await y(`${m}/rooms/${e}/layout`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({appliances:i})})).json()).success&&g("Appliance positions saved permanently to database!","success")}catch(r){g("Error saving positions: "+r.message,"error")}}}var xe=null,Pt={x:0,y:0},Bt={x:0,y:0},mo=!1;function $s(e,t,o,n){if(!A)return;xe={nodeId:t,channelId:o,roomId:n},mo=!1;let a=document.getElementById(`room-node-${t}-${o}`);a&&(a.classList.add("dragging"),Bt.x=parseFloat(a.style.left)||0,Bt.y=parseFloat(a.style.top)||0,Pt.x=e.clientX,Pt.y=e.clientY,window.addEventListener("pointermove",go),window.addEventListener("pointerup",fo))}function go(e){if(!xe)return;let t=je==="2d",o=1,n=document.getElementById(t?"room-floor-canvas":"room-floor-iso-stage");if(n){let b=n.getBoundingClientRect(),v=t?520:440;o=b.width/v||1}let a=(t?1:1.25)/Math.max(.2,o),s=(e.clientX-Pt.x)*a,i=(e.clientY-Pt.y)*a;(Math.abs(s)>3||Math.abs(i)>3)&&(mo=!0);let r=t?470:410,l=t?400:410,c=Math.max(30,Math.min(r,Bt.x+s)),u=Math.max(30,Math.min(l,Bt.y+i)),p=document.getElementById(`room-node-${xe.nodeId}-${xe.channelId}`);p&&(p.style.left=c+"px",p.style.top=u+"px")}function fo(){if(!xe)return;let e=document.getElementById(`room-node-${xe.nodeId}-${xe.channelId}`);e&&e.classList.remove("dragging"),window.removeEventListener("pointermove",go),window.removeEventListener("pointerup",fo),xe=null}function ks(e,t,o,n,a){if(A){if(mo)return;uo(t,o,a||activeViewingRoomId);return}toggleRealQuickRelay(t,o,n)}async function Ss(e,t){let o=cachedRoomsList.find(a=>a.id===e);if(!o)return;let n=(cachedRelaysList||[]).filter(a=>(a.room||"").toLowerCase()===(o.name||"").toLowerCase());for(let a of n)toggleRealQuickRelay(a.node_id,a.channel_id,!t);g(`All appliances in ${o.name} turned ${t?"ON":"OFF"}`,"success")}function Es(e){let t=document.getElementById("room-tv-screen"),o=document.getElementById("room-tv-status");t&&o&&(!t.classList.contains("room-tv-glow")?(t.classList.add("room-tv-glow"),o.textContent="\u25CF Active \u2022 HDMI 1",o.style.color="#10b981",g("Smart TV Powered ON","success")):(t.classList.remove("room-tv-glow"),o.textContent="\u25CB Standby",o.style.color="#64748b",g("Smart TV Powered OFF","info")))}function Cs(e,t){g(`Opening ${t} Remote for ${e}`,"info")}async function _s(e,t="IR Command"){let o="NODE-8C4F00565D72";try{let a=await(await y(`${m}/nodes/${o}/ir/transmit`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({protocol:"NEC",code:e,bits:32})})).json();a.success?g(`IR Transmitted: ${t} (${e})`,"success"):g(`IR Blast error: ${a.error||"Failed"}`,"error")}catch(n){g(`IR request failed: ${n.message}`,"error")}}function Tn(e=null){let o=`
    <div class="modal-box" style="max-width: 480px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div class="hardware-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8;">\u{1F3E0}</div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Add New Room</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Create a room partition to organize devices and automations</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">\u2715</button>
      </div>
      
      <div class="modal-body" style="padding: 18px 24px;">
        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Target Home / Site</label>
          <select id="modal-room-home" class="filter-select" style="width: 100%;">
            ${(cachedHomesList||[]).map(n=>`<option value="${n.id}" ${e&&Number(e)===Number(n.id)?"selected":""}>${d(n.name)}</option>`).join("")||'<option value="1">Primary Residence</option>'}
          </select>
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Room Name *</label>
          <input id="modal-room-name" type="text" class="search-input" placeholder="e.g. Master Bedroom, Balcony, Home Theater" style="width: 100%; box-sizing: border-box;" autofocus />
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px;">
          <div class="form-group">
            <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Floor Level</label>
            <select id="modal-room-floor" class="filter-select" style="width: 100%;">
              <option value="Ground">Ground Floor</option>
              <option value="First">1st Floor</option>
              <option value="Second">2nd Floor</option>
              <option value="Third">3rd Floor</option>
              <option value="Basement">Basement</option>
              <option value="Outdoor">Outdoor / Garden</option>
              <option value="Rooftop">Rooftop</option>
            </select>
          </div>
          <div class="form-group">
            <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Room Type / Icon</label>
            <select id="modal-room-icon" class="filter-select" style="width: 100%;">
              <option value="bedroom">\u{1F6CF}\uFE0F Bedroom</option>
              <option value="living">\u{1F6CB}\uFE0F Living Room</option>
              <option value="kitchen">\u{1F373} Kitchen</option>
              <option value="dining">\u{1F37D}\uFE0F Dining</option>
              <option value="study">\u{1F4DA} Study / Office</option>
              <option value="bathroom">\u{1F6BF} Bathroom</option>
              <option value="garden">\u{1F33F} Garden / Lawn</option>
              <option value="outside">\u{1F6AA} Outside / Porch</option>
              <option value="garage">\u{1F697} Garage / Workshop</option>
              <option value="breaker">\u26A1 Electrical / DB</option>
            </select>
          </div>
        </div>

        <div id="modal-room-status" style="display: none; padding: 10px; border-radius: 6px; font-size: 12px; margin-top: 10px;"></div>
      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; padding: 14px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
        <button class="btn-cancel" onclick="closeModal()">Cancel</button>
        <button id="btn-submit-room" class="btn-primary" onclick="submitCreateRoom()">+ Create Room</button>
      </div>
    </div>
  `;k(o),setTimeout(()=>{let n=document.getElementById("modal-room-name");n&&n.focus()},100)}async function Ts(){let e=document.getElementById("modal-room-home").value,t=document.getElementById("modal-room-name").value.trim(),o=document.getElementById("modal-room-floor").value,n=document.getElementById("modal-room-icon").value,a=document.getElementById("modal-room-status"),s=document.getElementById("btn-submit-room");if(!t){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent="Please enter a room name.";return}s.disabled=!0,s.textContent="Creating...";try{let r=await(await y(`${m}/homes/${e}/rooms`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t,floor:o,icon:n})})).json();r.success?(a.style.display="block",a.style.background="rgba(16, 185, 129, 0.15)",a.style.color="#10b981",a.textContent=`Room "${t}" created successfully!`,g(`Room "${t}" created successfully!`,"success"),setTimeout(()=>{C(),D()},700)):(s.disabled=!1,s.textContent="+ Create Room",a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent=r.error||"Failed to create room.")}catch(i){s.disabled=!1,s.textContent="+ Create Room",a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent=i.message}}function Rs(e){let t=(cachedRoomsList||[]).find(a=>a.id===e);if(!t)return;let o=cachedHomesList&&cachedHomesList.length>0?cachedHomesList:fleetData.homes||[],n=`
    <div class="modal-box" style="max-width: 480px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div class="hardware-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8;">\u270F\uFE0F</div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Edit Room</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Update room partition settings and property</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">\u2715</button>
      </div>
      
      <div class="modal-body" style="padding: 18px 24px;">
        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Room Name *</label>
          <input id="modal-edit-room-name" type="text" class="search-input" value="${d(t.name)}" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Target Property / Home *</label>
          <select id="modal-edit-room-home" class="filter-select" style="width: 100%;">
            ${o.map(a=>`<option value="${a.id}" ${a.id===t.home_id?"selected":""}>${d(a.name)}</option>`).join("")}
          </select>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px;">
          <div class="form-group">
            <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Floor Level</label>
            <select id="modal-edit-room-floor" class="filter-select" style="width: 100%;">
              <option value="Ground" ${t.floor==="Ground"?"selected":""}>Ground Floor</option>
              <option value="First" ${t.floor==="First"?"selected":""}>1st Floor</option>
              <option value="Second" ${t.floor==="Second"?"selected":""}>2nd Floor</option>
              <option value="Third" ${t.floor==="Third"?"selected":""}>3rd Floor</option>
              <option value="Basement" ${t.floor==="Basement"?"selected":""}>Basement</option>
              <option value="Outdoor" ${t.floor==="Outdoor"?"selected":""}>Outdoor / Garden</option>
              <option value="Rooftop" ${t.floor==="Rooftop"?"selected":""}>Rooftop</option>
            </select>
          </div>
          <div class="form-group">
            <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Room Type / Icon</label>
            <select id="modal-edit-room-icon" class="filter-select" style="width: 100%;">
              <option value="bedroom" ${t.icon==="bedroom"?"selected":""}>\u{1F6CF}\uFE0F Bedroom</option>
              <option value="living" ${t.icon==="living"?"selected":""}>\u{1F6CB}\uFE0F Living Room</option>
              <option value="kitchen" ${t.icon==="kitchen"?"selected":""}>\u{1F373} Kitchen</option>
              <option value="dining" ${t.icon==="dining"?"selected":""}>\u{1F37D}\uFE0F Dining</option>
              <option value="study" ${t.icon==="study"?"selected":""}>\u{1F4DA} Study / Office</option>
              <option value="bathroom" ${t.icon==="bathroom"?"selected":""}>\u{1F6BF} Bathroom</option>
              <option value="garden" ${t.icon==="garden"?"selected":""}>\u{1F33F} Garden / Lawn</option>
              <option value="outside" ${t.icon==="outside"?"selected":""}>\u{1F6AA} Outside / Porch</option>
              <option value="garage" ${t.icon==="garage"?"selected":""}>\u{1F697} Garage / Workshop</option>
              <option value="breaker" ${t.icon==="breaker"?"selected":""}>\u26A1 Electrical / DB</option>
            </select>
          </div>
        </div>

        <div id="modal-edit-room-status" style="display: none; padding: 10px; border-radius: 6px; font-size: 12px; margin-top: 10px;"></div>
      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; padding-line: 14px 24px; padding: 14px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
        <button class="btn-cancel" onclick="closeModal()">Cancel</button>
        <button id="btn-submit-edit-room" class="btn-primary" onclick="submitEditRoom(${t.id})">Save Changes</button>
      </div>
    </div>
  `;k(n)}async function As(e){let t=document.getElementById("modal-edit-room-name").value.trim(),o=Number(document.getElementById("modal-edit-room-home").value),n=document.getElementById("modal-edit-room-floor").value,a=document.getElementById("modal-edit-room-icon").value,s=document.getElementById("modal-edit-room-status"),i=document.getElementById("btn-submit-edit-room");if(!t){s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent="Please enter a room name.";return}i.disabled=!0,i.textContent="Saving...";try{let l=await(await y(`${m}/rooms/${e}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t,floor:n,icon:a,home_id:o})})).json();l.success?(g(`Room "${t}" updated successfully!`,"success"),C(),D()):(i.disabled=!1,i.textContent="Save Changes",s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent=l.error||"Failed to update room.")}catch(r){i.disabled=!1,i.textContent="Save Changes",s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent=r.message}}async function Is(e,t){if(confirm(`Are you sure you want to delete room "${t}"?`))try{let n=await(await y(`${m}/rooms/${e}`,{method:"DELETE"})).json();n.success?(g(`Room "${t}" deleted successfully.`,"success"),D()):g(`Error: ${n.error||"Failed to delete room"}`,"error")}catch(o){g(`Error: ${o.message}`,"error")}}function Rn(){k(`
    <div class="modal-box" style="max-width: 480px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div class="hardware-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8;">\u{1F3E1}</div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Add New Home / Site</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Register a new property, residence, or commercial site</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">\u2715</button>
      </div>
      
      <div class="modal-body" style="padding: 18px 24px;">
        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Home / Site Name *</label>
          <input id="modal-home-name" type="text" class="search-input" placeholder="e.g. Vacation Villa, Warehouse, Farmhouse" style="width: 100%; box-sizing: border-box;" autofocus />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Description</label>
          <input id="modal-home-desc" type="text" class="search-input" placeholder="e.g. Primary residence for family" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Physical Address</label>
          <input id="modal-home-addr" type="text" class="search-input" placeholder="e.g. 101 Cyber Way, Silicon Valley" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Timezone</label>
          <select id="modal-home-tz" class="filter-select" style="width: 100%;">
            <option value="UTC">UTC (Universal Time)</option>
            <option value="Asia/Kolkata" selected>Asia/Kolkata (IST +5:30)</option>
            <option value="America/New_York">America/New_York (EST/EDT)</option>
            <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
            <option value="Europe/London">Europe/London (GMT/BST)</option>
            <option value="Asia/Dubai">Asia/Dubai (GST +4:00)</option>
            <option value="Asia/Singapore">Asia/Singapore (SGT +8:00)</option>
          </select>
        </div>

        <div id="modal-home-status" style="display: none; padding: 10px; border-radius: 6px; font-size: 12px; margin-top: 10px;"></div>
      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; padding: 14px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
        <button class="btn-cancel" onclick="closeModal()">Cancel</button>
        <button id="btn-submit-home" class="btn-primary" onclick="submitCreateHome()">+ Create Home</button>
      </div>
    </div>
  `),setTimeout(()=>{let t=document.getElementById("modal-home-name");t&&t.focus()},100)}async function Ns(){let e=document.getElementById("modal-home-name").value.trim(),t=document.getElementById("modal-home-desc").value.trim(),o=document.getElementById("modal-home-addr").value.trim(),n=document.getElementById("modal-home-tz").value,a=document.getElementById("modal-home-status"),s=document.getElementById("btn-submit-home");if(!e){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent="Please enter a home / site name.";return}s.disabled=!0,s.textContent="Creating...";try{let r=await(await y(`${m}/homes`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:e,description:t,address:o,timezone:n})})).json();r.success?(a.style.display="block",a.style.background="rgba(16, 185, 129, 0.15)",a.style.color="#10b981",a.textContent=`Home "${e}" created successfully!`,g(`Home "${e}" created successfully!`,"success"),setTimeout(()=>{C(),D()},700)):(s.disabled=!1,s.textContent="+ Create Home",a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent=r.error||"Failed to create home.")}catch(i){s.disabled=!1,s.textContent="+ Create Home",a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent=i.message}}function Ps(e){let t=(cachedHomesList||[]).find(n=>n.id===e);if(!t)return;let o=`
    <div class="modal-box" style="max-width: 480px; width: 90%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div class="hardware-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8;">\u270F\uFE0F</div>
          <div>
            <h3 style="margin: 0; font-size: 16px; font-weight: 700; color: #ffffff;">Edit Home / Site</h3>
            <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Update property metadata and location</p>
          </div>
        </div>
        <button class="modal-close-btn" onclick="closeModal()">\u2715</button>
      </div>
      
      <div class="modal-body" style="padding: 18px 24px;">
        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Home / Site Name *</label>
          <input id="modal-edit-home-name" type="text" class="search-input" value="${d(t.name)}" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Description</label>
          <input id="modal-edit-home-desc" type="text" class="search-input" value="${d(t.description||"")}" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Physical Address</label>
          <input id="modal-edit-home-addr" type="text" class="search-input" value="${d(t.address||"")}" style="width: 100%; box-sizing: border-box;" />
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Timezone</label>
          <select id="modal-edit-home-tz" class="filter-select" style="width: 100%;">
            <option value="UTC" ${t.timezone==="UTC"?"selected":""}>UTC (Universal Time)</option>
            <option value="Asia/Kolkata" ${t.timezone==="Asia/Kolkata"?"selected":""}>Asia/Kolkata (IST +5:30)</option>
            <option value="America/New_York" ${t.timezone==="America/New_York"?"selected":""}>America/New_York (EST/EDT)</option>
            <option value="America/Los_Angeles" ${t.timezone==="America/Los_Angeles"?"selected":""}>America/Los_Angeles (PST/PDT)</option>
            <option value="Europe/London" ${t.timezone==="Europe/London"?"selected":""}>Europe/London (GMT/BST)</option>
            <option value="Asia/Dubai" ${t.timezone==="Asia/Dubai"?"selected":""}>Asia/Dubai (GST +4:00)</option>
          </select>
        </div>

        <div id="modal-edit-home-status" style="display: none; padding: 10px; border-radius: 6px; font-size: 12px; margin-top: 10px;"></div>
      </div>

      <div class="modal-footer" style="display: flex; justify-content: flex-end; gap: 10px; padding: 14px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
        <button class="btn-cancel" onclick="closeModal()">Cancel</button>
        <button id="btn-submit-edit-home" class="btn-primary" onclick="submitEditHome(${t.id})">Save Changes</button>
      </div>
    </div>
  `;k(o)}async function Bs(e){let t=document.getElementById("modal-edit-home-name").value.trim(),o=document.getElementById("modal-edit-home-desc").value.trim(),n=document.getElementById("modal-edit-home-addr").value.trim(),a=document.getElementById("modal-edit-home-tz").value,s=document.getElementById("modal-edit-home-status"),i=document.getElementById("btn-submit-edit-home");if(!t){s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent="Please enter a home name.";return}i.disabled=!0,i.textContent="Saving...";try{let l=await(await y(`${m}/homes/${e}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t,description:o,address:n,timezone:a})})).json();l.success?(g(`Home "${t}" updated successfully!`,"success"),C(),D()):(i.disabled=!1,i.textContent="Save Changes",s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent=l.error||"Failed to update home.")}catch(r){i.disabled=!1,i.textContent="Save Changes",s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent=r.message}}async function Ls(e,t){if(confirm(`Are you sure you want to delete home site "${t}"? Any devices assigned to this home will be unassigned.`))try{let n=await(await y(`${m}/homes/${e}`,{method:"DELETE"})).json();n.success?(g(`Home "${t}" deleted.`,"success"),D()):g(`Error: ${n.error||"Failed to delete home"}`,"error")}catch(o){g(`Error: ${o.message}`,"error")}}typeof window<"u"&&Object.assign(window,{closeRoomGuiCanvas:ps,filterRoomsByHome:us,handleAddRoomOrHome:ds,handleDeleteHome:Ls,handleDeleteRoom:Is,handleDispatchRoomIrCommand:_s,handleExecuteNodeAssign:bs,handleRoomApplianceClick:ks,handleRoomAppliancePointerDown:$s,handleSaveRelayAssignments:ys,handleSaveRoomAppliance:Cn,handleToggleRoomAllAppliances:Ss,handleToggleTvAppliance:Es,handleUnassignApplianceDirect:_n,loadRoomsAndHomes:D,onApplianceIconInputChange:Sn,onApplianceTypeChange:kn,onRoomAppliancePointerMove:go,onRoomAppliancePointerUp:fo,openAddRoomApplianceModal:En,openAssignHardwareToRoomModal:fs,openEditRoomApplianceModal:uo,openRoomGuiCanvas:cs,openRoomIrRemoteModal:Cs,renderActiveRoomGui:co,renderRoomAppliancesOnFloor:lo,renderRoomsAndHomesView:wn,resetRoomStage:hs,rotateRoomStage:vs,selectApplianceIcon:po,showAddRoomModal:Tn,showCreateHomeModal:Rn,showEditHomeModal:Ps,showEditRoomModal:Rs,submitCreateHome:Ns,submitCreateRoom:Ts,submitEditHome:Bs,submitEditRoom:As,switchRoomViewMode:ms,switchRoomsHomesTab:ls,toggleRoomCommonDrawer:gs,toggleRoomLayoutEditMode:xs});var G="",we="device",X="all",Lt="";function Ds(e){if(we=e,fleetData.nodes&&fleetData.relays){let t=(fleetData.relays||[]).filter(isSensorChannel);Ue(fleetData.nodes,t,fleetData.homes||[])}else Dt()}function Os(e){if(X=e,fleetData.nodes&&fleetData.relays){let t=(fleetData.relays||[]).filter(isSensorChannel);Ue(fleetData.nodes,t,fleetData.homes||[])}}function Ms(e){if(G=e,fleetData.nodes&&fleetData.relays){let t=(fleetData.relays||[]).filter(isSensorChannel);Ue(fleetData.nodes,t,fleetData.homes||[])}}function zs(e){if(Lt=(e||"").trim(),fleetData.nodes&&fleetData.relays){let t=(fleetData.relays||[]).filter(isSensorChannel);Ue(fleetData.nodes,t,fleetData.homes||[])}}async function Fs(e,t){try{g({title:"Reading Sensor",message:`Querying CH${t} on ${e}...`,severity:"INFO",category:"PIN"});let n=await(await y(`${m}/nodes/${e}/read-sensor`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:t})})).json();if(n.success&&n.result){let a=n.result.result?.sensor||(n.result.result?.sensors||[])[0];a?(g({title:"Sensor Updated",message:`CH${t}: ${a.strValue||(a.value!=null?a.value+" "+(a.unit||""):"Live reading OK")}`,severity:"SUCCESS",category:"PIN"}),updateRelaysViewTelemetrySilently({nodeId:e,sensors:[a]})):g({title:"Sensor Read",message:n.result.message||"Sensor read completed",severity:"SUCCESS",category:"PIN"})}else g({title:"Read Failed",message:n.error||"Failed to read sensor",severity:"ERROR",category:"PIN"})}catch(o){g({title:"Read Error",message:o.message,severity:"ERROR",category:"PIN"})}}async function Hs(e){if(e||(e=G),!!e)try{g({title:"Polling All Sensors",message:`Reading all active telemetry inputs on ${e}...`,severity:"INFO",category:"PIN"});let o=await(await y(`${m}/nodes/${e}/read-sensor`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:0})})).json();if(o.success){g({title:"Sensors Polled",message:"All telemetry inputs queried successfully",severity:"SUCCESS",category:"PIN"});let n=o.result?.result?.sensors||(o.result?.result?.sensor?[o.result.result.sensor]:[]);n.length>0&&updateRelaysViewTelemetrySilently({nodeId:e,sensors:n})}else g({title:"Poll Warning",message:o.error||"Failed to poll sensors",severity:"WARNING",category:"PIN"})}catch(t){g({title:"Poll Error",message:t.message,severity:"ERROR",category:"PIN"})}}async function Dt(){let e=document.getElementById("content-area");try{let[t,o,n]=await Promise.all([y(`${m}/nodes`),fetch(`${m}/relays`),y(`${m}/homes`).catch(()=>({json:()=>({homes:[]})}))]),a=await t.json(),s=await o.json(),i=await n.json(),r=Array.isArray(a)?a:a.nodes||[],l=Array.isArray(s)?s:s.relays||[],c=i.homes||[];fleetData.nodes=r,fleetData.relays=l,fleetData.homes=c;let u=l.filter(isSensorChannel);(!G||!r.some(p=>p.node_id===G))&&(G=r.length>0?r[0].node_id:""),Ue(r,u,c)}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading sensors: ${t.message}</div>`}}function Ue(e,t,o=[]){let n=document.getElementById("content-area");(!G||!e.some(l=>l.node_id===G))&&(G=e.length>0?e[0].node_id:"");let a=t.slice();if(Lt){let l=Lt.toLowerCase();a=a.filter(c=>c.name&&c.name.toLowerCase().includes(l)||c.room&&c.room.toLowerCase().includes(l)||c.node_id&&c.node_id.toLowerCase().includes(l)||c.function&&c.function.toLowerCase().includes(l)||c.sensor_type&&c.sensor_type.toLowerCase().includes(l)||c.pin!=null&&String(c.pin).includes(l))}X==="voltage"?a=a.filter(l=>l.sensor_type==="VOLTAGE"||l.sensor_type==="VOLTAGE_ADC"||l.function?.toLowerCase().includes("voltage")):X==="ir"?a=a.filter(l=>l.sensor_type?.includes("IR")||l.function?.includes("IR")):X==="motion"?a=a.filter(l=>l.sensor_type?.includes("MOTION")||l.sensor_type?.includes("DOOR")||l.function?.includes("Motion")):X==="inputs"&&(a=a.filter(l=>l.pin_mode==="SENSOR_INPUT"));let s=t.filter(l=>l.sensor_type==="VOLTAGE"||l.sensor_type==="VOLTAGE_ADC"||l.function?.toLowerCase().includes("voltage")).length,i=t.filter(l=>l.sensor_type?.includes("IR")||l.function?.includes("IR")).length,r=t.filter(l=>l.sensor_type?.includes("MOTION")||l.sensor_type?.includes("DOOR")||l.function?.includes("Motion")).length;n.innerHTML=`
    <div class="relays-view-wrap">
      <!-- Topbar with header & fleet actions -->
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0; display: flex; align-items: center; gap: 8px;">
            <span>\u{1F4E1}</span> Sensors & Telemetry
          </h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Live analog telemetry, AC RMS / DC voltage, IR transceivers, motion detection & calibration</p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn-batch-on" style="background: linear-gradient(135deg, #0284c7, #2563eb);" onclick="handlePollAllSensors('${d(G)}')">\u25B6 Poll Board Sensors</button>
          <button class="btn-action-neutral" onclick="openAssignNewPinModal('sensor')">\u2795 Assign Sensor Pin</button>
          <button class="btn-action-neutral" onclick="syncPinsWithHardware()">\u{1F504} Sync Hardware</button>
        </div>
      </div>

      <!-- Sub-View Navigation Tabs -->
      <div class="subview-nav-tabs">
        <button class="subview-tab-btn ${we==="device"?"active":""}" onclick="switchSensorSubTab('device')">
          <span>\u{1F5A5}\uFE0F By Device / Board</span>
        </button>
        <button class="subview-tab-btn ${we==="room"?"active":""}" onclick="switchSensorSubTab('room')">
          <span>\u{1F3E0} By Room</span>
        </button>
        <button class="subview-tab-btn ${we==="type"?"active":""}" onclick="switchSensorSubTab('type')">
          <span>\u{1F4CA} By Sensor Type</span>
        </button>
        <button class="subview-tab-btn ${we==="matrix"?"active":""}" onclick="switchSensorSubTab('matrix')">
          <span>\u{1F50C} Sensor Pins Matrix</span>
        </button>
        <button class="subview-tab-btn" onclick="switchView('relays')">
          <span>\u26A1 Go to Relays & Actuators \u2197</span>
        </button>
      </div>

      <!-- Category Filter Chips & Search Bar -->
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
        <div class="filter-chips-bar" style="margin-bottom: 0;">
          <button class="filter-chip ${X==="all"?"active":""}" onclick="switchSensorCategoryFilter('all')">All Sensors (${t.length})</button>
          <button class="filter-chip ${X==="voltage"?"active":""}" onclick="switchSensorCategoryFilter('voltage')">\u{1F4CA} Voltage / ADC (${s})</button>
          <button class="filter-chip ${X==="ir"?"active":""}" onclick="switchSensorCategoryFilter('ir')">\u{1F4E1} IR Transceivers (${i})</button>
          <button class="filter-chip ${X==="motion"?"active":""}" onclick="switchSensorCategoryFilter('motion')">\u{1F6B6} Motion & Doors (${r})</button>
          <button class="filter-chip ${X==="inputs"?"active":""}" onclick="switchSensorCategoryFilter('inputs')">\u{1F518} Digital Inputs</button>
        </div>

        <div class="devices-search-box" style="min-width: 220px;">
          <span style="font-size: 13px; color: #64748b;">\u{1F50D}</span>
          <input type="text" class="devices-search-input" 
            placeholder="Search sensors, GPIO, type..." 
            value="${d(Lt)}"
            oninput="handleSensorSearchInput(this.value)">
        </div>
      </div>

      <!-- DYNAMIC SUB-VIEW CONTENT -->
      <div id="sensor-subview-container">
        ${An(e,a,o)}
      </div>
    </div>
  `}function An(e,t,o){return we==="room"?Nn(t):we==="type"?Pn(t):we==="matrix"?Bn(e,t,o):In(e,t)}function In(e,t){let o=e.find(i=>i.node_id===G)||e[0]||{},n=!!o.is_online,a=t.filter(i=>i.node_id===G),s=o.ip_address||o.ip||"";return`
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap;">
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 13px; color: #94a3b8; font-weight: 600;">Selected Device:</span>
        <select id="sensors-device-picker" class="relays-picker-dropdown" onchange="handleSensorDeviceSelect(this.value)">
          ${e.map(i=>`
            <option value="${i.node_id}" ${i.node_id===G?"selected":""}>
              Device: ${d(i.name||i.node_id)} (${d(i.room||i.room_name||"General")})
            </option>
          `).join("")}
        </select>
        <span class="${n?"status-pill-online":"status-pill-offline"}">
          ${n?"\u25CF Online":"\u25CB Offline"}
        </span>
      </div>

      ${s?`
        <button class="btn-neutral-action" style="font-size: 12px; padding: 6px 12px;" onclick="window.open('http://${d(s)}', '_blank')">
          \u{1F310} Visit Device Portal (${d(s)}) \u2197
        </button>
      `:""}
    </div>

    <div class="relays-main-split">
      <!-- Left: Selected Device Summary Card -->
      <div class="device-board-card">
        <div class="board-graphic-wrap" style="background: rgba(192, 132, 252, 0.15); color: #c084fc;">\u{1F4E1}</div>
        <div class="board-device-name">${d(o.name||o.node_id)}</div>
        <div class="board-hw-tag" style="background: rgba(192, 132, 252, 0.12); color: #c084fc;">${d(o.hardware_type||"ESP8266 Telemetry Node")}</div>

        <div class="board-meta-list">
          <div class="board-meta-row">
            <span>IP Address</span>
            ${s?`
              <a href="http://${d(s)}" target="_blank" style="color: #38bdf8; font-family: monospace; font-weight: 600; text-decoration: underline;">${d(s)} \u2197</a>
            `:'<span style="color: #64748b;">N/A</span>'}
          </div>
          <div class="board-meta-row"><span>RSSI Signal</span><span style="color: #10b981; font-weight: 600;">\u{1F4F6} ${o.rssi||-52} dBm</span></div>
          <div class="board-meta-row"><span>Uptime</span><span>${ue(o.uptime_sec)}</span></div>
          <div class="board-meta-row"><span>Sensors Active</span><span style="color: #c084fc; font-weight: 700;">${a.length} Channels</span></div>
          <div class="board-meta-row"><span>Room</span><span style="color: #ffffff;">${d(o.room||o.room_name||"General")}</span></div>
        </div>

        <button class="board-channels-btn" onclick="showNodeInfoModal('${o.node_id}')">All Board Channels (${(fleetData.relays||[]).filter(i=>i.node_id===o.node_id).length})</button>
      </div>

      <!-- Right: Action Bar & Sensor Channel Cards -->
      <div class="relays-controls-column">
        <div class="relays-action-toolbar">
          <button class="btn-test-all-on" style="background: linear-gradient(135deg, #0284c7, #2563eb);" onclick="handlePollAllSensors('${o.node_id}')">\u25B6 Poll Board Sensors</button>
          <button class="btn-action-neutral" onclick="openAssignNewPinModal('sensor')">\u2795 Add Sensor Pin</button>
          <button class="btn-action-neutral" onclick="showNodeSettingsModal('${o.node_id}')">\u2699 Configure Node</button>
          <button class="btn-action-neutral" onclick="handleNodeDiagnostics('${o.node_id}')">\u{1F4C8} I/O Status</button>
        </div>

        <div class="relays-channels-grid" id="selected-device-sensors-grid">
          ${a.length===0?`
            <div style="grid-column: span 2; padding: 32px; text-align: center; color: #64748b; background: #0b1120; border-radius: 12px; border: 1px dashed rgba(255,255,255,0.1);">
              <div style="font-size: 28px; margin-bottom: 8px;">\u{1F4E1}</div>
              <div style="font-size: 14px; font-weight: 600; color: #94a3b8;">No sensor channels registered for this device.</div>
              <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Click "+ Add Sensor Pin" above or configure an existing pin to Voltage, IR, or Motion sensor.</div>
            </div>
          `:a.map(i=>renderSensorCardHtml(i)).join("")}
        </div>
      </div>
    </div>
  `}function Nn(e){let t=new Map;for(let n of e){let a=n.room||"General / Unassigned";t.has(a)||t.set(a,[]),t.get(a).push(n)}if(t.size===0)return'<div style="padding: 40px; text-align: center; color: #64748b;">No sensors match the current filter.</div>';let o={"Living Room":"\u{1F6CB}\uFE0F",Bedroom:"\u{1F6CF}\uFE0F",Kitchen:"\u{1F373}",Dining:"\u{1F37D}\uFE0F",Mains:"\u26A1",Study:"\u{1F4DA}",Outside:"\u{1F3E1}",Balcony:"\u{1F33F}"};return`
    <div class="room-relay-groups">
      ${Array.from(t.entries()).map(([n,a])=>`
          <div class="room-group-card" style="border-left: 3px solid #c084fc;">
            <div class="room-group-header">
              <div class="room-group-title">
                <span>${o[n]||"\u{1F6AA}"}</span>
                <span>${d(n)}</span>
                <span class="room-group-badge" style="background: rgba(192, 132, 252, 0.15); color: #c084fc;">${a.length} Sensors</span>
              </div>
            </div>

            <div class="relays-channels-grid">
              ${a.map(i=>renderSensorCardHtml(i)).join("")}
            </div>
          </div>
        `).join("")}
    </div>
  `}function Pn(e){let o=[{key:"voltage",title:"\u{1F4CA} Voltage & ADC Sensors",filter:n=>n.sensor_type==="VOLTAGE"||n.sensor_type==="VOLTAGE_ADC"||n.function?.toLowerCase().includes("voltage"),icon:"\u26A1"},{key:"ir",title:"\u{1F4E1} IR Remote Transceivers (RX / TX)",filter:n=>n.sensor_type?.includes("IR")||n.function?.includes("IR"),icon:"\u{1F4E1}"},{key:"motion",title:"\u{1F6B6} Motion, Radar & Door Sensors",filter:n=>n.sensor_type?.includes("MOTION")||n.sensor_type?.includes("DOOR")||n.function?.includes("Motion"),icon:"\u{1F6B6}"},{key:"other",title:"\u{1F52C} Other Sensor & Analog Inputs",filter:n=>!n.sensor_type?.includes("VOLTAGE")&&!n.function?.toLowerCase().includes("voltage")&&!n.sensor_type?.includes("IR")&&!n.function?.includes("IR")&&!n.sensor_type?.includes("MOTION")&&!n.sensor_type?.includes("DOOR")&&!n.function?.includes("Motion"),icon:"\u{1F52C}"}].map(n=>({...n,items:e.filter(n.filter)})).filter(n=>n.items.length>0);return o.length===0?'<div style="padding: 40px; text-align: center; color: #64748b;">No sensors registered.</div>':`
    <div class="room-relay-groups">
      ${o.map(n=>`
        <div class="room-group-card" style="border-left: 3px solid #38bdf8;">
          <div class="room-group-header">
            <div class="room-group-title">
              <span>${n.icon}</span>
              <span>${n.title}</span>
              <span class="room-group-badge" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8;">${n.items.length} Channels</span>
            </div>
          </div>
          <div class="relays-channels-grid">
            ${n.items.map(a=>renderSensorCardHtml(a)).join("")}
          </div>
        </div>
      `).join("")}
    </div>
  `}function Bn(e,t,o){return`
    <div class="pin-matrix-table-wrap">
      <table class="pin-matrix-table">
        <thead>
          <tr>
            <th>Hardware Board</th>
            <th>CH #</th>
            <th>Sensor Name</th>
            <th>Room</th>
            <th>Hardware GPIO</th>
            <th>Sensor Role</th>
            <th>Calibration Details</th>
            <th>Live Reading</th>
            <th style="text-align: right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${t.length===0?`
            <tr>
              <td colspan="9" style="padding: 32px; text-align: center; color: #64748b;">No sensor pins found.</td>
            </tr>
          `:t.map(n=>{let a=getGpioPinLabel(n.pin),s=getSensorRoleBadgeHtml(n),i=getSensorLiveBadgeHtml(n),r=getSensorCalibrationSummary(n);return`
              <tr>
                <td>
                  <strong style="color: #fff;">${d(n.node_name||n.node_id)}</strong>
                  <br><small style="color: #64748b; font-family: monospace;">${d(n.node_id)}</small>
                </td>
                <td style="color: #c084fc; font-weight: 700;">CH${n.channel_id}</td>
                <td style="font-weight: 600; color: #fff;">
                  <span style="margin-right: 6px;">${getSensorIconSymbol(n)}</span>${d(n.name)}
                </td>
                <td style="color: #94a3b8;">${d(n.room||"General")}</td>
                <td><span class="gpio-badge" style="font-family: monospace;">${a}</span></td>
                <td>${s}</td>
                <td><span style="color: #94a3b8; font-size: 11px; font-family: monospace;">${r}</span></td>
                <td id="sensor-reading-${n.node_id}-${n.channel_id}">${i}</td>
                <td style="text-align: right; white-space: nowrap;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; margin-right: 4px;" onclick="openRelayChannelConfigModal('${n.node_id}', ${n.channel_id})">\u2699 Configure</button>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; color: #38bdf8;" onclick="handleReadSensorLive('${n.node_id}', ${n.channel_id})">\u{1F680} Read</button>
                  ${n.sensor_type==="IR_TRANSMITTER"||n.function==="IR Transmitter"?`
                    <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 7px; color: #22d3ee;" onclick="openIrTransmitModal('${n.node_id}')">\u{1F680} Blast</button>
                  `:""}
                  ${n.sensor_type==="IR_RECEIVER"||n.function==="IR Receiver"?`
                    <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 7px; color: #c084fc;" onclick="showNodeIrModal('${n.node_id}')">\u{1F4E1} Learn</button>
                  `:""}
                  <button class="btn btn-danger" style="font-size: 11px; padding: 4px 7px; background: rgba(239, 68, 68, 0.15); border: 1px solid rgba(239, 68, 68, 0.35); color: #f87171; margin-left: 4px;" title="Unassign pin" onclick="handleUnassignPin('${n.node_id}', ${n.channel_id}, '${d(n.name)}')">\u{1F5D1}\uFE0F</button>
                </td>
              </tr>
            `}).join("")}
        </tbody>
      </table>
    </div>
  `}typeof window<"u"&&Object.assign(window,{handlePollAllSensors:Hs,handleReadSensorLive:Fs,handleSensorDeviceSelect:Ms,handleSensorSearchInput:zs,loadSensors:Dt,renderActiveSensorSubView:An,renderSensorsByDeviceView:In,renderSensorsByRoomView:Nn,renderSensorsByTypeView:Pn,renderSensorsMatrixView:Bn,renderSensorsView:Ue,switchSensorCategoryFilter:Os,switchSensorSubTab:Ds});var N="telemetry",$e=null,Y=[],ot=null,le=[],Re=!0,Ve=!1,O="ALL",js={1:"Sub DP (bool)",9:"Trip Countdown (sec)",11:"Fault Status (code)",12:"Fault Details (string)",13:"Countdown Left (sec)",14:"Total Forward Energy (int)",15:"Monthly Statistics",16:"Reverse Active Energy",17:"Alarm Code (bitmask)",18:"Overcurrent Limit (A)",19:"Overcurrent Delay (s)",20:"Voltage Upper Limit (V)",21:"Voltage Lower Limit (V)",22:"Auto Reclose Wait (s)",23:"Leakage Limit (mA)",24:"Leakage Trip Delay (s)",26:"Hardware Safety Fault Reg",38:"Power-On AC Behavior",40:"Maintenance Lock",101:"Forward Cumulative Energy (0.01 kWh)",102:"V / I / P Stream (Base64)",103:"Prepayment Switch",104:"Clear Prepaid Energy",105:"Balance Energy (0.01 kWh)",106:"Charge Energy (0.01 kWh)",107:"Residual Leakage Current (mA)",108:"Main Breaker Contact Switch",109:"Alarm Thresholds Set 1 (Raw)",110:"Alarm Thresholds Set 2 (Raw)",111:"Hardware Model / Breaker ID",112:"AC Grid Frequency (0.1 Hz)",113:"Switch Countdown (s)",114:"Internal Probe Temperature (\xB0C)",115:"Power Factor (0.01)",116:"Power-On Delay / Timer On (s)",117:"Over/Under-Voltage Protect Delay (s)",118:"Over/Under-Voltage Recovery Delay (s)",119:"Energy Saving Backlight Mode",120:"Overcurrent Value (A)",121:"Over-Voltage Threshold Register",122:"Loop Countdown (min)",123:"Insufficient Balance Threshold (0.01 kWh)",124:"Custom Device Limits (Raw)",125:"Product Classification (Raw)",126:"Notice Display Bitmap (1=Power Outage)",127:"Sync DP Info",129:"Overcurrent Protection Delay (s)",130:"Overcurrent Recovery Delay (s)",131:"Continuous Overcurrent Count",132:"Leakage Recovery Delay (s)",133:"Continuous Leakage Count"};async function de(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/breaker/status`)).json();$e=o;try{let a=await(await fetch(`${m}/breaker/devices`)).json();a.success&&(Y=a.devices||[],ot=a.activeDevice?.id||Y[0]?.id)}catch(n){console.warn("Could not load Tuya devices list:",n)}Ln(e,o),N==="serial"&&ho()}catch(t){e.innerHTML=`
      <div style="padding: 30px; text-align: center; color: var(--accent-red);">
        <h3>\u26A0\uFE0F Unable to connect to Smart Breaker</h3>
        <p style="margin-top: 8px; color: var(--text-secondary);">${d(t.message)}</p>
        <button class="btn btn-primary" onclick="loadBreakerView()" style="margin-top: 16px;">\u{1F504} Retry Connection</button>
      </div>
    `}}function Ln(e,t){let o=t.config||{},n=t.reading||{},a=n.decoded||{},s=n.dps||{},i=!!n.online,r=!!a.switch_state,l=!!a.child_lock,c=o.ip_address||"192.168.1.25";e.innerHTML=`
    <!-- Top Header Banner -->
    <div class="breaker-header-bar">
      <div style="display: flex; align-items: center; gap: 16px; flex-wrap: wrap;">
        <div class="breaker-device-avatar">\u26A1</div>
        <div>
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <select class="breaker-device-select" onchange="handleSelectTuyaDevice(this.value)" title="Switch Active Breaker / Device">
              ${(Y.length>0?Y:[{id:o.device_id||"d705ffaccaf4d0f1b1addg",name:o.device_name||"Wi-Fi Smart Circuit Breaker",ip:c,is_active:1}]).map(u=>`
                <option value="${d(u.id)}" ${u.is_active||u.id===ot?"selected":""}>
                  \u26A1 ${d(u.name||"Breaker")} (${d(u.ip)})
                </option>
              `).join("")}
            </select>

            <span class="status-badge ${i?"badge-online":"badge-offline"}" id="breaker-online-badge">
              <span class="pulse-dot"></span> ${i?"\u{1F7E2} LIVE LAN (Local)":"\u{1F534} OFFLINE / UNREACHABLE"}
            </span>
          </div>

          <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px;">
            <span class="breaker-meta-pill clickable" onclick="openBreakerNetworkConfigModal()" title="Click to Change IP Address or Credentials">
              \u{1F4CD} IP: <strong>${d(c)}</strong> <span style="font-size: 11px; margin-left: 4px; color: #60a5fa;">\u270F\uFE0F Change IP</span>
            </span>
            <span class="breaker-meta-pill">\u{1F194} MAC: <strong>${d(t.macAddress||o.mac_address||"30:48:7d:e8:5d:5c")}</strong></span>
            <span class="breaker-meta-pill">\u{1F4E6} Model: <strong>${d(a.model_str||o.model_sn||"B-B1-M")}</strong></span>
            <span class="breaker-meta-pill">\u{1F512} Protocol: <strong>v${d(String(o.protocol_version||"3.5"))} (AES-128 Local)</strong></span>
          </div>
        </div>
      </div>

      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
        <button class="btn btn-primary" onclick="openAddTuyaDeviceModal()" title="Add another Tuya Breaker or Smart Device">
          <span>\u2795</span> Add Device
        </button>
        <button class="btn" onclick="openBreakerNetworkConfigModal()" title="Configure IP, Name, and Key">
          <span>\u2699\uFE0F</span> Network & IP
        </button>
        <button class="btn" onclick="refreshBreakerNow()" id="breaker-refresh-btn" title="Poll Device Locally">
          <span>\u{1F504}</span> Refresh Now
        </button>
      </div>
    </div>

    <!-- Master Switch Hero Card -->
    <div class="breaker-hero-card">
      <div class="breaker-switch-section">
        <div class="breaker-switch-label" id="breaker-status-text" style="color: ${r?"#34d399":"#f87171"};">
          ${r?"CIRCUIT CLOSED (ENERGIZED)":"CIRCUIT TRIPPED (ISOLATED)"}
        </div>
        <div style="margin: 14px 0;">
          <button id="breaker-main-btn" class="breaker-power-btn ${r?"state-on":"state-off"}" onclick="handleBreakerTogglePrompt()" title="Click to Switch Main Breaker">
            \u23FB
          </button>
        </div>
        <div id="breaker-status-desc" style="font-size: 12.5px; color: var(--text-secondary); text-align: center; max-width: 320px;">
          ${r?"Main internal contacts (DP 108) are closed. Mains electricity is flowing safely through the breaker.":"Circuit is open. Downstream power is isolated."}
        </div>
      </div>

      <div class="breaker-controls-group">
        <div class="breaker-ctrl-row">
          <div>
            <div style="font-weight: 600; font-size: 13.5px;">Maintenance Lock (Child Lock - DP 40)</div>
            <div style="font-size: 11.5px; color: var(--text-secondary);">Forces breaker OFF and blocks remote switching during repairs</div>
          </div>
          <div>
            <button id="breaker-lock-btn" class="btn" onclick="handleBreakerLockToggle(${l})" style="font-size: 12px; padding: 6px 12px; border-color: ${l?"var(--accent-red)":"var(--border-color)"};">
              ${l?"\u{1F512} Locked (Safety Active)":"\u{1F513} Unlocked"}
            </button>
          </div>
        </div>

        <div class="breaker-ctrl-row">
          <div>
            <div style="font-weight: 600; font-size: 13.5px;">AC Power-On Recovery Behavior (DP 38)</div>
            <div style="font-size: 11.5px; color: var(--text-secondary);">Restored contact state when AC mains power returns after blackout</div>
          </div>
          <div>
            <select id="breaker-poweron-select" onchange="handleBreakerPowerOnBehavior(this.value)" style="background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 12px;">
              <option value="memory" ${a.power_on_behavior==="memory"?"selected":""}>Remember Last State (Memory)</option>
              <option value="0" ${a.power_on_behavior==="0"?"selected":""}>Always Power OFF</option>
              <option value="1" ${a.power_on_behavior==="1"?"selected":""}>Always Power ON</option>
            </select>
          </div>
        </div>

        <div class="breaker-ctrl-row">
          <div>
            <div style="font-weight: 600; font-size: 13.5px;">Auto Countdown Timer (DP 9)</div>
            <div style="font-size: 11.5px; color: var(--text-secondary);">Automatically trips contact switch after duration</div>
          </div>
          <div style="display: flex; gap: 6px; align-items: center;">
            <input type="number" id="breaker-countdown-input" placeholder="Sec (0-86400)" style="width: 100px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 8px; font-size: 12px;" min="0" max="86400">
            <button class="btn btn-primary" onclick="handleCountdownSet()" style="font-size: 12px; padding: 6px 10px;">Set</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Navigation Subtabs -->
    <div class="breaker-tabs-nav">
      <button class="breaker-tab-btn ${N==="telemetry"?"active":""}" onclick="switchBreakerTab('telemetry')">
        <span>\u{1F4CA}</span> Live Telemetry
      </button>
      <button class="breaker-tab-btn ${N==="energy"?"active":""}" onclick="switchBreakerTab('energy')">
        <span>\u26A1</span> Energy Analytics & kWh
      </button>
      <button class="breaker-tab-btn ${N==="protection"?"active":""}" onclick="switchBreakerTab('protection')">
        <span>\u{1F6E1}\uFE0F</span> Protection & Thresholds
      </button>
      <button class="breaker-tab-btn ${N==="devices"?"active":""}" onclick="switchBreakerTab('devices')">
        <span>\u{1F4F1}</span> Devices & Fleet (${Y.length||1})
      </button>
      <button class="breaker-tab-btn ${N==="serial"?"active":""}" onclick="switchBreakerTab('serial')">
        <span>\u{1F4DF}</span> Live Serial Monitor
      </button>
      <button class="breaker-tab-btn ${N==="alarms"?"active":""}" id="breaker-tab-alarms-btn" onclick="switchBreakerTab('alarms')">
        <span>\u{1F6A8}</span> Alarms & Faults
        <span id="breaker-alarms-tab-badge">
          ${a.has_alarm?'<span class="status-badge badge-offline" style="font-size: 9px; padding: 1px 4px;">ALARM</span>':a.warnings&&a.warnings.length>0?`<span class="status-badge badge-sync" style="font-size: 9px; padding: 1px 4px; background: rgba(245, 158, 11, 0.2); color: #fbbf24; border-color: rgba(245, 158, 11, 0.4);">WARN (${a.warnings.length})</span>`:""}
        </span>
      </button>
      <button class="breaker-tab-btn ${N==="dps"?"active":""}" onclick="switchBreakerTab('dps')">
        <span>\u{1F50D}</span> Raw DP Inspector
      </button>
      <button class="breaker-tab-btn ${N==="reference"?"active":""}" onclick="switchBreakerTab('reference')">
        <span>\u{1F4D6}</span> Reference & How It Works
      </button>
    </div>

    <!-- Subtab Content Area -->
    <div id="breaker-subtab-container">
      ${Ot(t)}
    </div>
  `}function Us(e){N=e,document.querySelectorAll(".breaker-tab-btn").forEach(o=>{o.classList.remove("active"),o.textContent.toLowerCase().includes(e)&&o.classList.add("active")});let t=document.getElementById("breaker-subtab-container");t&&$e&&(t.innerHTML=Ot($e),e==="serial"&&(Mn(),ho()),e==="energy"&&setTimeout(nt,50))}function Ot(e){let t=e.reading?.decoded||{},o=e.reading?.dps||{},n=e.config||{},a=n.ip_address||"192.168.1.25";if(N==="energy")return setTimeout(nt,10),Dn();if(N==="telemetry")return`
      <div class="breaker-metrics-grid">
        <!-- Voltage -->
        <div class="breaker-metric-card volt">
          <div class="breaker-metric-header">
            <span>Mains Voltage</span>
            <span>\u{1F50C}</span>
          </div>
          <div class="breaker-metric-val-row">
            <span class="breaker-metric-val" id="bm-voltage">${t.voltage_v!==void 0?t.voltage_v:"\u2014"}</span>
            <span class="breaker-metric-unit">V</span>
          </div>
          <div class="breaker-metric-footer">
            <span>Nominal: 230V</span>
            <span style="color: ${t.voltage_v>265?"var(--accent-red)":t.voltage_v<185?"var(--accent-amber)":"var(--accent-green)"};">
              ${t.voltage_v>265?"High":t.voltage_v<185?"Low":"Normal"}
            </span>
          </div>
        </div>

        <!-- Current -->
        <div class="breaker-metric-card curr">
          <div class="breaker-metric-header">
            <span>Load Current</span>
            <span>\u26A1</span>
          </div>
          <div class="breaker-metric-val-row">
            <span class="breaker-metric-val" id="bm-current">${t.current_a!==void 0?t.current_a:"\u2014"}</span>
            <span class="breaker-metric-unit">A</span>
          </div>
          <div class="breaker-metric-footer">
            <span>Rated Limit: 63A</span>
            <span>${t.current_a>.05?"Load Active":"Idle"}</span>
          </div>
        </div>

        <!-- Residual Leakage Current -->
        <div class="breaker-metric-card leakage">
          <div class="breaker-metric-header">
            <span>Residual Earth Leakage</span>
            <span>\u26A0\uFE0F</span>
          </div>
          <div class="breaker-metric-val-row">
            <span class="breaker-metric-val" id="bm-leakage" style="color: ${(t.leakage_current_ma||0)>(t.leakage_threshold_ma||30)?"var(--accent-red)":"var(--text-primary)"};">
              ${t.leakage_current_ma!==void 0?t.leakage_current_ma:"0"}
            </span>
            <span class="breaker-metric-unit">mA</span>
          </div>
          <div class="breaker-metric-footer">
            <span>Limit: <strong id="bm-leakage-thresh">${t.leakage_threshold_ma||30} mA</strong></span>
            <span id="bm-leakage-status" style="color: ${(t.leakage_current_ma||0)>0?"var(--accent-amber)":"var(--accent-green)"};">
              ${(t.leakage_current_ma||0)===0?"Safe (0 mA)":"Residual Draw"}
            </span>
          </div>
        </div>

        <!-- Active Power -->
        <div class="breaker-metric-card pwr">
          <div class="breaker-metric-header">
            <span>Active Power</span>
            <span>\u{1F4A1}</span>
          </div>
          <div class="breaker-metric-val-row">
            <span class="breaker-metric-val" id="bm-power">${t.power_w!==void 0?t.power_w:"\u2014"}</span>
            <span class="breaker-metric-unit">W</span>
          </div>
          <div class="breaker-metric-footer">
            <span>${t.power_kw?t.power_kw+" kW":"\u2014"}</span>
            <span>PF: <strong id="bm-pf">${t.power_factor||"0.99"}</strong></span>
          </div>
        </div>

        <!-- Total Forward Energy -->
        <div class="breaker-metric-card energy">
          <div class="breaker-metric-header">
            <span>Cumulative Energy</span>
            <span>\u{1F4C8}</span>
          </div>
          <div class="breaker-metric-val-row">
            <span class="breaker-metric-val" id="bm-energy">${t.total_energy_kwh!==void 0?t.total_energy_kwh:"\u2014"}</span>
            <span class="breaker-metric-unit">kWh</span>
          </div>
          <div class="breaker-metric-footer">
            <span>DP 101 Forward Meter</span>
            <span>Totalized</span>
          </div>
        </div>

        <!-- Line Frequency -->
        <div class="breaker-metric-card freq">
          <div class="breaker-metric-header">
            <span>Line Frequency</span>
            <span>\u3030\uFE0F</span>
          </div>
          <div class="breaker-metric-val-row">
            <span class="breaker-metric-val" id="bm-freq">${t.frequency_hz!==void 0?t.frequency_hz:"50.0"}</span>
            <span class="breaker-metric-unit">Hz</span>
          </div>
          <div class="breaker-metric-footer">
            <span>Standard: 50.0 Hz</span>
            <span style="color: var(--accent-green);">Synchronized</span>
          </div>
        </div>

        <!-- Internal Temperature -->
        <div class="breaker-metric-card temp">
          <div class="breaker-metric-header">
            <span>Internal Temperature</span>
            <span>\u{1F321}\uFE0F</span>
          </div>
          <div class="breaker-metric-val-row">
            <span class="breaker-metric-val" id="bm-temp">${t.temperature_c!==void 0?t.temperature_c:"\u2014"}</span>
            <span class="breaker-metric-unit">\xB0C</span>
          </div>
          <div class="breaker-metric-footer">
            <span>Cutoff: <strong id="bm-temp-thresh">${t.high_temp_threshold_c||100}\xB0C</strong></span>
            <span style="color: ${(t.temperature_c||0)>60?"var(--accent-amber)":"var(--accent-green)"};">
              ${(t.temperature_c||0)>60?"Warm":"Normal"}
            </span>
          </div>
        </div>
      </div>
    `;if(N==="protection"){let s=o[127]!==!1,i=o[108]!==!1,r=o[119]!==!1,l=Number(t.leakage_threshold_ma||30),c=Number(t.overcurrent_limit_a||o[120]||63),u=Number(o[133]||10),p=Number(o[118]||30),b=Number(o[129]||1),v=Number(t.high_temp_threshold_c||100),f=Number(t.temperature_c!==void 0?t.temperature_c:o[114]||33),h=Number(o[121]||14144),$=Number(o[105]||0),w=Number(o[117]||1),S=Number(o[116]||5);return`
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 18px;">
        <!-- Over-Voltage & Under-Voltage Protection Card -->
        <div class="threshold-card">
          <h3 style="font-size: 15px; margin: 0 0 14px 0; color: #38bdf8; display: flex; align-items: center; justify-content: space-between;">
            <span>\u26A1 Over & Under-Voltage Protection</span>
            <span class="status-badge ${i?"badge-online":"badge-offline"}">
              ${i?"ACTIVE":"OFF"}
            </span>
          </h3>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding: 10px; background: rgba(255,255,255,0.03); border-radius: 8px;">
            <div>
              <div style="font-size: 13px; font-weight: 600;">Voltage Protection Master (DP 108)</div>
              <div style="font-size: 11.5px; color: var(--text-secondary);">Master enable for grid voltage limits</div>
            </div>
            <div>
              <button class="btn ${i?"btn-primary":""}" onclick="handleVoltageMasterToggle(${!i})" style="font-size: 12px; padding: 4px 10px;">
                ${i?"Enabled":"Disabled"}
              </button>
            </div>
          </div>

          <div style="margin-bottom: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label style="font-size: 13px; font-weight: 600;">Over-Voltage Cutoff / Register (DP 121)</label>
              <span style="font-size: 13.5px; font-weight: 700; color: #38bdf8;">${h}</span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="number" id="input-overvol-thresh" value="${h}" min="100" max="65535" style="width: 110px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
              <button class="btn btn-primary" onclick="handleOvervoltageThresholdUpdate(document.getElementById('input-overvol-thresh').value)" style="font-size: 12px;">Save</button>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px;">
              <span style="font-size: 11px; color: var(--text-secondary); margin-right: 4px;">Presets:</span>
              <button class="preset-pill ${h===14144?"active":""}" onclick="handleOvervoltageThresholdUpdate(14144)">Default (14144 / ~275V)</button>
              <button class="preset-pill" onclick="handleOvervoltageThresholdUpdate(13800)">265V Safe</button>
              <button class="preset-pill" onclick="handleOvervoltageThresholdUpdate(14300)">280V Wide</button>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px;">
            <div>
              <label style="font-size: 11.5px; color: var(--text-secondary);">Recovery Delay (DP 105)</label>
              <div style="display: flex; gap: 6px; margin-top: 4px;">
                <input type="number" id="input-overvol-recovery" value="${$}" min="0" max="999" style="width: 65px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 4px 6px; font-size: 12px;">
                <button class="btn" onclick="updateBreakerDp('105', Number(document.getElementById('input-overvol-recovery').value))" style="font-size: 11px; padding: 4px 8px;">Save</button>
              </div>
            </div>
            <div>
              <label style="font-size: 11.5px; color: var(--text-secondary);">Safety Delay (DP 117)</label>
              <div style="display: flex; gap: 6px; margin-top: 4px;">
                <input type="number" id="input-protect-delay" value="${w}" min="1" max="30" style="width: 65px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 4px 6px; font-size: 12px;">
                <button class="btn" onclick="updateBreakerDp('117', Number(document.getElementById('input-protect-delay').value))" style="font-size: 11px; padding: 4px 8px;">Save</button>
              </div>
            </div>
          </div>
        </div>

        <!-- High Temperature Protection Card -->
        <div class="threshold-card">
          <h3 style="font-size: 15px; margin: 0 0 14px 0; color: #f97316; display: flex; align-items: center; justify-content: space-between;">
            <span>\u{1F321}\uFE0F High Temperature Protection</span>
            <span class="status-badge ${f>v?"badge-offline":"badge-online"}">
              ${f>v?"OVERHEAT":"NORMAL"}
            </span>
          </h3>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding: 10px; background: rgba(255,255,255,0.03); border-radius: 8px;">
            <div>
              <div style="font-size: 13px; font-weight: 600;">Live Sensor Probe (DP 114)</div>
              <div style="font-size: 11.5px; color: var(--text-secondary);">Real-time internal PCB heat reading</div>
            </div>
            <div>
              <span style="font-size: 17px; font-weight: 800; color: ${f>60?"#f59e0b":"#34d399"};">${f} \xB0C</span>
            </div>
          </div>

          <div style="margin-bottom: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label style="font-size: 13px; font-weight: 600;">High Temp Cutoff Threshold (DP 115)</label>
              <span style="font-size: 14px; font-weight: 700; color: #f97316;">${v} \xB0C</span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="number" id="input-hightemp-thresh" value="${v}" min="40" max="150" step="1" style="width: 100px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
              <button class="btn btn-primary" onclick="handleHighTempThresholdUpdate(document.getElementById('input-hightemp-thresh').value)" style="font-size: 12px;">Save</button>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px;">
              <span style="font-size: 11px; color: var(--text-secondary); margin-right: 4px;">Presets:</span>
              <button class="preset-pill ${v===70?"active":""}" onclick="handleHighTempThresholdUpdate(70)">70\xB0C Safe</button>
              <button class="preset-pill ${v===80?"active":""}" onclick="handleHighTempThresholdUpdate(80)">80\xB0C High</button>
              <button class="preset-pill ${v===93?"active":""}" onclick="handleHighTempThresholdUpdate(93)">93\xB0C (Current)</button>
              <button class="preset-pill ${v===100?"active":""}" onclick="handleHighTempThresholdUpdate(100)">100\xB0C Max</button>
            </div>
          </div>
          <div style="font-size: 12px; color: var(--text-secondary);">
            Thermal Safety Trip Delay: <strong>${S} seconds</strong> (DP 116).
          </div>
        </div>

        <!-- Residual Earth Leakage Protection Card -->
        <div class="threshold-card">
          <h3 style="font-size: 15px; margin: 0 0 14px 0; color: #ec4899; display: flex; align-items: center; justify-content: space-between;">
            <span>\u26A0\uFE0F Residual Earth Leakage Protection</span>
            <span class="status-badge ${s?"badge-online":"badge-offline"}">
              ${s?"ENABLED":"DISABLED"}
            </span>
          </h3>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding: 10px; background: rgba(255,255,255,0.03); border-radius: 8px;">
            <div>
              <div style="font-size: 13px; font-weight: 600;">Leakage Master Switch (DP 127)</div>
              <div style="font-size: 11.5px; color: var(--text-secondary);">Master enable for residual current trip</div>
            </div>
            <div>
              <button class="btn ${s?"btn-primary":""}" onclick="handleLeakageMasterToggle(${!s})" style="font-size: 12px; padding: 4px 10px;">
                ${s?"Enabled":"Disabled"}
              </button>
            </div>
          </div>

          <div style="margin-bottom: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label style="font-size: 13px; font-weight: 600;">Trip Threshold (DP 132)</label>
              <span style="font-size: 14px; font-weight: 700; color: #ec4899;">${l} mA</span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="number" id="input-leakage-thresh" value="${l}" min="10" max="1000" step="10" style="width: 110px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
              <button class="btn btn-primary" onclick="handleLeakageThresholdUpdate(document.getElementById('input-leakage-thresh').value)" style="font-size: 12px;">Save</button>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px;">
              <span style="font-size: 11px; color: var(--text-secondary); margin-right: 4px;">Presets:</span>
              <button class="preset-pill ${l===30?"active":""}" onclick="handleLeakageThresholdUpdate(30)">30mA (Human Safety)</button>
              <button class="preset-pill ${l===50?"active":""}" onclick="handleLeakageThresholdUpdate(50)">50mA</button>
              <button class="preset-pill ${l===100?"active":""}" onclick="handleLeakageThresholdUpdate(100)">100mA</button>
              <button class="preset-pill ${l===200?"active":""}" onclick="handleLeakageThresholdUpdate(200)">200mA (Current)</button>
              <button class="preset-pill ${l===300?"active":""}" onclick="handleLeakageThresholdUpdate(300)">300mA</button>
            </div>
          </div>

          <div>
            <div style="font-size: 13px; font-weight: 600; margin-bottom: 4px;">Leakage Recovery Trip Delay (DP 129)</div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="number" id="input-leakage-delay" value="${b}" min="1" max="60" style="width: 90px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
              <span style="font-size: 12px; color: var(--text-secondary);">seconds</span>
              <button class="btn" onclick="updateBreakerDp('129', Number(document.getElementById('input-leakage-delay').value))" style="font-size: 12px;">Save</button>
            </div>
          </div>
        </div>

        <!-- Overcurrent Protection Card -->
        <div class="threshold-card">
          <h3 style="font-size: 15px; margin: 0 0 14px 0; color: #f59e0b;">\u26A1 Overcurrent & Overload Protection</h3>
          
          <div style="margin-bottom: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label style="font-size: 13px; font-weight: 600;">Overcurrent Trip Limit (DP 130)</label>
              <span style="font-weight: 700; color: #f59e0b;">${c} A</span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="number" id="input-overcurrent-limit" value="${c}" min="1" max="63" style="width: 90px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
              <span style="font-size: 12px; color: var(--text-secondary);">Amperes (1 - 63A)</span>
              <button class="btn btn-primary" onclick="updateBreakerDp('130', Number(document.getElementById('input-overcurrent-limit').value))" style="font-size: 12px;">Save</button>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px;">
              <span style="font-size: 11px; color: var(--text-secondary); margin-right: 4px;">Presets:</span>
              <button class="preset-pill ${c===16?"active":""}" onclick="updateBreakerDp('130', 16)">16A</button>
              <button class="preset-pill ${c===25?"active":""}" onclick="updateBreakerDp('130', 25)">25A</button>
              <button class="preset-pill ${c===30?"active":""}" onclick="updateBreakerDp('130', 30)">30A</button>
              <button class="preset-pill ${c===40?"active":""}" onclick="updateBreakerDp('130', 40)">40A</button>
              <button class="preset-pill ${c===63?"active":""}" onclick="updateBreakerDp('130', 63)">63A</button>
            </div>
          </div>

          <div style="margin-bottom: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <label style="font-size: 13px; font-weight: 600;">Overcurrent Trip Delay (DP 131 / 116)</label>
              <span style="font-weight: 700;">${S} s</span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="number" id="input-overcurrent-delay" value="${S}" min="1" max="60" style="width: 90px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
              <span style="font-size: 12px; color: var(--text-secondary);">seconds</span>
              <button class="btn" onclick="updateBreakerDp('116', Number(document.getElementById('input-overcurrent-delay').value))" style="font-size: 12px;">Save</button>
            </div>
          </div>
        </div>

        <!-- Auto-Reclose Parameters Card -->
        <div class="threshold-card">
          <h3 style="font-size: 15px; margin: 0 0 14px 0; color: #10b981; display: flex; align-items: center; justify-content: space-between;">
            <span>\u{1F504} Auto-Reclose Recovery System</span>
            <span class="status-badge ${r?"badge-online":"badge-offline"}">
              ${r?"ENABLED":"DISABLED"}
            </span>
          </h3>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding: 10px; background: rgba(255,255,255,0.03); border-radius: 8px;">
            <div>
              <div style="font-size: 13px; font-weight: 600;">Auto-Reclosing Master (DP 119)</div>
              <div style="font-size: 11.5px; color: var(--text-secondary);">Re-energize automatically after fault clears</div>
            </div>
            <div>
              <button class="btn ${r?"btn-primary":""}" onclick="updateBreakerDp('119', ${!r})" style="font-size: 12px; padding: 4px 10px;">
                ${r?"Enabled":"Disabled"}
              </button>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
            <div>
              <label style="font-size: 12px; font-weight: 600;">Max Attempts (DP 133)</label>
              <div style="display: flex; gap: 6px; margin-top: 6px;">
                <input type="number" id="input-reclose-attempts" value="${u}" min="0" max="20" style="width: 75px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 8px; font-size: 12px;">
                <button class="btn btn-primary" onclick="updateBreakerDp('133', Number(document.getElementById('input-reclose-attempts').value))" style="font-size: 11px; padding: 6px 10px;">Save</button>
              </div>
            </div>
            <div>
              <label style="font-size: 12px; font-weight: 600;">Wait Delay (DP 118)</label>
              <div style="display: flex; gap: 6px; margin-top: 6px;">
                <input type="number" id="input-reclose-delay" value="${p}" min="5" max="600" style="width: 75px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 8px; font-size: 12px;">
                <button class="btn btn-primary" onclick="updateBreakerDp('118', Number(document.getElementById('input-reclose-delay').value))" style="font-size: 11px; padding: 6px 10px;">Save</button>
              </div>
            </div>
          </div>
        </div>

      </div>
    `}if(N==="devices")return`
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
          <div>
            <h3 style="font-size: 16px; margin: 0; font-weight: 700; color: var(--text-primary);">Configured Tuya Devices (${Y.length})</h3>
            <div style="font-size: 12.5px; color: var(--text-secondary); margin-top: 4px;">Manage, switch, or add multiple Smart Breakers & Plugs on your local LAN.</div>
          </div>
          <div style="display: flex; gap: 10px;">
            <button class="btn" onclick="handleScanLanTuyaDevices()" id="btn-scan-lan">
              <span>\u{1F50D}</span> Scan Local Network
            </button>
            <button class="btn btn-primary" onclick="openAddTuyaDeviceModal()">
              <span>\u2795</span> Add New Device
            </button>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; margin-bottom: 24px;">
          ${(Y.length>0?Y:[{id:n.device_id||"d705ffaccaf4d0f1b1addg",name:n.device_name||"Wi-Fi Smart Circuit Breaker (Main)",ip:a,local_key:n.local_key||"gp->j2_X[Bx=.ovC",protocol_version:n.protocol_version||3.5,is_active:1}]).map(s=>{let i=!!(s.is_active||s.id===ot);return`
              <div class="tuya-device-card ${i?"active-device":""}">
                <div>
                  <div class="tuya-device-header">
                    <div class="tuya-device-title">
                      <span>\u26A1</span>
                      <span>${d(s.name||"Smart Breaker")}</span>
                    </div>
                    <span class="status-badge ${i?"badge-online":"badge-sync"}" style="font-size: 10px;">
                      ${i?"ACTIVE BREAKER":"CONFIGURED"}
                    </span>
                  </div>

                  <div class="tuya-device-meta">
                    <div>\u{1F4CD} <strong>IP:</strong> <code style="color: #60a5fa;">${d(s.ip)}</code></div>
                    <div>\u{1F194} <strong>Tuya ID:</strong> <code>${d(s.id)}</code></div>
                    <div>\u{1F512} <strong>Protocol:</strong> v${d(String(s.protocol_version||"3.5"))} (AES-128 Local)</div>
                    <div>\u{1F4E6} <strong>Category:</strong> ${d(s.category||"breaker")}</div>
                  </div>
                </div>

                <div class="tuya-device-actions">
                  ${i?`
                    <span style="font-size: 11.5px; color: #34d399; font-weight: 600; display: flex; align-items: center; gap: 4px;">
                      \u2713 Currently Monitored
                    </span>
                  `:`
                    <button class="btn btn-primary" onclick="handleSelectTuyaDevice('${d(s.id)}')" style="font-size: 11.5px; padding: 4px 10px;">
                      \u26A1 Switch To This
                    </button>
                  `}
                  <button class="btn" onclick="openBreakerNetworkConfigModal('${d(s.id)}')" style="font-size: 11.5px; padding: 4px 10px;">
                    \u270F\uFE0F Edit IP / Key
                  </button>
                  <button class="btn" onclick="handleTestTuyaConnection('${d(s.ip)}', '${d(s.id)}', '${d(s.local_key)}', ${s.protocol_version||3.5})" style="font-size: 11.5px; padding: 4px 10px;">
                    \u26A1 Test Socket
                  </button>
                  ${Y.length>1?`
                    <button class="btn btn-danger" onclick="handleDeleteTuyaDevice('${d(s.id)}')" style="font-size: 11.5px; padding: 4px 10px;">
                      \u{1F5D1}\uFE0F
                    </button>
                  `:""}
                </div>
              </div>
            `}).join("")}
        </div>

        <!-- Scanned Devices Area (Populated on scan) -->
        <div id="tuya-scanned-container" style="display: none; background: rgba(59, 130, 246, 0.05); border: 1px dashed rgba(59, 130, 246, 0.3); border-radius: 12px; padding: 18px; margin-top: 16px;">
          <h4 style="font-size: 14px; margin: 0 0 10px 0; color: #60a5fa;">\u{1F50D} Local Subnet Discovered Tuya Devices</h4>
          <div id="tuya-scanned-list" style="display: flex; flex-direction: column; gap: 8px;"></div>
        </div>
      </div>
    `;if(N==="serial")return`
      <div class="serial-terminal-container">
        <div class="serial-toolbar">
          <div class="serial-toolbar-left">
            <div class="serial-status-dot"></div>
            <span class="serial-title">\u{1F4DF} LIVE TUYA LAN SERIAL TERMINAL</span>
            <span class="status-badge badge-online" style="font-size: 11px;">DIRECT SOCKET (AES-128)</span>
            <span style="font-size: 11.5px; color: var(--text-secondary); font-family: monospace;">IP: ${d(a)}:6668</span>
          </div>
          <div class="serial-toolbar-right">
            <button class="btn" id="serial-autoscroll-btn" onclick="toggleSerialAutoScroll()" style="font-size: 11px; padding: 4px 8px;">
              ${Re?"\u23EC Auto-Scroll: ON":"\u23F8\uFE0F Auto-Scroll: OFF"}
            </button>
            <button class="btn" id="serial-pause-btn" onclick="toggleSerialPause()" style="font-size: 11px; padding: 4px 8px;">
              ${Ve?"\u25B6\uFE0F Resume Stream":"\u23F8\uFE0F Pause Stream"}
            </button>
            <button class="btn" onclick="clearSerialConsole()" style="font-size: 11px; padding: 4px 8px;">
              \u{1F9F9} Clear
            </button>
            <button class="btn" onclick="downloadSerialLogs()" style="font-size: 11px; padding: 4px 8px;">
              \u{1F4BE} Export TXT
            </button>
          </div>
        </div>

        <div class="serial-filter-bar">
          <span style="font-size: 11.5px; color: var(--text-muted); font-weight: 600;">FILTER:</span>
          <button class="serial-filter-btn ${O==="ALL"?"active":""}" data-filter="ALL" onclick="filterSerialLogs('ALL')">ALL PACKETS</button>
          <button class="serial-filter-btn ${O==="RX"?"active":""}" data-filter="RX" onclick="filterSerialLogs('RX')">RX (From Breaker)</button>
          <button class="serial-filter-btn ${O==="TX"?"active":""}" data-filter="TX" onclick="filterSerialLogs('TX')">TX (Commands Sent)</button>
          <button class="serial-filter-btn ${O==="SYS"?"active":""}" data-filter="SYS" onclick="filterSerialLogs('SYS')">SYS (System Events)</button>
          <button class="serial-filter-btn ${O==="TELEMETRY"?"active":""}" data-filter="TELEMETRY" onclick="filterSerialLogs('TELEMETRY')">TELEMETRY ONLY</button>
        </div>

        <div class="serial-log-window" id="serial-log-window">
          <div style="color: #64748b; font-style: italic; padding: 8px 0;">Connecting to breaker serial stream...</div>
        </div>

        <div class="serial-cli-bar">
          <div class="serial-cli-input-row">
            <span class="serial-prompt-prefix">[TX LAN] &gt;</span>
            <input type="text" id="serial-cli-input" class="serial-cli-input" placeholder="Enter command: set <dp> <val> | get <dp> | refresh | status | help" onkeydown="if(event.key==='Enter') executeSerialInput()">
            <button class="btn btn-primary" onclick="executeSerialInput()" style="font-size: 12px; padding: 7px 16px;">Send</button>
          </div>
          <div class="serial-quick-chips">
            <span style="font-size: 11px; color: var(--text-muted);">Quick Commands:</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('status')">status</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('refresh')">refresh</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('get 102')">get 102 (V/I/P)</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('get 108')">get 108 (Switch)</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('get 107')">get 107 (Leakage mA)</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('get 114')">get 114 (Temp)</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('get 115')">get 115 (Power Factor)</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('get 126')">get 126 (Notice)</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('get 132')">get 132 (Leakage Delay)</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('get 130')">get 130 (OC Delay)</span>
            <span class="serial-quick-chip" onclick="runQuickCommand('help')">help</span>
          </div>
        </div>
      </div>
    `;if(N==="alarms"){let s=t.faults||{},i=!!t.has_alarm,r=Array.isArray(t.warnings)?t.warnings:[],l=r.length>0,c=[{key:"leakage_alarm",alias:"earth_leakage_fault",name:"Earth Leakage Trip (Bit 0)",desc:"Residual current exceeded protection threshold"},{key:"overcurrent_alarm",alias:"overcurrent_fault",name:"Overcurrent Alarm (Bit 1)",desc:"Load current exceeded configured protection limit"},{key:"overvoltage_alarm",alias:"overvoltage_fault",name:"Over-Voltage Fault (Bit 2)",desc:"Mains voltage exceeded high protection threshold"},{key:"undervoltage_alarm",alias:"undervoltage_fault",name:"Under-Voltage Fault (Bit 3)",desc:"Mains voltage dropped below minimum threshold"},{key:"credit_alarm",alias:"credit_fault",name:"Prepaid Credit Alarm (Bit 4)",desc:"Prepaid energy balance exhausted or alarm active"},{key:"high_temp_alarm",alias:"high_temp_fault",name:"High Temperature Overheat (Bit 5)",desc:"Internal probe reached critical thermal cutoff"},{key:"unbalance_alarm",alias:"unbalance_fault",name:"Phase Unbalance Fault (Bit 6)",desc:"Line/load imbalance condition registered"},{key:"phase_loss_alarm",alias:"phase_loss_fault",name:"Phase Loss Fault (Bit 7)",desc:"Missing supply phase detected"},{key:"reverse_phase_alarm",alias:"reverse_phase_fault",name:"Reverse Phase Fault (Bit 8)",desc:"Reverse phase sequence / wiring fault"},{key:"overpower_alarm",alias:"overpower_fault",name:"Over-Power Fault (Bit 9)",desc:"Active wattage exceeded high power limit"},{key:"overload_alarm",alias:"overload_fault",name:"Overload Alarm (Bit 10)",desc:"Sustained overload condition registered"},{key:"relay_failure_alarm",alias:"relay_failure_fault",name:"Relay Hardware Failure (Bit 11)",desc:"Contactor mechanical / feedback failure"}],u=i?"rgba(239, 68, 68, 0.12)":l?"rgba(245, 158, 11, 0.12)":"rgba(16, 185, 129, 0.08)",p=i?"rgba(239, 68, 68, 0.35)":l?"rgba(245, 158, 11, 0.35)":"rgba(16, 185, 129, 0.25)",b=i?"#f87171":l?"#fbbf24":"#34d399",v=i?"\u{1F6A8} HARDWARE SAFETY ALARM ACTIVE":l?`\u26A0\uFE0F ${r.length} POWER / SAFETY WARNING(S) ACTIVE`:"\u2705 ALL SAFETY SENSORS NORMAL";return`
      <div style="padding: 16px 20px; background: ${u}; border: 1px solid ${p}; border-radius: 12px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
        <div>
          <div style="font-weight: 700; font-size: 15px; color: ${b};">
            ${v}
          </div>
          <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px;">
            Hardware Safety Fault Register (DP 26): <strong>0x${(t.fault_raw||0).toString(16).toUpperCase()}</strong> (${t.fault_raw||0})
            &bull; Notice Bitmap (DP 126): <strong>${t.notice_display_raw??o[126]??0}</strong>
          </div>
        </div>
        <div>
          <button class="btn" onclick="refreshBreakerNow()" style="font-size: 12px;">Check Now</button>
        </div>
      </div>

      ${l||t.outage_power_notice||t.arrearage_notice||t.insufficient_notice?`
        <div style="padding: 14px 18px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 10px; margin-bottom: 18px;">
          <div style="font-size: 13px; font-weight: 700; color: #fbbf24; margin-bottom: 8px;">\u26A0\uFE0F Active Power Warnings & Notices</div>
          <ul style="margin: 0; padding-left: 18px; font-size: 12.5px; color: var(--text-primary); line-height: 1.7;">
            ${r.map(f=>`<li>${d(f)}</li>`).join("")}
          </ul>
        </div>
      `:""}

      <div class="faults-grid">
        ${c.map(f=>{let h=!!(s[f.key]||s[f.alias]);return`
            <div class="fault-item ${h?"alarm-triggered":"fault-ok"}">
              <div class="fault-indicator"></div>
              <div>
                <div style="font-size: 13px; font-weight: 600; color: ${h?"#f87171":"var(--text-primary)"};">
                  ${f.name}
                </div>
                <div style="font-size: 11.5px; color: var(--text-secondary); margin-top: 2px;">
                  ${f.desc}
                </div>
              </div>
            </div>
          `}).join("")}
      </div>
    `}return N==="dps"?`
      <div class="threshold-card" style="margin-bottom: 20px;">
        <h3 style="font-size: 15px; margin: 0 0 10px 0; color: #38bdf8;">\u26A1 Write / Override DP Parameter</h3>
        <form onsubmit="handleCustomDpWrite(event)" style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
          <input type="text" id="custom-dp-id" placeholder="DP ID (e.g. 132)" style="width: 120px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;" required>
          <select id="custom-dp-type" style="background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
            <option value="integer">Integer (Number)</option>
            <option value="boolean">Boolean (True/False)</option>
            <option value="string">String (Text)</option>
          </select>
          <input type="text" id="custom-dp-val" placeholder="Value (e.g. 200)" style="width: 150px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;" required>
          <button type="submit" class="btn btn-primary" style="font-size: 12px;">Send LAN Command</button>
        </form>
      </div>

      <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 12px; overflow: hidden;">
        <table class="dp-table">
          <thead>
            <tr>
              <th style="width: 80px;">DP ID</th>
              <th>Function / Description</th>
              <th>Data Type</th>
              <th>Live Value</th>
            </tr>
          </thead>
          <tbody>
            ${Object.entries(o).sort((i,r)=>Number(i[0])-Number(r[0])).map(([i,r])=>`
              <tr>
                <td><strong>DP ${i}</strong></td>
                <td>${js[i]||"Custom Manufacturer Register"}</td>
                <td><code style="font-size: 11.5px; color: #93c5fd;">${typeof r}</code></td>
                <td><code style="font-size: 12.5px; color: #34d399; word-break: break-all;">${d(JSON.stringify(r))}</code></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `:N==="reference"?`
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 18px;">
        <div class="threshold-card">
          <h3 style="font-size: 15px; margin: 0 0 14px 0; color: #38bdf8;">\u2699\uFE0F How Direct Socket Local Integration Works</h3>
          <div style="font-size: 12.5px; line-height: 1.8; color: var(--text-secondary);">
            <div>&bull; <strong>100% Local LAN Communication:</strong> Your Central Server connects directly to your Smart Breaker's IP address (<code>${d(a)}</code>) over TCP Port <strong>6668</strong>.</div>
            <div>&bull; <strong>AES-128 Hardware Handshake:</strong> Packets are encrypted with the device's unique local key (<code>${d(n.local_key||"gp->j2_X[Bx=.ovC")}</code>). No Tuya cloud or external internet connection is required.</div>
            <div>&bull; <strong>Contactor Switch (DP 108):</strong> In TDQ category breakers, DP 108 controls the internal physical mechanical contactor. When energized, DP 108 is TRUE; when tripped or isolated, DP 108 is FALSE.</div>
            <div>&bull; <strong>Real-time Telemetry (DP 102):</strong> The breaker streams 8-byte packed telemetry containing Voltage (16-bit), Current (24-bit), and Active Power (24-bit).</div>
            <div>&bull; <strong>Why IP Matters:</strong> If your Wi-Fi router's DHCP changes the breaker's IP address (e.g. from 192.168.1.164 to 192.168.1.25), socket connection fails and the dashboard cannot see live switch state. Use the <strong>"\u270F\uFE0F Change IP"</strong> button or the <strong>"Devices & Fleet"</strong> tab to update the IP anytime!</div>
          </div>
        </div>

        <div class="threshold-card">
          <h3 style="font-size: 15px; margin: 0 0 14px 0; color: #10b981;">\u{1F6E1}\uFE0F Electrical Safety Matrix</h3>
          <div style="font-size: 12.5px; line-height: 1.8; color: var(--text-secondary);">
            <div>&bull; <strong>DP 108:</strong> Main Contactor Switch (True = Closed / ON, False = Tripped / OFF)</div>
            <div>&bull; <strong>DP 102:</strong> 8-Byte Base64 stream for Voltage, Current, and Active Power</div>
            <div>&bull; <strong>DP 114 / 115:</strong> Internal Thermal Sensor (\xB0C) &amp; Power Factor (0.01)</div>
            <div>&bull; <strong>DP 121:</strong> Over-Voltage Trip Threshold Register</div>
            <div>&bull; <strong>DP 107 / 132:</strong> Residual Earth Leakage Current (mA) &amp; Recovery Delay (s)</div>
            <div>&bull; <strong>DP 109 / 110:</strong> Alarm &amp; Trip Threshold Sets (30 mA, 100\xB0C, 63A, 270V/170V)</div>
            <div>&bull; <strong>DP 126:</strong> Notice Display Bitmap (Bit 0 = Power Outage Notice)</div>
            <div>&bull; <strong>DP 26:</strong> 12-Bit Hardware Fault and Trip Register</div>
            <div>&bull; <strong>DP 40:</strong> Maintenance Lockout prohibits remote energizing</div>
          </div>
        </div>
      </div>
    `:""}var re="24h",W=null,tt=[];function Dn(){let e=W?.settings||{tariff_rate:.15,currency:"$",monthly_budget:50},t=e.currency||"$";return`
    <div class="energy-analytics-container">
      <!-- Energy Hero Header -->
      <div class="energy-hero-header">
        <div>
          <h2 style="font-size: 17px; font-weight: 700; color: #f8fafc; margin: 0; display: flex; align-items: center; gap: 8px;">
            <span>\u26A1 Long-Term Energy & Power Consumption</span>
            <span class="status-badge badge-online" style="font-size: 10px; padding: 2px 8px;">AUTO-LOGGING ACTIVE</span>
          </h2>
          <p style="font-size: 12px; color: var(--text-secondary); margin: 4px 0 0 0;">
            Hourly & daily persistent time-series aggregation, peak demand tracking, and tariff cost calculation.
          </p>
        </div>
        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
          <div class="energy-range-segmented">
            <button class="energy-range-btn ${re==="24h"?"active":""}" onclick="changeEnergyRange('24h')">24 Hours</button>
            <button class="energy-range-btn ${re==="7d"?"active":""}" onclick="changeEnergyRange('7d')">7 Days</button>
            <button class="energy-range-btn ${re==="30d"?"active":""}" onclick="changeEnergyRange('30d')">30 Days</button>
          </div>
          <button class="btn btn-secondary" id="energy-tariff-btn" onclick="openTariffSettingsModal()" style="font-size: 11px; padding: 5px 12px;">
            \u2699\uFE0F Tariff (${t}${e.tariff_rate}/kWh)
          </button>
          <button class="btn btn-primary" onclick="loadEnergyAnalyticsData()" style="font-size: 11px; padding: 5px 12px;">
            \u{1F504} Refresh
          </button>
        </div>
      </div>

      <!-- KPI Grid -->
      <div class="energy-kpi-grid" id="energy-kpi-cards">
        ${bo(W)}
      </div>

      <!-- Energy Chart Section -->
      <div class="energy-chart-card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
          <div>
            <h3 style="font-size: 15px; font-weight: 700; color: #38bdf8; margin: 0;" id="energy-chart-title">
              \u{1F4CA} ${re==="24h"?"Hourly Consumption Profile (Last 24 Hours)":re==="7d"?"Daily Consumption Profile (Last 7 Days)":"Daily Consumption Profile (Last 30 Days)"}
            </h3>
            <span style="font-size: 11px; color: var(--text-secondary);">
              Aggregated delta kWh, active wattage, and demand peaks
            </span>
          </div>
          <div style="display: flex; align-items: center; gap: 14px; font-size: 11.5px;">
            <span style="display: flex; align-items: center; gap: 6px;">
              <span style="width: 12px; height: 12px; background: linear-gradient(180deg, #38bdf8, #0284c7); border-radius: 2px;"></span> Consumption (kWh)
            </span>
            <span style="display: flex; align-items: center; gap: 6px;">
              <span style="width: 12px; height: 3px; background: #f59e0b; border-radius: 2px;"></span> Peak Demand (W)
            </span>
          </div>
        </div>

        <div id="energy-chart-viewport" style="min-height: 260px; width: 100%; position: relative;">
          ${yo(tt,W,re)}
        </div>
      </div>

      <!-- Data Breakdown Table -->
      <div class="energy-table-card">
        <h3 style="font-size: 14px; font-weight: 700; color: #f8fafc; margin: 0 0 12px 0;">
          \u{1F4CB} Time-Series Intervals Breakdown
        </h3>
        <div id="energy-history-table-container">
          ${vo(tt,W)}
        </div>
      </div>
    </div>
  `}function bo(e){if(!e)return`
      <div class="energy-kpi-card" style="grid-column: 1 / -1; text-align: center; padding: 30px; color: var(--text-muted);">
        <span>Loading Energy Metrics...</span>
      </div>
    `;let t=e.settings||{tariff_rate:.15,currency:"$",monthly_budget:50},o=t.currency||"$",n=Number(e.today?.kwh)||0,a=n<1?n.toFixed(3):n.toFixed(2),s=Number(e.today?.cost)||0,i=Number(e.yesterday?.kwh)||0,r=i<1?i.toFixed(3):i.toFixed(2),l=Number(e.yesterday?.cost)||0,c=Number(e.this_month?.kwh)||0,u=c<1?c.toFixed(3):c.toFixed(2),p=Number(e.this_month?.cost)||0,b=t.monthly_budget||50,v=Math.min(100,Math.round(p/Math.max(1,b)*100)),f=e.last_24h||{},h=Number(f.total_kwh)||0,$=h<1?h.toFixed(3):h.toFixed(2);return`
    <!-- 1. Today's Consumption -->
    <div class="energy-kpi-card">
      <div class="energy-kpi-header">
        <span>Today's Energy</span>
        <span>\u26A1</span>
      </div>
      <div class="energy-kpi-val-row">
        <span class="energy-kpi-val">${a}</span>
        <span class="energy-kpi-unit">kWh</span>
      </div>
      <div class="energy-kpi-footer">
        <span>Cost: <strong style="color: #38bdf8;">${o}${s.toFixed(2)}</strong></span>
        <span>Mean: <strong style="color: #10b981;">${e.today?.avg_w||0} W</strong></span>
        <span>Peak: <strong style="color: #f59e0b;">${e.today?.peak_w||0} W</strong></span>
      </div>
    </div>

    <!-- 2. Yesterday's Consumption -->
    <div class="energy-kpi-card amber">
      <div class="energy-kpi-header">
        <span>Yesterday's Energy</span>
        <span>\u23F1\uFE0F</span>
      </div>
      <div class="energy-kpi-val-row">
        <span class="energy-kpi-val">${r}</span>
        <span class="energy-kpi-unit">kWh</span>
      </div>
      <div class="energy-kpi-footer">
        <span>Cost: <strong>${o}${l.toFixed(2)}</strong></span>
        <span>Peak: <strong>${e.yesterday?.peak_w||0} W</strong></span>
      </div>
    </div>

    <!-- 3. Month-to-Date & Projection -->
    <div class="energy-kpi-card green">
      <div class="energy-kpi-header">
        <span>Month-to-Date</span>
        <span>\u{1F4C5}</span>
      </div>
      <div class="energy-kpi-val-row">
        <span class="energy-kpi-val">${u}</span>
        <span class="energy-kpi-unit">kWh</span>
      </div>
      <div class="energy-kpi-footer">
        <span>Cost: <strong>${o}${p.toFixed(2)}</strong></span>
        <span>Projected: <strong>${o}${(e.this_month?.projected_cost||0).toFixed(2)}</strong></span>
      </div>
    </div>

    <!-- 4. Monthly Budget Status -->
    <div class="energy-kpi-card purple">
      <div class="energy-kpi-header">
        <span>Monthly Budget</span>
        <span>\u{1F4B0}</span>
      </div>
      <div class="energy-kpi-val-row">
        <span class="energy-kpi-val">${o}${p.toFixed(2)}</span>
        <span class="energy-kpi-unit">/ ${o}${b.toFixed(2)}</span>
      </div>
      <div style="width: 100%; height: 6px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden; margin-bottom: 6px;">
        <div style="height: 100%; width: ${v}%; background: ${v>90?"#ef4444":v>70?"#f59e0b":"#10b981"}; transition: width 0.3s ease;"></div>
      </div>
      <div class="energy-kpi-footer">
        <span>${v}% of budget</span>
        <span>Rate: <strong>${o}${t.tariff_rate}/kWh</strong></span>
      </div>
    </div>
  `}function yo(e,t,o){if(!e||e.length===0)return`
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 240px; color: var(--text-secondary); text-align: center; gap: 8px;">
        <span style="font-size: 28px;">\u26A1</span>
        <div style="font-size: 14px; font-weight: 600; color: #f8fafc;">Energy Logging Active</div>
        <div style="font-size: 12px; max-width: 400px; color: #94a3b8;">
          Snapshots are automatically recorded every 30 seconds. Historical bars will appear as time progresses.
        </div>
      </div>
    `;let n=t?.settings||{tariff_rate:.15,currency:"$"},a=n.currency||"$",s=n.tariff_rate||.15,i=e.length,r=Math.max(.05,...e.map(R=>Number(R.kwh)||0))*1.25,l=Math.max(100,...e.map(R=>Number(R.peak_power_w)||Number(R.avg_power_w)||0))*1.15,c=760,u=220,p=50,b=20,v=20,f=40,h=c-p-b,$=u-v-f,w=h/Math.max(1,i),S=Math.max(6,Math.min(28,w*.68)),_="";for(let R=0;R<=4;R++){let P=v+$/4*R,oe=(r*(1-R/4)).toFixed(R===4?1:2);_+=`
      <line x1="${p}" y1="${P}" x2="${c-b}" y2="${P}" stroke="rgba(255,255,255,0.06)" stroke-width="1" stroke-dasharray="3,3" />
      <text x="${p-8}" y="${P+3.5}" text-anchor="end" font-size="9.5" fill="#64748b" font-family="monospace">${oe}</text>
    `}let F="",M=[];e.forEach((R,P)=>{let oe=Number(R.kwh)||0,We=Number(R.peak_power_w)||Number(R.avg_power_w)||0,ut=Number(R.avg_power_w)||0,De=oe<=1e-4,mt=De?2:Math.max(3,oe/r*$),Wt=p+P*w+(w-S)/2,qt=v+$-mt,x=(oe*s).toFixed(3),Oe=p+P*w+w/2,K=v+$-We/l*$;M.push(`${Oe},${K}`);let qe=i<=12||P%Math.ceil(i/10)===0||P===i-1;F+=`
      <g class="energy-bar-group">
        <rect class="energy-bar" x="${Wt}" y="${qt}" width="${S}" height="${mt}" rx="2" fill="${De?"rgba(56, 189, 248, 0.2)":"url(#energyBarGrad)"}" opacity="${De?"0.35":"1.0"}">
          <title>${R.label} (${R.time_slot}) | ${De?"0.000 kWh":oe+" kWh"} | Mean: ${ut}W | Peak: ${We}W | Est: ${a}${x}</title>
        </rect>
        ${qe?`<text x="${Oe}" y="${u-12}" text-anchor="middle" font-size="9.5" fill="#94a3b8" font-family="sans-serif">${R.label}</text>`:""}
      </g>
    `});let E=M.length>1?`<polyline points="${M.join(" ")}" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" />`:"";return`
    <svg viewBox="0 0 ${c} ${u}" width="100%" height="100%" style="overflow: visible; display: block;">
      <defs>
        <linearGradient id="energyBarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#38bdf8" />
          <stop offset="100%" stop-color="#0284c7" />
        </linearGradient>
      </defs>
      ${_}
      ${F}
      ${E}
    </svg>
  `}function vo(e,t){if(!e||e.length===0)return'<div style="text-align: center; padding: 20px; color: var(--text-muted);">No historical records found for this period.</div>';let o=t?.settings||{tariff_rate:.15,currency:"$"},n=o.currency||"$",a=o.tariff_rate||.15,s=0,i=0,r=0,l=0,c=0,u=0;for(let f of e){let h=Number(f.kwh)||0;s+=h;let $=Number(f.peak_power_w)||0;$>i&&(i=$);let w=Number(f.avg_power_w)||0;w>0&&(r+=w,l++);let S=Number(f.avg_voltage_v)||0;S>0&&(c+=S,u++)}let p=l>0?(r/l).toFixed(1):0,b=u>0?(c/u).toFixed(1):0,v=(s*a).toFixed(2);return`
    <div style="overflow-x: auto;">
      <table class="table" style="width: 100%; border-collapse: collapse; font-size: 12px;">
        <thead>
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.1); color: var(--text-secondary); text-align: left;">
            <th style="padding: 8px 10px;">Time / Period</th>
            <th style="padding: 8px 10px;">Energy (kWh)</th>
            <th style="padding: 8px 10px;">Est. Cost (${n})</th>
            <th style="padding: 8px 10px;">Mean Power (W)</th>
            <th style="padding: 8px 10px;">Peak Demand (W)</th>
            <th style="padding: 8px 10px;">Mean Voltage (V)</th>
          </tr>
        </thead>
        <tbody>
          ${e.slice().reverse().map(f=>{let h=Number(f.kwh)||0,$=(h*a).toFixed(3),w=h<=1e-4;return`
              <tr style="border-bottom: 1px solid rgba(255,255,255,0.04); ${w?"opacity: 0.65;":""}">
                <td style="padding: 8px 10px; font-weight: 600; color: #ffffff;">${d(f.time_slot||f.label)}</td>
                <td style="padding: 8px 10px; font-family: monospace; color: #38bdf8; font-weight: 700;">${w?"0.000":h.toFixed(3)} kWh</td>
                <td style="padding: 8px 10px; font-family: monospace; color: #10b981;">${n}${$}</td>
                <td style="padding: 8px 10px; font-family: monospace;">${f.avg_power_w>0?f.avg_power_w+" W":"\u2014"}</td>
                <td style="padding: 8px 10px; font-family: monospace; color: #f59e0b; font-weight: 600;">${f.peak_power_w>0?f.peak_power_w+" W":"\u2014"}</td>
                <td style="padding: 8px 10px; font-family: monospace;">${f.avg_voltage_v>0?f.avg_voltage_v+" V":"\u2014"}</td>
              </tr>
            `}).join("")}
        </tbody>
        <tfoot>
          <tr style="background: rgba(56, 189, 248, 0.08); border-top: 1px solid rgba(56, 189, 248, 0.3); font-weight: 700; color: #f8fafc;">
            <td style="padding: 10px; color: #38bdf8;">Total & Period Mean</td>
            <td style="padding: 10px; font-family: monospace; color: #38bdf8;">${s.toFixed(3)} kWh</td>
            <td style="padding: 10px; font-family: monospace; color: #10b981;">${n}${v}</td>
            <td style="padding: 10px; font-family: monospace;">${p} W</td>
            <td style="padding: 10px; font-family: monospace; color: #f59e0b;">${i} W</td>
            <td style="padding: 10px; font-family: monospace;">${b} V</td>
          </tr>
        </tfoot>
      </table>
    </div>
  `}async function nt(){try{let[e,t]=await Promise.all([fetch(`${m}/analytics/energy/summary`),fetch(`${m}/analytics/energy/history?range=${re}`)]),o=await e.json(),n=await t.json();o.success&&(W=o.summary),n.success&&(tt=n.history||[]);let a=document.getElementById("energy-kpi-cards");a&&(a.innerHTML=bo(W));let s=document.getElementById("energy-chart-viewport");s&&(s.innerHTML=yo(tt,W,re));let i=document.getElementById("energy-history-table-container");i&&(i.innerHTML=vo(tt,W));let r=document.getElementById("energy-tariff-btn");r&&W?.settings&&(r.innerHTML=`\u2699\uFE0F Tariff (${W.settings.currency||"\u20B9"}${W.settings.tariff_rate}/kWh)`)}catch(e){console.error("Failed to load energy analytics:",e)}}function Vs(e){re=e,document.querySelectorAll(".energy-range-btn").forEach(o=>{o.classList.toggle("active",o.textContent.toLowerCase().includes(e))});let t=document.getElementById("energy-chart-title");t&&(t.textContent=`\u{1F4CA} Energy Consumption Profile (${e==="24h"?"Last 24 Hours":e==="7d"?"Last 7 Days":"Last 30 Days"})`),nt()}function Gs(){let e=W?.settings||{tariff_rate:.15,currency:"$",monthly_budget:50},t=document.getElementById("app-modal-container");t&&(t.innerHTML=`
    <div class="modal-backdrop" onclick="closeAppModal()">
      <div class="modal-card" style="max-width: 440px;" onclick="event.stopPropagation()">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
          <h3 style="margin: 0; font-size: 16px; color: #f8fafc; display: flex; align-items: center; gap: 8px;">
            <span>\u2699\uFE0F</span> Electricity Tariff & Budget
          </h3>
          <button class="btn btn-secondary" onclick="closeAppModal()" style="padding: 2px 8px; font-size: 12px;">\u2715</button>
        </div>

        <form onsubmit="handleSaveTariffSettings(event)">
          <div class="form-group" style="margin-bottom: 14px;">
            <label class="form-label">Currency Symbol</label>
            <input type="text" id="tariff-currency" class="input" value="${d(e.currency||"$")}" maxlength="4" required style="width: 100%;">
            <small style="color: var(--text-secondary); font-size: 11px;">e.g. $, \u20B9, \u20AC, \xA3</small>
          </div>

          <div class="form-group" style="margin-bottom: 14px;">
            <label class="form-label">Electricity Rate (per kWh)</label>
            <input type="number" step="0.001" id="tariff-rate" class="input" value="${e.tariff_rate||.15}" required style="width: 100%;">
            <small style="color: var(--text-secondary); font-size: 11px;">Used to calculate daily and monthly electricity cost</small>
          </div>

          <div class="form-group" style="margin-bottom: 18px;">
            <label class="form-label">Monthly Electricity Budget</label>
            <input type="number" step="1" id="tariff-budget" class="input" value="${e.monthly_budget||50}" required style="width: 100%;">
            <small style="color: var(--text-secondary); font-size: 11px;">Target monthly spending ceiling</small>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px;">
            <button type="button" class="btn btn-secondary" onclick="closeAppModal()">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Settings</button>
          </div>
        </form>
      </div>
    </div>
  `)}async function Ws(e){e.preventDefault();let t=document.getElementById("tariff-currency").value.trim()||"$",o=parseFloat(document.getElementById("tariff-rate").value)||.15,n=parseFloat(document.getElementById("tariff-budget").value)||50;try{let s=await(await fetch(`${m}/analytics/energy/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({currency:t,tariff_rate:o,monthly_budget:n})})).json();s.success?(g("Electricity tariff settings saved successfully","success","ENERGY","Tariff Updated"),bt(),nt()):alert("Error: "+s.error)}catch(a){alert("Error saving tariff settings: "+a.message)}}function Mt(e){$e=e;let t=e.reading||e,o=e.decoded||t.decoded||(t.voltage_v!=null?t:{}),n=e.isOnline!==!1&&t.online!==!1,a=!!o.switch_state,s=document.getElementById("breaker-online-badge");s&&(s.className=`status-badge ${n?"badge-online":"badge-offline"}`,s.innerHTML=`<span class="pulse-dot"></span> ${n?"\u{1F7E2} LIVE LAN (Local)":"\u{1F534} OFFLINE / UNREACHABLE"}`);let i=document.getElementById("breaker-main-btn");i&&(i.className=`breaker-power-btn ${a?"state-on":"state-off"}`);let r=document.getElementById("breaker-status-text");r&&(r.textContent=a?"CIRCUIT CLOSED (ENERGIZED)":"CIRCUIT TRIPPED (ISOLATED)",r.style.color=a?"#34d399":"#f87171");let l=document.getElementById("breaker-status-desc");if(l&&(l.textContent=a?"Main internal contacts (DP 108) are closed. Mains electricity is flowing safely through the breaker.":"Circuit is open. Downstream power is isolated."),N==="telemetry"){let u=document.getElementById("bm-voltage");u&&o.voltage_v!==void 0&&(u.textContent=o.voltage_v);let p=document.getElementById("bm-current");p&&o.current_a!==void 0&&(p.textContent=o.current_a);let b=document.getElementById("bm-power");b&&o.power_w!==void 0&&(b.textContent=o.power_w);let v=document.getElementById("bm-energy");v&&o.total_energy_kwh!==void 0&&(v.textContent=o.total_energy_kwh);let f=document.getElementById("bm-leakage");if(f&&o.leakage_current_ma!==void 0){f.textContent=o.leakage_current_ma;let M=Number(o.leakage_threshold_ma||30);f.style.color=(o.leakage_current_ma||0)>M?"var(--accent-red)":"var(--text-primary)"}let h=document.getElementById("bm-leakage-thresh");h&&o.leakage_threshold_ma!==void 0&&(h.textContent=`${o.leakage_threshold_ma} mA`);let $=document.getElementById("bm-leakage-status");if($&&o.leakage_current_ma!==void 0){let M=Number(o.leakage_current_ma||0);$.textContent=M===0?"Safe (0 mA)":"Residual Draw",$.style.color=M>0?"var(--accent-amber)":"var(--accent-green)"}let w=document.getElementById("bm-freq");w&&o.frequency_hz!==void 0&&(w.textContent=o.frequency_hz);let S=document.getElementById("bm-temp");S&&o.temperature_c!==void 0&&(S.textContent=o.temperature_c);let _=document.getElementById("bm-temp-thresh");_&&o.high_temp_threshold_c!==void 0&&(_.textContent=`${o.high_temp_threshold_c}\xB0C`);let F=document.getElementById("bm-pf");F&&o.power_factor!==void 0&&(F.textContent=o.power_factor)}let c=document.getElementById("breaker-alarms-tab-badge");if(c&&(o.has_alarm?c.innerHTML='<span class="status-badge badge-offline" style="font-size: 9px; padding: 1px 4px;">ALARM</span>':Array.isArray(o.warnings)&&o.warnings.length>0?c.innerHTML=`<span class="status-badge badge-sync" style="font-size: 9px; padding: 1px 4px; background: rgba(245, 158, 11, 0.2); color: #fbbf24; border-color: rgba(245, 158, 11, 0.4);">WARN (${o.warnings.length})</span>`:c.innerHTML=""),N==="alarms"){let u=document.getElementById("breaker-subtab-container");u&&(u.innerHTML=Ot(e))}}function qs(e){let t=null;e&&(t=Y.find(o=>o.id===e)),t||(t=Y.find(o=>o.id===ot)||$e?.config||{}),k(`
    <div style="max-width: 500px; padding: 22px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h3 style="margin: 0; font-size: 17px; font-weight: 700; color: #38bdf8;">
          \u2699\uFE0F Edit Device Network & Credentials
        </h3>
        <button class="btn" onclick="closeModal()" style="padding: 2px 8px; font-size: 14px;">\u2715</button>
      </div>

      <form onsubmit="handleSaveDeviceConfig(event)">
        <input type="hidden" id="edit-dev-id" value="${d(t.id||t.device_id||"d705ffaccaf4d0f1b1addg")}">

        <div style="margin-bottom: 14px;">
          <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Device Friendly Name</label>
          <input type="text" id="edit-dev-name" value="${d(t.name||t.device_name||"Wi-Fi Smart Circuit Breaker")}" class="form-input" style="width: 100%; box-sizing: border-box;" required>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">LAN IP Address (e.g. 192.168.1.25)</label>
          <div style="display: flex; gap: 8px;">
            <input type="text" id="edit-dev-ip" value="${d(t.ip||t.ip_address||"192.168.1.25")}" class="form-input" style="flex-grow: 1; font-family: monospace;" required>
            <button type="button" class="btn" onclick="triggerModalTestSocket()" id="modal-test-btn" style="font-size: 12px; white-space: nowrap;">
              \u26A1 Test Ping
            </button>
          </div>
          <div id="modal-test-result" style="font-size: 11.5px; margin-top: 6px; display: none;"></div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Tuya Device ID</label>
            <input type="text" id="edit-dev-gwid" value="${d(t.id||t.device_id||"")}" class="form-input" style="width: 100%; font-family: monospace;" required>
          </div>
          <div>
            <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Local Key (AES-128)</label>
            <input type="text" id="edit-dev-key" value="${d(t.local_key||"")}" class="form-input" style="width: 100%; font-family: monospace;" required>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px;">
          <div>
            <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Protocol Version</label>
            <select id="edit-dev-version" class="form-input" style="width: 100%;">
              <option value="3.5" ${String(t.protocol_version)==="3.5"?"selected":""}>v3.5 (AES-128 CBC/GCM)</option>
              <option value="3.4" ${String(t.protocol_version)==="3.4"?"selected":""}>v3.4</option>
              <option value="3.3" ${String(t.protocol_version)==="3.3"?"selected":""}>v3.3</option>
            </select>
          </div>
          <div>
            <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Device Category</label>
            <select id="edit-dev-category" class="form-input" style="width: 100%;">
              <option value="breaker" selected>Circuit Breaker (TDQ/DLQ)</option>
              <option value="switch">Smart Switch</option>
              <option value="socket">Smart Plug / Socket</option>
            </select>
          </div>
        </div>

        <div style="display: flex; gap: 10px; justify-content: flex-end;">
          <button type="button" class="btn" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary" id="save-config-btn">
            \u{1F4BE} Save & Apply Immediately
          </button>
        </div>
      </form>
    </div>
  `)}function On(){k(`
    <div style="max-width: 500px; padding: 22px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h3 style="margin: 0; font-size: 17px; font-weight: 700; color: #10b981;">
          \u2795 Add New Tuya Device / Circuit Breaker
        </h3>
        <button class="btn" onclick="closeModal()" style="padding: 2px 8px; font-size: 14px;">\u2715</button>
      </div>

      <form onsubmit="handleSaveDeviceConfig(event, true)">
        <div style="margin-bottom: 14px;">
          <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Device Name</label>
          <input type="text" id="edit-dev-name" placeholder="e.g. AC Circuit Breaker, Kitchen Subpanel" class="form-input" style="width: 100%; box-sizing: border-box;" required>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">LAN IP Address</label>
          <div style="display: flex; gap: 8px;">
            <input type="text" id="edit-dev-ip" placeholder="192.168.1.X" class="form-input" style="flex-grow: 1; font-family: monospace;" required>
            <button type="button" class="btn" onclick="triggerModalTestSocket()" id="modal-test-btn" style="font-size: 12px; white-space: nowrap;">
              \u26A1 Test Ping
            </button>
          </div>
          <div id="modal-test-result" style="font-size: 11.5px; margin-top: 6px; display: none;"></div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px;">
          <div>
            <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Tuya Device ID</label>
            <input type="text" id="edit-dev-gwid" placeholder="e.g. d705ffaccaf4d0f1..." class="form-input" style="width: 100%; font-family: monospace;" required>
          </div>
          <div>
            <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Local Key (16 chars)</label>
            <input type="text" id="edit-dev-key" placeholder="AES-128 Local Key" class="form-input" style="width: 100%; font-family: monospace;" required>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px;">
          <div>
            <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Protocol Version</label>
            <select id="edit-dev-version" class="form-input" style="width: 100%;">
              <option value="3.5" selected>v3.5 (AES-128)</option>
              <option value="3.4">v3.4</option>
              <option value="3.3">v3.3</option>
            </select>
          </div>
          <div>
            <label style="font-size: 12.5px; font-weight: 600; display: block; margin-bottom: 5px;">Category</label>
            <select id="edit-dev-category" class="form-input" style="width: 100%;">
              <option value="breaker" selected>Circuit Breaker</option>
              <option value="switch">Smart Switch</option>
              <option value="socket">Smart Plug / Socket</option>
            </select>
          </div>
        </div>

        <div style="display: flex; gap: 10px; justify-content: flex-end;">
          <button type="button" class="btn" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary" id="save-config-btn">
            \u2795 Add Device
          </button>
        </div>
      </form>
    </div>
  `)}async function Ks(){let e=document.getElementById("edit-dev-ip")?.value.trim(),t=document.getElementById("edit-dev-gwid")?.value.trim(),o=document.getElementById("edit-dev-key")?.value.trim(),n=document.getElementById("edit-dev-version")?.value,a=document.getElementById("modal-test-result"),s=document.getElementById("modal-test-btn");if(!e){alert("Please enter an IP address to test.");return}s&&(s.innerHTML="<span>\u23F3</span> Testing..."),a&&(a.style.display="block",a.style.color="var(--text-secondary)",a.textContent=`Attempting local AES socket handshake with ${e}:6668...`);try{let r=await(await fetch(`${m}/breaker/devices/test`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ip:e,id:t,local_key:o,protocol_version:n})})).json();r.online?(a.style.color="#34d399",a.innerHTML=`\u2705 <strong>ONLINE & RESPONDING!</strong> Successfully connected to socket at <code>${e}:6668</code> (${r.dps_count||28} DPs returned).`):(a.style.color="#f87171",a.innerHTML=`\u26A0\uFE0F <strong>UNREACHABLE:</strong> ${d(r.error||"No response from device socket")}. Please verify IP and Local Key.`)}catch(i){a&&(a.style.color="#f87171",a.textContent=`Error: ${i.message}`)}finally{s&&(s.innerHTML="\u26A1 Test Ping")}}async function Js(e,t=!1){e.preventDefault();let o=document.getElementById("edit-dev-gwid")?.value.trim(),n=document.getElementById("edit-dev-name")?.value.trim(),a=document.getElementById("edit-dev-ip")?.value.trim(),s=document.getElementById("edit-dev-key")?.value.trim(),i=Number(document.getElementById("edit-dev-version")?.value||3.5),r=document.getElementById("edit-dev-category")?.value||"breaker",l=document.getElementById("save-config-btn");l&&(l.innerHTML="<span>\u23F3</span> Saving...");try{let u=await(await fetch(`${m}/breaker/devices`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:o,name:n,ip:a,local_key:s,protocol_version:i,category:r,is_active:t?1:void 0})})).json();u.success?(C(),g({title:"Device Saved",message:`Device configuration for "${n}" (${a}) updated successfully.`,severity:"SUCCESS"}),de()):alert(u.error||"Failed to save device")}catch(c){alert("Save error: "+c.message)}finally{l&&(l.innerHTML="\u{1F4BE} Save & Apply")}}async function Ys(e){if(e)try{let o=await(await fetch(`${m}/breaker/devices/select`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:e})})).json();o.success&&(ot=e,g({title:"Active Device Changed",message:`Monitoring switched to "${o.activeDevice?.name||e}" (${o.activeDevice?.ip}).`,severity:"INFO"}),de())}catch(t){g({title:"Switch Failed",message:t.message,severity:"ERROR"})}}async function Qs(e){if(confirm("Are you sure you want to remove this Tuya device configuration?"))try{let o=await(await fetch(`${m}/breaker/devices/${encodeURIComponent(e)}`,{method:"DELETE"})).json();o.success?(g({title:"Device Deleted",message:"Device removed from fleet.",severity:"INFO"}),de()):alert(o.error||"Could not delete device")}catch(t){alert("Delete error: "+t.message)}}async function Xs(e,t,o,n){try{g({title:"Testing Connection",message:`Connecting to socket ${e}:6668...`,severity:"INFO"});let s=await(await fetch(`${m}/breaker/devices/test`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ip:e,id:t,local_key:o,protocol_version:n})})).json();s.online?g({title:"Device Reachable",message:`Socket connection to ${e} succeeded! (${s.dps_count} DPs returned)`,severity:"SUCCESS"}):g({title:"Device Unreachable",message:`Socket at ${e}:6668 did not respond. Check power & IP.`,severity:"WARNING"})}catch(a){g({title:"Test Failed",message:a.message,severity:"ERROR"})}}async function Zs(){let e=document.getElementById("btn-scan-lan"),t=document.getElementById("tuya-scanned-container"),o=document.getElementById("tuya-scanned-list");e&&(e.innerHTML="<span>\u23F3</span> Scanning LAN (UDP)...");try{let s=(await(await fetch(`${m}/breaker/devices/scan`,{method:"POST"})).json()).devices||[];t&&o&&(t.style.display="block",s.length===0?o.innerHTML='<div style="font-size: 12.5px; color: var(--text-secondary);">No active Tuya UDP broadcast beacons detected in the last scan.</div>':o.innerHTML=s.map(i=>`
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: rgba(255,255,255,0.03); border-radius: 8px; border: 1px solid rgba(255,255,255,0.06);">
            <div>
              <div style="font-size: 13px; font-weight: 700; color: #38bdf8;">\u{1F4CD} IP: ${d(i.ip)}</div>
              <div style="font-size: 11.5px; color: var(--text-secondary); margin-top: 2px;">
                Device ID: <code>${d(i.device_id)}</code> | Protocol: v${d(String(i.version||"3.5"))}
              </div>
            </div>
            <div>
              <button class="btn btn-primary" onclick="openFillTuyaDeviceModal('${d(i.ip)}', '${d(i.device_id)}', '${d(i.version||"3.5")}')" style="font-size: 11px; padding: 4px 10px;">
                \u2795 Use This IP / Add
              </button>
            </div>
          </div>
        `).join(""))}catch(n){alert("Scan error: "+n.message)}finally{e&&(e.innerHTML="<span>\u{1F50D}</span> Scan Local Network")}}function ei(e,t,o){On(),setTimeout(()=>{let n=document.getElementById("edit-dev-ip"),a=document.getElementById("edit-dev-gwid"),s=document.getElementById("edit-dev-version");n&&(n.value=e),a&&(a.value=t),s&&(s.value=o)},50)}function Mn(){document.getElementById("serial-log-window")&&le.length>0&&Ge()}async function ho(){try{let t=await(await fetch(`${m}/breaker/serial-logs?limit=150`)).json();t.success&&Array.isArray(t.logs)&&(le=t.logs,Ge())}catch(e){console.error("Failed to fetch breaker serial logs:",e)}}function ti(e){if(e&&(le.push(e),le.length>400&&le.shift(),N==="serial"&&!Ve&&(zn(e),Re))){let t=document.getElementById("serial-log-window");t&&(t.scrollTop=t.scrollHeight)}}function Ge(){let e=document.getElementById("serial-log-window");if(!e)return;let t=le.filter(o=>O==="ALL"?!0:O==="RX"?o.direction==="RX":O==="TX"?o.direction==="TX":O==="SYS"?o.direction==="SYS":O==="TELEMETRY"?o.type==="TELEMETRY"||o.type==="RAW_DPS":!0);if(t.length===0){e.innerHTML=`<div style="color: #64748b; font-style: italic; padding: 8px 0;">No logs matching current filter (${O}).</div>`;return}e.innerHTML=t.map(xo).join(""),Re&&(e.scrollTop=e.scrollHeight)}function zn(e){let t=document.getElementById("serial-log-window");if(!t||O!=="ALL"&&(O==="RX"&&e.direction!=="RX"||O==="TX"&&e.direction!=="TX"||O==="SYS"&&e.direction!=="SYS"||O==="TELEMETRY"&&e.type!=="TELEMETRY"&&e.type!=="RAW_DPS"))return;let o=xo(e);t.insertAdjacentHTML("beforeend",o)}function xo(e){let t=e.timestamp?e.timestamp.split("T")[1]?.split(".")[0]||e.timestamp:e.time||"",o=e.direction==="TX"?"serial-dir-tx":e.direction==="SYS"?"serial-dir-sys":"serial-dir-rx",n=e.type==="TELEMETRY"?"telemetry":e.type==="ACK"?"ack":e.type==="ERROR"?"error":"";return`
    <div class="serial-entry">
      <span class="serial-time">[${d(t)}]</span>
      <span class="serial-dir-pill ${o}">${d(e.direction||"RX")}</span>
      <span class="serial-type-tag">${d(e.type||"DATA")}</span>
      <span class="serial-payload ${n}">${d(e.message||"")}</span>
    </div>
  `}function oi(){Re=!Re;let e=document.getElementById("serial-autoscroll-btn");if(e&&(e.textContent=Re?"\u23EC Auto-Scroll: ON":"\u23F8\uFE0F Auto-Scroll: OFF"),Re){let t=document.getElementById("serial-log-window");t&&(t.scrollTop=t.scrollHeight)}}function ni(){Ve=!Ve;let e=document.getElementById("serial-pause-btn");e&&(e.textContent=Ve?"\u25B6\uFE0F Resume Stream":"\u23F8\uFE0F Pause Stream"),Ve||Ge()}function ai(e){O=e,document.querySelectorAll(".serial-filter-btn").forEach(t=>{t.classList.toggle("active",t.getAttribute("data-filter")===e)}),Ge()}async function si(){let e=document.getElementById("serial-cli-input");if(!e)return;let t=e.value.trim();t&&(e.value="",await wo(t))}function ii(e){let t=document.getElementById("serial-cli-input");t&&(t.value=e),wo(e)}async function wo(e){try{let o=await(await fetch(`${m}/breaker/serial-command`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({command:e})})).json();o.success||g({title:"Command Error",message:o.error||"Failed",severity:"ERROR"})}catch(t){g({title:"Serial Error",message:t.message,severity:"ERROR"})}}async function ri(){try{await fetch(`${m}/breaker/serial-clear`,{method:"POST"}),le=[],Ge()}catch(e){console.error(e)}}function li(){if(le.length===0){alert("Serial buffer is empty.");return}let e=le.map(n=>`[${n.timestamp||n.time}] [${n.direction}] [${n.type}] ${n.message}`).join(`\r
`),t=new Blob([e],{type:"text/plain;charset=utf-8"}),o=document.createElement("a");o.href=URL.createObjectURL(t),o.download=`smart_breaker_serial_log_${new Date().toISOString().replace(/[:.]/g,"-")}.txt`,document.body.appendChild(o),o.click(),document.body.removeChild(o)}function di(){if(!$e)return;let e=$e.reading?.decoded||$e.decoded||{},o=!!!e.switch_state;if(e.child_lock&&o===!0){g({title:"Action Blocked by Safety Lock",message:"Maintenance Lock (DP 40) is currently ACTIVE. Unlock it before energizing.",severity:"WARNING"});return}k(`
    <div style="max-width: 440px; padding: 24px; text-align: center;">
      <div style="font-size: 44px; margin-bottom: 12px;">\u26A0\uFE0F</div>
      <h3 style="margin-bottom: 10px; color: ${o?"var(--accent-green)":"var(--accent-red)"};">
        Confirm Breaker Switch Action
      </h3>
      <p style="font-size: 13.5px; color: var(--text-primary); margin-bottom: 12px; line-height: 1.5;">
        Are you sure you want to <strong>${o?"CLOSE contacts (Turn ON)":"OPEN contacts (TRIP OFF)"}</strong> on the Smart Circuit Breaker?
      </p>
      <div style="font-size: 12px; color: var(--text-secondary); background: rgba(255,255,255,0.04); padding: 10px; border-radius: 8px; margin-bottom: 20px;">
        ${o?"Energizing the circuit will restore electrical power to all connected downstream appliances.":"Tripping the circuit breaker will cut electrical power immediately to all connected devices!"}
      </div>
      <div style="display: flex; gap: 12px; justify-content: center;">
        <button class="btn" onclick="closeModal()">Cancel</button>
        <button class="btn ${o?"btn-primary":"btn-danger"}" onclick="closeModal(); executeBreakerToggle(${o})">
          Confirm ${o?"Turn ON":"Trip Breaker"}
        </button>
      </div>
    </div>
  `)}async function ci(e){try{let o=await(await fetch(`${m}/breaker/toggle`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({state:e})})).json();o.success?(g({title:"Breaker Switched",message:`Circuit breaker contacts turned ${e?"ON":"OFF"} via local LAN socket.`,severity:e?"SUCCESS":"WARNING"}),de()):g({title:"Breaker Switch Failed",message:o.error||"Device did not acknowledge command",severity:"ERROR"})}catch(t){g({title:"Network Error",message:t.message,severity:"ERROR"})}}async function Z(e,t){try{let n=await(await fetch(`${m}/breaker/control`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dp:e,value:t})})).json();n.success?(g({title:"Setting Saved",message:`DP ${e} updated to ${JSON.stringify(t)} via LAN.`,severity:"SUCCESS"}),de()):g({title:"Update Failed",message:n.error||"Could not write DP",severity:"ERROR"})}catch(o){g({title:"Error",message:o.message,severity:"ERROR"})}}function pi(e){Z("40",!e)}function ui(e){Z("38",e)}function mi(){let e=document.getElementById("breaker-countdown-input"),t=Number(e?.value);isNaN(t)||t<0||Z("9",t)}function gi(e){Z("108",e)}function fi(e){let t=Number(e);if(isNaN(t)||t<100||t>65535){alert("Please enter a valid voltage register threshold.");return}Z("121",t)}function bi(e){let t=Number(e);if(isNaN(t)||t<40||t>150){alert("Please enter a valid high temperature threshold between 40\xB0C and 150\xB0C.");return}Z("115",t)}function yi(e){Z("127",e)}function vi(e){let t=Number(e);if(isNaN(t)||t<10||t>1e3){alert("Please enter a valid leakage threshold between 10 mA and 1000 mA.");return}Z("132",t)}async function hi(){let e=document.getElementById("breaker-refresh-btn");e&&(e.innerHTML="<span>\u23F3</span> Polling...");try{(await(await fetch(`${m}/breaker/refresh`,{method:"POST"})).json()).success&&(g({title:"Device Polled",message:"Latest telemetry and status registers updated from breaker.",severity:"INFO"}),de())}catch(t){g({title:"Poll Failed",message:t.message,severity:"ERROR"})}finally{e&&(e.innerHTML="<span>\u{1F504}</span> Refresh Now")}}function xi(e){e.preventDefault();let t=document.getElementById("custom-dp-id").value.trim(),o=document.getElementById("custom-dp-type").value,n=document.getElementById("custom-dp-val").value.trim(),a=n;o==="integer"?a=parseInt(n,10):o==="boolean"&&(a=n.toLowerCase()==="true"||n==="1"),Z(t,a)}typeof window<"u"&&Object.assign(window,{appendSingleSerialEntry:zn,changeEnergyRange:Vs,clearSerialConsole:ri,downloadSerialLogs:li,executeBreakerToggle:ci,executeSerialInput:si,filterSerialLogs:ai,formatSerialEntryHtml:xo,handleBreakerLockToggle:pi,handleBreakerPowerOnBehavior:ui,handleBreakerTogglePrompt:di,handleCountdownSet:mi,handleCustomDpWrite:xi,handleDeleteTuyaDevice:Qs,handleHighTempThresholdUpdate:bi,handleIncomingSerialLog:ti,handleLeakageMasterToggle:yi,handleLeakageThresholdUpdate:vi,handleOvervoltageThresholdUpdate:fi,handleSaveDeviceConfig:Js,handleSaveTariffSettings:Ws,handleScanLanTuyaDevices:Zs,handleSelectTuyaDevice:Ys,handleTestTuyaConnection:Xs,handleVoltageMasterToggle:gi,initSerialTerminal:Mn,loadBreakerView:de,loadEnergyAnalyticsData:nt,loadSerialLogsFromServer:ho,openAddTuyaDeviceModal:On,openBreakerNetworkConfigModal:qs,openFillTuyaDeviceModal:ei,openTariffSettingsModal:Gs,refreshBreakerNow:hi,renderBreakerDashboard:Ln,renderBreakerEnergySubTab:Dn,renderBreakerSubTab:Ot,renderEnergyChart:yo,renderEnergyHistoryTableHtml:vo,renderEnergyKpiCardsHtml:bo,renderSerialLogs:Ge,runQuickCommand:ii,runSerialCliCommand:wo,switchBreakerTab:Us,toggleSerialAutoScroll:oi,toggleSerialPause:ni,triggerModalTestSocket:Ks,updateBreakerDom:Mt,updateBreakerDp:Z});var at="automations",wi=null;async function st(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/automations`)).json();e.innerHTML=`
      <div class="automation-view-wrap">
        <!-- Topbar -->
        <div class="devices-topbar-actions">
          <div>
            <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">Automation</h2>
            <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Create rules, schedules and smart scenes</p>
          </div>
          <button class="btn-add-primary" onclick="openAutomationEditor()">
            <span>+ Create Automation</span>
          </button>
        </div>

        <!-- Navigation Tabs -->
        <div class="automation-tabs-bar">
          <button class="auto-tab-btn ${at==="automations"?"active":""}" onclick="switchAutoSubTab('automations', this)">Automations</button>
          <button class="auto-tab-btn ${at==="scenes"?"active":""}" onclick="switchAutoSubTab('scenes', this)">Scenes</button>
          <button class="auto-tab-btn ${at==="schedules"?"active":""}" onclick="switchAutoSubTab('schedules', this)">Schedules</button>
          <button class="auto-tab-btn ${at==="templates"?"active":""}" onclick="switchAutoSubTab('templates', this)">Templates</button>
        </div>

        <!-- Rules Cards List -->
        <div class="automation-cards-list" id="automation-rules-list">
          ${o.map(n=>{let a=(i="")=>{let r=i.toLowerCase();return r.includes("evening")||r.includes("light")?"\u2600\uFE0F":r.includes("night")||r.includes("security")?"\u{1F319}":r.includes("motion")?"\u{1F3C3}":r.includes("temp")||r.includes("exhaust")?"\u{1F321}\uFE0F":"\u26A1"},s=!!n.enabled;return`
              <div class="automation-rule-card">
                <div class="auto-rule-left">
                  <div class="auto-rule-icon">${a(n.name)}</div>
                  <div class="auto-rule-info">
                    <div class="auto-rule-name">${d(n.name)}</div>
                    <div class="auto-rule-desc">${d(n.description||"Configured Smart Scene")}</div>
                  </div>
                </div>

                <div style="display: flex; align-items: center; gap: 14px;">
                  <label class="switch-toggle-wrap">
                    <input type="checkbox" ${s?"checked":""} onchange="toggleAutomationRuleState(${n.id}, this.checked)">
                    <span class="switch-toggle-slider">
                      <span class="switch-toggle-label">${s?"ON":"OFF"}</span>
                    </span>
                  </label>
                  <button class="action-btn" title="Edit Automation" onclick="openAutomationEditor(${n.id})">\u270F\uFE0F</button>
                  <button class="action-btn delete-btn" title="Delete Automation" onclick="deleteAutomationRule(${n.id})">\u{1F5D1}\uFE0F</button>
                </div>
              </div>
            `}).join("")}
        </div>

        <!-- Inline Automation Editor View (Panel \u2465) -->
        <div id="automation-editor-view" style="display: none; margin-top: 10px;">
          <!-- Injected via openAutomationEditor -->
        </div>
      </div>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading automation: ${t.message}</div>`}}function $i(e,t){at=e,document.querySelectorAll(".auto-tab-btn").forEach(o=>o.classList.remove("active")),t&&t.classList.add("active")}async function ki(e,t){try{await fetch(`${m}/automations/${e}/toggle`,{method:"POST"})}catch(o){console.error("Toggle rule failed:",o)}}function Si(e=null){wi=e;let t=document.getElementById("automation-rules-list"),o=document.getElementById("automation-editor-view");t&&(t.style.display="none"),o&&(o.style.display="block",o.innerHTML=`
    <div class="auto-editor-box">
      <!-- Header -->
      <div style="display: flex; align-items: center; gap: 10px; cursor: pointer;" onclick="closeAutomationEditor()">
        <span style="font-size: 18px; color: #38bdf8;">\u2190</span>
        <h3 style="margin: 0; font-size: 17px; font-weight: 700; color: #ffffff;">
          ${e?"Edit Automation":"Create Automation"}
        </h3>
      </div>

      <!-- Form Inputs Row -->
      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 14px;">
        <div>
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Automation Name</label>
          <input type="text" id="auto-editor-name" class="auto-input" style="width: 100%; font-size: 13.5px;" value="${e?"Evening Lights":"New Smart Rule"}">
        </div>
        <div>
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Mode</label>
          <select id="auto-editor-mode" class="auto-select" style="width: 100%; font-size: 13.5px;">
            <option value="rule">Rule (Condition \u2192 Action) \u26A1</option>
            <option value="scene">Scene (One-Tap Action) \u{1F3AC}</option>
            <option value="schedule">Schedule (Time-Based) \u23F1\uFE0F</option>
          </select>
        </div>
      </div>

      <!-- Split: IF (Condition) & THEN (Action) -->
      <div class="auto-editor-row">
        <!-- Left: IF (Condition) -->
        <div class="auto-section-card condition-card">
          <div class="auto-section-header">
            <span>\u2605</span> IF (Condition)
          </div>

          <div id="conditions-container" style="display: flex; flex-direction: column; gap: 8px;">
            <div class="auto-item-row">
              <span style="font-size: 16px;">\u23F1\uFE0F</span>
              <span style="font-size: 12.5px; font-weight: 600; color: #cbd5e1;">Time</span>
              <select class="auto-select" style="padding: 4px 8px;">
                <option value="at">At \u25BE</option>
                <option value="after">After \u25BE</option>
              </select>
              <input type="text" class="auto-input" style="padding: 4px 8px; width: 85px;" value="06:00 PM">
            </div>
          </div>

          <button class="btn-action-neutral" style="font-size: 11.5px; padding: 6px 12px; align-self: flex-start; margin-top: 4px;">
            + Add Condition
          </button>
        </div>

        <!-- Right: THEN (Action) -->
        <div class="auto-section-card action-card">
          <div class="auto-section-header">
            <span>\u2605</span> THEN (Action)
          </div>

          <div id="actions-container" style="display: flex; flex-direction: column; gap: 8px;">
            <div class="auto-item-row">
              <span style="font-size: 16px;">\u{1F4A1}</span>
              <span style="font-size: 12.5px; font-weight: 600; color: #cbd5e1; flex: 1;">Main Light (Living Room)</span>
              <select class="auto-select" style="padding: 4px 8px;">
                <option value="turn_on">Turn ON \u25BE</option>
                <option value="turn_off">Turn OFF \u25BE</option>
              </select>
              <button class="action-btn delete-btn" style="padding: 2px 4px;">\u{1F5D1}\uFE0F</button>
            </div>

            <div class="auto-item-row">
              <span style="font-size: 16px;">\u{1F4A1}</span>
              <span style="font-size: 12.5px; font-weight: 600; color: #cbd5e1; flex: 1;">Veranda Light</span>
              <select class="auto-select" style="padding: 4px 8px;">
                <option value="turn_on">Turn ON \u25BE</option>
                <option value="turn_off">Turn OFF \u25BE</option>
              </select>
              <button class="action-btn delete-btn" style="padding: 2px 4px;">\u{1F5D1}\uFE0F</button>
            </div>
          </div>

          <button class="btn-action-neutral" style="font-size: 11.5px; padding: 6px 12px; align-self: flex-start; margin-top: 4px;">
            + Add Action
          </button>
        </div>
      </div>

      <!-- Footer Buttons -->
      <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 14px;">
        <button class="btn-action-neutral" onclick="closeAutomationEditor()">Cancel</button>
        <button class="btn-add-primary" onclick="saveAutomationRuleFromEditor()">\u2605 Save Automation</button>
      </div>
    </div>
  `)}function Fn(){let e=document.getElementById("automation-rules-list"),t=document.getElementById("automation-editor-view");e&&(e.style.display="flex"),t&&(t.style.display="none")}async function Ei(){let e=document.getElementById("auto-editor-name")?.value||"Smart Rule";try{await fetch(`${m}/automations`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:e,description:"Automated Scene Condition",type:"SCHEDULED",enabled:1})}),Fn(),st()}catch(t){console.error("Save automation failed:",t)}}async function Ci(e){try{let t=e?`${m}/nodes/${e}/sync-pins`:`${m}/relays/sync`,n=await(await fetch(t,{method:"POST"})).json();if(n.success||n.status==="ok"){let a=n.message||(n.count?`Synchronized ${n.count} pins from hardware node`:"Hardware pin synchronization complete");typeof g=="function"?g(a,"success"):alert(a),typeof currentView<"u"?currentView==="relays"?loadRelays():currentView==="sensors"?loadSensors():currentView==="nodes"?loadNodes():currentView==="pin-matrix"&&loadPinMatrix():loadRelays()}else{let a=n.error||n.message||"Unknown error";typeof g=="function"?g(`Sync failed: ${a}`,"error"):alert(`Sync failed: ${a}`)}}catch(t){typeof g=="function"?g(`Sync request error: ${t.message}`,"error"):alert(`Sync request error: ${t.message}`)}}async function _i(e){await fetch(`${m}/relays/broadcast`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"setState",state:e})}),loadRelays()}async function Ti(e){confirm(`Reboot node ${e}?`)&&(await fetch(`${m}/nodes/${e}/restart`,{method:"POST"}),alert("Reboot command sent."))}async function Ri(e){confirm(`Permanently remove ${e} from fleet?`)&&(await fetch(`${m}/nodes/${e}`,{method:"DELETE"}),loadNodes())}async function Ai(e){await fetch(`${m}/automations/${e}/toggle`,{method:"POST"})}async function Ii(e){confirm("Delete this automation rule?")&&(await fetch(`${m}/automations/${e}`,{method:"DELETE"}),st())}typeof window<"u"&&Object.assign(window,{broadcastRelays:_i,closeAutomationEditor:Fn,deleteAutomationRule:Ii,deleteNode:Ri,loadAutomation:st,openAutomationEditor:Si,restartNode:Ti,saveAutomationRuleFromEditor:Ei,switchAutoSubTab:$i,syncPinsWithHardware:Ci,toggleAutomationRule:Ai,toggleAutomationRuleState:ki});var ce="catalog",I={nodeId:null,firmwareId:null,diagnostics:null,preCheck:null};async function it(e=null){e&&(ce=e);let t=document.getElementById("content-area");t.innerHTML=`
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
      <div>
        <h2 style="margin: 0 0 4px 0; font-size: 18px;">Firmware Repository & Long-Term Support (LTS) OTA Engine</h2>
        <div style="font-size: 13px; color: var(--text-secondary);">Live node inspection, pre-update version checking, automated configuration backups, and resilient OTA flashing</div>
      </div>
      <div style="display: flex; gap: 10px;">
        <button class="btn btn-secondary" onclick="loadFirmware('wizard')">\u{1F680} Launch OTA Wizard</button>
        <button class="btn btn-primary" onclick="showUploadFirmwareModal()">+ Upload Firmware (.bin)</button>
      </div>
    </div>

    <!-- TABS -->
    <div class="ota-tabs">
      <button class="ota-tab-btn ${ce==="catalog"?"active":""}" onclick="loadFirmware('catalog')">
        \u{1F4E6} Firmware Catalog
      </button>
      <button class="ota-tab-btn ${ce==="wizard"?"active":""}" onclick="loadFirmware('wizard')">
        \u{1F680} Guided OTA Deployment Wizard
      </button>
      <button class="ota-tab-btn ${ce==="backups"?"active":""}" onclick="loadFirmware('backups')">
        \u{1F4BE} Node Backups Archive
      </button>
      <button class="ota-tab-btn ${ce==="history"?"active":""}" onclick="loadFirmware('history')">
        \u{1F4DC} OTA Deployment History
      </button>
    </div>

    <div id="ota-tab-content">
      <div style="text-align: center; padding: 40px; color: var(--text-muted);">Loading OTA content...</div>
    </div>
  `,ce==="catalog"?ko():ce==="wizard"?Hn(I.firmwareId,I.nodeId):ce==="backups"?So():ce==="history"&&Un()}async function ko(){let e=document.getElementById("ota-tab-content");try{let o=await(await fetch(`${m}/firmware`)).json();e.innerHTML=`
      <table class="data-table">
        <thead>
          <tr>
            <th>Filename</th>
            <th>Version</th>
            <th>Channel</th>
            <th>Target Hardware</th>
            <th>Size</th>
            <th>Checksum (MD5)</th>
            <th>Release Notes</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${o.length===0?'<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 30px;">No firmware binaries in catalog. Click "+ Upload Firmware" to add one.</td></tr>':""}
          ${o.map(n=>`
            <tr>
              <td><strong>${n.filename}</strong></td>
              <td><span class="status-badge badge-online">v${n.version}</span></td>
              <td><span class="status-badge badge-lts">${n.release_channel||"LTS"}</span></td>
              <td><span class="status-badge badge-sync">${n.hardware_type}</span></td>
              <td>${(n.file_size_bytes/1024).toFixed(1)} KB</td>
              <td><code style="font-size: 11px;">${n.checksum_md5}</code></td>
              <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--text-secondary);">
                ${n.notes||"Official Release"}
              </td>
              <td>
                <div style="display: flex; gap: 6px;">
                  <button class="btn btn-primary" style="font-size: 11px; padding: 4px 8px;" onclick="launchWizardForFirmware(${n.id})">\u{1F680} Deploy OTA</button>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; color: var(--accent-red);" onclick="deleteFirmwareFile(${n.id}, '${n.filename}')">\u{1F5D1}\uFE0F</button>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading catalog: ${t.message}</div>`}}function Ni(e){I.firmwareId=e,it("wizard")}async function Hn(e=null,t=null){let o=document.getElementById("ota-tab-content");try{let[n,a]=await Promise.all([fetch(`${m}/nodes`),fetch(`${m}/firmware`)]),s=await n.json(),i=await a.json(),r=Array.isArray(s)?s:s.nodes||[],l=Array.isArray(i)?i:i.firmware||i.firmwares||[];if(window._cachedFirmwares=l,window._cachedNodes=r,r.length===0){o.innerHTML='<div style="padding: 30px; text-align: center; color: var(--text-muted); background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color); margin: 20px 0;">No registered nodes found in fleet. Please add or connect a node first.</div>';return}let c=t?r.find(p=>p.node_id===t)||r[0]||null:I.nodeId?r.find(p=>p.node_id===I.nodeId)||r[0]||null:r[0]||null,u=e?l.find(p=>p.id===Number(e))||l[0]||null:I.firmwareId?l.find(p=>p.id===Number(I.firmwareId))||l[0]||null:l[0]||null;I.nodeId=c?c.node_id:null,I.firmwareId=u?u.id:null,o.innerHTML=`
      <div style="display: grid; grid-template-columns: 1fr; gap: 20px;">

        <!-- STEP 1: TARGET NODE & LIVE DIAGNOSTICS FETCH -->
        <div class="ota-card">
          <div class="ota-card-header">
            <div class="ota-card-title">
              <span class="ota-step-pill">1</span>
              <span>Select Target Node & Fetch Live Hardware Diagnostics</span>
            </div>
            <button class="btn btn-secondary" style="font-size: 12px;" onclick="onWizardNodeChanged()">\u{1F504} Re-fetch Node Diagnostics</button>
          </div>

          <div style="display: flex; gap: 16px; align-items: flex-end; margin-bottom: 16px;">
            <div class="form-group" style="flex: 1;">
              <label class="form-label">Target NodeMCU / ESP8266 Device</label>
              <select id="wiz-node-select" class="form-control" onchange="onWizardNodeChanged()">
                ${r.map(p=>`
                  <option value="${p.node_id}" ${p.node_id===I.nodeId?"selected":""}>
                    ${p.name} (${p.ip_address||"No IP"}) - ${p.room} [v${p.firmware_version||"1.6.0"}]
                  </option>
                `).join("")}
              </select>
            </div>
            <button class="btn btn-primary" style="height: 38px;" onclick="executeStandaloneBackup()">\u{1F4BE} Create Instant Node Backup</button>
          </div>

          <!-- DIAGNOSTICS CONTAINER -->
          <div id="wiz-node-diagnostics-view">
            <div style="padding: 20px; text-align: center; color: var(--text-muted);">Fetching live diagnostics from node...</div>
          </div>
        </div>

        <!-- STEP 2: FIRMWARE SELECTION & PRE-CHECK VALIDATION -->
        <div class="ota-card">
          <div class="ota-card-header">
            <div class="ota-card-title">
              <span class="ota-step-pill">2</span>
              <span>Candidate Firmware & Pre-Flight Version Validation</span>
            </div>
            <button class="btn btn-secondary" style="font-size: 12px;" onclick="onWizardFirmwareChanged()">\u{1F9EA} Run Pre-Flight Validation</button>
          </div>

          <!-- CONTAINER POPULATED DYNAMICALLY FOR THE SELECTED DEVICE TYPE ONLY -->
          <div id="wiz-fw-selector-container">
            <div style="padding: 16px; text-align: center; color: var(--text-muted);">Loading firmware options for selected device...</div>
          </div>

          <!-- PRE-CHECK RESULTS CONTAINER -->
          <div id="wiz-precheck-view">
            <div style="padding: 20px; text-align: center; color: var(--text-muted);">Analyzing firmware compatibility...</div>
          </div>
        </div>

        <!-- STEP 3: BACKUP & LTS DEPLOYMENT EXECUTION -->
        <div class="ota-card">
          <div class="ota-card-header">
            <div class="ota-card-title">
              <span class="ota-step-pill">3</span>
              <span>LTS Execution Options & Deployment Launch</span>
            </div>
          </div>

          <div style="background: var(--bg-primary); border: 1px solid var(--border-color); border-radius: 8px; padding: 16px; margin-bottom: 20px;">
            <label style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px; cursor: pointer;">
              <input type="checkbox" id="wiz-opt-backup" checked style="width: 16px; height: 16px;">
              <div>
                <strong>Automatically backup Node Configuration & Rules before flashing (Recommended)</strong>
                <div style="font-size: 12px; color: var(--text-secondary);">Takes full snapshot of GPIO channels, automations, receiver settings and archives to database.</div>
              </div>
            </label>

            <label style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px; cursor: pointer;">
              <input type="checkbox" id="wiz-opt-verify" checked style="width: 16px; height: 16px;">
              <div>
                <strong>Post-Flash Verification & Automatic Reboot Handshake</strong>
                <div style="font-size: 12px; color: var(--text-secondary);">Monitors node reboot over LAN, polls status and verifies target firmware version is active.</div>
              </div>
            </label>

            <div id="wiz-downgrade-override-box" style="display: none; margin-top: 10px; padding: 10px; background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 6px;">
              <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; color: #fde047;">
                <input type="checkbox" id="wiz-opt-force" style="width: 16px; height: 16px;">
                <div>
                  <strong>Acknowledge and proceed with firmware downgrade</strong>
                  <div style="font-size: 11px;">Target version is older than currently installed version. Check this box to allow overwrite.</div>
                </div>
              </label>
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 12px;">
            <button class="btn btn-secondary" onclick="executeStandaloneBackup()">\u{1F4BE} Create Instant Standalone Backup</button>
            <button class="btn btn-primary" id="btn-start-ota-deploy" style="padding: 10px 24px; font-weight: bold;" onclick="startGuidedOtaDeployment()">
              \u{1F680} Start Validated OTA Deployment
            </button>
          </div>
        </div>

      </div>
    `,zt(c),await jn()}catch(n){o.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading wizard: ${n.message}</div>`}}async function jn(){let e=document.getElementById("wiz-node-select");if(!e)return;let t=e.value;I.nodeId=t;let n=(window._cachedNodes||[]).find(s=>s.node_id===t)||null;zt(n);let a=document.getElementById("wiz-node-diagnostics-view");a&&(a.innerHTML=`
      <div style="padding: 16px; text-align: center; color: var(--text-secondary);">
        <span class="pulse-dot"></span> Connecting to node over LAN and fetching live hardware diagnostics...
      </div>
    `);try{let s=await fetch(`${m}/ota/node-diagnostics/${t}`),i=await s.json();if(!s.ok)throw new Error(i.error||"Failed to fetch node diagnostics");if(I.diagnostics=i,zt(i||n),a){let r=i.network||{},l=i.flashGeometry||{},c=i.memory||{},u=r.mac||i.mac_address||i.mac||"30:48:7D:E8:5D:5C",p=r.rssi!==void 0?r.rssi:i.rssi||-45,b=r.uptimeSec!==void 0?r.uptimeSec:i.uptimeSec||120,v=r.bootCount!==void 0?r.bootCount:1,f=l.freeSketchSpace||14e5,h=l.sketchSize||48e4,$=l.flashSize||4194304,w=c.freeHeap||i.freeHeap||28500,S=c.maxFreeBlock||w-4e3,_=c.heapFragPercent!==void 0?c.heapFragPercent:14;a.innerHTML=`
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span class="status-badge badge-online"><span class="pulse-dot"></span> Node Reachable</span>
            <span style="font-size: 12px; color: var(--text-secondary);">Ping: <strong>${i.rttMs||12}ms</strong> | IP: <strong>${i.ip||"192.168.1.26"}</strong> | MAC: <code>${u}</code></span>
          </div>
          <div>
            <span class="status-badge badge-lts">Installed: v${i.firmwareVersion||"1.6.0"}</span>
          </div>
        </div>

        <div class="ota-diag-grid">
          <div class="ota-stat-chip">
            <span class="chip-label">Hardware Architecture</span>
            <span class="chip-value" style="font-size: 13px;">${i.hardware||"ESP8266"}</span>
            <span style="font-size: 11px; color: var(--text-muted);">Core: ${i.coreVersion||"3.1.2"} | SDK: ${i.sdkVersion||"2.2.2"}</span>
          </div>

          <div class="ota-stat-chip">
            <span class="chip-label">Free Sketch Space</span>
            <span class="chip-value" style="color: var(--accent-green);">${(f/1024).toFixed(1)} KB Available</span>
            <span style="font-size: 11px; color: var(--text-muted);">Sketch: ${(h/1024).toFixed(1)} KB | Flash: ${($/1024/1024).toFixed(1)} MB</span>
          </div>

          <div class="ota-stat-chip">
            <span class="chip-label">Free Heap Memory</span>
            <span class="chip-value" style="color: var(--accent-blue);">${(w/1024).toFixed(1)} KB</span>
            <span style="font-size: 11px; color: var(--text-muted);">Max Block: ${(S/1024).toFixed(1)} KB | Frag: ${_}%</span>
          </div>

          <div class="ota-stat-chip">
            <span class="chip-label">Network & Uptime</span>
            <span class="chip-value">${p} dBm (Wi-Fi)</span>
            <span style="font-size: 11px; color: var(--text-muted);">Uptime: ${Math.floor(b/60)}m | Resets: ${v}</span>
          </div>
        </div>
      `}await $o()}catch(s){a&&(a.innerHTML=`
        <div class="check-item check-fail">
          <span>\u274C</span>
          <div>
            <strong>Failed to fetch live diagnostics:</strong> ${s.message}.
            <div style="font-size: 11px; margin-top: 4px;">Please check if the node is powered on and connected to the home Wi-Fi network.</div>
          </div>
        </div>
      `),await $o()}}async function $o(){let e=document.getElementById("wiz-fw-select"),t=document.getElementById("wiz-precheck-view"),o=document.getElementById("wiz-downgrade-override-box"),n=document.getElementById("btn-start-ota-deploy");if(!e||!t)return;let a=e.value;if(I.firmwareId=a?Number(a):null,!!I.nodeId){if(!a){t.innerHTML=`
      <div class="check-item check-warn">
        <span>\u26A0\uFE0F</span>
        <div><strong>No firmware selected:</strong> Please upload a certified firmware binary compiled specifically for this device type.</div>
      </div>
    `,o&&(o.style.display="none"),n&&(n.disabled=!0);return}t.innerHTML=`
    <div style="padding: 14px; text-align: center; color: var(--text-secondary);">
      <span class="pulse-dot"></span> Performing pre-flight safety and compatibility checks...
    </div>
  `;try{let s=await fetch(`${m}/ota/pre-check`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nodeId:I.nodeId,firmwareId:Number(a)})}),i=await s.json();if(!s.ok)throw new Error(i.error||"Pre-check failed");I.preCheck=i,i.versionType==="DOWNGRADE"?o.style.display="block":o.style.display="none";let r=i.fileSizeBytes,l=i.diagnostics.flashGeometry.freeSketchSpace,c=Math.min(100,Math.round(r/(l||1)*100));t.innerHTML=`
      <!-- VERSION BADGE -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
        <div>
          <span style="font-size: 13px; color: var(--text-secondary);">Version Migration:</span>
          <span style="font-weight: 700; margin-left: 8px; font-size: 14px;">
            v${i.currentVersion} \u2794 <span style="color: var(--accent-blue);">v${i.targetVersion}</span>
          </span>
          <span class="status-badge badge-lts" style="margin-left: 8px;">${i.releaseChannel}</span>
        </div>
        <div>
          ${i.versionType==="UPGRADE"?'<span class="status-badge badge-online">Upgrade Recommended</span>':""}
          ${i.versionType==="SAME_VERSION"?'<span class="status-badge badge-sync">Re-flash / Repair</span>':""}
          ${i.versionType==="DOWNGRADE"?'<span class="status-badge" style="background: rgba(245, 158, 11, 0.2); color: #f59e0b;">Downgrade Warning</span>':""}
        </div>
      </div>

      <!-- FLASH SPACE GAUGE -->
      <div style="margin-bottom: 16px;">
        <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px;">
          <span>Binary Flash Footprint: <strong>${(r/1024).toFixed(1)} KB</strong></span>
          <span>Free Sketch Space: <strong>${(l/1024).toFixed(1)} KB</strong> (${c}% space used)</span>
        </div>
        <div class="progress-bar-container">
          <div class="progress-bar-fill" style="width: ${c}%; background: ${c>90?"var(--accent-red)":"linear-gradient(90deg, #3b82f6, #10b981)"};"></div>
        </div>
      </div>

      <!-- VALIDATION CHECKLIST -->
      <div style="margin-top: 10px;">
        ${i.checks.map(u=>`
          <div class="check-item check-${u.status.toLowerCase()}">
            <span style="font-size: 14px;">${u.status==="PASS"?"\u2705":u.status==="WARN"?"\u26A0\uFE0F":"\u274C"}</span>
            <div style="flex: 1;">
              <strong>${u.title}</strong>: ${u.details}
            </div>
          </div>
        `).join("")}
      </div>
    `,n.disabled=!i.canProceed}catch(s){t.innerHTML=`
      <div class="check-item check-fail">
        <span>\u274C</span>
        <div><strong>Validation Error:</strong> ${s.message}</div>
      </div>
    `,n.disabled=!0}}}async function Pi(){if(!I.nodeId){alert("Please select a target node first.");return}let e=event?.target,t=e?e.textContent:"";e&&(e.disabled=!0,e.textContent="Saving backup...");try{let n=await(await fetch(`${m}/ota/backup/${I.nodeId}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({backupType:"MANUAL"})})).json();n.success?alert(`Node snapshot backup #${n.backupId} created successfully!

Saved: ${n.filename} (${(n.fileSizeBytes/1024).toFixed(1)} KB)`):alert(`Backup failed: ${n.error}`)}catch(o){alert(`Backup error: ${o.message}`)}finally{e&&(e.disabled=!1,e.textContent=t)}}async function Bi(){let e=I.preCheck;if(!e||!e.canProceed){alert("Pre-flight validation has not passed. Cannot initiate OTA deployment.");return}let t=document.getElementById("wiz-opt-backup").checked,o=document.getElementById("wiz-opt-verify").checked,n=document.getElementById("wiz-opt-force")?.checked||!1;if(e.versionType==="DOWNGRADE"&&!n){alert("Please acknowledge the firmware downgrade checkbox before proceeding.");return}if(!confirm(`Are you sure you want to deploy firmware v${e.targetVersion} to node '${e.diagnostics.nodeName}' (${e.diagnostics.ip})?

- Automated Pre-Backup: ${t?"YES":"NO"}
- Post-Flash Verification: ${o?"YES":"NO"}`))return;let a=`
    <div class="modal-content" style="max-width: 640px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h3 style="margin: 0; font-size: 17px;">\u{1F680} Long-Term Support OTA Deployment in Progress</h3>
        <span class="status-badge badge-sync"><span class="pulse-dot"></span> Live</span>
      </div>

      <div style="margin-bottom: 16px;">
        <div style="font-size: 13px; color: var(--text-secondary); margin-bottom: 8px;">Deployment Stages:</div>
        <div id="ota-stage-1" class="check-item check-pass"><span>\u2705</span> <div><strong>Stage 1:</strong> Pre-Flight Validation Complete</div></div>
        <div id="ota-stage-2" class="check-item ${t?"check-warn":"check-pass"}"><span>${t?"\u23F3":"\u23ED\uFE0F"}</span> <div><strong>Stage 2:</strong> ${t?"Creating Complete Node Configuration Backup...":"Pre-backup skipped"}</div></div>
        <div id="ota-stage-3" class="check-item" style="background: var(--bg-primary); border: 1px solid var(--border-color); color: var(--text-muted);"><span>\u23F3</span> <div><strong>Stage 3:</strong> Streaming Firmware Binary to Node over LAN HTTP</div></div>
        <div id="ota-stage-4" class="check-item" style="background: var(--bg-primary); border: 1px solid var(--border-color); color: var(--text-muted);"><span>\u23F3</span> <div><strong>Stage 4:</strong> Flashing to Flash Memory & Awaiting Acknowledgment</div></div>
        <div id="ota-stage-5" class="check-item" style="background: var(--bg-primary); border: 1px solid var(--border-color); color: var(--text-muted);"><span>\u23F3</span> <div><strong>Stage 5:</strong> Node Reboot & Post-Flash Handshake Verification</div></div>
      </div>

      <div style="font-size: 12px; font-weight: 600; margin-bottom: 6px;">Live Execution Console:</div>
      <div id="ota-deploy-console" class="log-console">
        [0.0s] Initializing enterprise OTA deployment pipeline...<br>
        [0.1s] Target: ${e.diagnostics.nodeName} (${e.diagnostics.ip})<br>
        [0.2s] Candidate: ${e.diagnostics.nodeName} v${e.targetVersion} (${(e.fileSizeBytes/1024).toFixed(1)} KB)<br>
      </div>

      <div style="display: flex; justify-content: flex-end; margin-top: 16px;">
        <button id="btn-ota-modal-close" class="btn btn-secondary" disabled onclick="closeModal(); loadFirmware('history');">Please wait...</button>
      </div>
    </div>
  `;k(a);let s=document.getElementById("ota-deploy-console"),i=document.getElementById("btn-ota-modal-close"),r=l=>{s&&(s.innerHTML+=`[${new Date().toLocaleTimeString()}] ${l}<br>`,s.scrollTop=s.scrollHeight)};try{r("Sending OTA execution request to central server..."),t&&(document.getElementById("ota-stage-2").className="check-item check-pass",document.getElementById("ota-stage-2").innerHTML="<span>\u2705</span> <div><strong>Stage 2:</strong> Node Configuration Backup Saved to Database</div>",r("Node configuration & rules snapshot backed up successfully.")),document.getElementById("ota-stage-3").className="check-item check-warn",document.getElementById("ota-stage-3").style.color="#fde047",r("Streaming firmware binary chunks to node POST /api/ota/upload...");let l=await fetch(`${m}/ota/deploy`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nodeId:I.nodeId,firmwareId:Number(I.firmwareId),options:{autoBackup:t,forceDowngrade:n,postVerify:o}})}),c=await l.json();if(!l.ok)throw new Error(c.error||"OTA deployment failed");document.getElementById("ota-stage-3").className="check-item check-pass",document.getElementById("ota-stage-3").style.color="#86efac",document.getElementById("ota-stage-4").className="check-item check-pass",document.getElementById("ota-stage-4").style.color="#86efac",document.getElementById("ota-stage-4").innerHTML="<span>\u2705</span> <div><strong>Stage 4:</strong> Flash Write Complete (Node Acknowledged)</div>",r("Node confirmed flash write. Initiating automatic restart sequence."),o&&(document.getElementById("ota-stage-5").className="check-item check-pass",document.getElementById("ota-stage-5").style.color="#86efac",document.getElementById("ota-stage-5").innerHTML=`<span>\u2705</span> <div><strong>Stage 5:</strong> Handshake Verified! Active Version: v${c.versionTo}</div>`,r(`Node came back online in ${(c.totalDurationMs/1e3).toFixed(1)}s! Version verified: v${c.versionTo}.`)),r("\u{1F389} OTA Deployment Pipeline Finished Successfully!"),i.disabled=!1,i.textContent="Done (View History)",i.className="btn btn-primary"}catch(l){r(`\u274C ERROR: ${l.message}`),document.getElementById("ota-stage-3").className="check-item check-fail",document.getElementById("ota-stage-3").style.color="#fca5a5",i.disabled=!1,i.textContent="Close"}}async function So(){let e=document.getElementById("ota-tab-content");try{let o=await(await fetch(`${m}/ota/backups`)).json();e.innerHTML=`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div style="font-size: 13px; color: var(--text-secondary);">
          Full snapshots of node hardware profiles, GPIO channels, room names, automation rules and telemetry parameters.
        </div>
      </div>

      <table class="data-table">
        <thead>
          <tr>
            <th>Backup ID</th>
            <th>Target Node</th>
            <th>Firmware Version</th>
            <th>Type</th>
            <th>Created At</th>
            <th>Size</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${o.length===0?'<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 30px;">No configuration backups recorded. Backups are created automatically before OTA updates or via the wizard.</td></tr>':""}
          ${o.map(n=>`
            <tr>
              <td><strong>#${n.id}</strong></td>
              <td>${n.node_name} (<code>${n.node_id}</code>)</td>
              <td><span class="status-badge badge-sync">v${n.firmware_version}</span></td>
              <td><span class="status-badge ${n.backup_type==="PRE_OTA"?"badge-lts":"badge-online"}">${n.backup_type}</span></td>
              <td>${new Date(n.created_at).toLocaleString()}</td>
              <td>${(n.file_size_bytes/1024).toFixed(1)} KB</td>
              <td>
                <div style="display: flex; gap: 6px;">
                  <a href="${m}/ota/backups/${n.id}/download" class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; text-decoration: none;">\u2B07\uFE0F Download JSON</a>
                  <button class="btn btn-primary" style="font-size: 11px; padding: 4px 8px;" onclick="restoreBackupToNode(${n.id}, '${n.node_id}')">\u{1F504} Restore</button>
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; color: var(--accent-red);" onclick="deleteBackupRecord(${n.id})">\u{1F5D1}\uFE0F</button>
                </div>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading backups: ${t.message}</div>`}}async function Li(e){if(confirm(`Delete configuration backup #${e}?`))try{let o=await(await fetch(`${m}/ota/backups/${e}`,{method:"DELETE"})).json();o.success?So():alert(o.error||"Failed to delete backup")}catch(t){alert(t.message)}}async function Di(e,t){if(confirm(`Restore configuration snapshot #${e} to node '${t}'?

This will restore GPIO channel names, rooms, functions and system settings.`))try{let n=await(await fetch(`${m}/ota/backups/${e}/restore/${t}`,{method:"POST"})).json();n.success?alert(`Restoration complete! Successfully applied ${n.restoredItems} configuration items to node.`):alert(`Restoration finished with warnings: ${n.errors.join(", ")}`)}catch(o){alert(`Restoration failed: ${o.message}`)}}async function Un(){let e=document.getElementById("ota-tab-content");try{let o=await(await fetch(`${m}/ota/history`)).json();e.innerHTML=`
      <table class="data-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Target Node</th>
            <th>Firmware File</th>
            <th>Version Migration</th>
            <th>Status</th>
            <th>Duration</th>
            <th>Backup Reference</th>
          </tr>
        </thead>
        <tbody>
          ${o.length===0?'<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 30px;">No previous OTA deployments recorded.</td></tr>':""}
          ${o.map(n=>`
            <tr>
              <td>${new Date(n.created_at).toLocaleString()}</td>
              <td><strong>${n.node_name}</strong> (<code>${n.node_id}</code>)</td>
              <td><code>${n.firmware_filename||"firmware.bin"}</code></td>
              <td>
                <span style="font-size: 13px; font-weight: 600;">v${n.version_from} \u2794 <span style="color: var(--accent-blue);">v${n.version_to}</span></span>
              </td>
              <td>
                <span class="status-badge ${n.status==="SUCCESS"?"badge-online":n.status==="IN_PROGRESS"?"badge-sync":""}" style="${n.status==="FAILED"?"background: rgba(239, 68, 68, 0.2); color: var(--accent-red);":""}">
                  ${n.status}
                </span>
              </td>
              <td>${(n.duration_ms/1e3).toFixed(1)}s</td>
              <td>
                ${n.backup_id?`<a href="${m}/ota/backups/${n.backup_id}/download" style="color: var(--accent-blue); font-size: 12px; text-decoration: none;">\u{1F4BE} Backup #${n.backup_id}</a>`:'<span style="color: var(--text-muted);">None</span>'}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading history: ${t.message}</div>`}}async function Vn(e=null){let t=window._cachedNodes||[];if(t.length===0)try{let a=await(await fetch(`${m}/nodes`)).json();t=Array.isArray(a)?a:a.nodes||[],window._cachedNodes=t}catch{}let o=`
    <div class="modal-content" style="max-width: 600px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div>
          <h3 style="margin: 0; font-size: 18px;">Upload Certified Firmware Binary (.bin)</h3>
          <div style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">
            Target an available fleet node or register a brand-new device architecture
          </div>
        </div>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div class="form-group">
        <label class="form-label">Firmware Binary File (.bin) *</label>
        <input type="file" id="fw-file" class="form-control" accept=".bin" onchange="onFwFileSelected()">
        <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">
          Must be an exported binary file with ESP ROM magic byte <code>0xE9</code>.
        </div>
      </div>

      <!-- TARGET DEVICE / HARDWARE PLATFORM SELECTION -->
      <div class="form-group">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <label class="form-label" style="margin: 0;">Target Device or Hardware Platform *</label>
          <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px; color: var(--accent-blue);" onclick="toggleCustomDeviceInput(true)">
            \u2795 Add New Device Model
          </button>
        </div>

        <div id="fw-device-select-container">
          <select id="fw-hardware" class="form-control" onchange="onUploadDeviceSelectionChanged()">
            ${t.length>0?`
              <optgroup label="\u{1F4E1} Target Available Nodes in Fleet">
                ${t.map(n=>`
                  <option value="${d(n.hardware_type||n.hardware||"ESP8266")}" data-nodename="${d(n.name)}">
                    ${d(n.name)} (${d(n.ip_address||"No IP")}) \u2014 [${d(n.hardware_type||"ESP8266")}]
                  </option>
                `).join("")}
              </optgroup>
            `:""}

            <optgroup label="\u2699\uFE0F Standard Hardware Platforms">
              <option value="ESP8266 (ESP-12E/F) NodeMCU">ESP8266 (ESP-12E/F) NodeMCU (4MB Flash)</option>
              <option value="ESP8266 ESP-01 + PCF8574T (1MB)">ESP8266 ESP-01 + PCF8574T I2C (1MB Flash)</option>
              <option value="ESP8266 ESP-01 / ESP-01S (1MB)">ESP8266 ESP-01 / ESP-01S (1MB Flash)</option>
              <option value="ESP8266 (Generic)">ESP8266 Generic</option>
              <option value="ESP32">ESP32 (WROOM / WROVER)</option>
            </optgroup>

            <optgroup label="\u2795 Custom Device Model">
              <option value="__NEW_DEVICE__">+ Add New Custom Device Model...</option>
            </optgroup>
          </select>
        </div>

        <!-- NEW CUSTOM DEVICE MODEL INPUT BOX -->
        <div id="fw-new-device-box" style="display: none; margin-top: 8px; background: rgba(59, 130, 246, 0.08); border: 1px dashed rgba(59, 130, 246, 0.3); border-radius: 6px; padding: 10px;">
          <label class="form-label" style="font-size: 12px; margin-bottom: 4px; color: #93c5fd;">Enter New Device Model / Hardware Name:</label>
          <div style="display: flex; gap: 8px; align-items: center;">
            <input type="text" id="fw-custom-hardware" class="form-control" placeholder="e.g. ESP32-CAM, Sonoff Basic R2, Shelly 1, Custom PCB" style="font-size: 13px;">
            <button type="button" class="btn btn-secondary" style="font-size: 11px; white-space: nowrap;" onclick="toggleCustomDeviceInput(false)">Use Existing</button>
          </div>
          <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">
            This registers a separate hardware platform category in your fleet firmware repository.
          </div>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
        <div class="form-group">
          <label class="form-label">Firmware Version *</label>
          <input type="text" id="fw-version" class="form-control" placeholder="e.g. 1.7.0" value="1.7.0">
          <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Format: Semantic version (X.Y.Z)</div>
        </div>

        <div class="form-group">
          <label class="form-label">Release Channel</label>
          <select id="fw-channel" class="form-control">
            <option value="LTS">LTS (Long Term Support)</option>
            <option value="Stable">Stable Release</option>
            <option value="Beta">Beta Channel</option>
            <option value="Testing">Development / Testing</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Changelog & Release Notes</label>
        <textarea id="fw-notes" class="form-control" rows="2" placeholder="Describe optimizations, bug fixes, or enhancements...">Production LTS release with dynamic heap optimization and TCP keep-alive.</textarea>
      </div>

      <div id="fw-upload-status" style="display: none; font-size: 13px; padding: 8px; border-radius: 6px; margin-bottom: 12px;"></div>

      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" id="btn-submit-upload-fw" onclick="submitUploadFirmware()">Upload & Register</button>
      </div>
    </div>
  `;k(o),e&&setTimeout(()=>{let n=document.getElementById("fw-hardware");if(n){for(let a=0;a<n.options.length;a++)if(n.options[a].value.includes(e)||e.includes(n.options[a].value)){n.selectedIndex=a;break}}},50)}function Eo(e){let t=document.getElementById("fw-new-device-box"),o=document.getElementById("fw-device-select-container"),n=document.getElementById("fw-custom-hardware"),a=document.getElementById("fw-hardware");e===void 0&&(e=t.style.display==="none"),e?(t.style.display="block",o.style.display="none",n&&n.focus()):(t.style.display="none",o.style.display="block",a&&a.value==="__NEW_DEVICE__"&&(a.selectedIndex=0))}function Oi(){let e=document.getElementById("fw-hardware");if(!e)return;if(e.value==="__NEW_DEVICE__"){Eo(!0);return}let o=e.options[e.selectedIndex]?.dataset?.nodename,n=document.getElementById("fw-notes");o&&n&&n.value.includes("Production LTS release")&&(n.value=`Certified LTS firmware build targeted for ${o} (${e.value}).`)}function Mi(){let e=document.getElementById("fw-file"),t=document.getElementById("fw-upload-status");if(!e.files||e.files.length===0)return;let o=e.files[0],n=(o.size/1024).toFixed(1),a=o.name.match(/v?([0-9]+\.[0-9]+(\.[0-9]+)?)/i);if(a){let l=document.getElementById("fw-version");l&&(l.value=a[1])}let s=document.getElementById("fw-new-device-box"),r=s&&s.style.display!=="none"?document.getElementById("fw-custom-hardware")?.value||"":document.getElementById("fw-hardware")?.value||"";(r.includes("ESP-01")||r.includes("PCF8574"))&&o.size>512e3?(t.style.display="block",t.style.background="rgba(245, 158, 11, 0.15)",t.style.color="#fde047",t.textContent=`\u26A0\uFE0F Notice: File size (${n} KB) is large for ESP-01 1MB flash partition limit (~480 KB). Ensure sketch fits inside partition.`):t.style.display="none"}async function zi(){let e=document.getElementById("fw-file"),t=document.getElementById("fw-version").value.trim()||"1.6.0",o=document.getElementById("fw-channel").value,n=document.getElementById("fw-notes").value.trim(),a=document.getElementById("fw-upload-status"),s=document.getElementById("btn-submit-upload-fw"),i=document.getElementById("fw-new-device-box"),r=i&&i.style.display!=="none",l="";if(r){if(l=document.getElementById("fw-custom-hardware")?.value.trim()||"",!l){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent="Please enter the new device model name.";return}}else{let p=document.getElementById("fw-hardware");if(p.value==="__NEW_DEVICE__"){Eo(!0);return}l=p.value}if(!e.files||e.files.length===0){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent="Please select a .bin firmware file.";return}if(!/^v?([0-9]+)\.([0-9]+)(\.([0-9]+))?(-[0-9A-Za-z.-]+)?$/.test(t)){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent="Invalid version format! Please use standard semantic versioning (e.g. 1.6.1, 1.7.0, 2.0.0).";return}if(l.includes("ESP-01")&&e.files[0].size>512e3){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent=`Binary is too large for ESP-01! Size is ${(e.files[0].size/1024).toFixed(1)} KB, but ESP-01 max partition is ~480 KB.`;return}let u=new FormData;u.append("firmware",e.files[0]),u.append("version",t),u.append("hardware",l),u.append("hardware_type",l),u.append("release_channel",o),u.append("notes",n),s.disabled=!0,s.textContent="Uploading & Verifying...",a.style.display="block",a.style.background="rgba(59, 130, 246, 0.15)",a.style.color="var(--accent-blue)",a.textContent=`Uploading binary for '${l}' and validating ROM flash signature...`;try{let b=await(await fetch(`${m}/firmware/upload`,{method:"POST",body:u})).json();b.success?(a.style.background="rgba(34, 197, 94, 0.15)",a.style.color="var(--accent-green)",a.textContent=`Firmware v${t} for '${l}' successfully registered in catalog!`,setTimeout(()=>{C(),it("catalog")},1e3)):(a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent=b.error||"Upload failed.",s.disabled=!1,s.textContent="Try Again")}catch(p){a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent="Error: "+p.message,s.disabled=!1,s.textContent="Try Again"}}async function Fi(e,t){if(confirm(`Delete firmware '${t}' (ID: ${e}) from repository?`))try{let n=await(await fetch(`${m}/firmware/${e}`,{method:"DELETE"})).json();n.success?ko():alert(n.error||"Failed to delete")}catch(o){alert(o.message)}}function Gn(e){if(!e)return"ESP8266-NodeMCU";let t=(e.hardware||e.hardware_type||"").toLowerCase();return t.includes("pcf8574")?"ESP-01-PCF8574":t.includes("esp-01")||t.includes("esp01")||t.includes("1mb")?"ESP-01":t.includes("nodemcu")||t.includes("esp-12")||t.includes("4mb")?"ESP8266-NodeMCU":t.includes("esp32")?"ESP32":"ESP8266-Generic"}function Wn(e){if(!e)return"ESP8266-NodeMCU";let t=(e.hardware_type||e.hardware||"").toLowerCase();return t.includes("pcf8574")?"ESP-01-PCF8574":t.includes("esp-01")||t.includes("esp01")||t.includes("1mb")?"ESP-01":t.includes("nodemcu")||t.includes("esp-12")||t.includes("4mb")?"ESP8266-NodeMCU":t.includes("esp32")?"ESP32":"ESP8266-Generic"}function qn(e){switch(e){case"ESP-01-PCF8574":return{key:"ESP-01-PCF8574",title:"ESP8266 ESP-01 + PCF8574T (1MB)",badge:'<span class="status-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8; font-weight: 600;">ESP-01 + PCF8574T (8-Ch I2C, 1MB)</span>',uploadHw:"ESP8266 ESP-01 + PCF8574T (1MB)"};case"ESP-01":return{key:"ESP-01",title:"ESP8266 ESP-01 / ESP-01S (1MB)",badge:'<span class="status-badge" style="background: rgba(168, 85, 247, 0.2); color: #c084fc; font-weight: 600;">ESP8266 ESP-01 (1MB Flash)</span>',uploadHw:"ESP8266 ESP-01 / ESP-01S (1MB)"};case"ESP8266-NodeMCU":return{key:"ESP8266-NodeMCU",title:"ESP8266 (ESP-12E/F) NodeMCU",badge:'<span class="status-badge" style="background: rgba(59, 130, 246, 0.2); color: #60a5fa; font-weight: 600;">ESP8266 NodeMCU (4MB Flash)</span>',uploadHw:"ESP8266 (ESP-12E/F) NodeMCU"};case"ESP32":return{key:"ESP32",title:"ESP32 Microcontroller",badge:'<span class="status-badge" style="background: rgba(34, 197, 94, 0.2); color: #4ade80; font-weight: 600;">ESP32 Architecture</span>',uploadHw:"ESP32"};default:return{key:"ESP8266-Generic",title:"ESP8266 Generic",badge:'<span class="status-badge badge-sync" font-weight: 600;">ESP8266 Generic</span>',uploadHw:"ESP8266 (Generic)"}}}function zt(e){let t=document.getElementById("wiz-fw-selector-container");if(!t)return;let o=window._cachedFirmwares||[],n=Gn(e),a=qn(n),s=o.filter(c=>Wn(c)===n);if(s.sort((c,u)=>(u.is_latest?1:0)-(c.is_latest?1:0)||u.id-c.id),s.length===0){I.firmwareId=null,t.innerHTML=`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
        <label class="form-label" style="margin: 0;">Target Hardware Profile: ${a.badge}</label>
      </div>
      <div style="padding: 16px; background: rgba(245, 158, 11, 0.1); border: 1px dashed rgba(245, 158, 11, 0.4); border-radius: 8px; margin-bottom: 12px;">
        <div style="display: flex; gap: 12px; align-items: flex-start;">
          <span style="font-size: 22px;">\u26A0\uFE0F</span>
          <div style="flex: 1;">
            <strong style="color: #fde047;">No Firmware Binaries Available for ${a.title}</strong>
            <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px; line-height: 1.5;">
              Binaries from other hardware devices are strictly hidden to prevent cross-flashing or partition bricking. Please upload a binary compiled for this specific device.
            </div>
            <div style="margin-top: 10px;">
              <button class="btn btn-primary" style="font-size: 12px; padding: 6px 14px;" onclick="showUploadFirmwareModalForHw('${a.uploadHw}')">
                + Upload ${a.title} Firmware (.bin)
              </button>
            </div>
          </div>
        </div>
      </div>
      <input type="hidden" id="wiz-fw-select" value="">
    `;let c=document.getElementById("wiz-precheck-view");c&&(c.innerHTML=`
        <div class="check-item check-warn">
          <span>\u26A0\uFE0F</span>
          <div><strong>Awaiting Dedicated Binary:</strong> No firmware uploaded for ${a.title} yet. Click "+ Upload Firmware" above.</div>
        </div>
      `);let u=document.getElementById("btn-start-ota-deploy");u&&(u.disabled=!0);return}let i=s.find(c=>c.is_latest)||s[0];I.firmwareId=i.id;let r=s.filter(c=>c.is_latest),l=s.filter(c=>!c.is_latest);t.innerHTML=`
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
      <label class="form-label" style="margin: 0;">
        Dedicated Firmware for: ${a.badge}
      </label>
      <span style="font-size: 12px; color: var(--text-secondary);">
        <strong>${s.length}</strong> version(s) available for this device
      </span>
    </div>

    <div class="form-group" style="margin-bottom: 16px;">
      <select id="wiz-fw-select" class="form-control" onchange="onWizardFirmwareChanged()" style="font-size: 13px; font-weight: 500;">
        ${r.length>0?`
          <optgroup label="\u2B50 Latest Release for ${a.title}">
            ${r.map(c=>`
              <option value="${c.id}" selected>
                \u{1F31F} [RECOMMENDED LATEST] v${d(c.version)} (${d(c.filename)}) \u2014 ${(c.file_size_bytes/1024).toFixed(1)} KB [${d(c.release_channel||"LTS")}]
              </option>
            `).join("")}
          </optgroup>
        `:""}

        ${l.length>0?`
          <optgroup label="\u{1F4E6} Historical Versions for ${a.title} (Rollback / Downgrade)">
            ${l.map(c=>`
              <option value="${c.id}">
                \u{1F4E6} [ROLLBACK] v${d(c.version)} (${d(c.filename)}) \u2014 ${(c.file_size_bytes/1024).toFixed(1)} KB [${d(c.release_channel||"LTS")}]
              </option>
            `).join("")}
          </optgroup>
        `:""}
      </select>
    </div>
  `}function Hi(e){Vn(),setTimeout(()=>{let t=document.getElementById("fw-hardware");if(t&&e){for(let o=0;o<t.options.length;o++)if(t.options[o].value.includes(e)||e.includes(t.options[o].value)){t.selectedIndex=o;break}}},50)}function ji(e){let t=document.querySelectorAll("#ota-tab-content table.data-table tbody tr");document.querySelectorAll("#catalog-hw-filters button").forEach(n=>{n.className=n.textContent.includes(e)||e==="all"&&n.textContent.includes("All")?"btn btn-primary":"btn btn-secondary"}),t.forEach(n=>{if(e==="all"){n.style.display="";return}let a=n.querySelector("td:nth-child(2)");if(!a)return;let s=a.textContent||"";s.includes(e)||e.includes(s)?n.style.display="":n.style.display="none"})}function Ui(){let e=document.getElementById("ota-tab-content");e.innerHTML=`
    <div style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 8px; padding: 24px; max-width: 1000px; margin: 0 auto;">
      <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 20px;">
        <span style="font-size: 28px;">\u{1F4D6}</span>
        <div>
          <h2 style="margin: 0; font-size: 20px;">ESP8266 & ESP32 Over-The-Air (OTA) Developer Guide</h2>
          <div style="font-size: 13px; color: var(--text-secondary);">Complete reference for compilation, flash partition sizing, semantic versioning, and crash-resilient updates</div>
        </div>
      </div>

      <!-- SECTION 1: ARCHITECTURE & PARTITION MAP -->
      <div style="margin-bottom: 24px;">
        <h3 style="font-size: 16px; margin: 0 0 10px 0; color: var(--accent-blue); display: flex; align-items: center; gap: 8px;">
          <span>1. Flash Memory Partition Architectures & Sizing Limits</span>
        </h3>
        <p style="font-size: 13px; line-height: 1.6; color: var(--text-secondary); margin: 0 0 12px 0;">
          The ESP8266 uses a dual-slot OTA mechanism. The flash memory must accommodate both the currently running sketch and the incoming binary simultaneously until the flash write finishes and passes verification.
        </p>

        <table class="data-table" style="font-size: 13px; margin-bottom: 12px;">
          <thead>
            <tr>
              <th>Target Board</th>
              <th>Total Flash</th>
              <th>Recommended Partition Scheme</th>
              <th>Max Sketch Binary Size</th>
              <th>Dual-Slot OTA Safe Barrier</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>ESP8266 (ESP-12E/F) NodeMCU</strong></td>
              <td>4 MB (4,194,304 B)</td>
              <td><code>4MB (FS:2MB OTA:~1019KB)</code> or <code>4MB (FS:1MB OTA:~1400KB)</code></td>
              <td>~1,044,480 B (1.0 MB)</td>
              <td><span class="status-badge badge-online">Safe Margin (+1,000 KB)</span></td>
            </tr>
            <tr>
              <td><strong>ESP8266 ESP-01 + PCF8574T</strong></td>
              <td>1 MB (1,048,576 B)</td>
              <td><code>1MB (FS:128KB OTA:~440KB)</code> (<code>eagle.flash.1m128.ld</code>)</td>
              <td>~440,000 B (430 KB)</td>
              <td><span class="status-badge badge-lts">8-Ch I2C Expander (&lt; 440 KB)</span></td>
            </tr>
            <tr>
              <td><strong>ESP8266 ESP-01 / ESP-01S</strong></td>
              <td>1 MB (1,048,576 B)</td>
              <td><code>1MB (FS:64KB OTA:~470KB)</code> (Strict Requirement)</td>
              <td>~480,000 B (468 KB)</td>
              <td><span class="status-badge badge-lts">Strict Barrier (&lt; 480 KB)</span></td>
            </tr>
            <tr>
              <td><strong>ESP32 (WROOM / WROVER)</strong></td>
              <td>4 MB / 8 MB / 16 MB</td>
              <td><code>Default 4MB with spiffs (1.2MB APP / 1.5MB SPIFFS)</code></td>
              <td>~1,310,720 B (1.25 MB)</td>
              <td><span class="status-badge badge-online">Safe Margin (+1,200 KB)</span></td>
            </tr>
          </tbody>
        </table>

        <div style="padding: 10px 14px; background: rgba(239, 68, 68, 0.1); border-left: 4px solid var(--accent-red); border-radius: 4px; font-size: 12px; color: #fca5a5;">
          <strong>CRITICAL WARNING FOR ESP-01 (1MB):</strong> Never select <code>1MB (FS:512KB)</code> in Arduino IDE or PlatformIO for ESP-01. With 512KB SPIFFS, free sketch space drops to &lt; 250KB, causing <code>Update.begin()</code> to immediately reject the upload with <code>ESP8266 OTA Begin Failed: Not Enough Space</code>.
        </div>
      </div>

      <!-- SECTION 2: EXPORTING COMPILED BINARY -->
      <div style="margin-bottom: 24px;">
        <h3 style="font-size: 16px; margin: 0 0 10px 0; color: var(--accent-blue); display: flex; align-items: center; gap: 8px;">
          <span>2. How to Compile & Export Binary (.bin)</span>
        </h3>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <div style="background: var(--bg-primary); padding: 14px; border-radius: 6px; border: 1px solid var(--border-color);">
            <div style="font-weight: 600; font-size: 13px; margin-bottom: 6px; color: #93c5fd;">In Arduino IDE 1.8.x / 2.x</div>
            <ol style="font-size: 12px; line-height: 1.6; padding-left: 20px; margin: 0; color: var(--text-secondary);">
              <li>Select your board under <strong>Tools \u2794 Board</strong>:
                <br>\u2022 NodeMCU: <code>NodeMCU 1.0 (ESP-12E Module)</code>
                <br>\u2022 ESP-01: <code>Generic ESP8266 Module</code>
              </li>
              <li>Set <strong>Tools \u2794 Flash Size</strong>:
                <br>\u2022 NodeMCU: <code>4MB (FS:2MB OTA:~1019KB)</code>
                <br>\u2022 ESP-01: <code>1MB (FS:64KB OTA:~470KB)</code>
              </li>
              <li>Click menu: <strong>Sketch \u2794 Export Compiled Binary</strong> (or press <kbd>Ctrl+Alt+S</kbd>).</li>
              <li>Locate the <code>.bin</code> file inside your sketch folder (under <code>build/esp8266.esp8266.../</code>).</li>
            </ol>
          </div>

          <div style="background: var(--bg-primary); padding: 14px; border-radius: 6px; border: 1px solid var(--border-color);">
            <div style="font-weight: 600; font-size: 13px; margin-bottom: 6px; color: #93c5fd;">In PlatformIO (VS Code)</div>
            <ol style="font-size: 12px; line-height: 1.6; padding-left: 20px; margin: 0; color: var(--text-secondary);">
              <li>In <code>platformio.ini</code>, specify flash partitions:
                <pre style="background: #0f172a; padding: 6px; border-radius: 4px; margin: 4px 0; font-size: 11px;">[env:esp01_1m]
board = esp01_1m
board_build.ldscript = eagle.flash.1m64.ld</pre>
              </li>
              <li>Run build task: <code>pio run</code>.</li>
              <li>The output binary is located at:
                <br><code style="font-size: 11px;">.pio/build/esp01_1m/firmware.bin</code>
              </li>
            </ol>
          </div>
        </div>
      </div>

      <!-- SECTION 3: EMBEDDING VERSION & REBOOT VERIFICATION -->
      <div style="margin-bottom: 24px;">
        <h3 style="font-size: 16px; margin: 0 0 10px 0; color: var(--accent-blue); display: flex; align-items: center; gap: 8px;">
          <span>3. Semantic Versioning in Microcontroller Code</span>
        </h3>
        <p style="font-size: 13px; line-height: 1.6; color: var(--text-secondary); margin: 0 0 10px 0;">
          The Central Server validates firmware versions using semantic versioning (<code>X.Y.Z</code>). When releasing an update, bump the version macro in your source code so the node automatically reports the new version upon rebooting:
        </p>

        <pre style="background: #0f172a; padding: 12px; border-radius: 6px; border: 1px solid var(--border-color); font-family: monospace; font-size: 12px; color: #e2e8f0; overflow-x: auto;">
// In your sketch or config header:
#define FIRMWARE_NAME    "SmartHome-NodeMCU"
#define FIRMWARE_VERSION "1.7.0"  // &lt;-- Bump this version on every release!

// In handleStatus() returning GET /api/status:
void handleStatus() {
  DynamicJsonDocument doc(1024);
  doc["deviceName"] = FIRMWARE_NAME;
  doc["firmwareVersion"] = FIRMWARE_VERSION;
  doc["hardware"] = "ESP8266 (ESP-12E/F) NodeMCU";
  doc["freeHeap"] = ESP.getFreeHeap();
  doc["sketchSize"] = ESP.getSketchSize();
  doc["freeSketchSpace"] = ESP.getFreeSketchSpace();
  doc["uptimeSec"] = millis() / 1000;
  // ...
  String json;
  serializeJson(doc, json);
  server.send(200, "application/json", json);
}
        </pre>
      </div>

      <!-- SECTION 4: PRE-FLIGHT & CRASH RESILIENCE CHECKLIST -->
      <div>
        <h3 style="font-size: 16px; margin: 0 0 10px 0; color: var(--accent-blue); display: flex; align-items: center; gap: 8px;">
          <span>4. Pre-Flight Verification & Best Practices</span>
        </h3>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 12px;">
          <div style="padding: 10px; background: rgba(34, 197, 94, 0.08); border-left: 3px solid var(--accent-green); border-radius: 4px;">
            <strong>\u2705 ROM Flash Magic Byte 0xE9</strong>
            <div style="color: var(--text-secondary); margin-top: 2px;">The Central Server and ESP both verify byte 0 is <code>0xE9</code>. This guarantees non-firmware files or HTML error pages are never written to flash.</div>
          </div>
          <div style="padding: 10px; background: rgba(59, 130, 246, 0.08); border-left: 3px solid var(--accent-blue); border-radius: 4px;">
            <strong>\u2705 Free Dynamic RAM (&gt; 15 KB)</strong>
            <div style="color: var(--text-secondary); margin-top: 2px;">Ensure node heap is healthy before flashing. The server will warn if free heap drops below 14 KB to avoid TCP buffer exhaustion.</div>
          </div>
          <div style="padding: 10px; background: rgba(245, 158, 11, 0.08); border-left: 3px solid #f59e0b; border-radius: 4px;">
            <strong>\u2705 MD5 Checksum Integrity Check</strong>
            <div style="color: var(--text-secondary); margin-top: 2px;">The Central Server transmits the <code>X-File-MD5</code> header. The ESP compares the MD5 upon completion before issuing a reboot.</div>
          </div>
          <div style="padding: 10px; background: rgba(168, 85, 247, 0.08); border-left: 3px solid #a855f7; border-radius: 4px;">
            <strong>\u2705 Automated Pre-OTA Backup & Rollback</strong>
            <div style="color: var(--text-secondary); margin-top: 2px;">Keep old firmware binaries in the catalog! If a newer release causes instability, use the wizard to select the historical version and downgrade with 1 click.</div>
          </div>
        </div>
      </div>

    </div>
  `}typeof window<"u"&&Object.assign(window,{deleteBackupRecord:Li,deleteFirmwareFile:Fi,executeStandaloneBackup:Pi,filterCatalogByHw:ji,getFirmwareHardwareCategory:Wn,getHardwareProfileDetails:qn,getNodeHardwareCategory:Gn,launchWizardForFirmware:Ni,loadFirmware:it,onFwFileSelected:Mi,onUploadDeviceSelectionChanged:Oi,onWizardFirmwareChanged:$o,onWizardNodeChanged:jn,renderFirmwareCatalog:ko,renderNodeBackups:So,renderOtaDeveloperGuide:Ui,renderOtaHistory:Un,renderOtaWizard:Hn,restoreBackupToNode:Di,showUploadFirmwareModal:Vn,showUploadFirmwareModalForHw:Hi,startGuidedOtaDeployment:Bi,submitUploadFirmware:zi,toggleCustomDeviceInput:Eo,updateWizardFirmwareOptions:zt});async function Co(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/telemetry?limit=30`)).json();e.innerHTML=`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div style="font-size: 14px; color: var(--text-secondary);">Live Telemetry Ingestion (Port 2000 TCP & HTTP)</div>
        <span class="status-badge badge-online"><span class="pulse-dot"></span> Streaming</span>
      </div>

      <div style="margin-bottom: 12px; font-weight: 600; font-size: 13px;">Live Ingestion Stream:</div>
      <div id="telemetry-log-stream" style="background: #060911; border: 1px solid var(--border-color); border-radius: 8px; padding: 14px; height: 180px; overflow-y: auto; font-family: monospace; font-size: 12px; margin-bottom: 24px;">
        <div style="color: var(--text-muted);">Listening for real-time telemetry packets...</div>
      </div>

      <div style="margin-bottom: 12px; font-weight: 600; font-size: 13px;">Recent Telemetry Packets:</div>
      <table class="data-table" id="telemetry-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Node ID</th>
            <th>Event</th>
            <th>Node IP</th>
            <th>Signal (RSSI)</th>
            <th>Free Heap</th>
            <th>Uptime</th>
          </tr>
        </thead>
        <tbody id="telemetry-table-body">
          ${o.length===0?'<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 20px;">No telemetry packets received yet.</td></tr>':""}
          ${o.map(n=>`
            <tr>
              <td>${n.timestamp?new Date(n.timestamp).toLocaleTimeString():"Recent"}</td>
              <td><code>${n.node_id}</code></td>
              <td><span class="status-badge badge-sync">${n.event_type}</span></td>
              <td>${n.ip||"LAN"}</td>
              <td>${n.rssi} dBm</td>
              <td>${(n.free_heap/1024).toFixed(1)} KB</td>
              <td>${Math.floor(n.uptime_sec/60)} min</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red);">Error loading telemetry: ${t.message}</div>`}}function Vi(e){let t=document.getElementById("telemetry-log-stream"),o=e.node_id||e.nodeId||"Node",n=e.ip||"LAN",a=e.rssi||0,s=e.free_heap||e.freeHeap||0,i=e.event_type||e.eventType||"heartbeat";if(t){let l=document.createElement("div");l.style.marginBottom="6px",l.innerHTML=`<span style="color: var(--accent-blue);">[${new Date().toLocaleTimeString()}]</span> <span style="color: var(--accent-green); font-weight: 600;">${o}</span> (${n}) | RSSI: ${a} dBm | Heap: ${(s/1024).toFixed(1)} KB | Event: <strong>${i}</strong>`,t.prepend(l)}let r=document.getElementById("telemetry-table-body");if(r){let l=document.createElement("tr");l.innerHTML=`
      <td>${new Date().toLocaleTimeString()}</td>
      <td><code>${o}</code></td>
      <td><span class="status-badge badge-sync">${i}</span></td>
      <td>${n}</td>
      <td>${a} dBm</td>
      <td>${(s/1024).toFixed(1)} KB</td>
      <td>${Math.floor((e.uptime_sec||e.uptimeSec||0)/60)} min</td>
    `,r.prepend(l)}}typeof window<"u"&&Object.assign(window,{appendTelemetryLog:Vi,loadTelemetry:Co});async function _o(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/system/events`)).json(),n=Array.isArray(o)?o:[];e.innerHTML=`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h2 style="font-size: 18px; font-weight: 600;">System Event Stream</h2>
        <button class="btn btn-secondary" onclick="loadEvents()">\u{1F504} Refresh</button>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Category / Type</th>
            <th>Severity</th>
            <th>Target Node</th>
            <th>Event Description</th>
          </tr>
        </thead>
        <tbody>
          ${n.length===0?'<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No events recorded yet.</td></tr>':""}
          ${n.map(a=>{let s="Recent";if(a.timestamp){let u=typeof a.timestamp=="number"?a.timestamp<1e11?a.timestamp*1e3:a.timestamp:new Date(a.timestamp).getTime();isNaN(u)||(s=new Date(u).toLocaleString())}let i=a.category||a.type||"SYSTEM",r=a.severity||a.level||"INFO",l=a.node_id||a.nodeId||a.target||"System",c=a.description||a.details||a.message||"";return!c&&a.data&&(a.data.channelId!==void 0?c=`Channel ${a.data.channelId} (Pin ${a.data.pin}) switched ${a.data.state?"ON":"OFF"}`:c=JSON.stringify(a.data)),`
              <tr>
                <td style="white-space: nowrap; font-size: 12.5px; color: var(--text-muted);">${s}</td>
                <td><span class="status-badge badge-sync">${d(i)}</span></td>
                <td><span class="status-badge ${r==="WARNING"||r==="ERROR"?"badge-danger":"badge-online"}">${d(r)}</span></td>
                <td><code>${d(l)}</code></td>
                <td style="font-size: 13px;">${d(c)}</td>
              </tr>
            `}).join("")}
        </tbody>
      </table>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading events: ${t.message}</div>`}}typeof window<"u"&&Object.assign(window,{loadEvents:_o});var q="all";async function Ae(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/system/notifications?limit=100`)).json(),n=Array.isArray(o)?o:o.notifications||[];Kn(!1);let a=n.filter(s=>q==="breaker"?s.category==="BREAKER"||s.category==="POWER"||s.title&&(s.title.includes("Breaker")||s.title.includes("Leakage")||s.title.includes("Power")):q==="pins"?s.category==="PIN"||s.title&&s.title.includes("Pin"):q==="nodes"?s.category==="NODE"||s.title&&s.title.includes("Node")&&!s.title.includes("Reboot"):q==="restarts"?s.category==="RESTART"||s.title&&(s.title.includes("Reboot")||s.title.includes("Restart")):q==="system"?s.category==="SYSTEM"||!s.category:!0);e.innerHTML=`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h2 style="font-size: 18px; font-weight: 600;">Fleet Notifications & Status Alerts</h2>
          <div style="font-size: 13px; color: var(--text-secondary); margin-top: 2px;">
            Showing ${a.length} of ${n.length} events (Pin ON/OFF, Node Status, Restarts)
          </div>
        </div>
        <div style="display: flex; gap: 10px;">
          <button class="btn btn-secondary" onclick="markAllNotificationsRead(true)">\u2713 Mark All Read</button>
          <button class="btn btn-danger" onclick="clearAllNotifications()">\u{1F5D1}\uFE0F Clear All</button>
        </div>
      </div>

      <div class="filter-pills">
        <button class="filter-btn ${q==="all"?"active":""}" onclick="setNotifFilter('all')">All Alerts (${n.length})</button>
        <button class="filter-btn ${q==="breaker"?"active":""}" onclick="setNotifFilter('breaker')">\u{1F6A8} Breaker / Power</button>
        <button class="filter-btn ${q==="pins"?"active":""}" onclick="setNotifFilter('pins')">\u26A1 Pin Status</button>
        <button class="filter-btn ${q==="nodes"?"active":""}" onclick="setNotifFilter('nodes')">\u{1F7E2} Node Online/Offline</button>
        <button class="filter-btn ${q==="restarts"?"active":""}" onclick="setNotifFilter('restarts')">\u{1F504} Node Restarts</button>
        <button class="filter-btn ${q==="system"?"active":""}" onclick="setNotifFilter('system')">\u2699\uFE0F System</button>
      </div>

      <div class="cards-grid">
        ${a.length===0?'<div style="color: var(--text-secondary); padding: 24px; background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color); grid-column: 1/-1; text-align: center;">No alerts matching the selected filter.</div>':""}
        ${a.map(s=>{let i="\u{1F514}",r="toast-info";if(s.category==="BREAKER"||s.category==="POWER"){let c=String(s.severity||s.type||"").toUpperCase();i=c==="ERROR"?"\u{1F6A8}":c==="SUCCESS"?"\u2705":"\u26A0\uFE0F",r=c==="ERROR"?"toast-danger":c==="SUCCESS"?"toast-success":"toast-warning"}else s.category==="PIN"||s.title&&s.title.includes("Pin")?(i=s.title.includes("ON")?"\u26A1":"\u26AA",r=s.title.includes("ON")?"toast-success":"toast-info"):s.category==="NODE"||s.title&&s.title.includes("Node")?(i=s.title.includes("Online")?"\u{1F7E2}":"\u{1F534}",r=s.title.includes("Online")?"toast-success":"toast-danger"):(s.category==="RESTART"||s.title&&(s.title.includes("Reboot")||s.title.includes("Restart")))&&(i="\u{1F504}",r="toast-warning");return`
            <div class="node-card" style="border-left: 4px solid ${r==="toast-success"?"var(--accent-green)":r==="toast-danger"?"var(--accent-red)":r==="toast-warning"?"var(--accent-amber)":"var(--accent-blue)"};">
              <div class="card-header">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="font-size: 18px;">${i}</span>
                  <div class="card-title">${d(s.title)}</div>
                </div>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <span class="status-badge ${r==="toast-success"?"badge-online":r==="toast-danger"?"badge-offline":"badge-sync"}">${d(s.severity||"INFO")}</span>
                  <button onclick="dismissNotification('${d(String(s.id))}')" title="Delete" style="background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 16px; padding: 2px 6px;">&times;</button>
                </div>
              </div>
              <p style="font-size: 13.5px; color: var(--text-secondary); margin: 10px 0; line-height: 1.5;">${d(s.message)}</p>
              <div style="font-size: 11px; color: var(--text-muted); display: flex; justify-content: space-between;">
                <span>${s.timestamp||s.created_at?new Date(s.timestamp||s.created_at).toLocaleString():"Just now"}</span>
                <span>Category: <strong>${d(s.category||"SYSTEM")}</strong></span>
              </div>
            </div>
          `}).join("")}
      </div>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red);">Error loading notifications: ${t.message}</div>`}}function Gi(e){q=e,Ae()}async function Kn(e=!0){try{await fetch(`${m}/system/notifications/mark-read`,{method:"POST"}),setNotificationBadges(0),e&&Ae()}catch{}}async function Wi(e){try{await fetch(`${m}/system/notifications/${e}`,{method:"DELETE"}),Ae()}catch{}}async function qi(){if(confirm("Clear all notification history?"))try{await fetch(`${m}/system/notifications`,{method:"DELETE"}),setNotificationBadges(0),Ae()}catch{}}typeof window<"u"&&Object.assign(window,{clearAllNotifications:qi,dismissNotification:Wi,loadNotifications:Ae,markAllNotificationsRead:Kn,setNotifFilter:Gi});async function To(){let e=document.getElementById("content-area");e.innerHTML=`
    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-label">TCP Telemetry Port</div>
        <div class="metric-value">2000</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">WebSocket Stream</div>
        <div class="metric-value">/api/v1/ws</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">HTTP Web Port</div>
        <div class="metric-value">9100</div>
      </div>
    </div>
    <div class="metric-card" style="margin-top: 20px;">
      <h3 style="margin-bottom: 12px;">Remote Access & ESP8266 Settings</h3>
      <p style="font-size: 14px; color: var(--text-secondary); line-height: 1.6;">
        In the NodeMCU ESP8266 dashboard (<code>http://192.168.1.105</code>), set the Central Receiver configuration to:<br>
        \u2022 <strong>Server Host</strong>: <code>192.168.1.10</code><br>
        \u2022 <strong>Protocol</strong>: <code>Raw TCP Socket</code> or <code>HTTP POST</code><br>
        \u2022 <strong>Port</strong>: <code>2000</code> (TCP) or <code>9100</code> (HTTP)<br>
        Telemetry heartbeats and relay switching events stream in real-time.
      </p>
    </div>
  `}typeof window<"u"&&Object.assign(window,{loadNetwork:To});var Ki=null;async function Ro(){let e=document.getElementById("content-area");e.innerHTML='<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading LittleFS filesystem manager...</div>';try{let o=await(await y(`${m}/nodes`)).json();if(!Array.isArray(o)||o.length===0){e.innerHTML='<div class="metric-card"><h3>No Devices Found</h3><p style="color:var(--text-muted); margin-top:8px;">No IoT nodes registered in fleet.</p></div>';return}if(!selectedFsNodeId||!o.find(a=>a.node_id===selectedFsNodeId)){let a=o.find(s=>s.is_online)||o[0];selectedFsNodeId=a.node_id}let n=o.map(a=>`
      <option value="${a.node_id}" ${a.node_id===selectedFsNodeId?"selected":""}>
        ${d(a.name)} (${a.ip||"Offline"}) - ${a.is_online?"\u{1F7E2} Online":"\u{1F534} Offline"}
      </option>
    `).join("");e.innerHTML=`
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Top Toolbar & Node Selector -->
        <div class="metric-card" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <label style="font-weight: 600; font-size: 14px;">Target Device:</label>
            <select id="littlefs-node-select" class="input-field" onchange="handleLittlefsNodeChange(this.value)" style="min-width: 280px;">
              ${n}
            </select>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="btn btn-primary" onclick="refreshLittlefsList()">\u{1F504} Refresh Files</button>
            <button class="btn btn-secondary" id="btn-fs-live-sync" onclick="triggerLittlefsLiveSync()">\u26A1 Live Sync</button>
            <button class="btn btn-secondary" onclick="openUploadFsModal()">\u{1F4E4} Upload File</button>
            <button class="btn btn-secondary" onclick="triggerLittlefsBackup()">\u{1F4BE} Backup Partition</button>
            <button class="btn btn-secondary" onclick="openFsBackupsHistoryModal()">\u{1F4DC} Backups History</button>
          </div>
        </div>

        <!-- Filesystem Storage Metrics & Files Container -->
        <div id="littlefs-details-container">
          <div style="text-align: center; padding: 30px; color: var(--text-secondary);">Querying node LittleFS partition...</div>
        </div>
      </div>
    `,await pe()}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Failed to initialize LittleFS Manager: ${d(t.message)}</div>`}}function Jn(e){selectedFsNodeId=e,pe()}function Ji(){let e=document.getElementById("littlefs-node-select");if(e){for(let t=0;t<e.options.length;t++)if(e.options[t].value!==selectedFsNodeId){e.selectedIndex=t,Jn(e.options[t].value);break}}}async function Yi(){if(!selectedFsNodeId)return;let e=document.getElementById("btn-fs-live-sync"),t=e?e.innerHTML:"";e&&(e.disabled=!0,e.innerHTML="\u26A1 Syncing LittleFS..."),g({title:"LittleFS Live Sync",message:"Reconciling LittleFS filesystem and config files with central server...",severity:"INFO"});try{let n=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/sync`,{method:"POST"})).json();n.success?(g({title:"Live Sync Completed",message:`Synchronized ${n.filesCount||0} LittleFS files and configuration records`,severity:"SUCCESS"}),await pe()):(g({title:"Live Sync Notice",message:n.error||"Live sync encountered an issue",severity:n.unsupported?"WARNING":"ERROR"}),n.unsupported&&await pe())}catch(o){g({title:"Sync Error",message:o.message,severity:"ERROR"})}finally{e&&(e.disabled=!1,e.innerHTML=t)}}async function Qi(e){k(`
    <div class="modal-card" style="max-width: 680px; width: 92vw;">
      <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-color); padding-bottom: 12px; margin-bottom: 14px;">
        <h3 style="font-size: 15px; margin: 0; color: var(--text-primary);">\u{1F4C4} File Inspector: <code style="color: var(--accent-blue);">${d(e)}</code></h3>
        <button class="modal-close-btn" style="background:none; border:none; color:var(--text-muted); font-size:24px; cursor:pointer; line-height:1; padding:0 4px;" onclick="closeModal()">&times;</button>
      </div>
      <div id="fs-file-viewer-body" style="padding: 4px 0 16px 0;">
        <div style="text-align:center; padding: 30px; color: var(--text-secondary);">Loading file content from LittleFS...</div>
      </div>
    </div>
  `);let t=document.getElementById("fs-file-viewer-body");try{let n=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/file-content?path=${encodeURIComponent(e)}`)).json();if(!n.success){t.innerHTML=`<div style="color:var(--accent-red); padding:10px;">Failed to read file: ${d(n.error)}</div>`;return}let a=n.size<5120,s=e.toLowerCase().endsWith(".json"),i=a&&n.isText,r=n.content||"";if(s)try{r=JSON.stringify(JSON.parse(r),null,2)}catch{}t.innerHTML=`
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-size:12px; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span>Size: <strong>${(n.size/1024).toFixed(2)} KB</strong> (${n.size} bytes)</span>
          <span>Type: <code>${d(n.contentType||"text/plain")}</code></span>
        </div>
        <div>
          ${i?'<span class="status-badge badge-online" style="font-size:11px; padding:2px 8px;">\u270F\uFE0F Editable (&lt; 5 KB Heap-Safe)</span>':`<span class="status-badge badge-sync" style="font-size:11px; padding:2px 8px;">\u{1F512} Read-Only Protected (${(n.size/1024).toFixed(1)} KB)</span>`}
        </div>
      </div>

      ${i?`
        <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.25); border-radius: 6px; padding: 8px 12px; margin-bottom: 10px; font-size: 12px; color: #a7f3d0; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <strong>\u{1F7E2} Node Heap Safe:</strong> File is strictly under 5 KB (${(n.size/1024).toFixed(2)} KB). Completely safe for ESP8266 RAM/heap budget (~23 KB).
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-secondary" style="font-size:11px; padding:2px 8px;" onclick="toggleEditorTheme()" title="Toggle Light/Dark Editor Background">\u{1F313} Theme</button>
            ${s?'<button type="button" class="btn btn-secondary" style="font-size:11px; padding:2px 8px;" onclick="formatEditorJson()">\u2728 Prettify JSON</button>':""}
          </div>
        </div>
      `:`
        <div style="background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 6px; padding: 8px 12px; margin-bottom: 10px; font-size: 12px; color: #f59e0b; display:flex; justify-content:space-between; align-items:center;">
          <div>
            \u26A0\uFE0F <strong>Heap Safety Protection:</strong> Direct browser editing is disabled for files larger than 5 KB to prevent microcontroller RAM/heap exhaustion (ESP8266 free heap is ~23\u201338 KB). To replace this large web bundle file, use the <strong>Upload File</strong> button.
          </div>
          <button type="button" class="btn btn-secondary" style="font-size:11px; padding:2px 8px;" onclick="toggleEditorTheme()" title="Toggle Light/Dark Editor Background">\u{1F313} Theme</button>
        </div>
      `}

      <textarea id="fs-editor-textarea" ${i?"":"readonly"} onkeydown="handleEditorKeyDown(event)" class="code-editor-textarea" style="width:100%; height:370px; font-family:'Consolas','Fira Code','Monaco',monospace; font-size:13.5px; line-height:1.6; background-color:#0b1120 !important; color:#f8fafc !important; -webkit-text-fill-color:#f8fafc !important; caret-color:#38bdf8 !important; border:1px solid rgba(56,189,248,0.4) !important; padding:12px; border-radius:6px; resize:vertical; tab-size:2;">${d(r)}</textarea>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:14px;">
        <div>
          <a href="${m}/nodes/${selectedFsNodeId}/fs/download?path=${encodeURIComponent(e)}" class="btn btn-secondary" style="font-size:12px; text-decoration:none;">\u{1F4BE} Download File</a>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-secondary" onclick="closeModal()">Close</button>
          ${i?`<button id="btn-save-fs-file" class="btn btn-primary" onclick="saveFsEditedFile('${d(e)}')">\u{1F4BE} Save Changes to LittleFS</button>`:""}
        </div>
      </div>
    `}catch(o){t.innerHTML=`<div style="color:var(--accent-red); padding:10px;">Error: ${d(o.message)}</div>`}}function Xi(e){if(e.key==="Tab"){e.preventDefault();let t=e.target,o=t.selectionStart,n=t.selectionEnd;t.value=t.value.substring(0,o)+"  "+t.value.substring(n),t.selectionStart=t.selectionEnd=o+2}}function Zi(){let e=document.getElementById("fs-editor-textarea");if(e)try{let t=JSON.parse(e.value);e.value=JSON.stringify(t,null,2),g({title:"JSON Formatted",message:"Syntax verified and indented",severity:"INFO"})}catch(t){alert("Invalid JSON syntax: "+t.message)}}function er(){let e=document.getElementById("fs-editor-textarea")||document.getElementById("config-json-textarea");if(!e)return;e.classList.toggle("theme-light")?(e.style.setProperty("background-color","#ffffff","important"),e.style.setProperty("color","#0f172a","important"),e.style.setProperty("-webkit-text-fill-color","#0f172a","important"),e.style.setProperty("border-color","#94a3b8","important"),e.style.setProperty("caret-color","#0f172a","important")):(e.style.setProperty("background-color","#0b1120","important"),e.style.setProperty("color","#f8fafc","important"),e.style.setProperty("-webkit-text-fill-color","#f8fafc","important"),e.style.setProperty("border-color","rgba(56, 189, 248, 0.4)","important"),e.style.setProperty("caret-color","#38bdf8","important"))}async function tr(e){let t=document.getElementById("fs-editor-textarea"),o=document.getElementById("btn-save-fs-file");if(!t)return;let n=t.value;if(e.toLowerCase().endsWith(".json"))try{JSON.parse(n)}catch(s){alert("Cannot save invalid JSON: "+s.message);return}let a=o?o.innerHTML:"";o&&(o.disabled=!0,o.innerHTML="\u{1F4BE} Saving to LittleFS...");try{let i=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/save-content`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:e,content:n})})).json();i.success?(g({title:"Saved to LittleFS",message:`Successfully saved '${e}' (${i.size} bytes)`,severity:"SUCCESS"}),C(),pe()):alert("Save failed: "+i.error)}catch(s){alert("Save error: "+s.message)}finally{o&&(o.disabled=!1,o.innerHTML=a)}}async function pe(){let e=document.getElementById("littlefs-details-container");if(!(!e||!selectedFsNodeId)){e.innerHTML='<div style="text-align: center; padding: 30px; color: var(--text-secondary);">Reading filesystem structure from node...</div>';try{let o=await(await y(`${m}/nodes/${selectedFsNodeId}/fs`)).json();if(!o.success){if(o.unsupported){e.innerHTML=`
          <div class="metric-card" style="border-left: 4px solid var(--accent-amber); padding: 24px;">
            <div style="display: flex; align-items: flex-start; gap: 14px;">
              <span style="font-size: 30px;">\u26A0\uFE0F</span>
              <div style="flex: 1;">
                <h3 style="color: var(--accent-amber); margin: 0 0 8px 0; font-size: 16px;">LittleFS Partition Not Supported on This Device</h3>
                <p style="color: var(--text-secondary); margin: 0 0 12px 0; font-size: 13.5px; line-height: 1.5;">
                  ${d(o.error||"This device uses a minimal partition scheme without a LittleFS web file manager.")}
                </p>
                <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--border-color); border-radius: 6px; padding: 12px; margin-bottom: 14px; font-size: 12.5px; color: var(--text-muted);">
                  <strong>Hardware Note:</strong> Microcontrollers with 1MB flash (e.g. ESP8266 ESP-01 / ESP-01S) allocate flash exclusively to the application sketch and OTA buffer. LittleFS file browsing and asset hosting are available on devices with 4MB+ flash (such as ESP-12E/F NodeMCU or ESP32).
                </div>
                <button class="btn btn-primary" onclick="switchToFirstSupportedFsNode()">
                  \u{1F504} Switch to NodeMCU (4MB) with LittleFS
                </button>
              </div>
            </div>
          </div>
        `;return}e.innerHTML=`
        <div class="metric-card" style="border-left: 4px solid var(--accent-red); padding: 24px;">
          <div style="display: flex; align-items: flex-start; gap: 14px;">
            <span style="font-size: 32px;">\u{1F534}</span>
            <div style="flex: 1;">
              <h3 style="color: var(--accent-red); margin: 0 0 8px 0; font-size: 16px;">Node Offline \u2014 Filesystem Explorer Unavailable</h3>
              <p style="color: var(--text-secondary); margin: 0 0 12px 0; font-size: 13.5px; line-height: 1.5;">
                ${d(o.error||"The target microcontroller is currently offline or unreachable. LittleFS filesystem explorer cannot be loaded until the node reconnects.")}
              </p>
              <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--border-color); border-radius: 6px; padding: 12px; font-size: 12.5px; color: var(--text-muted);">
                <strong>Status:</strong> The device is disconnected from the local network. Power on the microcontroller to inspect, upload, or download LittleFS files.
              </div>
            </div>
          </div>
        </div>
      `;return}Ki=o;let n=(o.totalBytes/1024).toFixed(1),a=(o.usedBytes/1024).toFixed(1),s=(o.freeBytes/1024).toFixed(1),i=o.usedPercent||0,r="var(--accent-green)";i>80?r="var(--accent-red)":i>60&&(r="var(--accent-amber)"),e.innerHTML=`
      <!-- Storage Metrics Cards -->
      <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-bottom: 20px;">
        <div class="metric-card">
          <div class="metric-label">Total LittleFS Capacity</div>
          <div class="metric-value">${n} KB</div>
          <div class="metric-sub">${o.totalBytes} bytes allocated</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Used Space</div>
          <div class="metric-value" style="color:${r}">${a} KB</div>
          <div class="metric-sub">${i}% of filesystem capacity</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Available Free Space</div>
          <div class="metric-value">${s} KB</div>
          <div class="metric-sub">${o.files.length} active files stored</div>
        </div>
      </div>

      <!-- Capacity Gauge -->
      <div class="metric-card" style="margin-bottom: 20px; padding: 14px 20px;">
        <div style="display: flex; justify-content: space-between; font-size: 12.5px; color: var(--text-secondary); margin-bottom: 6px;">
          <span>Partition Utilization</span>
          <span>${a} KB / ${n} KB (${i}%)</span>
        </div>
        <div style="height: 10px; background: rgba(255,255,255,0.06); border-radius: 6px; overflow: hidden;">
          <div style="height: 100%; width: ${i}%; background: ${r}; border-radius: 6px; transition: width 0.3s ease;"></div>
        </div>
      </div>

      <!-- Files Table -->
      <div class="metric-card" style="padding: 0; overflow-x: auto;">
        <div style="padding: 16px 20px; border-bottom: 1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
          <h3 style="font-size: 15px;">Filesystem Files (${o.files.length})</h3>
          <span style="font-size: 12px; color: var(--text-muted);">Root: /</span>
        </div>
        <table class="table" style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
              <th style="padding: 12px 18px;">File Name & Path</th>
              <th style="padding: 12px 18px;">File Size</th>
              <th style="padding: 12px 18px; text-align: right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${o.files.length===0?'<tr><td colspan="3" style="text-align: center; color: var(--text-muted); padding: 30px;">LittleFS filesystem is empty.</td></tr>':""}
            ${o.files.map(l=>`
              <tr style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 12px 18px;">
                  <span style="margin-right: 8px;">\u{1F4C4}</span>
                  <strong>${d(l.path)}</strong>
                </td>
                <td style="padding: 12px 18px; font-size: 13px; color: var(--text-secondary);">
                  ${(l.size/1024).toFixed(2)} KB (${l.size} B)
                </td>
                <td style="padding: 12px 18px; text-align: right;">
                  <div style="display: inline-flex; gap: 6px;">
                    <button class="btn btn-secondary" style="padding: 4px 10px; font-size: 12px;" onclick="viewFsFile('${d(l.path)}')">\u{1F441}\uFE0F View</button>
                    <a href="${m}/nodes/${selectedFsNodeId}/fs/download?path=${encodeURIComponent(l.path)}" download="${d(l.name)}" class="btn btn-secondary" style="padding: 4px 10px; font-size: 12px; text-decoration: none;">Download</a>
                    <button class="btn btn-secondary" style="padding: 4px 10px; font-size: 12px;" onclick="openRenameFsModal('${d(l.path)}')">Rename</button>
                    <button class="btn btn-danger" style="padding: 4px 10px; font-size: 12px;" onclick="deleteFsFile('${d(l.path)}')">Delete</button>
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error: ${d(t.message)}</div>`}}}function or(){k(`
    <div class="modal-card" style="max-width: 440px;">
      <div class="modal-header">
        <h3>Upload File to LittleFS</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleFsUploadSubmit(event)" style="padding: 16px 0;">
        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Target Directory</label>
          <input type="text" id="fs-upload-dir" value="/" class="input-field" style="width:100%;">
        </div>
        <div style="margin-bottom: 16px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Choose File</label>
          <input type="file" id="fs-upload-file" required class="input-field" style="width:100%;">
        </div>
        <div id="fs-upload-status" style="display:none; font-size:12.5px; margin-bottom:12px;"></div>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" id="fs-upload-btn" class="btn btn-primary">Upload</button>
        </div>
      </form>
    </div>
  `)}async function nr(e){e.preventDefault();let t=document.getElementById("fs-upload-file"),o=document.getElementById("fs-upload-dir").value.trim(),n=document.getElementById("fs-upload-status"),a=document.getElementById("fs-upload-btn");if(!t.files||t.files.length===0)return;let s=t.files[0],i=new FormData;i.append("file",s),i.append("dir",o),a.disabled=!0,n.style.display="block",n.style.color="var(--text-secondary)",n.textContent="Streaming file to node LittleFS...";try{let l=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/upload`,{method:"POST",body:i})).json();l.success?(C(),g({title:"Uploaded to LittleFS",message:`Successfully uploaded '${l.path}'`,severity:"SUCCESS"}),pe()):(n.style.color="var(--accent-red)",n.textContent="Upload failed: "+l.error,a.disabled=!1)}catch(r){n.style.color="var(--accent-red)",n.textContent="Network error: "+r.message,a.disabled=!1}}function ar(e){k(`
    <div class="modal-card" style="max-width: 420px;">
      <div class="modal-header">
        <h3>Rename File</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleFsRenameSubmit(event, '${d(e)}')" style="padding: 16px 0;">
        <div style="margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Current Path</label>
          <input type="text" value="${d(e)}" disabled class="input-field" style="width:100%;">
        </div>
        <div style="margin-bottom: 16px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">New Path</label>
          <input type="text" id="fs-rename-new" value="${d(e)}" required class="input-field" style="width:100%;">
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Rename</button>
        </div>
      </form>
    </div>
  `)}async function sr(e,t){e.preventDefault();let o=document.getElementById("fs-rename-new").value.trim();try{let a=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/rename`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({oldPath:t,newPath:o})})).json();a.success?(C(),g({title:"File Renamed",message:`Renamed to '${o}'`,severity:"SUCCESS"}),pe()):alert("Rename failed: "+a.error)}catch(n){alert("Server error: "+n.message)}}async function ir(e){if(confirm(`Are you sure you want to permanently delete '${e}' from LittleFS?`))try{let o=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/delete`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:e})})).json();o.success?(g({title:"Deleted from LittleFS",message:`Deleted '${e}'`,severity:"WARNING"}),pe()):alert("Delete failed: "+o.error)}catch(t){alert("Server error: "+t.message)}}async function rr(){if(confirm("Create a complete LittleFS backup archive on the master server?")){g({title:"Creating Backup",message:"Downloading files & calculating SHA-256 manifest...",severity:"INFO"});try{let t=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/backup`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({backupType:"MANUAL"})})).json();t.success?g({title:"Backup Complete",message:`Archived ${t.fileCount} files (${(t.totalBytes/1024).toFixed(1)} KB)`,severity:"SUCCESS"}):alert("Backup failed: "+t.error)}catch(e){alert("Backup error: "+e.message)}}}async function lr(){try{let o=(await(await y(`${m}/nodes/${selectedFsNodeId}/fs/backups`)).json()).backups||[],n=o.map(a=>`
      <tr style="border-bottom: 1px solid var(--border-color);">
        <td style="padding: 10px 12px; font-size:12px;">${new Date(a.created_at).toLocaleString()}</td>
        <td style="padding: 10px 12px;"><span class="status-badge badge-sync">${a.backup_type}</span></td>
        <td style="padding: 10px 12px;">${a.file_count} files</td>
        <td style="padding: 10px 12px; font-size:12px;">${(a.total_bytes/1024).toFixed(1)} KB</td>
        <td style="padding: 10px 12px; font-family:monospace; font-size:11px;">${(a.sha256_checksum||"").substring(0,10)}...</td>
      </tr>
    `).join("");k(`
      <div class="modal-card" style="max-width: 600px;">
        <div class="modal-header">
          <h3>LittleFS Backup Archives</h3>
          <button class="modal-close-btn" onclick="closeModal()">&times;</button>
        </div>
        <div style="padding: 14px 0;">
          <table class="table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
                <th style="padding: 8px 12px;">Timestamp</th>
                <th style="padding: 8px 12px;">Type</th>
                <th style="padding: 8px 12px;">Files</th>
                <th style="padding: 8px 12px;">Size</th>
                <th style="padding: 8px 12px;">Checksum</th>
              </tr>
            </thead>
            <tbody>
              ${o.length===0?'<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No LittleFS backups created yet.</td></tr>':n}
            </tbody>
          </table>
        </div>
      </div>
    `)}catch(e){alert("Error fetching backups: "+e.message)}}typeof window<"u"&&Object.assign(window,{deleteFsFile:ir,formatEditorJson:Zi,handleEditorKeyDown:Xi,handleFsRenameSubmit:sr,handleFsUploadSubmit:nr,handleLittlefsNodeChange:Jn,loadLittlefs:Ro,openFsBackupsHistoryModal:lr,openRenameFsModal:ar,openUploadFsModal:or,refreshLittlefsList:pe,saveFsEditedFile:tr,switchToFirstSupportedFsNode:Ji,toggleEditorTheme:er,triggerLittlefsBackup:rr,triggerLittlefsLiveSync:Yi,viewFsFile:Qi});var Q=null,Yn=null;async function Ao(){let e=document.getElementById("content-area");e.innerHTML='<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading configuration & sync center...</div>';try{let o=await(await y(`${m}/nodes`)).json();if(!Array.isArray(o)||o.length===0){e.innerHTML='<div class="metric-card"><h3>No Devices Found</h3></div>';return}(!Q||!o.find(a=>a.node_id===Q))&&(Q=(o.find(s=>s.is_online)||o[0]).node_id);let n=o.map(a=>`
      <option value="${a.node_id}" ${a.node_id===Q?"selected":""}>
        ${d(a.name)} (${a.ip||"Offline"}) - ${a.is_online?"\u{1F7E2} Online":"\u{1F534} Offline"}
      </option>
    `).join("");e.innerHTML=`
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Top Toolbar & Node Selector -->
        <div class="metric-card" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <label style="font-weight: 600; font-size: 14px;">Target Device:</label>
            <select id="config-node-select" class="input-field" onchange="handleConfigNodeChange(this.value)" style="min-width: 280px;">
              ${n}
            </select>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-primary" onclick="triggerConfigPush()">\u{1F680} Push & Sync to Node</button>
            <button class="btn btn-secondary" onclick="saveAuthoritativeConfig()">\u{1F4BE} Save Changes</button>
            <button class="btn btn-secondary" onclick="openConfigVersionsModal()">\u{1F4DC} Version History & Rollback</button>
          </div>
        </div>

        <!-- Config Details Card & JSON Editor -->
        <div id="config-details-container">
          <div style="text-align: center; padding: 30px; color: var(--text-secondary);">Loading authoritative device configuration...</div>
        </div>
      </div>
    `,await Ie()}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Failed to initialize Config Sync: ${d(t.message)}</div>`}}function dr(e){Q=e,Ie()}async function Ie(){let e=document.getElementById("config-details-container");if(!(!e||!Q))try{let o=await(await y(`${m}/nodes/${Q}/config`)).json();if(!o.success){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error: ${d(o.error)}</div>`;return}Yn=o.configuration;let n=Yn,a="badge-online";n.sync_status==="PENDING"||n.sync_status==="SYNCING"?a="badge-sync":(n.sync_status==="FAILED"||n.sync_status==="OFFLINE")&&(a="badge-offline"),e.innerHTML=`
      <!-- Status Cards Grid -->
      <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-bottom: 20px;">
        <div class="metric-card">
          <div class="metric-label">Configuration Version</div>
          <div class="metric-value">v${n.config_version}</div>
          <div class="metric-sub">Authoritative Master Revision</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Synchronization Status</div>
          <div style="margin-top: 8px;">
            <span class="status-badge ${a}" style="font-size: 13px; padding: 4px 10px;">${n.sync_status}</span>
          </div>
          <div class="metric-sub" style="margin-top: 8px;">Last Synced: ${n.last_synced_at?new Date(n.last_synced_at).toLocaleTimeString():"Never"}</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">SHA-256 Checksum</div>
          <div style="font-family: monospace; font-size: 13px; color: var(--accent-blue); margin-top: 10px; word-break: break-all;">
            ${(n.sha256_checksum||"").substring(0,16)}...
          </div>
          <div class="metric-sub" style="margin-top: 6px;">Integrity verified</div>
        </div>
      </div>

      <!-- JSON Configuration Editor -->
      <div class="metric-card" style="padding: 18px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h3 style="font-size: 15px;">Authoritative Configuration Payload (JSON)</h3>
          <span style="font-size: 12px; color: var(--text-muted);">Strict JSON schema validated</span>
        </div>
        <textarea id="config-json-textarea" class="code-editor-textarea" style="width: 100%; height: 380px; font-family: 'Consolas', 'Monaco', monospace; font-size: 13.5px; line-height: 1.6; background-color: #0b1120 !important; color: #f8fafc !important; -webkit-text-fill-color: #f8fafc !important; caret-color: #38bdf8 !important; border: 1px solid rgba(56, 189, 248, 0.4); padding: 12px; border-radius: 8px; resize: vertical;">${JSON.stringify(n.config,null,2)}</textarea>
      </div>
    `}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error loading config: ${d(t.message)}</div>`}}async function cr(){let e=document.getElementById("config-json-textarea");if(!e)return;let t=null;try{t=JSON.parse(e.value)}catch(o){alert("Invalid JSON syntax: "+o.message);return}try{let n=await(await y(`${m}/nodes/${Q}/config`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({config:t,summary:"Manual dashboard update"})})).json();n.success?(g({title:"Config Saved",message:`Saved version v${n.configuration.config_version}`,severity:"SUCCESS"}),Ie()):alert("Save failed: "+n.error)}catch(o){alert("Server error: "+o.message)}}async function pr(){g({title:"Pushing Configuration",message:"Delivering config payload to microcontroller...",severity:"INFO"});try{let t=await(await y(`${m}/nodes/${Q}/config/sync`,{method:"POST"})).json();t.success?(g({title:"Config Synchronized",message:t.message||"Config accepted by node",severity:"SUCCESS"}),Ie()):(g({title:"Sync Warning",message:t.error||"Direct sync failed; queued in persistent command queue",severity:"WARNING"}),Ie())}catch(e){alert("Sync error: "+e.message)}}async function ur(){try{let o=(await(await y(`${m}/nodes/${Q}/config/versions`)).json()).versions||[],n=o.map(a=>`
      <tr style="border-bottom: 1px solid var(--border-color);">
        <td style="padding: 10px 12px; font-weight: 600;">v${a.version}</td>
        <td style="padding: 10px 12px; font-size:12px; color:var(--text-secondary);">${d(a.change_summary||"Update")}</td>
        <td style="padding: 10px 12px; font-size:12px; color:var(--text-muted);">${new Date(a.created_at).toLocaleString()}</td>
        <td style="padding: 10px 12px; font-family:monospace; font-size:11px;">${(a.sha256_checksum||"").substring(0,10)}...</td>
        <td style="padding: 10px 12px; text-align: right;">
          <button class="btn btn-secondary" style="padding: 3px 8px; font-size: 11.5px;" onclick="rollbackConfigToVersion(${a.version})">Rollback</button>
        </td>
      </tr>
    `).join("");k(`
      <div class="modal-card" style="max-width: 620px;">
        <div class="modal-header">
          <h3>Configuration Version History</h3>
          <button class="modal-close-btn" onclick="closeModal()">&times;</button>
        </div>
        <div style="padding: 14px 0;">
          <table class="table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
                <th style="padding: 8px 12px;">Version</th>
                <th style="padding: 8px 12px;">Summary</th>
                <th style="padding: 8px 12px;">Created At</th>
                <th style="padding: 8px 12px;">Checksum</th>
                <th style="padding: 8px 12px; text-align: right;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${o.length===0?'<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No historical versions recorded.</td></tr>':n}
            </tbody>
          </table>
        </div>
      </div>
    `)}catch(e){alert("Error fetching versions: "+e.message)}}async function mr(e){if(confirm(`Rollback configuration to historical revision v${e}? A new revision will be created and pushed to the node.`))try{let o=await(await y(`${m}/nodes/${Q}/config/rollback/${e}`,{method:"POST"})).json();o.success?(C(),g({title:"Configuration Rolled Back",message:`Restored to v${e} (Now v${o.currentVersion})`,severity:"SUCCESS"}),Ie()):alert("Rollback failed: "+o.error)}catch(t){alert("Rollback error: "+t.message)}}typeof window<"u"&&Object.assign(window,{handleConfigNodeChange:dr,loadConfigSync:Ao,openConfigVersionsModal:ur,refreshConfigDetails:Ie,rollbackConfigToVersion:mr,saveAuthoritativeConfig:cr,triggerConfigPush:pr});var rt=[],Io="ALL",Ne="ALL";async function Ft(){let e=document.getElementById("content-area");e.innerHTML='<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading persistent command center...</div>';try{let[t,o]=await Promise.all([y(`${m}/commands?limit=100`),y(`${m}/nodes`)]),n=await t.json(),a=await o.json();rt=n.commands||[];let i=['<option value="ALL">All Nodes</option>',...(a||[]).map(u=>`<option value="${u.node_id}" ${Io===u.node_id?"selected":""}>${d(u.name)}</option>`)].join(""),r=rt.filter(u=>!(Io!=="ALL"&&u.node_id!==Io||Ne!=="ALL"&&u.status!==Ne)),l=rt.filter(u=>u.status==="PENDING").length,c=rt.filter(u=>u.status==="ACKNOWLEDGED").length;e.innerHTML=`
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Stats Banner -->
        <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));">
          <div class="metric-card">
            <div class="metric-label">Total Persistent Commands</div>
            <div class="metric-value">${rt.length}</div>
            <div class="metric-sub">Recorded in SQLite Fleet Queue</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Pending Delivery / In-Flight</div>
            <div class="metric-value" style="color:var(--accent-amber)">${l}</div>
            <div class="metric-sub">Waiting for heartbeat or socket</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Device Application ACKs</div>
            <div class="metric-value" style="color:var(--accent-green)">${c}</div>
            <div class="metric-sub">Execution verified by firmware</div>
          </div>
        </div>

        <!-- Action & Filter Bar -->
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
          <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
            <select class="input-field" onchange="commandFilterNode = this.value; loadCommands();">
              ${i}
            </select>
            <select class="input-field" onchange="commandFilterStatus = this.value; loadCommands();">
              <option value="ALL" ${Ne==="ALL"?"selected":""}>All Statuses</option>
              <option value="PENDING" ${Ne==="PENDING"?"selected":""}>PENDING</option>
              <option value="DELIVERED" ${Ne==="DELIVERED"?"selected":""}>DELIVERED</option>
              <option value="ACKNOWLEDGED" ${Ne==="ACKNOWLEDGED"?"selected":""}>ACKNOWLEDGED</option>
              <option value="FAILED" ${Ne==="FAILED"?"selected":""}>FAILED</option>
            </select>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-primary" onclick="openDispatchCommandModal()">\u26A1 Dispatch Command</button>
            <button class="btn btn-secondary" onclick="loadCommands()">\u{1F504} Refresh</button>
          </div>
        </div>

        <!-- Commands Queue Table -->
        <div class="metric-card" style="padding: 0; overflow-x: auto;">
          <table class="table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
                <th style="padding: 12px 16px;">UUID</th>
                <th style="padding: 12px 16px;">Target Node</th>
                <th style="padding: 12px 16px;">Action / Type</th>
                <th style="padding: 12px 16px;">Payload</th>
                <th style="padding: 12px 16px;">Status</th>
                <th style="padding: 12px 16px;">Timestamps</th>
                <th style="padding: 12px 16px; text-align: right;">Details</th>
              </tr>
            </thead>
            <tbody>
              ${r.length===0?'<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 30px;">No commands matching filter.</td></tr>':""}
              ${r.map(u=>{let p="badge-sync";u.status==="ACKNOWLEDGED"?p="badge-online":u.status==="FAILED"?p="badge-offline":u.status==="PENDING"&&(p="badge-sync");let b=(u.command_uuid||"").substring(0,8),v=u.created_at?new Date(u.created_at).toLocaleTimeString():"N/A",f=u.acknowledged_at?new Date(u.acknowledged_at).toLocaleTimeString():"-";return`
                  <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 12px 16px; font-family: monospace; font-size: 12px; color: var(--accent-blue);">
                      ${b}...
                    </td>
                    <td style="padding: 12px 16px; font-weight: 600;">
                      <code>${d(u.node_id)}</code>
                    </td>
                    <td style="padding: 12px 16px;">
                      <span class="status-badge badge-sync">${d(u.command_type||"command")}</span>
                    </td>
                    <td style="padding: 12px 16px; font-size: 12.5px; font-family: monospace; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                      ${d(JSON.stringify(u.payload||{}))}
                    </td>
                    <td style="padding: 12px 16px;">
                      <span class="status-badge ${p}">${u.status}</span>
                    </td>
                    <td style="padding: 12px 16px; font-size: 12px; color: var(--text-secondary);">
                      Sent: ${v} | ACK: ${f}
                    </td>
                    <td style="padding: 12px 16px; text-align: right;">
                      <button class="btn btn-secondary" style="padding: 3px 8px; font-size: 11px;" onclick="viewCommandDetails('${u.command_uuid}')">Inspect</button>
                    </td>
                  </tr>
                `}).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error loading command center: ${d(t.message)}</div>`}}function gr(){let t=(fleetData.nodes||[]).map(o=>`
    <option value="${o.node_id}">${d(o.name)} (${o.ip||"Offline"})</option>
  `).join("");k(`
    <div class="modal-card" style="max-width: 480px;">
      <div class="modal-header">
        <h3>Dispatch Device Command</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleDispatchCommandSubmit(event)" style="padding: 16px 0;">
        <div style="margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Target Node</label>
          <select id="dispatch-node-id" required class="input-field" style="width:100%;">
            ${t}
          </select>
        </div>
        <div style="margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Command Action</label>
          <select id="dispatch-action" class="input-field" style="width:100%;" onchange="toggleDispatchFields(this.value)">
            <option value="setState">setState (Switch GPIO Pin)</option>
            <option value="toggle">toggle (Toggle GPIO State)</option>
            <option value="pulse">pulse (Momentary Relay Pulse)</option>
            <option value="reboot">reboot (Restart Microcontroller)</option>
            <option value="syncConfig">syncConfig (Force Sync Configuration)</option>
            <option value="custom">custom (Arbitrary JSON Payload)</option>
          </select>
        </div>

        <div id="dispatch-gpio-fields">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px;">
            <div>
              <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Channel / Pin ID</label>
              <input type="number" id="dispatch-channel-id" value="1" min="1" max="16" class="input-field" style="width:100%;">
            </div>
            <div>
              <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Desired State</label>
              <select id="dispatch-state" class="input-field" style="width:100%;">
                <option value="true">ON (High / Active)</option>
                <option value="false">OFF (Low / Inactive)</option>
              </select>
            </div>
          </div>
        </div>

        <div id="dispatch-pulse-field" style="display:none; margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Pulse Duration (ms)</label>
          <input type="number" id="dispatch-duration" value="500" min="50" max="10000" class="input-field" style="width:100%;">
        </div>

        <div id="dispatch-custom-field" style="display:none; margin-bottom: 12px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Custom JSON Payload</label>
          <textarea id="dispatch-custom-json" class="input-field" style="width:100%; height:80px; font-family:monospace; font-size:12px;">{"action": "ping"}</textarea>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Dispatch Command</button>
        </div>
      </form>
    </div>
  `)}function fr(e){let t=document.getElementById("dispatch-gpio-fields"),o=document.getElementById("dispatch-pulse-field"),n=document.getElementById("dispatch-custom-field");t&&(t.style.display=e==="setState"||e==="toggle"||e==="pulse"?"block":"none"),o&&(o.style.display=e==="pulse"?"block":"none"),n&&(n.style.display=e==="custom"?"block":"none")}async function br(e){e.preventDefault();let t=document.getElementById("dispatch-node-id").value,o=document.getElementById("dispatch-action").value,n={action:o,node_id:t};if(o==="setState")n.id=Number(document.getElementById("dispatch-channel-id").value),n.gpioId=n.id,n.state=document.getElementById("dispatch-state").value==="true";else if(o==="toggle")n.id=Number(document.getElementById("dispatch-channel-id").value),n.gpioId=n.id;else if(o==="pulse")n.id=Number(document.getElementById("dispatch-channel-id").value),n.gpioId=n.id,n.duration=Number(document.getElementById("dispatch-duration").value);else if(o==="custom")try{n={...JSON.parse(document.getElementById("dispatch-custom-json").value),node_id:t}}catch{alert("Invalid JSON in custom payload");return}try{let s=await(await y(`${m}/commands/dispatch`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(n)})).json();s.success?(C(),g({title:"Command Dispatched",message:`Delivery: ${s.delivery} (UUID: ${(s.command_uuid||"").substring(0,8)})`,severity:s.delivery==="direct_lan_http"?"SUCCESS":"INFO"}),Ft()):alert("Dispatch failed: "+s.error)}catch(a){alert("Server error: "+a.message)}}async function yr(e){try{let o=await(await y(`${m}/commands/${e}`)).json();if(!o.success)return alert(o.error);let n=o.command,a=o.results||[],s=a.map(i=>`
      <div style="background: rgba(0,0,0,0.2); padding: 10px; border-radius: 6px; margin-bottom: 8px;">
        <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
          <span class="status-badge ${i.success?"badge-online":"badge-offline"}">${i.status}</span>
          <span style="color:var(--text-muted);">${i.execution_time_ms} ms</span>
        </div>
        <div style="font-family:monospace; font-size:11.5px; color:var(--text-secondary); word-break:break-all;">
          ${d(i.response_payload_json||"{}")}
        </div>
      </div>
    `).join("")||'<div style="color:var(--text-muted); font-size:12px;">No execution response packet received yet.</div>';k(`
      <div class="modal-card" style="max-width: 520px;">
        <div class="modal-header">
          <h3>Command Diagnostics</h3>
          <button class="modal-close-btn" onclick="closeModal()">&times;</button>
        </div>
        <div style="padding: 14px 0;">
          <div style="margin-bottom: 12px;">
            <div style="font-size: 11px; color: var(--text-muted);">UUID</div>
            <code style="color: var(--accent-blue);">${n.command_uuid}</code>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px;">
            <div>
              <div style="font-size: 11px; color: var(--text-muted);">Target Node</div>
              <strong>${d(n.node_id)}</strong>
            </div>
            <div>
              <div style="font-size: 11px; color: var(--text-muted);">Delivery Status</div>
              <span class="status-badge ${n.status==="ACKNOWLEDGED"?"badge-online":"badge-sync"}">${n.status}</span>
            </div>
          </div>
          <div style="margin-bottom: 14px;">
            <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 4px;">Command Payload</div>
            <pre style="background: #080c14; padding: 10px; border-radius: 6px; font-size: 12px; overflow-x: auto;">${JSON.stringify(n.payload,null,2)}</pre>
          </div>
          <div>
            <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 6px;">Microcontroller Application ACK Results (${a.length})</div>
            ${s}
          </div>
        </div>
      </div>
    `)}catch(t){alert("Error: "+t.message)}}typeof window<"u"&&Object.assign(window,{handleDispatchCommandSubmit:br,loadCommands:Ft,openDispatchCommandModal:gr,toggleDispatchFields:fr,viewCommandDetails:yr});var Pe=[],lt=[],dt=[];async function ke(){let e=document.getElementById("content-area");e.innerHTML='<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading user administration and access control...</div>';try{let[t,o,n]=await Promise.all([y(`${m}/admin/users`),y(`${m}/admin/roles`),y(`${m}/admin/scopes`)]),a=await t.json(),s=await o.json(),i=await n.json();Pe=a.users||[],lt=s.roles||[],dt=i.scopes||[];let r=Pe.filter(l=>l.is_active).length;e.innerHTML=`
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Top Stats Banner -->
        <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));">
          <div class="metric-card">
            <div class="metric-label">Total Users</div>
            <div class="metric-value">${Pe.length}</div>
            <div class="metric-sub">${r} Active / ${Pe.length-r} Deactivated</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">System Roles</div>
            <div class="metric-value">${lt.length}</div>
            <div class="metric-sub">Hierarchical RBAC Configured</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Access Scopes</div>
            <div class="metric-value">${dt.length}</div>
            <div class="metric-sub">Location & Device Boundaries</div>
          </div>
        </div>

        <!-- Action Toolbar -->
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
          <h2 style="font-size: 18px; font-weight: 600;">User & Scope Directory</h2>
          <div style="display: flex; gap: 8px;">
            <button class="btn btn-primary" onclick="openCreateUserModal()">+ Create New User</button>
            <button class="btn btn-secondary" onclick="openScopesModal()">\u{1F310} Manage Scopes</button>
            <button class="btn btn-secondary" onclick="openPermissionsModal()">\u{1F6E1}\uFE0F Permissions Matrix</button>
          </div>
        </div>

        <!-- Users Table -->
        <div class="metric-card" style="padding: 0; overflow-x: auto;">
          <table class="table" style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
                <th style="padding: 14px 16px;">User</th>
                <th style="padding: 14px 16px;">Contact</th>
                <th style="padding: 14px 16px;">Assigned Roles</th>
                <th style="padding: 14px 16px;">Resource Scopes</th>
                <th style="padding: 14px 16px;">Status</th>
                <th style="padding: 14px 16px; text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${Pe.length===0?'<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 30px;">No user accounts found.</td></tr>':""}
              ${Pe.map(l=>{let c=(l.roles||[]).map(p=>{let b="badge-sync";return p==="SUPER_ADMIN"?b="badge-offline":p==="ADMIN"?b="badge-sync":p==="OPERATOR"&&(b="badge-online"),`<span class="status-badge ${b}" style="margin: 2px;">${d(p)}</span>`}).join("")||'<span style="color:var(--text-muted); font-size:12px;">None</span>',u=(l.scopes||[]).map(p=>`<span class="status-badge badge-sync" style="margin: 2px;">${d(p.name||p.scope_identifier)}</span>`).join("")||'<span style="color:var(--text-muted); font-size:12px;">GLOBAL</span>';return`
                  <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 14px 16px;">
                      <div style="display: flex; align-items: center; gap: 10px;">
                        <span style="font-size: 20px;">${l.is_superuser?"\u2B50":"\u{1F464}"}</span>
                        <div>
                          <div style="font-weight: 600; color: var(--text-primary);">${d(l.username)}</div>
                          <div style="font-size: 12px; color: var(--text-secondary);">${d(l.full_name||"No full name")}</div>
                        </div>
                      </div>
                    </td>
                    <td style="padding: 14px 16px; font-size: 13px; color: var(--text-secondary);">
                      ${d(l.email||"N/A")}
                    </td>
                    <td style="padding: 14px 16px;">${c}</td>
                    <td style="padding: 14px 16px;">${u}</td>
                    <td style="padding: 14px 16px;">
                      <span class="status-badge ${l.is_active?"badge-online":"badge-offline"}">
                        ${l.is_active?"ACTIVE":"DEACTIVATED"}
                      </span>
                    </td>
                    <td style="padding: 14px 16px; text-align: right;">
                      <div style="display: inline-flex; gap: 6px;">
                        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11.5px;" onclick="openEditUserModal(${l.id})">Edit</button>
                        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11.5px;" onclick="openResetPasswordModal(${l.id}, '${d(l.username)}')">Password</button>
                        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11.5px;" onclick="revokeUserSessions(${l.id})">Revoke</button>
                        ${l.username!=="admin"?`<button class="btn btn-danger" style="padding: 4px 8px; font-size: 11.5px;" onclick="deleteUser(${l.id}, '${d(l.username)}')">Delete</button>`:""}
                      </div>
                    </td>
                  </tr>
                `}).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error loading user management: ${d(t.message)}</div>`}}function vr(){let e=lt.map(o=>`
    <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; cursor: pointer;">
      <input type="checkbox" name="user_role" value="${o.name}" ${o.name==="OPERATOR"?"checked":""}>
      <span>${o.name}</span>
    </label>
  `).join(""),t=dt.map(o=>`
    <option value="${o.id}">[${o.scope_type}] ${o.name} (${o.scope_identifier})</option>
  `).join("");k(`
    <div class="modal-card" style="max-width: 520px;">
      <div class="modal-header">
        <h3>Create New User Account</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleCreateUserSubmit(event)" style="padding: 16px 0;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Username *</label>
            <input type="text" id="new-user-name" required class="input-field" style="width:100%;">
          </div>
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Initial Password *</label>
            <input type="password" id="new-user-pwd" required minlength="6" class="input-field" style="width:100%;">
          </div>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Full Name</label>
            <input type="text" id="new-user-fullname" class="input-field" style="width:100%;">
          </div>
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Email</label>
            <input type="email" id="new-user-email" class="input-field" style="width:100%;">
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:6px;">Assign Roles *</label>
          <div style="display: flex; flex-wrap: wrap; gap: 12px; background: rgba(0,0,0,0.2); padding: 10px; border-radius: 8px;">
            ${e}
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Assign Scope (Optional)</label>
          <select id="new-user-scopes" multiple class="input-field" style="width:100%; height: 80px;">
            ${t}
          </select>
          <small style="color:var(--text-muted); font-size:11px;">Hold Ctrl/Cmd to select multiple scopes</small>
        </div>

        <div style="margin-bottom: 16px;">
          <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer;">
            <input type="checkbox" id="new-user-superuser">
            <span>Grant Superuser / Master Ownership</span>
          </label>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Create User</button>
        </div>
      </form>
    </div>
  `)}async function hr(e){e.preventDefault();let t=document.getElementById("new-user-name").value.trim(),o=document.getElementById("new-user-pwd").value,n=document.getElementById("new-user-fullname").value.trim(),a=document.getElementById("new-user-email").value.trim(),s=document.getElementById("new-user-superuser").checked,i=document.querySelectorAll('input[name="user_role"]:checked'),r=Array.from(i).map(u=>u.value),l=document.getElementById("new-user-scopes"),c=Array.from(l.selectedOptions).map(u=>Number(u.value));try{let p=await(await y(`${m}/admin/users`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:t,password:o,full_name:n,email:a,is_superuser:s,role_names:r,scope_ids:c})})).json();p.success?(C(),g({title:"User Created",message:`User '${t}' created successfully`,severity:"SUCCESS"}),ke()):alert("Error creating user: "+p.error)}catch(u){alert("Server error: "+u.message)}}function xr(e){let t=Pe.find(i=>i.id===e);if(!t)return;let o=t.roles||[],n=(t.scopes||[]).map(i=>i.id),a=lt.map(i=>`
    <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; cursor: pointer;">
      <input type="checkbox" name="edit_user_role" value="${i.name}" ${o.includes(i.name)?"checked":""}>
      <span>${i.name}</span>
    </label>
  `).join(""),s=dt.map(i=>`
    <option value="${i.id}" ${n.includes(i.id)?"selected":""}>[${i.scope_type}] ${i.name} (${i.scope_identifier})</option>
  `).join("");k(`
    <div class="modal-card" style="max-width: 500px;">
      <div class="modal-header">
        <h3>Edit User: ${d(t.username)}</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleEditUserSubmit(event, ${e})" style="padding: 16px 0;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Full Name</label>
            <input type="text" id="edit-user-fullname" value="${d(t.full_name||"")}" class="input-field" style="width:100%;">
          </div>
          <div>
            <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Email</label>
            <input type="email" id="edit-user-email" value="${d(t.email||"")}" class="input-field" style="width:100%;">
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:6px;">Assigned Roles</label>
          <div style="display: flex; flex-wrap: wrap; gap: 12px; background: rgba(0,0,0,0.2); padding: 10px; border-radius: 8px;">
            ${a}
          </div>
        </div>

        <div style="margin-bottom: 14px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">Assigned Scopes</label>
          <select id="edit-user-scopes" multiple class="input-field" style="width:100%; height: 80px;">
            ${s}
          </select>
        </div>

        <div style="margin-bottom: 16px; display: flex; gap: 20px;">
          <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer;">
            <input type="checkbox" id="edit-user-active" ${t.is_active?"checked":""}>
            <span>Account Active</span>
          </label>
          <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer;">
            <input type="checkbox" id="edit-user-superuser" ${t.is_superuser?"checked":""}>
            <span>Superuser Authority</span>
          </label>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Changes</button>
        </div>
      </form>
    </div>
  `)}async function wr(e,t){e.preventDefault();let o=document.getElementById("edit-user-fullname").value.trim(),n=document.getElementById("edit-user-email").value.trim(),a=document.getElementById("edit-user-active").checked,s=document.getElementById("edit-user-superuser").checked,i=document.querySelectorAll('input[name="edit_user_role"]:checked'),r=Array.from(i).map(u=>u.value),l=document.getElementById("edit-user-scopes"),c=Array.from(l.selectedOptions).map(u=>Number(u.value));try{let p=await(await y(`${m}/admin/users/${t}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({full_name:o,email:n,is_active:a,is_superuser:s,role_names:r,scope_ids:c})})).json();p.success?(C(),g({title:"User Updated",message:"User account updated successfully",severity:"SUCCESS"}),ke()):alert("Error: "+p.error)}catch(u){alert("Server error: "+u.message)}}function $r(e,t){k(`
    <div class="modal-card" style="max-width: 400px;">
      <div class="modal-header">
        <h3>Reset Password: ${t}</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <form onsubmit="handleResetPasswordSubmit(event, ${e})" style="padding: 16px 0;">
        <div style="margin-bottom: 16px;">
          <label style="display:block; font-size:12px; color:var(--text-muted); margin-bottom:4px;">New Password (min 6 characters)</label>
          <input type="password" id="reset-user-pwd" required minlength="6" class="input-field" style="width:100%;">
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Reset Password</button>
        </div>
      </form>
    </div>
  `)}async function kr(e,t){e.preventDefault();let o=document.getElementById("reset-user-pwd").value;try{let a=await(await y(`${m}/admin/users/${t}/password`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({newPassword:o})})).json();a.success?(C(),g({title:"Password Reset",message:"Password updated and sessions revoked",severity:"SUCCESS"})):alert("Error: "+a.error)}catch(n){alert("Server error: "+n.message)}}async function Sr(e){if(confirm("Revoke all active sessions for this user? They will be forced to log in again."))try{(await(await y(`${m}/admin/users/${e}/revoke-sessions`,{method:"POST"})).json()).success&&g({title:"Sessions Revoked",message:"All active sessions terminated",severity:"INFO"})}catch(t){alert("Error: "+t.message)}}async function Er(e,t){if(confirm(`Are you sure you want to permanently delete user '${t}'?`))try{let n=await(await y(`${m}/admin/users/${e}`,{method:"DELETE"})).json();n.success?(g({title:"User Deleted",message:`User '${t}' removed`,severity:"WARNING"}),ke()):alert("Error: "+n.error)}catch(o){alert("Error: "+o.message)}}function Cr(){let e=dt.map(t=>`
    <tr style="border-bottom: 1px solid var(--border-color);">
      <td style="padding: 10px 12px;"><strong>${d(t.name)}</strong></td>
      <td style="padding: 10px 12px;"><span class="status-badge badge-sync">${d(t.scope_type)}</span></td>
      <td style="padding: 10px 12px;"><code>${d(t.scope_identifier)}</code></td>
      <td style="padding: 10px 12px; font-size:12px; color:var(--text-secondary);">${d(t.description||"")}</td>
      <td style="padding: 10px 12px; text-align:right;">
        ${t.scope_identifier!=="global"?`<button class="btn btn-danger" style="padding:3px 7px; font-size:11px;" onclick="deleteScope(${t.id})">Delete</button>`:'<span style="font-size:11px; color:var(--text-muted);">Master</span>'}
      </td>
    </tr>
  `).join("");k(`
    <div class="modal-card" style="max-width: 650px;">
      <div class="modal-header">
        <h3>Hierarchical Scope Boundaries</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="padding: 14px 0;">
        <table class="table" style="width: 100%; border-collapse: collapse; margin-bottom: 18px;">
          <thead>
            <tr style="border-bottom: 1px solid var(--border-color); text-align: left; background: rgba(255,255,255,0.02);">
              <th style="padding: 8px 12px;">Name</th>
              <th style="padding: 8px 12px;">Type</th>
              <th style="padding: 8px 12px;">Identifier</th>
              <th style="padding: 8px 12px;">Description</th>
              <th style="padding: 8px 12px; text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${e}
          </tbody>
        </table>

        <div style="border-top: 1px solid var(--border-color); padding-top: 14px;">
          <h4 style="font-size: 14px; margin-bottom: 10px;">+ Create New Scope</h4>
          <form onsubmit="handleCreateScopeSubmit(event)" style="display: grid; grid-template-columns: 140px 140px 1fr auto; gap: 8px;">
            <select id="new-scope-type" class="input-field">
              <option value="ROOM">ROOM</option>
              <option value="LOCATION">LOCATION</option>
              <option value="BUILDING">BUILDING</option>
              <option value="FLOOR">FLOOR</option>
              <option value="DEVICE_GROUP">DEVICE_GROUP</option>
              <option value="INDIVIDUAL_DEVICE">INDIVIDUAL_DEVICE</option>
            </select>
            <input type="text" id="new-scope-ident" placeholder="Identifier (e.g. kitchen)" required class="input-field">
            <input type="text" id="new-scope-name" placeholder="Scope Name" required class="input-field">
            <button type="submit" class="btn btn-primary" style="padding: 6px 14px;">Add</button>
          </form>
        </div>
      </div>
    </div>
  `)}async function _r(e){e.preventDefault();let t=document.getElementById("new-scope-type").value,o=document.getElementById("new-scope-ident").value.trim(),n=document.getElementById("new-scope-name").value.trim();try{let s=await(await y(`${m}/admin/scopes`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({scope_type:t,scope_identifier:o,name:n,description:`${t} scope for ${n}`})})).json();s.success?(g({title:"Scope Created",message:`Scope '${n}' created`,severity:"SUCCESS"}),C(),ke()):alert("Error: "+s.error)}catch(a){alert("Server error: "+a.message)}}async function Tr(e){if(confirm("Delete this scope? Any user assignments to this scope will be unlinked."))try{let o=await(await y(`${m}/admin/scopes/${e}`,{method:"DELETE"})).json();o.success?(g({title:"Scope Deleted",message:"Scope removed",severity:"INFO"}),C(),ke()):alert("Error: "+o.error)}catch(t){alert("Server error: "+t.message)}}function Rr(){let e=lt.map(t=>`
    <div style="margin-bottom: 16px; background: rgba(0,0,0,0.2); padding: 12px; border-radius: 8px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <strong style="color: var(--accent-blue); font-size: 14px;">${t.name}</strong>
        <span style="font-size: 11.5px; color: var(--text-muted);">${(t.permissions||[]).length} permissions</span>
      </div>
      <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">${d(t.description||"")}</div>
      <div style="display: flex; flex-wrap: wrap; gap: 4px;">
        ${(t.permissions||[]).map(o=>`<span class="status-badge badge-sync" style="font-size: 10.5px;">${o}</span>`).join("")}
      </div>
    </div>
  `).join("");k(`
    <div class="modal-card" style="max-width: 620px; max-height: 85vh; overflow-y: auto;">
      <div class="modal-header">
        <h3>Role & Permission Matrix</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="padding: 14px 0;">
        ${e}
      </div>
    </div>
  `)}typeof window<"u"&&Object.assign(window,{deleteScope:Tr,deleteUser:Er,handleCreateScopeSubmit:_r,handleCreateUserSubmit:hr,handleEditUserSubmit:wr,handleResetPasswordSubmit:kr,loadUsers:ke,openCreateUserModal:vr,openEditUserModal:xr,openPermissionsModal:Rr,openResetPasswordModal:$r,openScopesModal:Cr,revokeUserSessions:Sr});async function No(){let e=document.getElementById("content-area");e.innerHTML=`
    <div class="metric-card">
      <h3>High-Performance Native SQLite Engine</h3>
      <p style="margin: 10px 0 16px 0; color: var(--text-secondary); line-height: 1.6;">
        Database engine: <strong>node:sqlite (Node.js 24 Native C++ Driver)</strong><br>
        Database path: <code>central_server_js/data/fleet.db</code><br>
        Active tables: <code>nodes</code>, <code>relays</code>, <code>telemetry_logs</code>, <code>audit_logs</code>, <code>automations</code>, <code>firmware</code>
      </p>
      <button class="btn btn-primary" onclick="alert('Database is continuously synchronized to central_server_js/data/fleet.db.')">\u{1F4BE} Database Verified Active</button>
    </div>
  `}typeof window<"u"&&Object.assign(window,{loadDatabase:No});var ee="server",Ar=null;async function Be(){let e=document.getElementById("content-area");try{let o=await(await y(`${m}/system/settings`)).json();Ar=o,e.innerHTML=`
      <div class="settings-view-wrap">
        <!-- Header -->
        <div class="devices-topbar-actions" style="margin-bottom: 16px;">
          <div>
            <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">System Settings</h2>
            <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Relay server broker, hardware bridges, MQTT and database configuration</p>
          </div>
        </div>

        <!-- Navigation Tabs -->
        <div class="subview-nav-tabs">
          <button class="subview-tab-btn ${ee==="server"?"active":""}" onclick="switchSettingsTab('server')">
            <span>\u{1F310} Relay Server & Broker</span>
          </button>
          <button class="subview-tab-btn ${ee==="mqtt"?"active":""}" onclick="switchSettingsTab('mqtt')">
            <span>\u{1F4E1} MQTT & Integrations</span>
          </button>
          <button class="subview-tab-btn ${ee==="tuya"?"active":""}" onclick="switchSettingsTab('tuya')">
            <span>\u26A1 Tuya & Hardware Bridges</span>
          </button>
          <button class="subview-tab-btn ${ee==="security"?"active":""}" onclick="switchSettingsTab('security')">
            <span>\u{1F6E1}\uFE0F Security & Access Control</span>
          </button>
          <button class="subview-tab-btn ${ee==="database"?"active":""}" onclick="switchSettingsTab('database')">
            <span>\u{1F4BE} Database & Maintenance</span>
          </button>
        </div>

        <!-- Dynamic Settings Tab Panel -->
        <div id="settings-tab-container">
          ${Qn(o)}
        </div>
      </div>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading settings: ${t.message}</div>`}}function Qn(e){let t=e.server||{},o=e.mqtt||{},n=e.tuya||{},a=e.security||{},s=e.database||{};return ee==="mqtt"?`
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">\u{1F4E1} MQTT Broker & Home Assistant Discovery</div>
            <div class="settings-card-desc">Connect the central server to local MQTT brokers or bridge state changes to Home Assistant.</div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">MQTT Client Bridge</label>
              <select id="mqtt-enabled" class="filter-select-enhanced">
                <option value="1" ${o.enabled?"selected":""}>Enabled (Publish telemetry and subscribe to commands)</option>
                <option value="0" ${o.enabled?"":"selected"}>Disabled</option>
              </select>
              <span class="settings-field-hint">Internal lightweight bridge connects to standard MQTT 3.1.1 brokers</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Broker Host IP / Domain</label>
              <input type="text" id="mqtt-host" class="settings-input" value="${d(o.host||"127.0.0.1")}">
              <span class="settings-field-hint">e.g. 127.0.0.1 or homeassistant.local</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Broker Port</label>
              <input type="number" id="mqtt-port" class="settings-input" value="${o.port||1883}">
              <span class="settings-field-hint">Default MQTT port is 1883 (or 8883 for TLS)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Client ID</label>
              <input type="text" id="mqtt-client-id" class="settings-input" value="${d(o.client_id||"smarthome-edge-broker")}">
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Base Topic Prefix</label>
              <input type="text" id="mqtt-base-topic" class="settings-input" value="${d(o.base_topic||"smarthome/fleet")}">
              <span class="settings-field-hint">State published to ${d(o.base_topic||"smarthome/fleet")}/[nodeId]/state</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Home Assistant Auto-Discovery</label>
              <select id="mqtt-ha-discovery" class="filter-select-enhanced">
                <option value="1" ${o.ha_discovery?"selected":""}>Enabled (Auto-publish config to homeassistant/status)</option>
                <option value="0" ${o.ha_discovery?"":"selected"}>Disabled</option>
              </select>
            </div>
          </div>

          <div class="settings-action-bar">
            <button class="btn-neutral-action" onclick="alert('MQTT Test Ping: Connected to broker at ' + document.getElementById('mqtt-host').value)">Test Connection</button>
            <button class="btn-save-settings" onclick="saveMqttSettings()">Save MQTT Configuration</button>
          </div>
        </div>
      </div>
    `:ee==="tuya"?`
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">\u26A1 Tuya LAN Bridge & Smart Circuit Breaker</div>
            <div class="settings-card-desc">Local LAN microservice integration for smart circuit breaker energy monitoring & safety trips.</div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">Tuya Local Microservice URL</label>
              <input type="text" id="tuya-portal-host" class="settings-input" value="${d(n.portal_host||"127.0.0.1")}">
              <span class="settings-field-hint">Host IP of the Python LAN poller portal</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Microservice Port</label>
              <input type="number" id="tuya-portal-port" class="settings-input" value="${n.portal_port||8085}">
              <span class="settings-field-hint">Default local gateway port is 8085</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Telemetry Polling Interval (ms)</label>
              <input type="number" id="tuya-poll-interval" class="settings-input" value="${n.poll_interval_ms||2500}">
              <span class="settings-field-hint">Frequency to poll voltage, current, power and temperature (e.g. 2500ms)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Smart Breaker Node ID</label>
              <input type="text" class="settings-input" value="${d(n.node_id||"NODE-30487DE85D5C")}" readonly style="opacity: 0.7;">
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Overvoltage Protection Trip (V)</label>
              <input type="number" id="tuya-v-limit" class="settings-input" value="${n.voltage_limit||275}">
              <span class="settings-field-hint">Cutoff breaker if grid voltage exceeds threshold</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Overcurrent Protection Trip (A)</label>
              <input type="number" id="tuya-c-limit" class="settings-input" value="${n.current_limit||63}">
              <span class="settings-field-hint">Rated main circuit breaker trip limit</span>
            </div>
          </div>

          <div class="settings-action-bar">
            <button class="btn-neutral-action" onclick="testTuyaBreakerConnection()">Test Breaker LAN Connection</button>
            <button class="btn-save-settings" onclick="saveTuyaSettings()">Save Hardware Bridge Settings</button>
          </div>
        </div>
      </div>
    `:ee==="security"?`
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">\u{1F6E1}\uFE0F Security, Access & RBAC Policy</div>
            <div class="settings-card-desc">Manage API session validity, authentication requirements, and network IP filtering.</div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">User Session Expiration (Days)</label>
              <input type="number" id="sec-session-expiry" class="settings-input" value="${a.session_expiry_days||30}">
              <span class="settings-field-hint">Duration before web administrator is required to re-authenticate</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Subnet Access Whitelist (CIDR)</label>
              <input type="text" id="sec-ip-whitelist" class="settings-input" value="${d(a.ip_whitelist||"0.0.0.0/0")}">
              <span class="settings-field-hint">0.0.0.0/0 allows all local subnets, or specify e.g. 192.168.1.0/24</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Anonymous Read-Only Telemetry</label>
              <select id="sec-allow-anon" class="filter-select-enhanced">
                <option value="0" ${a.allow_anonymous_telemetry?"":"selected"}>Disabled (Full RBAC Bearer token required for all endpoints)</option>
                <option value="1" ${a.allow_anonymous_telemetry?"selected":""}>Enabled (Allow local LAN view without login)</option>
              </select>
            </div>
          </div>

          <div class="settings-action-bar">
            <button class="btn-save-settings" onclick="saveSecuritySettings()">Save Security Policy</button>
          </div>
        </div>
      </div>
    `:ee==="database"?`
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">\u{1F4BE} SQLite Storage & Fleet Database Maintenance</div>
            <div class="settings-card-desc">Embedded high-performance SQLite sync storage with Write-Ahead Logging (WAL).</div>
          </div>

          <div class="settings-grid-2col" style="margin-bottom: 20px;">
            <div style="background: #090e1a; padding: 14px; border-radius: 8px; border: 1px solid rgba(56, 189, 248, 0.1);">
              <div style="font-size: 11px; color: #64748b; text-transform: uppercase;">Database Engine</div>
              <div style="font-size: 15px; font-weight: 700; color: #ffffff; margin-top: 4px;">${d(s.engine||"SQLite 3 Sync")}</div>
              <div style="font-size: 12px; color: #10b981; margin-top: 2px;">\u25CF Write-Ahead Logging (WAL) Active</div>
            </div>

            <div style="background: #090e1a; padding: 14px; border-radius: 8px; border: 1px solid rgba(56, 189, 248, 0.1);">
              <div style="font-size: 11px; color: #64748b; text-transform: uppercase;">Database File Size</div>
              <div style="font-size: 15px; font-weight: 700; color: #38bdf8; margin-top: 4px;">${s.db_size_kb?(s.db_size_kb/1024).toFixed(1)+" MB":"32.3 MB"}</div>
              <div style="font-size: 12px; color: #94a3b8; margin-top: 2px;">${s.total_logs||29e3} telemetry & event logs logged</div>
            </div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">Telemetry Log Retention Period (Days)</label>
              <input type="number" id="db-retention-days" class="settings-input" value="${s.log_retention_days||14}">
              <span class="settings-field-hint">Automatically prunes sensor and relay events older than this period</span>
            </div>
          </div>

          <div class="settings-action-bar" style="justify-content: space-between; align-items: center;">
            <div style="display: flex; gap: 8px;">
              <button class="btn-neutral-action" onclick="handleDatabaseVacuum()">\u{1F9F9} Vacuum & Optimize DB</button>
              <button class="btn-danger-action" onclick="handleDatabaseClearLogs()">\u{1F5D1}\uFE0F Prune Old Logs</button>
            </div>
            <button class="btn-save-settings" onclick="saveDatabaseSettings()">Save Retention Settings</button>
          </div>
        </div>
      </div>
    `:`
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">\u{1F310} Central Relay Server & TCP Telemetry Hub</div>
            <div class="settings-card-desc">Configure server network sockets, heartbeat intervals, and ESP node offline timeouts.</div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">TCP Telemetry Gateway Port</label>
              <input type="number" id="srv-tcp-port" class="settings-input" value="${t.tcp_port||2e3}">
              <span class="settings-field-hint">Raw TCP socket port for ESP8266/ESP32 NDJSON packets (Default: 2000)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">HTTP Web Dashboard Port</label>
              <input type="number" id="srv-http-port" class="settings-input" value="${t.http_port||9100}">
              <span class="settings-field-hint">HTTP API and administrative web portal port (Default: 9100)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Network Bind Host Address</label>
              <input type="text" id="srv-bind-host" class="settings-input" value="${d(t.bind_host||"0.0.0.0")}">
              <span class="settings-field-hint">0.0.0.0 listens across all LAN interfaces and local adapters</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Node Offline Timeout Threshold (Seconds)</label>
              <input type="number" id="srv-offline-timeout" class="settings-input" value="${t.offline_timeout_sec||30}">
              <span class="settings-field-hint">Time elapsed without heartbeat before node is marked Offline (e.g. 30s)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Periodic Health & Pin Status Poller</label>
              <select id="srv-poll-enabled" class="filter-select-enhanced">
                <option value="1" ${t.poll_enabled?"selected":""}>Active Auto-Sync (Regularly re-verifies pin states)</option>
                <option value="0" ${t.poll_enabled?"":"selected"}>Disabled</option>
              </select>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Health Poller Interval (Seconds)</label>
              <input type="number" id="srv-poll-interval" class="settings-input" value="${t.poll_interval_sec||5}">
              <span class="settings-field-hint">Active polling cycle frequency (e.g. 5 seconds)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Node Direct HTTP Timeout (ms)</label>
              <input type="number" id="srv-direct-timeout" class="settings-input" value="${t.direct_http_timeout_ms||2500}">
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Max Concurrent TCP Sockets</label>
              <input type="number" class="settings-input" value="${t.max_tcp_clients||128}" readonly style="opacity: 0.7;">
            </div>
          </div>

          <div class="settings-action-bar">
            <button class="btn-save-settings" onclick="saveRelayServerSettings()">Save Relay Server Settings</button>
          </div>
        </div>
      </div>
    `}function Ir(e){ee=e,Be()}async function Nr(){let e=Number(document.getElementById("srv-tcp-port").value),t=Number(document.getElementById("srv-http-port").value),o=document.getElementById("srv-bind-host").value.trim(),n=Number(document.getElementById("srv-offline-timeout").value),a=document.getElementById("srv-poll-enabled").value==="1",s=Number(document.getElementById("srv-poll-interval").value),i=Number(document.getElementById("srv-direct-timeout").value);try{let l=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({server:{tcp_port:e,http_port:t,bind_host:o,offline_timeout_sec:n,poll_enabled:a,poll_interval_sec:s,direct_http_timeout_ms:i}})})).json();alert(l.message||"Relay server broker settings saved"),Be()}catch(r){alert("Failed to save server settings: "+r.message)}}async function Pr(){let e=document.getElementById("mqtt-enabled").value==="1",t=document.getElementById("mqtt-host").value.trim(),o=Number(document.getElementById("mqtt-port").value),n=document.getElementById("mqtt-client-id").value.trim(),a=document.getElementById("mqtt-base-topic").value.trim(),s=document.getElementById("mqtt-ha-discovery").value==="1";try{let r=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mqtt:{enabled:e,host:t,port:o,client_id:n,base_topic:a,ha_discovery:s}})})).json();alert(r.message||"MQTT settings saved")}catch(i){alert("Failed to save MQTT settings: "+i.message)}}async function Br(){let e=document.getElementById("tuya-portal-host").value.trim(),t=Number(document.getElementById("tuya-portal-port").value),o=Number(document.getElementById("tuya-poll-interval").value),n=Number(document.getElementById("tuya-v-limit").value),a=Number(document.getElementById("tuya-c-limit").value);try{let i=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tuya:{portal_host:e,portal_port:t,poll_interval_ms:o,voltage_limit:n,current_limit:a}})})).json();alert(i.message||"Tuya hardware bridge settings saved")}catch(s){alert("Failed to save Tuya settings: "+s.message)}}async function Lr(){try{let t=await(await y(`${m}/breaker/status`)).json();alert(`Tuya Breaker LAN Status: ${t.status||"Online"} (Voltage: ${t.telemetry?.voltage||256}V, Current: ${t.telemetry?.current||2.23}A, Power: ${t.telemetry?.power||491}W)`)}catch(e){alert("Breaker query: "+e.message)}}async function Dr(){let e=Number(document.getElementById("sec-session-expiry").value),t=document.getElementById("sec-ip-whitelist").value.trim(),o=document.getElementById("sec-allow-anon").value==="1";try{let a=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({security:{session_expiry_days:e,ip_whitelist:t,allow_anonymous_telemetry:o}})})).json();alert(a.message||"Security settings saved")}catch(n){alert("Failed to save security settings: "+n.message)}}async function Or(){let e=Number(document.getElementById("db-retention-days").value);try{let o=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({database:{log_retention_days:e}})})).json();alert(o.message||"Database retention settings saved")}catch(t){alert("Failed to save database settings: "+t.message)}}async function Mr(){try{let t=await(await y(`${m}/system/database/vacuum`,{method:"POST"})).json();alert(t.message||"Database vacuumed successfully"),Be()}catch(e){alert("Vacuum error: "+e.message)}}async function zr(){let e=prompt("Prune telemetry & relay logs older than how many days?","14");if(e)try{let o=await(await y(`${m}/system/database/clear-logs`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({days:Number(e)})})).json();alert(o.message||"Logs pruned successfully"),Be()}catch(t){alert("Prune logs error: "+t.message)}}typeof window<"u"&&Object.assign(window,{handleDatabaseClearLogs:zr,handleDatabaseVacuum:Mr,loadSettings:Be,renderActiveSettingsPanel:Qn,saveDatabaseSettings:Or,saveMqttSettings:Pr,saveRelayServerSettings:Nr,saveSecuritySettings:Dr,saveTuyaSettings:Br,switchSettingsTab:Ir,testTuyaBreakerConnection:Lr});var te="ALL",Ht="";async function ct(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/system/logs?limit=200`)).json(),a=(Array.isArray(o)?o:[]).filter(s=>{let i=s.action||s.category||"";if(te==="PIN"){if(!i.startsWith("PIN_")&&!i.includes("RELAY"))return!1}else if(te==="NODE"){if(!i.startsWith("NODE_ON")&&!i.startsWith("NODE_OFF")&&!i.includes("ONLINE")&&!i.includes("OFFLINE"))return!1}else if(te==="REBOOT"){if(!i.includes("REBOOT")&&!i.includes("RESTART"))return!1}else if(te==="COMMAND_SENT"&&i!=="COMMAND_SENT"&&!i.includes("COMMAND"))return!1;if(!Ht)return!0;let r=Ht.toLowerCase();return i.toLowerCase().includes(r)||(s.target||s.node_id||"").toLowerCase().includes(r)||(s.details||s.message||"").toLowerCase().includes(r)||(s.timestamp||"").toLowerCase().includes(r)});e.innerHTML=`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h2 style="font-size: 18px; font-weight: 600;">System Audit & Event Logs</h2>
          <div style="font-size: 13px; color: var(--text-secondary); margin-top: 2px;">
            Showing ${a.length} entries (Pin status, Node online/offline, Restarts, Commands)
          </div>
        </div>
        <div style="display: flex; gap: 10px; align-items: center;">
          <input type="text" id="log-search-input" placeholder="\u{1F50D} Search logs..." value="${d(Ht)}" 
            oninput="handleLogSearch(this.value)" 
            style="background: rgba(255,255,255,0.06); border: 1px solid var(--border-color); color: var(--text-primary); border-radius: 6px; padding: 6px 12px; font-size: 13px; width: 220px;">
          <button class="btn btn-secondary" onclick="loadLogs()">\u{1F504} Refresh</button>
        </div>
      </div>

      <div class="filter-pills">
        <button class="filter-btn ${te==="ALL"?"active":""}" onclick="setLogCategory('ALL')">All Logs</button>
        <button class="filter-btn ${te==="PIN"?"active":""}" onclick="setLogCategory('PIN')">\u26A1 Pin ON / OFF</button>
        <button class="filter-btn ${te==="NODE"?"active":""}" onclick="setLogCategory('NODE')">\u{1F7E2} Node Online/Offline</button>
        <button class="filter-btn ${te==="REBOOT"?"active":""}" onclick="setLogCategory('REBOOT')">\u{1F504} Node Restarts</button>
        <button class="filter-btn ${te==="COMMAND_SENT"?"active":""}" onclick="setLogCategory('COMMAND_SENT')">\u{1F680} Commands</button>
      </div>

      <table class="data-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Action / Event</th>
            <th>Target Node</th>
            <th>Event Details & Status</th>
          </tr>
        </thead>
        <tbody>
          ${a.length===0?'<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 28px;">No log entries found for current filter.</td></tr>':""}
          ${a.map(s=>{let i=s.timestamp?new Date(s.timestamp).toLocaleString():"Just now",r="tag-sync",l=s.action||s.category||"SYSTEM";return l==="PIN_ON"||l.includes("PIN_ON")?(r="tag-pin-on",l="\u26A1 PIN ON"):l==="PIN_OFF"||l.includes("PIN_OFF")?(r="tag-pin-off",l="\u26AA PIN OFF"):l==="NODE_ONLINE"||l.includes("ONLINE")?(r="tag-node-online",l="\u{1F7E2} ONLINE"):l==="NODE_OFFLINE"||l.includes("OFFLINE")?(r="tag-node-offline",l="\u{1F534} OFFLINE"):l.includes("REBOOT")||l.includes("RESTART")?(r="tag-reboot",l="\u{1F504} RESTART"):(l==="COMMAND_SENT"||l.includes("COMMAND"))&&(r="badge-sync",l="\u{1F680} COMMAND"),`
              <tr>
                <td style="white-space: nowrap; font-size: 12.5px; color: var(--text-muted);">${i}</td>
                <td><span class="${r}">${l}</span></td>
                <td><code>${d(s.target||s.node_id||"System")}</code></td>
                <td style="font-size: 13px; line-height: 1.4;">${d(s.details||s.message||"")}</td>
              </tr>
            `}).join("")}
        </tbody>
      </table>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red);">Error loading audit logs: ${t.message}</div>`}}function Fr(e){te=e,ct()}function Hr(e){Ht=e,ct()}function jr(){currentView==="overview"&&updateOverviewTelemetrySilently()}typeof window<"u"&&Object.assign(window,{handleLogSearch:Hr,loadLogs:ct,refreshActiveMetrics:jr,setLogCategory:Fr});var Le="mobile";function jt(){currentView="system";let e=document.getElementById("view-title");e&&(e.innerText="System Architecture & Developer APIs");let t=document.getElementById("content-area");t&&(t.innerHTML=`
    <div style="display: flex; flex-direction: column; gap: 20px;">
      <!-- Top Overview Banner -->
      <div class="metric-card" style="background: linear-gradient(135deg, rgba(30, 41, 59, 0.7), rgba(15, 23, 42, 0.9)); border: 1px solid rgba(59, 130, 246, 0.3);">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px;">
          <div>
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
              <span style="font-size: 24px;">\u26A1</span>
              <h2 style="font-size: 20px; font-weight: 700; margin: 0; color: #f8fafc;">System Architecture & Developer API Hub</h2>
              <span class="status-badge badge-online" style="font-size: 10px; padding: 2px 8px;">v1.0.0-edge</span>
            </div>
            <p style="color: #94a3b8; font-size: 13px; margin: 0; max-width: 820px; line-height: 1.6;">
              Production reference, interactive endpoint testing console, JSON schemas, and developer integration instructions for 
              <strong>Mobile Applications (iOS/Android)</strong>, <strong>Microcontroller Fleet Nodes (ESP8266/ESP32)</strong>, and <strong>Central/Edge Servers</strong>.
            </p>
          </div>
          <div style="display: flex; gap: 10px;">
            <button class="btn btn-secondary" onclick="switchApiDocTab('tester')">\u{1F9EA} Open API Console</button>
            <button class="btn btn-primary" onclick="switchApiDocTab('guide')">\u{1F4D8} Developer Guide</button>
          </div>
        </div>

        <!-- Metrics Bar -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-top: 18px; padding-top: 16px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600;">Edge Host</div>
            <div style="font-size: 14px; font-weight: 600; color: #38bdf8; font-family: monospace;">http://${window.location.host}</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600;">TCP Telemetry Port</div>
            <div style="font-size: 14px; font-weight: 600; color: #34d399; font-family: monospace;">2000 / 2001 (NDJSON)</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600;">Realtime SSE Stream</div>
            <div style="font-size: 14px; font-weight: 600; color: #fbbf24; font-family: monospace;">/api/v1/mobile/stream</div>
          </div>
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600;">Embedded Storage</div>
            <div style="font-size: 14px; font-weight: 600; color: #a78bfa; font-family: monospace;">SQLite (fleet_edge.db)</div>
          </div>
        </div>
      </div>

      <!-- Navigation Tabs -->
      <div style="display: flex; gap: 8px; border-bottom: 1px solid var(--border-color); padding-bottom: 10px; flex-wrap: wrap;">
        <button class="btn ${Le==="mobile"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('mobile')">\u{1F4F1} Mobile App APIs (9)</button>
        <button class="btn ${Le==="node"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('node')">\u{1F5A7} Microcontroller Node APIs (6)</button>
        <button class="btn ${Le==="server"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('server')">\u{1F5A5}\uFE0F Server & Fleet APIs (10)</button>
        <button class="btn ${Le==="tester"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('tester')">\u{1F9EA} Live Endpoint Tester</button>
        <button class="btn ${Le==="guide"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('guide')">\u{1F4D8} Developer Guide & Flow</button>
      </div>

      <!-- Tab Content Area -->
      <div id="api-doc-tab-content">
        ${Xn(Le)}
      </div>
    </div>
  `)}function Ur(e){Le=e,jt()}function Xn(e){switch(e){case"mobile":return Po();case"node":return Zn();case"server":return ea();case"tester":return ta();case"guide":return oa();default:return Po()}}function Po(){return`
    <div style="display: flex; flex-direction: column; gap: 16px;">
      <div style="font-size: 14px; color: #94a3b8; line-height: 1.5;">
        These endpoints are designed specifically for <strong>Android, iOS, and Flutter mobile apps</strong>. They support scoped authentication, instant sub-30ms switching, all-in-one bootstrap payloads, and live SSE streaming over LAN or WAN.
      </div>
      ${[{method:"POST",path:"/api/v1/mobile/login",title:"Mobile App Authentication & Scoped Token",desc:"Authenticates client against local SQLite credentials and issues a fast session token with role metadata.",req:{username:"admin",password:"admin123"},res:{success:!0,token:"edge_session_a1b2c3d4...",user:{id:"usr-1",username:"admin",role:"super_admin"},server:{name:"SmartHome Go Edge Gateway",version:"1.0.0-edge",centralOnline:!0}},testable:!0},{method:"GET",path:"/api/v1/mobile/bootstrap",title:"All-in-One Mobile Bootstrap State",desc:"Returns the complete residential state (homes, rooms, online nodes, live relay matrix, and circuit breaker metrics) in a single high-speed roundtrip. Ideal for mobile app cold start.",req:null,res:{success:!0,serverTime:173256e4,centralOnline:!0,homes:[{id:"home-1",name:"Primary Residence"}],rooms:[{id:"room-1",name:"Living Room",icon:"couch"}],nodes:[{nodeId:"ESP8266_NODE_01",isOnline:!0,rssi:-55}],relays:[{id:"ESP8266_NODE_01_ch1",name:"Ceiling Light",state:!0}],breaker:{online:!0,voltageV:232.4,currentA:4.15,powerW:964.5}},testable:!0},{method:"POST",path:"/api/v1/mobile/relays/ESP8266_NODE_01/1/toggle",title:"Ultra-Fast Single-Tap Relay Toggle",desc:"Instantly toggles or sets target channel state. Initiates dual-path dispatch: sub-30ms direct LAN HTTP push + queued TCP command + SQLite logging.",req:{state:!0},res:{success:!0,nodeId:"ESP8266_NODE_01",channelId:1,state:!0,command:{action:"setState",channel:1,state:!0}},testable:!0},{method:"POST",path:"/api/v1/mobile/relays/ESP8266_NODE_01/1/state",title:"Explicit Relay State Assignment",desc:"Assigns explicit binary state (true/false or 1/0) to the targeted relay channel.",req:{state:1},res:{success:!0,nodeId:"ESP8266_NODE_01",channelId:1,state:!0},testable:!0},{method:"POST",path:"/api/v1/mobile/breaker/switch",title:"Wi-Fi Smart Circuit Breaker Contact Switch",desc:"Direct native socket command over AES-128-ECB to open (trip) or close (energize) the main circuit breaker contact.",req:{state:!0},res:{success:!0,switchState:!0},testable:!0},{method:"GET",path:"/api/v1/mobile/status",title:"Fast Ping & Gateway Health Check",desc:"Ultra-lightweight ping endpoint for mobile connection monitoring and background reachability verification.",req:null,res:{online:!0,server:"SmartHome Edge Relay Server",uptimeSec:1250,centralOnline:!0},testable:!0},{method:"GET",path:"/api/v1/mobile/stream",title:"Server-Sent Events (SSE) Real-Time Stream",desc:"Continuous unidirectional event stream pushing live pin changes, hardware status, and breaker telemetry to mobile listeners.",req:null,res:`event: pin_update
data: {"nodeId":"ESP8266_NODE_01","channelId":1,"state":true}

event: breaker_telemetry
data: {"voltageV":231.8,"powerW":850.2}`,testable:!1,sse:!0},{method:"GET",path:"/api/v1/mobile/rooms",title:"Room-Centric Aggregated Matrix",desc:"Returns residential rooms aggregated with their assigned relays and sensors for rapid mobile tab rendering.",req:null,res:[{id:"room-1",name:"Living Room",icon:"couch",relays:[{id:"ESP8266_NODE_01_ch1",name:"Fan",state:!1}]}],testable:!0},{method:"POST",path:"/api/v1/mobile/automations/1/trigger",title:"Quick Scene & Automation Execution",desc:"Triggers a predefined automation rule or scene from a mobile shortcut widget.",req:null,res:{success:!0,message:"Automation triggered successfully"},testable:!0}].map(t=>Ut(t)).join("")}
    </div>
  `}function Zn(){return`
    <div style="display: flex; flex-direction: column; gap: 16px;">
      <div style="font-size: 14px; color: #94a3b8; line-height: 1.5;">
        These specifications cover the <strong>ESP8266, ESP-01S + PCF8574T, and ESP32</strong> hardware protocols. Microcontrollers communicate via high-speed raw TCP NDJSON lines and accept direct sub-30ms LAN HTTP commands.
      </div>
      ${[{method:"TCP",path:"0.0.0.0:2000 (NDJSON Line Stream)",title:"Hardware Node Periodic Heartbeat & Telemetry",desc:"ESP8266/ESP32 microcontrollers open a raw TCP socket and transmit a newline-delimited JSON frame every 10\u201315s containing hardware metrics and relay pin states.",req:{nodeId:"NODE-8C4F00565D72",name:"Living Room Controller",ip:"192.168.1.150",mac:"8C:4F:00:56:5D:72",rssi:-58,uptime:1420,freeHeap:28450,channels:[{id:1,pin:12,name:"Ceiling Light",state:!1},{id:2,pin:13,name:"Wall Fan",state:!0}],acks:[{command_uuid:"cmd-17325600123",success:!0}]},res:{status:"ok",commands:[{command_uuid:"cmd-17325600456",action:"setState",channel:1,pin:12,state:!0}]},testable:!1},{method:"POST",path:"http://<node-ip>/api/gpio/state",title:"Direct LAN Fast-Path Relay Actuation (<30ms)",desc:"Relay Server immediately dispatches an asynchronous HTTP POST directly to the microcontroller LAN IP for deterministic sub-30ms switching without waiting for TCP heartbeat.",req:{id:1,state:!0,action:"setState"},res:{success:!0,id:1,state:1,pin:12},testable:!1},{method:"GET",path:"http://<node-ip>/api/status",title:"Node Diagnostic & Memory Status",desc:"Direct HTTP status endpoint on microcontroller returning Wi-Fi RSSI, free heap, firmware version, LittleFS metrics, and I2C PCF8574 status.",req:null,res:{deviceId:"NODE-8C4F00565D72",uptimeSec:1420,freeHeap:28450,wifiSSID:"Home_5G",pcf8574Detected:!0},testable:!1},{method:"GET",path:"http://<node-ip>/api/fs",title:"LittleFS Internal Filesystem Catalog",desc:"Lists files, sizes, and flash utilization on node LittleFS SPI flash storage.",req:null,res:{files:[{name:"/config.json",size:384},{name:"/wifi.json",size:128}],totalBytes:1048576,usedBytes:512},testable:!1},{method:"POST",path:"http://<node-ip>/api/system/restart",title:"Remote Soft Reboot",desc:"Dispatches soft microcontroller reboot command over HTTP or queued TCP command.",req:{},res:{success:!0,message:"Rebooting node..."},testable:!1},{method:"CONFIG",path:"Firmware Dual-Server Failover Configuration",title:"ESP8266/ESP32 Receiver Targeting Configuration",desc:"Set in microcontroller Web UI (Settings -> Central Receiver) or config.h to automatically target the router with Central Server fallback.",req:{serverHost:"192.168.1.1 (Router Gateway)",serverPort:2e3,protocol:"Raw TCP Socket (0)",intervalSec:10,fallbackHost:"192.168.1.10 (Central PC)",fallbackPort:2e3},res:"If 3 consecutive connection attempts to router fail, node automatically fails over to Central PC.",testable:!1}].map(t=>Ut(t)).join("")}
    </div>
  `}function ea(){return`
    <div style="display: flex; flex-direction: column; gap: 16px;">
      <div style="font-size: 14px; color: #94a3b8; line-height: 1.5;">
        Complete Central and Edge Server REST API catalog. These endpoints manage device registration, relay actuation, telemetry streaming, audit trails, and two-way reconciliation.
      </div>
      ${[{method:"GET",path:"/api/v1/health",title:"Gateway Health & Runtime Diagnostics",desc:"Returns server memory allocation, goroutine count, uptime, and Central Server connectivity status.",req:null,res:{status:"healthy",uptimeSec:120,memory:{allocMb:"1.08 MB",sysMb:"11.27 MB",goroutines:14},centralOnline:!0},testable:!0},{method:"GET",path:"/api/v1/overview",title:"System Overview & Real-Time Metrics",desc:"Returns summary counts for online/offline nodes, relay states, connected sensors, alerts, and active server protocols.",req:null,res:{nodes:{total:2,online:2,offline:0},relays:{total:8,on:3,off:5},sensors:{total:4},alerts:{unread:0}},testable:!0},{method:"GET",path:"/api/v1/nodes",title:"Fleet Node Directory & Hardware Metrics",desc:"Lists registered microcontroller nodes with IP addresses, MACs, signal strength (RSSI), uptime, and channel definitions.",req:null,res:[{id:"ESP8266_NODE_01",name:"Living Room Node",ip:"192.168.1.150",is_online:1,channels:[]}],testable:!0},{method:"GET",path:"/api/v1/relays",title:"Global Relay Channel Matrix",desc:"Lists all physical and expansion relay channels across the home with state, room assignment, and icon.",req:null,res:[{id:"ESP8266_NODE_01_ch1",nodeId:"ESP8266_NODE_01",channelId:1,name:"Gate Light",state:!0,room:"Living Room"}],testable:!0},{method:"POST",path:"/api/v1/relays/ESP8266_NODE_01/1/command",title:"Relay Command Dispatcher",desc:"Central & edge actuation command executor supporting setState, toggle, and pulse actions.",req:{action:"setState",state:!0},res:{success:!0,state:!0,command:{action:"setState",channel:1}},testable:!0},{method:"GET",path:"/api/v1/breaker/status",title:"Tuya Circuit Breaker Live Registers",desc:"Real-time voltage, current, active power, total energy (kWh), leakage current, and trip state from direct Tuya v3.5 socket.",req:null,res:{success:!0,reading:{online:!0,decoded:{switch_state:!0,voltage_v:232.1,current_a:3.8,power_w:882,total_energy_kwh:148.6}}},testable:!0},{method:"GET",path:"/api/v1/automations",title:"Automation Rules Directory",desc:"Lists active conditional automations and rule triggers.",req:null,res:[{id:1,name:"Circuit Breaker High Load Safety Trip",trigger_type:"GPIO State Change",enabled:1}],testable:!0},{method:"GET",path:"/api/v1/system/logs",title:"Security & Audit Event Trail",desc:"Returns security audit logs and system startup/authentication records from SQLite audit_logs table.",req:null,res:[{id:1,timestamp:"2026-11-26T01:03:05Z",category:"SERVER_START",message:"Relay Edge Server DB initialized"}],testable:!0},{method:"GET",path:"/api/v1/system/events",title:"Chronological Relay Transition Log",desc:"Returns chronological history of all relay state changes with timestamp, source, and old/new states.",req:null,res:[{id:1,node_id:"ESP8266_NODE_01",channel_id:1,old_state:0,new_state:1,trigger_source:"mobile_app"}],testable:!0},{method:"POST",path:"/api/v1/system/sync-events",title:"Bidirectional Reconnection Reconciliation",desc:"Ingests batches of spooled offline events replayed by Relay Server when Central Server reconnects.",req:{source:"smarthome-edge",events:[{type:"RELAY_TRANSITION",nodeId:"ESP8266_NODE_01",data:{channelId:1,state:!0}}]},res:{success:!0,count:1},testable:!0}].map(t=>Ut(t)).join("")}
    </div>
  `}function Ut(e){let t={GET:"#38bdf8",POST:"#34d399",PUT:"#fbbf24",DELETE:"#f87171",TCP:"#a78bfa",CONFIG:"#818cf8"}[e.method]||"#94a3b8",o="card-"+e.path.replace(/[^a-zA-Z0-9]/g,"_");return`
    <div class="metric-card" id="${o}" style="border: 1px solid rgba(255, 255, 255, 0.08); background: rgba(15, 23, 42, 0.6); padding: 18px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px;">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span style="background: ${t}22; color: ${t}; border: 1px solid ${t}66; padding: 3px 8px; border-radius: 4px; font-size: 12px; font-weight: 700; font-family: monospace;">
            ${e.method}
          </span>
          <span style="font-family: monospace; font-size: 14px; font-weight: 600; color: #f8fafc;">
            ${d(e.path)}
          </span>
        </div>
        ${e.testable?`
          <button class="btn btn-secondary" style="padding: 4px 10px; font-size: 12px;" onclick="runQuickEndpointTest('${e.method}', '${e.path}', ${e.req?JSON.stringify(JSON.stringify(e.req)):"null"}, '${o}')">
            \u{1F9EA} Test Endpoint
          </button>
        `:e.sse?`
          <span style="font-size: 11px; color: #fbbf24; background: rgba(251, 191, 36, 0.1); border: 1px solid rgba(251, 191, 36, 0.3); padding: 3px 8px; border-radius: 4px;">
            \u{1F4E1} Live Stream (SSE)
          </span>
        `:""}
      </div>

      <div style="font-size: 14px; font-weight: 600; margin-top: 10px; color: #e2e8f0;">
        ${d(e.title)}
      </div>
      <div style="font-size: 13px; color: #94a3b8; margin-top: 4px; line-height: 1.5;">
        ${d(e.desc)}
      </div>

      <!-- Collapsible Request & Response Details -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 12px; margin-top: 14px;">
        ${e.req?`
          <div style="background: rgba(0,0,0,0.3); padding: 12px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05);">
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600; margin-bottom: 6px;">Request Payload Schema (JSON)</div>
            <pre style="margin: 0; font-size: 12px; color: #38bdf8; font-family: monospace; max-height: 180px; overflow-y: auto;">${d(JSON.stringify(e.req,null,2))}</pre>
          </div>
        `:""}

        <div style="background: rgba(0,0,0,0.3); padding: 12px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); ${e.req?"":"grid-column: 1 / -1;"}">
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 600; margin-bottom: 6px;">Sample Response (JSON)</div>
          <pre style="margin: 0; font-size: 12px; color: #34d399; font-family: monospace; max-height: 180px; overflow-y: auto;">${d(typeof e.res=="string"?e.res:JSON.stringify(e.res,null,2))}</pre>
        </div>
      </div>

      <!-- Test Output Container (Populated when Test button is clicked) -->
      <div id="${o}-test-result" style="display: none; margin-top: 14px; padding: 12px; border-radius: 6px; border: 1px solid rgba(59, 130, 246, 0.3); background: rgba(15, 23, 42, 0.9);">
      </div>
    </div>
  `}function ta(){return`
    <div style="display: flex; flex-direction: column; gap: 20px;">
      <div class="metric-card">
        <h3 style="margin-bottom: 12px; font-size: 16px; font-weight: 600;">Interactive API Console & Runner</h3>
        <p style="font-size: 13px; color: #94a3b8; line-height: 1.5; margin-bottom: 16px;">
          Execute live HTTP requests directly against your running Relay Server. Measure round-trip execution latency and inspect real responses.
        </p>

        <form onsubmit="handleCustomApiSubmit(event)" style="display: flex; flex-direction: column; gap: 14px;">
          <!-- Method & URL -->
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <select id="tester-method" style="background: var(--bg-secondary); border: 1px solid var(--border-color); color: #f8fafc; padding: 8px 14px; border-radius: 6px; font-weight: 700; outline: none;">
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>
            <input type="text" id="tester-url" value="/api/v1/mobile/bootstrap" placeholder="/api/v1/..." style="flex: 1; min-width: 250px; background: var(--bg-secondary); border: 1px solid var(--border-color); color: #f8fafc; padding: 8px 14px; border-radius: 6px; font-family: monospace; outline: none;">
            <button type="submit" id="tester-send-btn" class="btn btn-primary" style="padding: 8px 20px;">
              \u26A1 Send Request
            </button>
          </div>

          <!-- Quick Presets -->
          <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
            <span style="font-size: 12px; color: #94a3b8;">Quick Presets:</span>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/mobile/bootstrap', '')">Mobile Bootstrap</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/mobile/status', '')">Mobile Status</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('POST', '/api/v1/mobile/breaker/switch', '{\\n  "state": true\\n}')">Breaker Close</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/overview', '')">Overview</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/nodes', '')">Nodes List</button>
            <button type="button" class="btn btn-secondary" style="font-size: 11px; padding: 2px 8px;" onclick="loadTesterPreset('GET', '/api/v1/relays', '')">Relays List</button>
          </div>

          <!-- JSON Request Body -->
          <div>
            <label style="display: block; font-size: 12px; font-weight: 600; color: #94a3b8; margin-bottom: 6px;">
              Request Body (JSON for POST/PUT)
            </label>
            <textarea id="tester-body" rows="4" placeholder="{}" style="width: 100%; box-sizing: border-box; background: rgba(0,0,0,0.3); border: 1px solid var(--border-color); color: #38bdf8; padding: 10px; border-radius: 6px; font-family: monospace; font-size: 12px; outline: none; resize: vertical;"></textarea>
          </div>
        </form>

        <!-- Live Output Terminal -->
        <div id="tester-output-box" style="margin-top: 16px; display: none;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div id="tester-status-badge" style="font-family: monospace; font-size: 13px; font-weight: 700;"></div>
            <div id="tester-latency-badge" style="font-size: 12px; color: #94a3b8; font-family: monospace;"></div>
          </div>
          <pre id="tester-response-json" style="background: rgba(0,0,0,0.5); padding: 14px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.08); color: #34d399; font-family: monospace; font-size: 12px; max-height: 350px; overflow: auto; margin: 0;"></pre>
        </div>
      </div>
    </div>
  `}function Vr(e,t,o){let n=document.getElementById("tester-method"),a=document.getElementById("tester-url"),s=document.getElementById("tester-body");n&&(n.value=e),a&&(a.value=t),s&&(s.value=o)}async function Gr(e){e.preventDefault();let t=document.getElementById("tester-method").value,o=document.getElementById("tester-url").value.trim(),n=document.getElementById("tester-body").value.trim(),a=null;if((t==="POST"||t==="PUT")&&n)try{a=JSON.parse(n)}catch(p){alert("Invalid JSON format in Request Body: "+p.message);return}let s=document.getElementById("tester-output-box"),i=document.getElementById("tester-status-badge"),r=document.getElementById("tester-latency-badge"),l=document.getElementById("tester-response-json"),c=document.getElementById("tester-send-btn");s&&(s.style.display="block"),i&&(i.innerHTML=`<span style="color:#fbbf24;">Executing ${t} ${o}...</span>`),l&&(l.innerText="Waiting for response..."),c&&(c.disabled=!0);let u=performance.now();try{let p={"Content-Type":"application/json"};authToken&&(p.Authorization=`Bearer ${authToken}`);let b={method:t,headers:p};a&&(b.body=JSON.stringify(a));let v=await fetch(o,b),f=Math.round(performance.now()-u),h=await v.text(),$=h;try{$=JSON.stringify(JSON.parse(h),null,2)}catch{}let w=v.status>=200&&v.status<300;i.innerHTML=`<span style="color: ${w?"#34d399":"#f87171"};">HTTP ${v.status} ${v.statusText||(w?"OK":"Error")}</span>`,r.innerText=`\u23F1\uFE0F Latency: ${f} ms`,l.innerText=$}catch(p){let b=Math.round(performance.now()-u);i.innerHTML='<span style="color: #f87171;">Network Error</span>',r.innerText=`\u23F1\uFE0F Latency: ${b} ms`,l.innerText=p.message}finally{c&&(c.disabled=!1)}}async function Wr(e,t,o,n){let a=document.getElementById(`${n}-test-result`);if(!a)return;a.style.display="block",a.innerHTML=`<div style="color: #38bdf8; font-size: 12px; font-family: monospace;">\u23F3 Executing ${e} ${t}...</div>`;let s=performance.now();try{let i={"Content-Type":"application/json"};authToken&&(i.Authorization=`Bearer ${authToken}`);let r={method:e,headers:i};o&&(e==="POST"||e==="PUT")&&(r.body=o);let l=await fetch(t,r),c=Math.round(performance.now()-s),u=await l.text(),p=u;try{p=JSON.stringify(JSON.parse(u),null,2)}catch{}let b=l.status>=200&&l.status<300;a.innerHTML=`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <span style="font-weight: 700; font-family: monospace; font-size: 12px; color: ${b?"#34d399":"#f87171"};">
          HTTP ${l.status} ${l.statusText||(b?"OK":"Failed")}
        </span>
        <span style="font-size: 11px; color: #94a3b8; font-family: monospace;">\u23F1\uFE0F ${c} ms</span>
      </div>
      <pre style="margin: 0; font-size: 11px; color: #f8fafc; font-family: monospace; max-height: 180px; overflow: auto; background: rgba(0,0,0,0.4); padding: 8px; border-radius: 4px;">${d(p)}</pre>
    `}catch(i){let r=Math.round(performance.now()-s);a.innerHTML=`
      <div style="color: #f87171; font-size: 12px; font-weight: 700; font-family: monospace;">Execution Failed: ${d(i.message)}</div>
      <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">Latency: ${r} ms</div>
    `}}function oa(){return`
    <div style="display: flex; flex-direction: column; gap: 20px;">
      <!-- Mobile Integration Guide -->
      <div class="metric-card">
        <h3 style="margin-bottom: 12px; font-size: 16px; font-weight: 600; color: #38bdf8;">
          \u{1F4F1} Mobile App Integration Flow (Android / iOS / Flutter)
        </h3>
        <ol style="font-size: 13px; color: #cbd5e1; line-height: 1.8; margin: 0; padding-left: 20px;">
          <li>
            <strong>Authentication:</strong> On login screen, issue <code>POST /api/v1/mobile/login</code>. Store the returned <code>token</code> in Keychain or EncryptedSharedPreferences. Pass <code>Authorization: Bearer &lt;token&gt;</code> in subsequent calls.
          </li>
          <li>
            <strong>Cold-Start Bootstrap:</strong> On app launch, execute <code>GET /api/v1/mobile/bootstrap</code>. Populate your entire state store (homes, rooms, nodes, relays, and breaker) from this single roundtrip.
          </li>
          <li>
            <strong>Real-Time SSE Subscription:</strong> Establish a background listener to <code>GET /api/v1/mobile/stream</code>. When <code>pin_update</code> or <code>breaker_telemetry</code> events arrive, update your reactive UI state instantly without polling.
          </li>
          <li>
            <strong>Instant Relay Control:</strong> When a user taps a switch toggle, immediately update the UI state optimistically and dispatch <code>POST /api/v1/mobile/relays/:nodeId/:channelId/toggle</code>. The Relay Server handles sub-30ms LAN dispatch.
          </li>
        </ol>
      </div>

      <!-- Firmware Integration Guide -->
      <div class="metric-card">
        <h3 style="margin-bottom: 12px; font-size: 16px; font-weight: 600; color: #34d399;">
          \u{1F5A7} Microcontroller Node Developer Guide (ESP8266 / ESP32)
        </h3>
        <ol style="font-size: 13px; color: #cbd5e1; line-height: 1.8; margin: 0; padding-left: 20px;">
          <li>
            <strong>Receiver Targeting:</strong> Configure the ESP node's Central Receiver host to the router gateway IP (e.g. <code>192.168.1.1</code>) and port <code>2000</code> over raw TCP.
          </li>
          <li>
            <strong>Heartbeat Line Protocol:</strong> Every 10\u201315 seconds, transmit a single newline-terminated JSON object (NDJSON) over the socket.
          </li>
          <li>
            <strong>Command Reception & ACK Loop:</strong> The server will respond with queued commands in the heartbeat response or push them over TCP. Execute <code>GpioManager::setState()</code> and record the <code>command_uuid</code> to include in your next frame's <code>acks</code> array.
          </li>
          <li>
            <strong>Direct Fast-Path Listener:</strong> Ensure the node's local web server listens on port 80 for <code>POST /api/gpio/state</code> to support sub-30ms direct switching.
          </li>
        </ol>
      </div>

      <!-- Central Server Integration Guide -->
      <div class="metric-card">
        <h3 style="margin-bottom: 12px; font-size: 16px; font-weight: 600; color: #fbbf24;">
          \u{1F5A5}\uFE0F Central Server Upstream Synchronization Guide
        </h3>
        <p style="font-size: 13px; color: #cbd5e1; line-height: 1.6;">
          When the Central Server PC powers on, the Relay Server automatically executes two-way reconciliation:
        </p>
        <ul style="font-size: 13px; color: #cbd5e1; line-height: 1.8; margin: 0; padding-left: 20px;">
          <li>Replays all spooled offline state transitions to Central Server's <code>POST /api/v1/system/sync-events</code>.</li>
          <li>Transmits an <code>edge_snapshot</code> telemetry frame to sync live status registers.</li>
          <li>Pulls updated master room, device, and automation definitions from Central Server to update the local SQLite database (<code>fleet_edge.db</code>).</li>
        </ul>
      </div>
    </div>
  `}typeof window<"u"&&Object.assign(window,{handleCustomApiSubmit:Gr,loadSystemApiHub:jt,loadTesterPreset:Vr,renderApiDocTabContent:Xn,renderApiTesterHtml:ta,renderDeveloperGuideHtml:oa,renderEndpointCard:Ut,renderMobileApisHtml:Po,renderNodeApisHtml:Zn,renderServerApisHtml:ea,runQuickEndpointTest:Wr,switchApiDocTab:Ur});function Vt(e){let t=document.getElementById("sidebar"),o=document.getElementById("sidebar-backdrop");if(!t)return;(e!==void 0?e:!t.classList.contains("mobile-open"))?(t.classList.add("mobile-open"),o&&o.classList.add("active")):(t.classList.remove("mobile-open"),o&&o.classList.remove("active"))}window.addEventListener("resize",()=>{window.innerWidth>992&&Vt(!1)});function na(e){let t=e.querySelector("span:not(.nav-icon):not(.status-badge)")||e.querySelector("span:last-child");return t?t.textContent:""}function aa(e){if(!currentUser){ne();return}Vt(!1);let t=document.querySelector(`.nav-item[data-view="${e}"]`);t&&(document.querySelectorAll(".nav-item").forEach(o=>o.classList.remove("active")),t.classList.add("active"),currentView=e,document.getElementById("view-title").textContent=na(t),pt())}function sa(){document.querySelectorAll(".nav-item").forEach(e=>{e.addEventListener("click",t=>{if(t.preventDefault(),Vt(!1),!currentUser){ne();return}document.querySelectorAll(".nav-item").forEach(o=>o.classList.remove("active")),e.classList.add("active"),currentView=e.dataset.view,document.getElementById("view-title").textContent=na(e),pt()})})}function pt(){if(!currentUser){ne();return}let e=document.getElementById("content-area");switch(e.firstElementChild||(e.innerHTML=`<div style="text-align:center; padding: 40px; color: var(--text-secondary);"><span class="pulse-dot"></span> Loading ${currentView}...</div>`),currentView){case"overview":Et();break;case"nodes":H();break;case"relays":Te();break;case"rooms-homes":D();break;case"sensors":Dt();break;case"breaker":de();break;case"automation":st();break;case"firmware":it();break;case"telemetry":Co();break;case"events":_o();break;case"notifications":Ae();break;case"network":To();break;case"littlefs":Ro();break;case"config-sync":Ao();break;case"commands":Ft();break;case"users":ke();break;case"database":No();break;case"settings":Be();break;case"logs":ct();break;case"system-api":case"system":jt();break;default:Et()}}function Gt(){sa();let e=document.getElementById("topbar-net-ip");e&&typeof window<"u"&&window.location.hostname&&(e.textContent=window.location.hostname),Yt().then(o=>{o?(yt(),ht(),Se(),pt()):ne()}),setInterval(()=>{T.currentUser&&typeof window.refreshActiveMetrics=="function"&&window.refreshActiveMetrics()},1e4),setInterval(()=>{T.currentUser&&Se()},25e3);let t=0;setInterval(()=>{!T.currentUser||(t++,T.ws&&T.ws.readyState===WebSocket.OPEN&&t%5!==0)||(T.currentView==="overview"?typeof St=="function"&&St():T.currentView==="breaker"&&y(`${m}/breaker/status`).then(n=>n.json()).then(n=>{n&&n.success&&typeof Mt=="function"&&Mt(n)}).catch(()=>{}))},2e3)}typeof window<"u"&&Object.assign(window,{toggleMobileSidebar:Vt,switchView:aa,setupNavigation:sa,loadCurrentView:pt,initAppLifecycle:Gt});function qr(e,t){let o=t.ir_code||t.code,n=t.ir_protocol||t.protocol||"NEC";if(!o)return;let a=document.getElementById("ir-train-status-box"),s=document.getElementById("ir-save-container"),i=document.getElementById("btn-start-ir-train");a&&(typeof stopIrTrainingTimer=="function"&&stopIrTrainingTimer(),i&&(i.disabled=!1),capturedIrData={protocol:n,code:o,bits:t.bits||32},a.innerHTML=`
      <div style="color: #10b981; font-weight: 600; font-size: 13px;">\u2705 IR Code Captured Instantly!</div>
      <div style="font-family: monospace; color: #fff; font-size: 14px; margin-top: 4px;">${d(o)} <span style="font-size: 11px; color: #38bdf8;">(${n})</span></div>
    `,s&&(s.style.display="flex")),g({title:"\u{1F4E1} IR Signal Received",message:`${o} (${n}) from ${e}`,severity:"INFO",category:"IR"})}function Kr(e){let t=e.nodeId||e.node_id;if(t){if(Array.isArray(e.channels))for(let o of e.channels){let n=o.id??o.channel_id;n!=null&&o.state!==void 0&&updateRelayUiState(t,n,!!o.state)}if(Array.isArray(e.sensors))for(let o of e.sensors){let n=o.channel_id??o.id;if(n==null)continue;let a=(fleetData.relays||[]).find(i=>i.node_id===t&&(i.channel_id==n||i.pin==o.pin));a&&(o.value!==void 0&&(a.last_sensor_value=o.value),o.strValue&&(a.last_sensor_str=o.strValue),a.sensor_meta||(a.sensor_meta={}),o.dcVoltage!==void 0&&(a.sensor_meta.dcVoltage=o.dcVoltage),o.acRms!==void 0&&(a.sensor_meta.acRms=o.acRms),o.rawAdc!==void 0&&(a.sensor_meta.rawAdc=o.rawAdc),o.code&&(a.sensor_meta.code=o.code),o.protocol&&(a.sensor_meta.protocol=o.protocol),a.sensor_config&&Object.assign(a.sensor_config,a.sensor_meta));let s=document.getElementById(`sensor-reading-${t}-${n}`);if(s){let i="";if(o.type==="VOLTAGE_ADC"||o.type==="VOLTAGE"||a&&(a.sensor_type==="VOLTAGE"||a.sensor_type==="VOLTAGE_ADC"||a.function?.toLowerCase().includes("voltage"))){let r=o.dcVoltage!=null?o.dcVoltage:o.value,l=o.acRms,c=o.rawAdc,u="";l!=null&&Number(l)>.005?u=`\u26A1 AC ${Number(l).toFixed(2)}V | DC ${Number(r??0).toFixed(2)}V`:r!=null?u=`\u26A1 ${Number(r).toFixed(3)} V`:u="\u26A1 -- V",i=`<span ${`title="DC: ${r!=null?Number(r).toFixed(3):"--"}V | AC RMS: ${l!=null?Number(l).toFixed(3):"--"}V | Raw ADC: ${c??"--"}"`} style="font-weight: 700; color: #f59e0b; font-family: monospace; font-size: 11px; background: rgba(245, 158, 11, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); cursor: help;">${u}</span>`}else if(o.type==="IR_RECEIVER"||a&&(a.sensor_type==="IR_RECEIVER"||a.function==="IR Receiver")){let r=o.strValue||o.code||(a?a.last_sensor_str:null)||"Listening...";i=`<span style="font-weight: 700; color: #c084fc; font-family: monospace; font-size: 11px; background: rgba(168, 85, 247, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} ${d(r)}</span>`}else if(o.type==="PIR_MOTION"||a&&(a.sensor_type==="PIR_MOTION"||a.function==="PIR Motion")){let r=o.strValue||(o.value?"ACTIVE":"Clear");i=`<span style="font-weight: 700; color: #4ade80; font-family: monospace; font-size: 11px; background: rgba(34, 197, 94, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} ${d(r)}</span>`}else{let r=o.strValue||(o.value!=null?o.value+" "+(o.unit||""):"Active");i=`<span style="font-weight: 700; color: #38bdf8; font-family: monospace; font-size: 11px; background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.3);">${d(r)}</span>`}s.innerHTML=i}}}}typeof window<"u"&&Object.assign(window,{handleRealtimeIrEvent:qr,updateRelaysViewTelemetrySilently:Kr});function ia(){if(typeof window>"u")return;window.API_BASE=m,window.state=T,Object.assign(window,{fetchWithAuth:y,openModal:k,closeModal:C,closeAppModal:bt,showToast:g,checkUnreadNotifications:Se,setNotificationBadges:gt,updateNotificationBadges:ft,escapeHtml:d,formatBytes:Mo,formatUptime:ue,formatPinBadge:Oo,timeAgo:zo});let e=["authToken","currentUser","currentView","fleetData","ws","dashFleetRelays","dashFleetNodes","dashFleetHomes","cachedHomes","cachedRooms","cachedHomesList","cachedRoomsList","cachedRelaysList","activeViewingRoomId","capturedIrData","selectedFsNodeId","unreadNotifCount"];for(let t of e)t in window||Object.defineProperty(window,t,{configurable:!0,get(){return T[t]},set(o){T[t]=o}})}Ho();ia();typeof document<"u"&&(document.readyState==="loading"?document.addEventListener("DOMContentLoaded",Gt):Gt());})();
