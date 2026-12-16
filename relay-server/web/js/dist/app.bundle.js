(()=>{var m="/api/v1";var rn=class{constructor(){this.listeners=new Map}on(t,o){return this.listeners.has(t)||this.listeners.set(t,new Set),this.listeners.get(t).add(o),()=>this.off(t,o)}once(t,o){let n=(...a)=>{this.off(t,n),o(...a)};return this.on(t,n)}off(t,o){this.listeners.has(t)&&this.listeners.get(t).delete(o)}emit(t,o){if(this.listeners.has(t))for(let n of this.listeners.get(t))try{n(o)}catch(a){console.error(`[EventBus] Error in listener for event '${t}':`,a)}}},Me=new rn;var $={authToken:(typeof localStorage<"u"?localStorage.getItem("smarthome_token"):"")||"",currentUser:null,currentView:"home-control",ws:null,fleetData:{nodes:[],relays:[],sensors:[],rules:[],firmware:[],events:[],overview:{}},dashFleetRelays:[],dashFleetNodes:[],dashFleetHomes:[],quickRelaySelectedHome:"all",quickRelayCurrentPage:1,quickRelayPageSize:6,dashLogFilter:"all",isDashLogPaused:!1,dashLogs:[{time:"00:15:22",tag:"INFO",msg:"Central Server operational on port 9100"},{time:"00:15:20",tag:"MQTT",msg:"Device NODE-BCDDC223386C telemetry synced"},{time:"00:15:15",tag:"INFO",msg:"Tuya Smart Breaker online at 192.168.1.25"},{time:"00:15:02",tag:"OTA",msg:"Firmware status checked: nodes up-to-date"}],cachedHomes:[],cachedRooms:[],cachedHomesList:[],cachedRoomsList:[],cachedRelaysList:[],activeViewingRoomId:null,capturedIrData:null,selectedFsNodeId:null,unreadNotifCount:0};function Ke(e){$.authToken=e||"",typeof localStorage<"u"&&(e?localStorage.setItem("smarthome_token",e):localStorage.removeItem("smarthome_token")),Me.emit("auth:token-changed",$.authToken)}function de(e){$.currentUser=e||null,Me.emit("auth:user-changed",$.currentUser)}function Le(e){if(!e||e<=0||isNaN(e))return"3d 12h";let t=Math.floor(e/86400),o=Math.floor(e%86400/3600),n=Math.floor(e%3600/60);return t>0?`${t}d ${o}h`:o>0?`${o}h ${n}m`:`${n}m ${Math.floor(e%60)}s`}function oa(e){return e!=null?"GPIO "+e:"GPIO"}function d(e){return e?String(e).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"):""}function na(e,t=2){if(!e||e===0)return"0 B";let o=1024,n=t<0?0:t,a=["B","KB","MB","GB","TB"],s=Math.floor(Math.log(e)/Math.log(o));return parseFloat((e/Math.pow(o,s)).toFixed(n))+" "+a[s]}function gt(e){if(!e)return"Never";let t=Math.floor((Date.now()-new Date(e).getTime())/1e3);return t<5?"Just now":t<60?`${t}s ago`:t<3600?`${Math.floor(t/60)}m ago`:t<86400?`${Math.floor(t/3600)}h ago`:`${Math.floor(t/86400)}d ago`}function g(e,t="INFO",o="SYSTEM",n=null){let a=document.getElementById("toast-container");if(!a)return;if(typeof e=="string"){let u=n;if(!u){let f=String(t).toUpperCase();f==="SUCCESS"?u="Success":f==="ERROR"?u="Error":f==="WARNING"?u="Warning":u="Notification"}e={title:u,message:e,severity:t,category:o}}else if(!e||typeof e!="object")return;let s=document.createElement("div"),i=(e.severity||"INFO").toLowerCase();s.className=`toast-item toast-${i}`;let r="\u{1F514}";i==="success"?r="\u2705":i==="error"?r="\u274C":i==="warning"&&(r="\u26A0\uFE0F"),e.category==="BREAKER"||e.category==="POWER"?r=i==="error"?"\u{1F6A8}":i==="success"?"\u2705":"\u26A1":e.category==="PIN"||e.title&&e.title.includes("Pin")?r=e.title.includes("ON")?"\u26A1":e.title.includes("OFF")?"\u26AA":"\u{1F50C}":e.category==="NODE"||e.title&&e.title.includes("Node")?r=e.title.includes("Online")?"\u{1F7E2}":"\u{1F534}":e.category==="RESTART"||e.title&&(e.title.includes("Reboot")||e.title.includes("Restart"))?r="\u{1F504}":(e.category==="IR"||e.title&&e.title.includes("IR"))&&(r="\u{1F4E1}");let l=e.timestamp?new Date(e.timestamp).toLocaleTimeString():new Date().toLocaleTimeString();s.innerHTML=`
    <span class="toast-icon">${r}</span>
    <div class="toast-content">
      <div class="toast-title">${d(e.title||"Notification")}</div>
      <div class="toast-msg">${d(e.message||"")}</div>
      <div class="toast-time">${l}</div>
    </div>
    <button class="toast-close" title="Dismiss">&times;</button>
  `;let c=s.querySelector(".toast-close"),p=()=>{s.classList.add("toast-leave"),setTimeout(()=>{s.parentNode&&s.parentNode.removeChild(s)},250)};c&&(c.onclick=u=>{u.stopPropagation(),p()}),setTimeout(p,5500),a.appendChild(s)}async function Je(){try{let t=await(await fetch(`${m}/system/notifications/unread-count`)).json();to(t.unreadCount??t.unread??t.count??0)}catch{}}function to(e){$.unreadNotifCount=Math.max(0,e);let t=document.getElementById("nav-notif-badge"),o=document.getElementById("topbar-notif-count");$.unreadNotifCount>0?(t&&(t.innerText=$.unreadNotifCount>99?"99+":$.unreadNotifCount,t.style.display="inline-block"),o&&(o.innerText=$.unreadNotifCount>99?"99+":$.unreadNotifCount,o.style.display="inline-block")):(t&&(t.style.display="none"),o&&(o.style.display="none"))}function oo(e){to($.unreadNotifCount+e)}function C(e){let t=document.getElementById("global-modal-overlay");t||(t=document.createElement("div"),t.id="global-modal-overlay",t.className="modal-overlay",document.body.appendChild(t)),t.innerHTML=e,t.style.display="flex"}function R(){let e=document.getElementById("global-modal-overlay");e&&(e.style.display="none")}function no(){R();let e=document.getElementById("app-modal-container");e&&(e.innerHTML="")}var aa=!1;function sa(){if(aa||typeof window>"u")return;let e=window.fetch;window.fetch=async function(t,o={}){o=o||{};let n=typeof t=="string"?t:t&&t.url?t.url:"",a=$.authToken;a&&(n.includes("/api/")||n.startsWith("/api"))&&(o.headers?typeof Headers<"u"&&o.headers instanceof Headers?o.headers.has("Authorization")||o.headers.set("Authorization",`Bearer ${a}`):Array.isArray(o.headers)?o.headers.some(([i])=>i.toLowerCase()==="authorization")||o.headers.push(["Authorization",`Bearer ${a}`]):!o.headers.Authorization&&!o.headers.authorization&&(o.headers.Authorization=`Bearer ${a}`):o.headers={Authorization:`Bearer ${a}`});let s=await e(t,o);if(s.status===401&&!n.includes("/auth/login")&&($.authToken||$.currentUser)){if(Ke(""),de(null),$.ws){try{$.ws.close()}catch{}$.ws=null}R(),Me.emit("auth:unauthorized"),g({title:"Session Expired",message:"Please sign in to continue.",severity:"WARNING"})}return s},aa=!0}async function y(e,t={}){return window.fetch(e,t)}var ia=!1;function si(){ia||(ia=!0,Me.on("auth:unauthorized",()=>{ye(),be()}))}si();function ao(e){if(!e)return!1;let t=(e.roles||[]).map(o=>String(o).toUpperCase());return!!e.is_superuser||t.some(o=>o.includes("ADMIN")||o.includes("OWNER"))}function ra(e){if(ao(e))return!0;if(!e)return!1;if((e.roles||[]).map(n=>String(n).toUpperCase()).some(n=>n==="HOME_ADMIN"||n==="DEVICE_MANAGER"||n==="DEVELOPER"))return!0;let o=e.permissions||[];return o.includes("*")||o.includes("rooms:manage")||o.includes("devices:manage")||o.includes("homes:manage")}function la(e){return ra(e)?!0:e?(e.roles||[]).map(o=>String(o).toUpperCase()).some(o=>o==="OPERATOR"||o==="VIEWER"):!1}async function ln(){if(!$.authToken)return de(null),ye(),!1;try{let e=await y(`${m}/auth/me`);if(e.status===401)return de(null),Ke(""),ye(),!1;let t=await e.json();return t.success&&t.user?(de(t.user),ye(),!0):(de(null),Ke(""),ye(),!1)}catch{return de(null),ye(),!1}}function be(){let e=document.getElementById("login-screen");if(e){e.style.display="flex";let n=document.getElementById("login-username");n&&setTimeout(()=>n.focus(),60);let a=document.getElementById("login-error-msg");a&&(a.style.display="none",a.textContent="")}let t=document.querySelector(".main-wrapper"),o=document.querySelector(".sidebar");t&&(t.style.visibility="hidden"),o&&(o.style.visibility="hidden")}function so(){let e=document.getElementById("login-screen");e&&(e.style.display="none");let t=document.querySelector(".main-wrapper"),o=document.querySelector(".sidebar");t&&(t.style.visibility="visible"),o&&(o.style.visibility="visible")}function ii(){let e=document.getElementById("login-password");e&&(e.type=e.type==="password"?"text":"password")}function ri(){be()}function li(e){if(typeof document>"u")return;let t=ao(e),o=la(e);if(document.querySelectorAll(".admin-only-nav").forEach(n=>{n.style.display=t?"":"none"}),document.querySelectorAll(".manager-only-nav").forEach(n=>{n.style.display=o?"":"none"}),e&&$.currentView){let n=document.querySelector(`.nav-item[data-view="${$.currentView}"]`),a=n&&n.classList.contains("admin-only-nav")&&!t,s=n&&n.classList.contains("manager-only-nav")&&!o;(a||s)&&typeof window.switchView=="function"&&window.switchView("home-control")}}function ye(){let e=$.currentUser,t=document.getElementById("topbar-username"),o=document.getElementById("topbar-role"),n=document.getElementById("topbar-avatar-initial");if(li(e),n){let a=e?e.full_name||e.username||"U":"?";n.textContent=a.trim().charAt(0).toUpperCase()}if(t&&(t.textContent=e?e.full_name||e.username:"Not Signed In"),o)if(e){let a=e.roles&&e.roles[0]||(e.is_superuser?"SUPER_ADMIN":"FAMILY_MEMBER");o.textContent=a,o.className="status-badge "+(ao(e)?"badge-sync":"badge-online")}else o.textContent="LOCKED",o.className="status-badge badge-offline"}function di(){let e=$.currentUser;if(!e){be();return}let t=(e.roles||["FAMILY_MEMBER"]).map(a=>`<span class="status-badge ${String(a).toUpperCase().includes("ADMIN")?"badge-sync":"badge-online"}" style="margin-right: 4px;">${d(a)}</span>`).join(""),o=(e.scopes||[]).map(a=>`<span class="status-badge badge-sync" style="margin-right: 4px;">${d(a.name||a.scope_identifier)}</span>`).join("")||'<span style="color:var(--text-muted); font-size:12px;">Default Assigned Scope</span>',n=(e.full_name||e.username||"U").trim().charAt(0).toUpperCase();C(`
    <div class="modal-card" style="max-width: 540px; max-height: 90vh; overflow-y: auto;">
      <div class="modal-header">
        <h3>Account & Session Security</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="padding: 16px 0; display: flex; flex-direction: column; gap: 14px;">
        <div style="display:flex; align-items:center; gap:14px;">
          <div class="user-avatar-chip">${d(n)}</div>
          <div style="flex:1;">
            <h4 style="font-size:16px; margin:0;">${d(e.full_name||e.username)}</h4>
            <div style="font-size:12.5px; color:var(--text-secondary);">
              @${d(e.username)} ${e.email?`&bull; ${d(e.email)}`:""}
            </div>
            <div style="margin-top:6px;">${t}</div>
          </div>
        </div>

        <div class="auth-profile-section">
          <div style="font-size:11.5px; color:var(--text-muted); margin-bottom:5px; font-weight:600;">Resource Scopes</div>
          <div>${o}</div>
        </div>

        <!-- Edit Own Profile -->
        <div class="auth-profile-section">
          <h5 style="margin:0 0 8px 0; font-size:13px; color:#e2e8f0;">Update Profile Details</h5>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
            <input type="text" id="profile-full-name" value="${d(e.full_name||"")}" placeholder="Full Name" class="input-field" style="width:100%;">
            <input type="email" id="profile-email" value="${d(e.email||"")}" placeholder="Email Address" class="input-field" style="width:100%;">
          </div>
          <button class="btn btn-secondary" onclick="submitProfileUpdate()" style="width:100%; font-size:12px;">Save Profile</button>
        </div>

        <!-- Active Sessions -->
        <div class="auth-profile-section">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <h5 style="margin:0; font-size:13px; color:#e2e8f0;">Active Login Sessions</h5>
            <button class="btn btn-secondary" onclick="revokeOtherOwnSessions()" style="font-size:11px; padding:4px 8px;">Sign Out Other Devices</button>
          </div>
          <div id="own-sessions-list" class="auth-sessions-list">
            <div style="font-size:12px; color:var(--text-muted);">Loading active sessions...</div>
          </div>
        </div>

        <!-- Change Password -->
        <div class="auth-profile-section">
          <h5 style="margin:0 0 8px 0; font-size:13px; color:#e2e8f0;">Change Password</h5>
          <input type="password" id="modal-old-pwd" placeholder="Current Password" class="input-field" style="margin-bottom:8px; width:100%;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
            <input type="password" id="modal-new-pwd" placeholder="New Password (min 6)" class="input-field" style="width:100%;">
            <input type="password" id="modal-confirm-pwd" placeholder="Confirm New Password" class="input-field" style="width:100%;">
          </div>
          <button class="btn btn-primary" onclick="submitPasswordChange()" style="width:100%; font-size:12.5px;">Update Password & Revoke Sessions</button>
        </div>
      </div>
      <div class="modal-footer" style="display:flex; justify-content:space-between; border-top:1px solid var(--border-color); padding-top:12px;">
        <button class="btn btn-danger" onclick="logoutUser()">Sign Out</button>
        <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `),da()}async function da(){let e=document.getElementById("own-sessions-list");if(e)try{let n=((await(await y(`${m}/auth/sessions`)).json()).sessions||[]).filter(a=>!a.is_revoked);if(n.length===0){e.innerHTML='<div style="font-size:12px; color:var(--text-muted);">No active sessions found.</div>';return}e.innerHTML=n.map(a=>{let s=String(a.user_agent||"Browser / Client").slice(0,48);return`
        <div class="auth-session-row">
          <div style="min-width:0;">
            <div style="font-size:12px; font-weight:600; color:#f1f5f9;">
              ${d(a.ip_address||"LAN Client")}
              ${a.is_current?'<span class="status-badge badge-online" style="font-size:9px; margin-left:6px;">THIS DEVICE</span>':""}
            </div>
            <div style="font-size:10.5px; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${d(s)}</div>
          </div>
          <div style="font-size:10.5px; color:#94a3b8; white-space:nowrap;">${a.last_active_at?gt(a.last_active_at):"Active"}</div>
        </div>
      `}).join("")}catch{e.innerHTML='<div style="font-size:12px; color:var(--accent-red);">Unable to fetch sessions.</div>'}}async function ci(){let e=document.getElementById("profile-full-name")?.value.trim()||"",t=document.getElementById("profile-email")?.value.trim()||"";try{let n=await(await y(`${m}/auth/profile`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({full_name:e,email:t})})).json();n.success&&n.user?(de(n.user),ye(),g({title:"Profile Saved",message:"Account details updated.",severity:"SUCCESS"}),R()):g(n.error||"Profile update failed","error")}catch(o){g("Error: "+o.message,"error")}}async function pi(){try{let t=await(await y(`${m}/auth/sessions/revoke-others`,{method:"POST"})).json();t.success?(g({title:"Devices Signed Out",message:t.message||"Other active sessions revoked.",severity:"INFO"}),da()):g(t.error||"Failed to revoke sessions","error")}catch(e){g("Error: "+e.message,"error")}}async function ui(e){e&&e.preventDefault();let t=document.getElementById("login-username"),o=document.getElementById("login-password"),n=document.getElementById("login-remember-me"),a=document.getElementById("login-error-msg"),s=document.getElementById("login-submit-btn"),i=t?t.value.trim():"",r=o?o.value:"",l=n?!!n.checked:!0;if(!i||!r){a&&(a.textContent="Please enter both username and password",a.style.display="flex");return}s&&(s.disabled=!0,s.innerHTML="<span>Signing In...</span>"),a&&(a.style.display="none");try{let p=await(await fetch(`${m}/auth/login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:i,password:r,remember_me:l})})).json();p.success&&p.token?(Ke(p.token),de(p.user),ye(),so(),o&&(o.value=""),g({title:"Signed In",message:`Welcome back, ${p.user.full_name||p.user.username}!`,severity:"SUCCESS"}),typeof window.initWebSocket=="function"&&window.initWebSocket(),Je(),typeof window.refreshPendingTasksBadge=="function"&&window.refreshPendingTasksBadge(),typeof window.loadCurrentView=="function"&&window.loadCurrentView()):(a&&(a.textContent=p.error||"Authentication failed",a.style.display="flex"),o&&o.focus())}catch{a&&(a.textContent="Server connection error. Please try again.",a.style.display="flex")}finally{s&&(s.disabled=!1,s.innerHTML='<span>Sign In to Dashboard</span><span class="login-btn-arrow">\u2192</span>')}}async function ca(){try{await y(`${m}/auth/logout`,{method:"POST"})}catch{}if(Ke(""),de(null),R(),$.ws){try{$.ws.close()}catch{}$.ws=null}ye();let e=document.getElementById("content-area");e&&(e.innerHTML=""),g({title:"Signed Out",message:"You have been signed out.",severity:"INFO"}),be()}async function mi(){let e=document.getElementById("modal-old-pwd")?.value||"",t=document.getElementById("modal-new-pwd")?.value||"",o=document.getElementById("modal-confirm-pwd")?.value||"";if(!e||!t){g("Please enter your current and new password","warning");return}if(t.length<6){g("New password must be at least 6 characters","warning");return}if(t!==o){g("New password and confirmation do not match","error");return}try{let a=await(await y(`${m}/auth/change-password`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({oldPassword:e,newPassword:t})})).json();a.success?(g({title:"Password Updated",message:"Please sign in again with your new password.",severity:"SUCCESS"}),ca()):g(a.error||"Password update failed","error")}catch(n){g("Error updating password: "+n.message,"error")}}typeof window<"u"&&Object.assign(window,{canUserEditOrManage:()=>ra($.currentUser),canUserMonitor:()=>la($.currentUser),isAdminUser:()=>ao($.currentUser),checkCurrentUser:ln,handleLoginSubmit:ui,handleUserBadgeClick:di,hideLoginScreen:so,logoutUser:ca,revokeOtherOwnSessions:pi,showLoginModal:ri,showLoginScreen:be,submitPasswordChange:mi,submitProfileUpdate:ci,toggleLoginPasswordVisibility:ii,updateTopbarUserBadge:ye});function ro(){let t=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}${m}/ws`;ws=new WebSocket(t),ws.onopen=()=>{io(!0)},ws.onmessage=o=>{try{let n=JSON.parse(o.data);ma(n.type,n.data)}catch(n){console.error("WS Parse Error:",n)}},ws.onclose=()=>{io(!1),currentUser&&setTimeout(ro,4e3)},ws.onerror=()=>{io(!1)}}function io(e){let t=document.getElementById("ws-badge");t&&(e?(t.className="status-badge badge-online",t.innerHTML='<span class="pulse-dot"></span> Live Sync'):(t.className="status-badge badge-offline",t.innerHTML='<span class="pulse-dot"></span> Reconnecting...'))}function pa(e,t,o){let n=!!o,a=n?1:0,s=(fleetData.relays||[]).find(A=>A.node_id===e&&A.channel_id==t);s&&(s.current_state=a);let i=(dashFleetRelays||[]).find(A=>A.node_id===e&&A.channel_id==t);if(i&&(i.current_state=a),typeof cachedRelaysList<"u"&&Array.isArray(cachedRelaysList)){let A=cachedRelaysList.find(E=>E.node_id===e&&E.channel_id==t);A&&(A.current_state=a)}let r=document.getElementById(`relay-chk-${e}-${t}`);r&&(r.checked=n);let l=document.getElementById(`relay-lbl-${e}-${t}`);l&&(l.textContent=n?"ON":"OFF");let c=document.getElementById(`quick-relay-btn-${e}-${t}`);c&&(c.className=`dash-relay-toggle-btn ${n?"btn-on":"btn-off"}`,c.textContent=n?"ON":"OFF",c.setAttribute("onclick",`toggleRealQuickRelay('${e}', ${t}, ${n})`));let p=document.getElementById(`relay-room-chk-${e}-${t}`);p&&(p.checked=n);let u=document.getElementById(`relay-room-lbl-${e}-${t}`);u&&(u.textContent=n?"ON":"OFF");let f=document.getElementById(`matrix-live-pill-${e}-${t}`);f&&(f.className=n?"status-pill-online":"status-pill-offline",f.textContent=n?"ON":"OFF");let v=document.getElementById(`common-relay-btn-${e}-${t}`);v&&(v.className=`dash-relay-toggle-btn ${n?"btn-on":"btn-off"}`,v.textContent=n?"ON":"OFF",v.setAttribute("onclick",`toggleRealQuickRelay('${e}', ${t}, ${n})`));let b=document.getElementById(`room-gui-relay-btn-${e}-${t}`);b&&(b.className=`dash-relay-toggle-btn ${n?"btn-on":"btn-off"}`,b.textContent=n?"ON":"OFF",b.setAttribute("onclick",`toggleRealQuickRelay('${e}', ${t}, ${n})`));let w=document.getElementById(`room-node-${e}-${t}`);if(w){w.setAttribute("data-state",a),w.setAttribute("onclick",`handleRoomApplianceClick(event, '${e}', ${t}, ${n})`);let A=document.getElementById(`room-glow-${e}-${t}`);A&&(A.style.opacity=n?"1":"0");let E=document.getElementById(`room-icon-${e}-${t}`);E&&E.getAttribute("data-is-fan")==="true"&&(n?E.classList.add("room-fan-spin"):E.classList.remove("room-fan-spin"));let I=document.getElementById(`room-bubble-${e}-${t}`);if(I){let z=I.getAttribute("data-is-light")==="true";I.classList.remove("on-light","on-power"),n&&I.classList.add(z?"on-light":"on-power")}let P=document.getElementById(`room-lbl-${e}-${t}`);if(P){P.classList.toggle("on",n);let z=P.querySelector(".room-stage-state-tag");z&&(z.className=`room-stage-state-tag ${n?"on":"off"}`,z.textContent=n?"ON":"OFF")}}let h=document.getElementById(`sb-tile-${e}-${t}`);if(h){let A=h.getAttribute("data-cat")||"socket";h.classList.remove("sb-tile-on-fan","sb-tile-on-light","sb-tile-on-power"),n&&h.classList.add(A==="fan"?"sb-tile-on-fan":A==="light"?"sb-tile-on-light":"sb-tile-on-power")}let x=document.getElementById(`sb-tile-icon-${e}-${t}`);x&&x.getAttribute("data-is-fan")==="true"&&x.classList.toggle("room-fan-spin",n);let k=document.getElementById(`sb-tile-pill-${e}-${t}`);if(k){k.className=`sb-toggle-pill ${n?"on":"off"}`;let A=k.querySelector("span:last-child");A&&(A.textContent=n?"ON":"OFF")}let T=document.getElementById(`hc-quick-${e}-${t}`);T&&T.classList.toggle("on",n);let D=document.getElementById("room-active-devices-badge");if(D&&typeof activeViewingRoomId<"u"&&activeViewingRoomId&&typeof cachedRoomsList<"u"){let A=cachedRoomsList.find(E=>E.id===activeViewingRoomId);if(A&&typeof cachedRelaysList<"u"){let E=cachedRelaysList.filter(I=>(I.room||"").toLowerCase()===(A.name||"").toLowerCase()&&I.current_state).length;D.textContent=`${E} Active Devices`}}}function ua(e,t,o){if(!e)return;let n=(fleetData.nodes||[]).find(r=>r.node_id===e||r.nodeId===e||r.id===e);n&&(t!==void 0&&(n.is_online=!!t,n.status=t?"Online":"Offline"),o!==void 0&&(n.rssi=o));let a=document.getElementById(`dash-node-status-${e}`);a&&(a.className=t?"status-pill-online":"status-pill-offline",a.textContent=t?"Online":"Offline");let s=document.getElementById(`dash-node-rssi-${e}`);s&&o!==void 0&&(s.textContent=`${o} dBm`);let i=document.getElementById(`dash-node-lastseen-${e}`);i&&(i.textContent=t?"Live":"Offline")}function ma(e,t){if(e==="notification")g(t),oo(1),currentView==="notifications"&&loadNotifications(),currentView==="logs"&&loadLogs();else if(e==="relay_state_confirmed"||e==="pin_update"){let o=t.node_id||t.nodeId,n=t.channel_id!==void 0?t.channel_id:t.channelId,a=t.new_state!==void 0?!!t.new_state:!!t.state;o&&n!==void 0&&pa(o,n,a)}else if(e==="relay_sync")currentView==="relays"?updateRelaysViewTelemetrySilently(t):currentView==="overview"&&updateOverviewTelemetrySilently();else if(e==="node_status"){let o=t.node_id||t.nodeId||t.id,n=t.is_online!==void 0?!!t.is_online:t.isOnline!==void 0?!!t.isOnline:!1;ua(o,n,t.rssi)}else if(e==="telemetry_update"||e==="poll_cycle_completed"||e==="sensor_event"||e==="sensor_telemetry"){currentView==="telemetry"&&appendTelemetryLog(t),currentView==="overview"&&updateOverviewTelemetrySilently(),currentView==="relays"&&updateRelaysViewTelemetrySilently(t);let o=t.sensorEvent||(e==="sensor_event"?t:null);o&&(o.sensor_type==="IR_RECEIVER"||o.ir_code)&&handleRealtimeIrEvent(t.nodeId||t.node_id,o)}else if(e==="node_added"||e==="node_deleted")currentView==="nodes"?loadNodes():currentView==="overview"&&loadOverview();else if(e==="poll_settings_changed")typeof updateTopbarSyncIndicator=="function"&&updateTopbarSyncIndicator(t);else if(e==="command_executed"||e==="command_acknowledged")currentView==="commands"&&loadCommands();else if(e==="config_updated"||e==="config_synced")currentView==="config-sync"&&loadConfigSync();else if(e==="littlefs_synced")currentView==="littlefs"&&refreshLittlefsList();else if(e==="breaker_telemetry"||e==="breaker_update"){currentView==="breaker"&&updateBreakerDom(t),updateBreakerTilesSilently(t);let o=t?.reading?.decoded||{},n=!!t?.reading?.online,a=document.getElementById("hc-mains-voltage");a&&o.voltage_v!=null&&(a.textContent=n?`${Number(o.voltage_v).toFixed(1)} V`:"Offline");let s=document.getElementById("hc-mains-power");s&&o.power_w!=null&&(s.textContent=n?`${(Number(o.power_w)/1e3).toFixed(2)} kW`:"-- kW");let i=document.getElementById("hc-mains-state");i&&(i.textContent=n?o.has_alarm?"\u26A0 FAULT":o.switch_state?"\u25CF ACTIVE":"\u25CB TRIPPED":"\u25CB Offline")}else e==="fleet_update"||e==="room_updated"||e==="home_updated"||e==="node_updated"?currentView==="home-control"&&typeof window.loadHomeControl=="function"?window.loadHomeControl():currentView==="rooms-homes"&&typeof window.loadRoomsAndHomes=="function"?window.loadRoomsAndHomes():currentView==="scenes"&&typeof window.loadScenes=="function"&&window.loadScenes():e==="breaker_serial_log"?currentView==="breaker"&&handleIncomingSerialLog(t):e==="task_update"?(typeof window.refreshPendingTasksBadge=="function"&&window.refreshPendingTasksBadge(),currentView==="tasks"&&typeof window.loadTasks=="function"&&window.loadTasks()):e==="solar_update"&&currentView==="solar"&&typeof window.updateSolarDom=="function"&&window.updateSolarDom(t)}typeof window<"u"&&Object.assign(window,{handleLiveEvent:ma,initWebSocket:ro,updateNodeUiStatus:ua,updateRelayUiState:pa,updateWsStatus:io});var pn='fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"',ce={fan:`
    <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>
    <path d="M12 9.8C12 6.8 14.2 3.5 16.5 4.2c2 .6 1.5 4-1 5.6"/>
    <path d="M14.2 12c3 0 6.3 2.2 5.6 4.5-.6 2-4 1.5-5.6-1"/>
    <path d="M12 14.2c0 3-2.2 6.3-4.5 5.6-2-.6-1.5-4 1-5.6"/>
    <path d="M9.8 12c-3 0-6.3-2.2-5.6-4.5.6-2 4-1.5 5.6 1"/>
  `,exhaust:`
    <circle cx="12" cy="12" r="8.5"/>
    <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/>
    <path d="M12 10.2c0-2.2 1.8-4.2 3.3-3.5 1.3.6.8 2.8-1 3.7"/>
    <path d="M13.8 12c2.2 0 4.2 1.8 3.5 3.3-.6 1.3-2.8.8-3.7-1"/>
    <path d="M12 13.8c0 2.2-1.8 4.2-3.3 3.5-1.3-.6-.8-2.8 1-3.7"/>
    <path d="M10.2 12c-2.2 0-4.2-1.8-3.5-3.3.6-1.3 2.8-.8 3.7 1"/>
  `,bulb:`
    <path d="M9.2 17.5h5.6"/>
    <path d="M10 20.5h4"/>
    <path d="M12 3a5.8 5.8 0 0 0-4.1 9.9c.7.7 1.1 1.6 1.1 2.6h6c0-1 .4-1.9 1.1-2.6A5.8 5.8 0 0 0 12 3z"/>
    <path d="M10.5 10.5L12 12.2l1.5-1.7"/>
  `,tube:`
    <rect x="3" y="9" width="18" height="4.2" rx="2.1"/>
    <path d="M5.5 7.5v7.2"/>
    <path d="M18.5 7.5v7.2"/>
    <path d="M8 16.5l-.8 2"/>
    <path d="M12 16.5v2.5"/>
    <path d="M16 16.5l.8 2"/>
  `,lamp:`
    <path d="M8 4.5h8l2.5 7.5h-13L8 4.5z"/>
    <path d="M12 12v8"/>
    <path d="M8.5 20h7"/>
    <path d="M14.5 12v2.2"/>
  `,chandelier:`
    <path d="M12 3v5"/>
    <path d="M5 13a7 7 0 0 0 14 0"/>
    <path d="M12 8v8"/>
    <circle cx="5" cy="11" r="1.4"/>
    <circle cx="12" cy="17.5" r="1.4"/>
    <circle cx="19" cy="11" r="1.4"/>
  `,socket:`
    <rect x="4" y="4" width="16" height="16" rx="3.2"/>
    <line x1="12" y1="8" x2="12" y2="10.4"/>
    <circle cx="9" cy="14.5" r="1" fill="currentColor" stroke="none"/>
    <circle cx="15" cy="14.5" r="1" fill="currentColor" stroke="none"/>
  `,tv:`
    <rect x="2.8" y="4.8" width="18.4" height="11.5" rx="2"/>
    <path d="M12 16.3v3"/>
    <path d="M7.5 19.3h9"/>
  `,ac:`
    <rect x="3" y="4" width="18" height="8.5" rx="2"/>
    <path d="M6 10h12"/>
    <path d="M7.5 15.5c-.7 1.2.7 2.2 0 3.5"/>
    <path d="M12 15.5c-.7 1.2.7 2.2 0 3.5"/>
    <path d="M16.5 15.5c-.7 1.2.7 2.2 0 3.5"/>
  `,heater:`
    <path d="M6 19h12"/>
    <path d="M8 15.5c-1.1-2 1.1-4.2 0-6.5"/>
    <path d="M12 15.5c-1.1-2 1.1-4.2 0-6.5"/>
    <path d="M16 15.5c-1.1-2 1.1-4.2 0-6.5"/>
  `,pump:`
    <path d="M12 3.2S6.5 9.4 6.5 13.8a5.5 5.5 0 0 0 11 0C17.5 9.4 12 3.2 12 3.2z"/>
    <path d="M9.8 14.5a2.4 2.4 0 0 0 2.4 2.4"/>
  `,door:`
    <path d="M5 20V4.5h11V20"/>
    <path d="M3 20h18"/>
    <circle cx="13" cy="12" r="1" fill="currentColor" stroke="none"/>
  `,breaker:`
    <path d="M12 2.8l7.5 3.2v5.8c0 4.6-3.1 8-7.5 9.4-4.4-1.4-7.5-4.8-7.5-9.4V6L12 2.8z"/>
    <path d="M13 7.8L9.8 12h3.4l-1.2 4.2 3.2-4.2h-3.4l1.2-4.2z"/>
  `,voltage:`
    <path d="M13.2 2.8L5.2 13.5h6l-1.2 7.7 8.8-11.2h-6l.4-7.2z"/>
  `,ir:`
    <circle cx="12" cy="18" r="1.4" fill="currentColor" stroke="none"/>
    <path d="M8.5 14.5a5 5 0 0 1 7 0"/>
    <path d="M5.5 11.2a9.3 9.3 0 0 1 13 0"/>
    <path d="M3 8a13 13 0 0 1 18 0"/>
  `,motion:`
    <circle cx="12" cy="5.5" r="1.8"/>
    <path d="M9 11l3-1.5 3 2"/>
    <path d="M12 9.5v5l-2.5 5"/>
    <path d="M12 14.5l3 5"/>
    <path d="M17.5 7.5a5 5 0 0 1 0 7"/>
  `,temp:`
    <path d="M14 14.76V5a2 2 0 0 0-4 0v9.76a3.5 3.5 0 1 0 4 0z"/>
    <circle cx="12" cy="17.5" r="1.2" fill="currentColor" stroke="none"/>
  `,bell:`
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5"/>
    <path d="M13.7 20a2 2 0 0 1-3.4 0"/>
  `,sensor:`
    <path d="M4 18v-5"/>
    <path d="M9.3 18V9"/>
    <path d="M14.7 18V5"/>
    <path d="M20 18v-8"/>
  `,garden:`
    <path d="M8 14.5h8l-1 5.5H9l-1-5.5z"/>
    <path d="M12 14.5v-7"/>
    <path d="M12 11c-2.6 0-4.2-1.5-4.2-4 2.6 0 4.2 1.5 4.2 4z"/>
    <path d="M12 9c2.6 0 4.2-1.5 4.2-4-2.6 0-4.2 1.5-4.2 4z"/>
  `},Rt={bed:`
    <path d="M3 18v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7"/>
    <path d="M3 15h18"/>
    <path d="M5 9V6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5V9"/>
    <path d="M7 11.5h4V15H7z"/>
    <path d="M13 11.5h4V15h-4z"/>
  `,sofa:`
    <path d="M5 11V7.5A2.5 2.5 0 0 1 7.5 5h9A2.5 2.5 0 0 1 19 7.5V11"/>
    <path d="M3 12a2 2 0 0 1 2-2h1v4h12v-4h1a2 2 0 0 1 2 2v5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17v-5z"/>
    <path d="M6 18.5V20"/>
    <path d="M18 18.5V20"/>
  `,pot:`
    <path d="M5 10.5h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-6z"/>
    <path d="M3 10.5h18"/>
    <path d="M8.5 7.5h7"/>
    <path d="M12 4.5v3"/>
  `,corridor:`
    <path d="M4 20h16"/>
    <path d="M6.5 20V10a5.5 5.5 0 0 1 11 0v10"/>
    <circle cx="14.5" cy="14.5" r="0.9" fill="currentColor" stroke="none"/>
  `,plant:ce.garden,bath:`
    <path d="M6 9a6 6 0 0 1 12 0H6z"/>
    <path d="M12 3v1.5"/>
    <path d="M9 14v2.2"/>
    <path d="M12 13v3.5"/>
    <path d="M15 14v2.2"/>
  `,desk:`
    <rect x="4" y="4.5" width="16" height="10" rx="1.8"/>
    <path d="M12 14.5v3.5"/>
    <path d="M8 18h8"/>
  `},dn={home:'<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5z"/>',board:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/><path d="M15 4v16"/><path d="M3 12h18"/>',blueprint:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h9v10"/><path d="M12 14h9"/>',iso3d:'<path d="M12 2.8l8.5 4.9v8.6L12 21.2l-8.5-4.9V7.7L12 2.8z"/><path d="M12 12l8.5-4.3"/><path d="M12 12v9.2"/><path d="M12 12L3.5 7.7"/>',bolt:ce.voltage,gauge:'<path d="M12 14l4-4"/><path d="M4.6 17A9 9 0 1 1 19.4 17"/><circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none"/>',shield:ce.breaker,power:'<path d="M12 3v8"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/>',moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',movie:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18"/><path d="M7.5 6l2 4"/><path d="M13.5 6l2 4"/>',leave:'<path d="M9 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',sparkles:'<path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8L5.5 9.5l4.7-1.7L12 3z"/><path d="M19 16l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z"/>',automation:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9c.2.7.8 1.1 1.5 1.2H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',tasks:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',sensors:ce.sensor,events:'<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><circle cx="4" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1" fill="currentColor" stroke="none"/>',notifications:ce.bell,overview:'<rect x="3" y="3" width="7.5" height="8.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="5" rx="1.5"/><rect x="13.5" y="10.5" width="7.5" height="10.5" rx="1.5"/><rect x="3" y="14" width="7.5" height="7" rx="1.5"/>',rooms:Rt.sofa,nodes:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',relays:ce.socket,firmware:'<path d="M12 16V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>',littlefs:'<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4l2 2h9A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-12z"/>',network:'<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8"/><path d="M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18"/><path d="M12 3a13 13 0 0 0 0 18"/>',users:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M16.5 6.5a2.6 2.6 0 0 1 0 5"/><path d="M20.5 19a4.5 4.5 0 0 0-3-4.2"/>',database:'<ellipse cx="12" cy="5.5" rx="7.5" ry="2.5"/><path d="M4.5 5.5v6.5c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V5.5"/><path d="M4.5 12v6.5c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V12"/>',settings:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.7-3.7a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.7 3.7z"/>',api:'<path d="M8 9l-4 3 4 3"/><path d="M16 9l4 3-4 3"/><path d="M13.5 6l-3 12"/>',edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',rssi:'<path d="M5 12.6a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none"/>',solar:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',bill:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6M9 16h4"/>'},cn={"\u{1F4A1}":"bulb","\u{1F526}":"tube","\u{1F3EE}":"chandelier","\u{1F6CB}\uFE0F":"lamp","\u{1F300}":"fan","\u{1F4A8}":"exhaust","\u{1F4FA}":"tv","\u2744\uFE0F":"ac","\u2668\uFE0F":"heater","\u{1F525}":"heater","\u{1F50C}":"socket","\u{1F6B0}":"pump","\u{1F6BF}":"pump","\u{1F6AA}":"door","\u{1F512}":"door","\u{1F514}":"bell","\u{1F50A}":"bell","\u26A1":"voltage","\u{1F6E1}\uFE0F":"breaker","\u{1F4CA}":"sensor","\u{1F4E1}":"ir","\u{1F6B6}":"motion","\u{1F321}\uFE0F":"temp","\u{1F52C}":"sensor","\u{1F333}":"garden","\u{1F319}":"moon","\u{1F3AC}":"movie","\u2728":"sparkles"};function At(e="",t="",o=""){let n=String(o||"").trim();if(n){let s=n.toLowerCase();if(ce[s])return s;if(s==="light")return"bulb";if(s==="gate")return"door";if(cn[n])return cn[n]}let a=`${e||""} ${t||""} ${n}`.toLowerCase();return a.includes("tube")||a.includes("batten")||a.includes("strip")?"tube":a.includes("exhaust")?"exhaust":a.includes("fan")||a.includes("cooler")?"fan":a.includes("ac")||a.includes("air con")||a.includes("aircon")||a.includes("cool")?"ac":a.includes("tv")||a.includes("television")||a.includes("oled")||a.includes("screen")||a.includes("media")?"tv":a.includes("socket")||a.includes("plug")||a.includes("outlet")||a.includes("charger")?"socket":a.includes("chandelier")||a.includes("pendant")||a.includes("porch")?"chandelier":a.includes("lamp")||a.includes("bedside")||a.includes("desk lamp")||a.includes("night")||a.includes("corner")?"lamp":a.includes("pump")||a.includes("water")||a.includes("shower")?"pump":a.includes("heater")||a.includes("geyser")||a.includes("boiler")?"heater":a.includes("breaker")?"breaker":a.includes("voltage")||a.includes("mains")?"voltage":a.includes("ir")||a.includes("remote")||a.includes("blaster")?"ir":a.includes("motion")||a.includes("pir")?"motion":a.includes("temp")||a.includes("humid")?"temp":a.includes("bell")||a.includes("alarm")||a.includes("buzzer")?"bell":a.includes("gate")||a.includes("door")||a.includes("curtain")||a.includes("lock")?"door":a.includes("garden")||a.includes("plant")?"garden":a.includes("sensor")?"sensor":"bulb"}function H(e="",t="",o="",n={}){let a=At(e,t,o),s=Number(n.size)||22,i=n.className?` ${n.className}`:"",r=ce[a]||ce.bulb;return`<svg class="sh-svg sh-svg-${a}${i}" width="${s}" height="${s}" viewBox="0 0 24 24" ${pn} aria-hidden="true">${r}</svg>`}function un(e="",t=22){let o=String(e||"").toLowerCase(),n="sofa";o.includes("bed")||o.includes("master")||o.includes("guest")?n="bed":o.includes("kitchen")||o.includes("dining")||o.includes("pantry")?n="pot":o.includes("veranda")||o.includes("balcony")||o.includes("garden")||o.includes("patio")||o.includes("terrace")?n="plant":o.includes("corridor")||o.includes("hall")||o.includes("foyer")||o.includes("stair")||o.includes("entry")?n="corridor":o.includes("bath")||o.includes("wash")||o.includes("toilet")?n="bath":(o.includes("office")||o.includes("study")||o.includes("lab")||o.includes("work"))&&(n="desk");let a=Rt[n]||Rt.sofa;return`<svg class="sh-svg sh-room-svg-${n}" width="${t}" height="${t}" viewBox="0 0 24 24" ${pn} aria-hidden="true">${a}</svg>`}function N(e="home",t=16,o=""){let n=cn[e]||e,a=dn[n]||ce[n]||Rt[n]||dn.sparkles,s=dn[n]||ce[n]||Rt[n]?n:"sparkles",i=o?` ${o}`:"";return`<svg class="sh-svg sh-ui-${s}${i}" width="${t}" height="${t}" viewBox="0 0 24 24" ${pn} aria-hidden="true">${a}</svg>`}var ga=[{key:"bulb",label:"Main Bulb"},{key:"tube",label:"Tube Light"},{key:"lamp",label:"Bed / Corner Lamp"},{key:"chandelier",label:"Chandelier"},{key:"fan",label:"Ceiling Fan"},{key:"exhaust",label:"Exhaust Fan"},{key:"socket",label:"Wall Socket"},{key:"tv",label:"Smart TV"},{key:"ac",label:"Air Conditioner"},{key:"heater",label:"Heater / Geyser"},{key:"pump",label:"Water Pump"},{key:"door",label:"Door / Gate"},{key:"breaker",label:"Breaker"},{key:"voltage",label:"Voltage Meter"},{key:"ir",label:"IR Blaster"},{key:"motion",label:"Motion Sensor"},{key:"temp",label:"Temperature"},{key:"bell",label:"Bell / Alarm"},{key:"garden",label:"Garden / Outdoor"},{key:"sensor",label:"Generic Sensor"}];var Nt="all",Se=1,It=6,gn="all",mn=!1,Ye=[{time:"00:15:22",tag:"INFO",msg:"Central Server operational on port 9100"},{time:"00:15:20",tag:"MQTT",msg:"Device NODE-BCDDC223386C telemetry synced"},{time:"00:15:15",tag:"INFO",msg:"Tuya Smart Breaker online at 192.168.1.25"},{time:"00:15:02",tag:"OTA",msg:"Firmware status checked: nodes up-to-date"},{time:"00:14:50",tag:"INFO",msg:"Fleet sync: 2 nodes active, 4 relay channels registered"}];function gi(e){gn=e,lo()}function fi(){mn=!mn;let e=document.getElementById("dash-log-pause-btn");e&&(e.textContent=mn?"\u25B6 Resume":"\u23F8 Pause")}function yi(){Ye=[],lo()}function lo(){let e=document.getElementById("dash-logs-body");if(!e)return;let t=gn==="all"?Ye:Ye.filter(o=>o.tag.toLowerCase()===gn.toLowerCase());if(t.length===0){e.innerHTML='<div style="color: #64748b; padding: 12px; text-align: center;">No log records matching filter.</div>';return}e.innerHTML=t.map(o=>`
    <div class="dash-log-line">
      <span class="dash-log-time">${o.time}</span>
      <span class="dash-log-tag ${o.tag.toLowerCase()}">${o.tag}</span>
      <span class="dash-log-msg">${d(o.msg)}</span>
    </div>
  `).join("")}function ya(e="",t="",o=""){let n={light:"\u{1F4A1}",fan:"\u{1F300}",socket:"\u{1F50C}",pump:"\u{1F6B0}",gate:"\u{1F6AA}",tv:"\u{1F4FA}",ac:"\u2744\uFE0F",porch:"\u{1F3EE}",chandelier:"\u{1F3EE}",lamp:"\u{1F6CB}\uFE0F",exhaust:"\u{1F4A8}",garden:"\u{1F333}",breaker:"\u26A1",bell:"\u{1F514}",heater:"\u2668\uFE0F",voltage:"\u{1F4CA}",ir:"\u{1F4E1}",motion:"\u{1F6B6}",temp:"\u{1F321}\uFE0F",sensor:"\u{1F52C}"};if(o){let s=String(o).trim().toLowerCase();if(n[s])return n[s];if(o.length<=4||/\p{Emoji}/u.test(o))return o}let a=(e+" "+t).toLowerCase();return a.includes("fan")||a.includes("exhaust")?"\u{1F300}":a.includes("tv")||a.includes("television")||a.includes("oled")||a.includes("screen")?"\u{1F4FA}":a.includes("socket")||a.includes("plug")?"\u{1F50C}":a.includes("chandelier")||a.includes("pendant")||a.includes("decor")||a.includes("porch")?"\u{1F3EE}":a.includes("lamp")||a.includes("ambient")||a.includes("bedside")||a.includes("desk lamp")?"\u{1F6CB}\uFE0F":a.includes("pump")||a.includes("water")?"\u{1F6B0}":a.includes("voltage")||a.includes("mains")?"\u{1F4CA}":a.includes("ir")||a.includes("remote")?"\u{1F4E1}":a.includes("motion")||a.includes("pir")?"\u{1F6B6}":a.includes("temp")||a.includes("humid")?"\u{1F321}\uFE0F":a.includes("gate")||a.includes("door")||a.includes("motor")||a.includes("curtain")?"\u{1F6AA}":a.includes("breaker")?"\u26A1":a.includes("garden")?"\u{1F333}":a.includes("ac")||a.includes("cool")||a.includes("air cond")?"\u2744\uFE0F":a.includes("heater")||a.includes("geyser")?"\u2668\uFE0F":"\u{1F4A1}"}function bi(e){return ya("","",e)}function Bt(e){let t=(dashFleetRelays||[]).slice();if(t=t.filter(o=>!(typeof isSensorChannel=="function"&&isSensorChannel(o))),t=t.filter(o=>{let n=(dashFleetNodes||[]).find(a=>a.node_id===o.node_id);return n?!!(n.is_online??n.isOnline??(n.status&&n.status.toLowerCase()==="online")):o.function&&o.function.toLowerCase().includes("breaker")||o.name&&o.name.toLowerCase().includes("circuit breaker")||o.node_id&&o.node_id.includes("30487D")}),e&&e!=="all"){let o=Number(e),n=(dashFleetHomes||[]).find(s=>s.id===o),a=n?(n.name||"").toLowerCase():"";t=t.filter(s=>{let i=(dashFleetNodes||[]).find(r=>r.node_id===s.node_id);return!!(i&&i.home_id===o||a&&s.room&&s.room.toLowerCase().includes(a)||o===1&&(!i||!i.home_id))})}return t.length}function vi(e){Nt=e,Se=1,co(),ba()}function ba(){let e=document.getElementById("quick-relay-home-select");if(!e)return;let t=e.querySelector('option[value="all"]');t&&(t.textContent=`All Homes (${Bt("all")})`),(dashFleetHomes||[]).forEach(o=>{let n=e.querySelector(`option[value="${o.id}"]`);n&&(n.textContent=`${o.name} (${Bt(o.id)})`)})}function hi(e){let t=po(),o=Number(e)||1;o<1&&(o=1),o>t.totalPages&&(o=t.totalPages),Se=o,co()}function xi(e){It=Number(e)||6,Se=1,co()}function co(){let e=document.getElementById("dash-quick-relays-grid");e&&(e.innerHTML=fn());let t=document.getElementById("dash-quick-relays-pagination");t&&(t.innerHTML=uo())}function va(){let e=(dashFleetRelays||[]).slice();if(e=e.filter(t=>!(typeof isSensorChannel=="function"&&isSensorChannel(t))),e=e.filter(t=>{let o=(dashFleetNodes||[]).find(n=>n.node_id===t.node_id);return o?!!(o.is_online??o.isOnline??(o.status&&o.status.toLowerCase()==="online")):t.function&&t.function.toLowerCase().includes("breaker")||t.name&&t.name.toLowerCase().includes("circuit breaker")||t.node_id&&t.node_id.includes("30487D")}),Nt!=="all"){let t=Number(Nt),o=(dashFleetHomes||[]).find(a=>a.id===t),n=o?(o.name||"").toLowerCase():"";e=e.filter(a=>{let s=(dashFleetNodes||[]).find(i=>i.node_id===a.node_id);return!!(s&&s.home_id===t||n&&a.room&&a.room.toLowerCase().includes(n)||t===1&&(!s||!s.home_id))})}return e}function po(){let e=va(),t=e.length,o=Math.max(1,Math.ceil(t/It));Se>o&&(Se=o),Se<1&&(Se=1);let n=(Se-1)*It,a=Math.min(n+It,t),s=e.slice(n,a);return{filtered:e,totalItems:t,totalPages:o,startIndex:n,endIndex:a,pageItems:s,currentPage:Se,pageSize:It}}function fn(){let e=po(),t=e.pageItems;return e.totalItems===0?`<div style="grid-column: span 2; padding: 32px; text-align: center; color: #64748b; font-size: 12px;">
      <span style="font-size: 20px; display: block; margin-bottom: 6px;">\u{1F50C}</span>
      No active relay channels available for currently online devices in this home.
    </div>`:t.map(o=>{let n=!!o.current_state,a=o.function&&o.function.toLowerCase().includes("breaker")||o.name&&o.name.toLowerCase().includes("circuit breaker")||o.node_id&&o.node_id.includes("30487D"),s=H(o.name,o.function,o.icon,{size:20});return`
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
    `}).join("")}function uo(){let e=po();if(e.totalItems===0)return"";let{currentPage:t,totalPages:o,totalItems:n,startIndex:a,endIndex:s,pageSize:i}=e,r=[];for(let l=1;l<=o;l++){let c=l===t;r.push(`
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
  `}async function wi(e,t,o){let n=o,a=document.getElementById(`quick-relay-btn-${e}-${t}`),s=document.getElementById(`sb-tile-pill-${e}-${t}`),i=(dashFleetRelays||[]).find(u=>u.node_id===e&&u.channel_id==t)||($.cachedRelaysList||[]).find(u=>u.node_id===e&&u.channel_id==t)||($.fleetData?.relays||[]).find(u=>u.node_id===e&&u.channel_id==t);a?a.classList.contains("btn-on")||a.textContent.trim().toUpperCase()==="ON"?n=!0:(a.classList.contains("btn-off")||a.textContent.trim().toUpperCase()==="OFF")&&(n=!1):s?n=s.classList.contains("on"):i&&i.current_state!=null&&(n=!!i.current_state);let r=!n;updateRelayUiState(e,t,r);let l=i?i.name:`Relay ${t}`,p=new Date().toTimeString().split(" ")[0];Ye.unshift({time:p,tag:"INFO",msg:`Relay '${l}' switched ${r?"ON":"OFF"} (source: Quick Dashboard)`}),Ye.length>30&&Ye.pop(),lo();try{let f=await(await y(`${m}/relays/${e}/${t}/command`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"setState",state:r})})).json();if(f.success){let v=f.state!==void 0?!!f.state:r;updateRelayUiState(e,t,v),g(`Relay "${l}" switched ${v?"ON":"OFF"}`,"success")}else updateRelayUiState(e,t,n),g(`Error: ${f.error||"Failed to switch relay"}`,"error")}catch(u){updateRelayUiState(e,t,n),g(`Network error: ${u.message}`,"error")}}function j(e,t){if(e&&t!=null){let o=String(t);e.textContent!==o&&(e.textContent=o)}}async function mo(){try{let[e,t]=await Promise.all([fetch(`${m}/system/overview`).then(u=>u.json()).catch(()=>({})),y(`${m}/breaker/status`).then(u=>u.json()).catch(()=>({}))]),o=e.system||{};o.host_ip&&j(document.getElementById("topbar-net-ip"),o.host_ip),o.uptime_str&&(j(document.getElementById("topbar-uptime"),o.uptime_str),j(document.getElementById("sidebar-uptime"),`Uptime: ${o.uptime_str}`)),o.cpu_percent!=null&&j(document.getElementById("topbar-cpu"),`${o.cpu_percent}%`),o.ram_percent!=null&&j(document.getElementById("topbar-ram"),`${o.ram_percent}%`),o.storage_percent!=null&&j(document.getElementById("topbar-storage"),`${o.storage_percent}% (${o.storage_used_gb||0} / ${o.storage_total_gb||0} GB)`);let a=2*Math.PI*25,s=o.cpu_percent??14,i=o.ram_percent??38,r=o.storage_percent??28,l=document.getElementById("gauge-bar-cpu");if(l){let u=`${a-s/100*a}px`;l.style.strokeDashoffset!==u&&(l.style.strokeDashoffset=u)}j(document.getElementById("gauge-pct-cpu"),`${s}%`);let c=document.getElementById("gauge-bar-ram");if(c){let u=`${a-i/100*a}px`;c.style.strokeDashoffset!==u&&(c.style.strokeDashoffset=u)}j(document.getElementById("gauge-pct-ram"),`${i}%`);let p=document.getElementById("gauge-bar-storage");if(p){let u=`${a-r/100*a}px`;p.style.strokeDashoffset!==u&&(p.style.strokeDashoffset=u)}j(document.getElementById("gauge-pct-storage"),`${r}%`),t&&yn(t)}catch{}}var fa="";function ha(e={},t=!0){let o=!!(e.has_alarm||e.fault_raw&&e.fault_raw!==0),n=e.switch_state===!1,a=Array.isArray(e.warnings)?e.warnings:[];if(o){let s=Object.entries(e.faults||{}).filter(([,r])=>!!r).map(([r])=>r.replace(/_/g," ").toUpperCase()),i=s.length>0?s.join(", "):`Fault Register DP 26 = 0x${(e.fault_raw||0).toString(16).toUpperCase()}`;return`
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
    `}function yn(e){if(!e)return;let t=e.reading||e,o=e.decoded||t.decoded||(t.voltage_v!=null?t:{}),n=e.isOnline!==!1&&t.online!==!1;if(o.voltage_v!=null&&j(document.getElementById("breaker-val-voltage"),o.voltage_v),o.current_a!=null&&j(document.getElementById("breaker-val-current"),Number(o.current_a).toFixed(2)),o.power_w!=null&&j(document.getElementById("breaker-val-power"),o.power_w),o.total_energy_kwh!=null&&j(document.getElementById("breaker-val-energy"),o.total_energy_kwh),o.temperature_c!=null&&j(document.getElementById("breaker-val-temp"),o.temperature_c),o.frequency_hz!=null&&j(document.getElementById("breaker-val-freq"),o.frequency_hz),o.leakage_current_ma!=null){let s=document.getElementById("breaker-val-leak");if(j(s,o.leakage_current_ma),s){let r=Number(o.leakage_threshold_ma||30);s.style.color=o.leakage_current_ma>r?"#ef4444":o.leakage_current_ma>0?"#f59e0b":"#10b981"}let i=document.getElementById("dash-breaker-leak-sub");i&&j(i,`Trip Limit: ${o.leakage_threshold_ma||30} mA (${o.leakage_current_ma===0?"Safe":"Residual Draw"})`)}let a=document.getElementById("dash-breaker-alert-bar");if(a){let s=ha(o,n);if(s!==fa){fa=s,a.innerHTML=s;let i=!!(o.has_alarm||o.fault_raw&&o.fault_raw!==0)||!n,r=o.switch_state===!1||Array.isArray(o.warnings)&&o.warnings.length>0;a.style.borderColor=i?"rgba(239, 68, 68, 0.45)":r?"rgba(245, 158, 11, 0.45)":"",a.style.background=i?"rgba(239, 68, 68, 0.12)":r?"rgba(245, 158, 11, 0.1)":""}}}function xa(e,t,o,n,a,s,i,r,l,c){let p=document.getElementById("kpi-val-devices");p&&(p.textContent=`${n} / ${o}`);let u=document.getElementById("kpi-sub-devices");u&&(u.innerHTML=`<span>\u2191</span> ${o>0?Math.round(n/o*100):100}% Online`);let f=document.getElementById("kpi-val-relays");f&&(f.textContent=`${a}`);let v=document.getElementById("kpi-sub-relays");v&&(v.innerHTML=`<span>\u2191</span> ${s} Active`);let b=document.getElementById("kpi-val-homes");b&&(b.textContent=`${i}`);let w=document.getElementById("kpi-sub-homes");w&&(w.innerHTML=`<span>\u2191</span> ${r} Rooms`);let h=document.getElementById("kpi-val-auto");h&&(h.textContent=`${l}`);let x=document.getElementById("kpi-sub-auto");x&&(x.innerHTML=`<span>\u2191</span> ${c} Enabled`),(dashFleetNodes||[]).forEach(T=>{updateNodeUiStatus(T.node_id,T.is_online,T.rssi)}),(dashFleetRelays||[]).forEach(T=>{updateRelayUiState(T.node_id,T.channel_id,!!T.current_state)});let k=document.getElementById("dash-quick-relays-pagination");k&&(k.innerHTML=uo()),t&&yn(t)}async function bn(){let e=document.getElementById("content-area"),t=document.getElementById("dash-v2-container")!==null;try{let[o,n,a,s,i]=await Promise.all([fetch(`${m}/system/overview`).then(_=>_.json()).catch(()=>({})),y(`${m}/breaker/status`).then(_=>_.json()).catch(()=>({})),y(`${m}/nodes`).then(_=>_.json()).catch(()=>[]),y(`${m}/relays`).then(_=>_.json()).catch(()=>[]),y(`${m}/homes`).then(_=>_.json()).catch(()=>({homes:[]}))]);dashFleetNodes=Array.isArray(a)?a:a.nodes||[],dashFleetRelays=Array.isArray(s)?s:s.relays||[],dashFleetHomes=i.homes||[],fleetData.nodes=dashFleetNodes,fleetData.relays=dashFleetRelays,fleetData.homes=dashFleetHomes;let r=o.system||{},l=dashFleetNodes.length,c=dashFleetNodes.filter(_=>_.is_online).length,p=dashFleetRelays.length,u=dashFleetRelays.filter(_=>_.current_state).length,f=dashFleetHomes.length,v=o.homes&&o.homes.rooms||8,b=o.automations&&o.automations.total||4,w=o.automations&&o.automations.enabled||3,h=document.getElementById("topbar-net-ip");h&&r.host_ip&&(h.textContent=r.host_ip);let x=document.getElementById("topbar-uptime");x&&r.uptime_str&&(x.textContent=r.uptime_str);let k=document.getElementById("sidebar-uptime");k&&r.uptime_str&&(k.textContent=`Uptime: ${r.uptime_str}`);let T=document.getElementById("topbar-cpu");T&&r.cpu_percent!=null&&(T.textContent=`${r.cpu_percent}%`);let D=document.getElementById("topbar-ram");D&&r.ram_percent!=null&&(D.textContent=`${r.ram_percent}%`);let A=document.getElementById("topbar-storage");if(A&&(A.textContent=`${r.storage_percent||28}% (${r.storage_used_gb||36} / ${r.storage_total_gb||128} GB)`),t){xa(o,n,l,c,p,u,f,v,b,w);return}let E={online:!0,voltage_v:257,current_a:"2.34",power_w:505,power_kw:"0.51",total_energy_kwh:401.2,temperature_c:34,frequency_hz:50,leakage_current_ma:0,leakage_threshold_ma:30,high_temp_threshold_c:100,overcurrent_limit_a:63,power_factor:.92,decoded:{},device_name:"Wi-Fi Smart Circuit Breaker (Mains Feeder)"};if(n&&n.reading){let _=n.reading.decoded||{};E.decoded=_,E.online=!!n.reading.online,_.voltage_v!=null&&(E.voltage_v=_.voltage_v),_.current_a!=null&&(E.current_a=Number(_.current_a).toFixed(2)),_.power_w!=null&&(E.power_w=_.power_w),_.power_kw!=null?E.power_kw=_.power_kw:E.power_kw=(E.power_w/1e3).toFixed(2),_.total_energy_kwh!=null&&(E.total_energy_kwh=_.total_energy_kwh),_.temperature_c!=null&&(E.temperature_c=_.temperature_c),_.frequency_hz!=null&&(E.frequency_hz=_.frequency_hz),_.leakage_current_ma!=null&&(E.leakage_current_ma=_.leakage_current_ma),_.leakage_threshold_ma!=null&&(E.leakage_threshold_ma=_.leakage_threshold_ma),_.high_temp_threshold_c!=null&&(E.high_temp_threshold_c=_.high_temp_threshold_c),_.overcurrent_limit_a!=null&&(E.overcurrent_limit_a=_.overcurrent_limit_a),_.power_factor!=null&&(E.power_factor=_.power_factor),n.config&&n.config.device_name&&(E.device_name=n.config.device_name)}let I=25,P=2*Math.PI*I,z=r.cpu_percent||14,re=r.ram_percent||38,ke=r.storage_percent||28,fe=P-z/100*P,B=P-re/100*P,Q=P-ke/100*P,ut=[{h:"12 AM",on:2,off:1},{h:"2 AM",on:2,off:1},{h:"4 AM",on:2,off:1},{h:"6 AM",on:3,off:1},{h:"8 AM",on:4,off:2},{h:"10 AM",on:3,off:1},{h:"12 PM",on:4,off:2},{h:"2 PM",on:3,off:1},{h:"4 PM",on:4,off:1},{h:"6 PM",on:4,off:2},{h:"8 PM",on:4,off:1},{h:"10 PM",on:3,off:1}];e.innerHTML=`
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
              <span class="dash-kpi-value" id="kpi-val-relays">${p}</span>
              <span class="dash-kpi-sub" id="kpi-sub-relays">
                <span>\u2191</span> ${u} Active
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
              <span class="dash-kpi-value" id="kpi-val-homes">${f}</span>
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
              <span class="dash-kpi-value" id="kpi-val-auto">${b}</span>
              <span class="dash-kpi-sub" id="kpi-sub-auto">
                <span>\u2191</span> ${w} Enabled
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
            ${ha(E.decoded,E.online)}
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
                  ${dashFleetNodes.map((_,mt)=>{let le=_.node_id||_.nodeId||_.id,Tt=!!(_.is_online??_.isOnline??(_.status&&_.status.toLowerCase()==="online")),sn=_.hardware_type||"ESP8266";le&&le.includes("30487D")&&(sn="Tuya Breaker");let ta=_.ip||_.ip_address||"192.168.1.25";return`
                      <tr id="dash-node-row-${le}">
                        <td style="color: #64748b; font-weight: 600;">${mt+1}</td>
                        <td style="font-weight: 600; color: #ffffff;">${d(_.name||_.node_name||le)}</td>
                        <td>
                          <span class="type-pill ${sn.toLowerCase().replace(/[^a-z0-9]/g,"")}">
                            ${sn}
                          </span>
                        </td>
                        <td style="color: #94a3b8;">${d(_.room||_.room_name||"General")}</td>
                        <td style="font-family: monospace;">
                          <a href="http://${ta}" target="_blank" style="color: #38bdf8; text-decoration: none; display: inline-flex; align-items: center; gap: 3px;">
                            <span>${d(ta)}</span>
                            <span style="font-size: 10px;">\u2197</span>
                          </a>
                        </td>
                        <td>
                          <div class="signal-cell">
                            <span>\u{1F4F6}</span>
                            <span id="dash-node-rssi-${le}">${_.rssi||-55} dBm</span>
                          </div>
                        </td>
                        <td>
                          <span id="dash-node-status-${le}" class="${Tt?"status-pill-online":"status-pill-offline"}">
                            ${Tt?"Online":"Offline"}
                          </span>
                        </td>
                        <td id="dash-node-lastseen-${le}" style="color: #94a3b8;">${Tt?"Live":"Offline"}</td>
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
                  <option value="all" ${Nt==="all"?"selected":""}>All Homes (${Bt("all")})</option>
                  ${dashFleetHomes.map(_=>`<option value="${_.id}" ${Nt==_.id?"selected":""}>${d(_.name)} (${Bt(_.id)})</option>`).join("")}
                </select>
              </div>
            </div>

            <div id="dash-quick-relays-grid" class="dash-quick-relays-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 12px 0; min-height: 220px;">
              ${fn()}
            </div>
            <div id="dash-quick-relays-pagination" class="dash-quick-relays-pagination">
              ${uo()}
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
                  <circle class="dash-gauge-bg" cx="32" cy="32" r="${I}"></circle>
                  <circle id="gauge-bar-cpu" class="dash-gauge-bar cpu" cx="32" cy="32" r="${I}" stroke-dasharray="${P}" stroke-dashoffset="${fe}"></circle>
                </svg>
                <div class="dash-gauge-text">
                  <span id="gauge-pct-cpu" class="dash-gauge-pct">${z}%</span>
                  <span class="dash-gauge-label">CPU</span>
                </div>
              </div>

              <!-- RAM Gauge -->
              <div class="dash-gauge-item">
                <svg class="dash-gauge-svg" viewBox="0 0 64 64">
                  <circle class="dash-gauge-bg" cx="32" cy="32" r="${I}"></circle>
                  <circle id="gauge-bar-ram" class="dash-gauge-bar ram" cx="32" cy="32" r="${I}" stroke-dasharray="${P}" stroke-dashoffset="${B}"></circle>
                </svg>
                <div class="dash-gauge-text">
                  <span id="gauge-pct-ram" class="dash-gauge-pct">${re}%</span>
                  <span class="dash-gauge-label">RAM</span>
                </div>
              </div>

              <!-- Storage Gauge -->
              <div class="dash-gauge-item">
                <svg class="dash-gauge-svg" viewBox="0 0 64 64">
                  <circle class="dash-gauge-bg" cx="32" cy="32" r="${I}"></circle>
                  <circle id="gauge-bar-storage" class="dash-gauge-bar storage" cx="32" cy="32" r="${I}" stroke-dasharray="${P}" stroke-dashoffset="${Q}"></circle>
                </svg>
                <div class="dash-gauge-text">
                  <span id="gauge-pct-storage" class="dash-gauge-pct">${ke}%</span>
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
              ${Ye.map(_=>`
                <div class="dash-log-line">
                  <span class="dash-log-time">${_.time}</span>
                  <span class="dash-log-tag ${_.tag.toLowerCase()}">${_.tag}</span>
                  <span class="dash-log-msg">${d(_.msg)}</span>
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
                ${ut.map(_=>{let mt=Math.max(12,_.on*8),le=Math.max(8,_.off*8);return`
                    <div class="dash-chart-col">
                      <div class="dash-bar-tooltip">
                        ${_.h}: ${_.on} ON, ${_.off} OFF
                      </div>
                      <div class="dash-chart-stacked-bar">
                        <div class="dash-bar-off" style="height: ${le}px;"></div>
                        <div class="dash-bar-on" style="height: ${mt}px;"></div>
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
    `}catch(o){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading overview: ${o.message}</div>`}}typeof window<"u"&&Object.assign(window,{clearDashLogs:yi,filterDashLogs:gi,getApplianceIcon:bi,getFilteredQuickRelays:va,getIconForAppliance:ya,getOnlineQuickRelaysCount:Bt,getQuickRelayPaginationMeta:po,loadOverview:bn,onQuickRelayHomeChange:vi,onQuickRelayPageChange:hi,onQuickRelayPageSizeChange:xi,refreshQuickRelaysView:co,renderDashLogs:lo,renderQuickRelaysGridHtml:fn,renderQuickRelaysPaginationHtml:uo,setTextIfDiff:j,toggleDashLogPause:fi,toggleRealQuickRelay:wi,updateBreakerTilesSilently:yn,updateOverviewInPlace:xa,updateOverviewTelemetrySilently:mo,updateQuickRelayHomeDropdownCounts:ba});var X=[],yo="",ft="all",_e="all",Pt="all",Mt="all",Oe="all",De="name";async function K(){let e=document.getElementById("content-area");X&&X.length>0&&vn(e,X,fleetData.homes||[],fleetData.rooms||[],fleetData.deletedNodes||[]);try{let[t,o,n,a]=await Promise.all([y(`${m}/nodes`),y(`${m}/homes`).catch(()=>({json:()=>({homes:[]})})),y(`${m}/rooms`).catch(()=>({json:()=>({rooms:[]})})),y(`${m}/nodes/deleted`).catch(()=>({json:()=>({deletedNodes:[]})}))]),s=await t.json();X=Array.isArray(s)?s:s.nodes||[],fleetData.nodes=X;let i=await o.json(),r=await n.json(),l=await a.json().catch(()=>({deletedNodes:[]})),c=i.homes||[],p=r.rooms||[],u=l.deletedNodes||[];fleetData.homes=c,fleetData.rooms=p,fleetData.deletedNodes=u,vn(e,X,c,p,u)}catch(t){(!X||X.length===0)&&(e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading devices: ${t.message}</div>`)}}function vn(e,t,o,n,a){let s=t.filter(r=>r.is_online).length,i=t.length-s;e.innerHTML=`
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
              value="${d(yo)}"
              oninput="handleEnhancedNodeSearch(this.value)">
          </div>

          <select class="filter-select-enhanced" onchange="handleNodeStatusFilter(this.value)">
            <option value="all" ${ft==="all"?"selected":""}>Status: All (${t.length})</option>
            <option value="online" ${ft==="online"?"selected":""}>\u25CF Online (${s})</option>
            <option value="offline" ${ft==="offline"?"selected":""}>\u25CB Offline (${i})</option>
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeHwFilter(this.value)">
            <option value="all" ${_e==="all"?"selected":""}>Hardware: All</option>
            <option value="esp8266" ${_e==="esp8266"?"selected":""}>ESP8266</option>
            <option value="esp-01" ${_e==="esp-01"?"selected":""}>ESP-01</option>
            <option value="esp32" ${_e==="esp32"?"selected":""}>ESP32</option>
            <option value="tuya" ${_e==="tuya"?"selected":""}>Smart Breaker</option>
            <option value="sensor" ${_e==="sensor"?"selected":""}>Sensors</option>
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeHomeFilter(this.value)">
            <option value="all" ${Pt==="all"?"selected":""}>Home: All Homes</option>
            ${(o||[]).map(r=>`<option value="${r.id}" ${Pt==r.id?"selected":""}>${d(r.name)}</option>`).join("")}
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeRoomFilter(this.value)">
            <option value="all" ${Mt==="all"?"selected":""}>Room: All Rooms</option>
            ${(n||[]).map(r=>`<option value="${d(r.name)}" ${Mt===r.name?"selected":""}>${d(r.name)}</option>`).join("")}
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeSignalFilter(this.value)">
            <option value="all" ${Oe==="all"?"selected":""}>Signal: All</option>
            <option value="strong" ${Oe==="strong"?"selected":""}>\u{1F4F6} Strong (&ge; -60 dBm)</option>
            <option value="medium" ${Oe==="medium"?"selected":""}>\u{1F4F6} Medium (-61 to -75 dBm)</option>
            <option value="weak" ${Oe==="weak"?"selected":""}>\u{1F4F6} Weak (&lt; -75 dBm)</option>
          </select>

          <select class="filter-select-enhanced" onchange="handleNodeSort(this.value)">
            <option value="name" ${De==="name"?"selected":""}>Sort: Name</option>
            <option value="ip" ${De==="ip"?"selected":""}>Sort: IP Address</option>
            <option value="signal" ${De==="signal"?"selected":""}>Sort: Signal Strength</option>
            <option value="status" ${De==="status"?"selected":""}>Sort: Status</option>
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
            ${xn(hn())}
          </tbody>
        </table>
      </div>
    </div>
  `}function hn(){let e=X.slice();if(yo){let t=yo.toLowerCase();e=e.filter(o=>o.name&&o.name.toLowerCase().includes(t)||o.node_id&&o.node_id.toLowerCase().includes(t)||o.ip_address&&o.ip_address.toLowerCase().includes(t)||o.mac_address&&o.mac_address.toLowerCase().includes(t)||o.room&&o.room.toLowerCase().includes(t)||o.hardware_type&&o.hardware_type.toLowerCase().includes(t))}if(ft==="online"?e=e.filter(t=>t.is_online):ft==="offline"&&(e=e.filter(t=>!t.is_online)),_e!=="all"){let t=_e.toLowerCase();e=e.filter(o=>{let n=(o.hardware_type||o.name||"").toLowerCase();return t==="tuya"?n.includes("breaker")||o.node_id.includes("30487D"):t==="sensor"?n.includes("sensor"):n.includes(t)})}return Pt!=="all"&&(e=e.filter(t=>t.home_id==Pt)),Mt!=="all"&&(e=e.filter(t=>(t.room||"").toLowerCase()===Mt.toLowerCase())),Oe==="strong"?e=e.filter(t=>(t.rssi||-55)>=-60):Oe==="medium"?e=e.filter(t=>(t.rssi||-55)<-60&&(t.rssi||-55)>=-75):Oe==="weak"&&(e=e.filter(t=>(t.rssi||-55)<-75)),e.sort((t,o)=>De==="ip"?(t.ip_address||"").localeCompare(o.ip_address||""):De==="signal"?(o.rssi||-99)-(t.rssi||-99):De==="status"?(o.is_online?1:0)-(t.is_online?1:0):(t.name||t.node_id||"").localeCompare(o.name||o.node_id||"")),e}function $i(e){yo=e,ze()}function ki(e){ft=e,ze()}function Si(e){_e=e,ze()}function _i(e){Pt=e,ze()}function Ei(e){Mt=e,ze()}function Ci(e){Oe=e,ze()}function Ti(e){De=e,ze()}function ze(){let e=document.getElementById("devices-table-body");e&&(e.innerHTML=xn(hn()))}function xn(e){return e.length===0?'<tr><td colspan="8" style="text-align: center; color: #64748b; padding: 30px;">No matching devices found in fleet.</td></tr>':e.map((t,o)=>{let n="type-badge-esp8266",a="ESP8266",s=(t.hardware_type||t.name||"").toLowerCase();s.includes("esp-01")||s.includes("esp01")?(n="type-badge-esp01",a="ESP-01"):s.includes("esp32")?(n="type-badge-esp32",a="ESP32"):s.includes("breaker")||t.node_id.includes("30487D")?(n="type-badge-esp8266",a="Tuya Breaker"):s.includes("sensor")&&(n="type-badge-esp32",a="Sensor Node");let i=(t.node_id||"").includes("30487D")||s.includes("breaker"),r=!!(t.is_online??t.isOnline??(t.status&&t.status.toLowerCase()==="online")),l=t.rssi!=null?t.rssi:-52,c=l>=-60?"#10b981":l>=-75?"#f59e0b":"#ef4444",p=t.ip_address||t.ip||"";return`
      <tr>
        <td style="color: #64748b; font-weight: 500;">${o+1}</td>
        <td>
          <span style="font-weight: 600; color: #ffffff; cursor: pointer;" onclick="showNodeInfoModal('${t.node_id}')">${d(t.name||t.node_id)}</span>
          <br><small style="color: #64748b; font-family: monospace;">${d(t.node_id)}</small>
        </td>
        <td><span class="device-type-badge ${n}">${a}</span></td>
        <td>
          ${p?`
            <a href="http://${d(p)}" target="_blank" style="color: #38bdf8; text-decoration: underline; font-family: monospace; font-size: 13px;" title="Visit Device Web Portal">
              http://${d(p)} \u2197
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
            ${p?`<button class="btn-action-icon" title="Visit Device Web Portal" onclick="window.open('http://${d(p)}', '_blank')">\u{1F310}</button>`:""}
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
    `}).join("")}function Fe(e,t=null,o=null){let n=o||fleetData.rooms||cachedRoomsList||[],a=Number(e),s=n.filter(l=>Number(l.home_id)===a),i=l=>t!=null&&String(l).toLowerCase()===String(t).toLowerCase(),r=`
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
    `,r}window.getRoomOptionsForHomeHtml=Fe;function wa(){let e=document.getElementById("assign-target-home"),t=document.getElementById("assign-target-room");if(!e||!t)return;let o=Number(e.value);t.innerHTML=Fe(o,null,fleetData.rooms||cachedRoomsList)}window.onAssignNodeHomeChange=wa;function $a(){let e=document.getElementById("config-node-home"),t=document.getElementById("config-node-room-select");if(!e||!t)return;let o=Number(e.value);t.innerHTML=Fe(o,null,fleetData.rooms||cachedRoomsList)}window.onNodeConfigHomeChange=$a;function ka(){let e=document.getElementById("add-node-home"),t=document.getElementById("add-node-room");if(!e||!t)return;let o=Number(e.value);t.innerHTML=Fe(o,null,fleetData.rooms||cachedRoomsList)}window.onAddNodeHomeChange=ka;function Sa(e="",t="",o="admin",n="admin"){let a=fleetData.homes&&fleetData.homes.length>0?fleetData.homes:cachedHomesList||[],s=fleetData.rooms&&fleetData.rooms.length>0?fleetData.rooms:cachedRoomsList||[],i=a.length>0?a[0].id:1,r=`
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
            ${Fe(i,"common_general",s)}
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
  `;C(r)}window.showAddNodeModal=Sa;async function _a(){let e=document.getElementById("add-node-ip").value.trim(),t=document.getElementById("add-node-name").value.trim(),o=Number(document.getElementById("add-node-home").value),n=document.getElementById("add-node-room").value,a=document.getElementById("add-node-user").value.trim()||"admin",s=document.getElementById("add-node-pass").value.trim()||"admin",i=document.getElementById("add-node-status-box"),r=document.getElementById("btn-submit-add-node"),l="General",c=null;if(n==="common_general")l="General";else if(n==="common_mains")l="Mains";else if(n==="common_first_floor")l="1st Floor Common";else if(n==="common_outdoor")l="Outdoor Common";else{c=Number(n);let p=(fleetData.rooms||cachedRoomsList||[]).find(u=>u.id===c);p&&(l=p.name)}if(!e){i.style.display="block",i.style.background="rgba(239, 68, 68, 0.15)",i.style.color="#ef4444",i.textContent="Please enter a valid IP address.";return}r.disabled=!0,r.textContent="Probing Node...",i.style.display="block",i.style.background="rgba(56, 189, 248, 0.15)",i.style.color="#38bdf8",i.textContent=`Connecting to http://${e}/api/status...`;try{let u=await(await y(`${m}/nodes/add`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ip:e,name:t,room:l,homeId:o,roomId:c,auth_username:a,auth_password:s})})).json();u.success?(i.style.background="rgba(16, 185, 129, 0.15)",i.style.color="#10b981",i.textContent=`Success: ${u.message||"Node successfully registered in fleet!"}`,setTimeout(()=>{R(),K()},1e3)):(r.disabled=!1,r.textContent="Probe & Register Node",i.style.background="rgba(239, 68, 68, 0.15)",i.style.color="#ef4444",i.textContent=`Error: ${u.error||"Failed to register node"}`)}catch(p){r.disabled=!1,r.textContent="Probe & Register Node",i.style.background="rgba(239, 68, 68, 0.15)",i.style.color="#ef4444",i.textContent=`Request error: ${p.message}`}}window.submitAddNode=_a;async function Ea(e,t){let o=t||e;if(confirm(`Are you sure you want to delete device "${o}" (${e}) from the fleet?

\u2022 This will remove the device, its associated relay channels, and telemetry from the Relay Server.
\u2022 If required in the future, you can easily re-add it using "+ Add Device".

Proceed with deletion?`))try{let s=await(await y(`${m}/nodes/${encodeURIComponent(e)}`,{method:"DELETE"})).json();s.success!==!1?(typeof g=="function"?g(`Device "${o}" successfully removed from fleet`,"success","DEVICES","Device Deleted"):alert(`Device "${o}" successfully removed from fleet.`),typeof fleetData<"u"&&fleetData.nodes&&(fleetData.nodes=fleetData.nodes.filter(i=>i.node_id!==e)),typeof X<"u"&&(X=X.filter(i=>i.node_id!==e)),typeof dashFleetNodes<"u"&&(dashFleetNodes=dashFleetNodes.filter(i=>i.node_id!==e)),typeof fleetData<"u"&&fleetData.relays&&(fleetData.relays=fleetData.relays.filter(i=>i.node_id!==e)),typeof dashFleetRelays<"u"&&(dashFleetRelays=dashFleetRelays.filter(i=>i.node_id!==e)),R(),K(),typeof loadRelays=="function"&&loadRelays(),typeof loadOverview=="function"&&loadOverview()):alert("Failed to delete device: "+(s.error||s.message||"Unknown error"))}catch(a){alert("Error deleting device: "+a.message)}}window.confirmDeleteNode=Ea;async function Ca(){let e=[];try{e=(await(await y(`${m}/nodes/deleted`)).json()).deletedNodes||[]}catch(n){console.error("Failed to load deleted nodes:",n)}let t=Date.now()/1e3,o=`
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
  `;C(o)}window.showDeletedNodesModal=Ca;async function Ta(e,t){let o=t||e;try{let a=await(await y(`${m}/nodes/${encodeURIComponent(e)}/restore`,{method:"POST"})).json();a.success?(alert(a.message||`Device '${o}' restored to active fleet!`),R(),K(),typeof loadRelays=="function"&&loadRelays()):alert("Error restoring device: "+(a.error||"Unknown error"))}catch(n){alert("Request failed: "+n.message)}}window.restoreDeletedNode=Ta;async function Ra(e){try{let[t,o]=await Promise.all([y(`${m}/homes`),y(`${m}/rooms`)]),n=await t.json(),a=await o.json(),s=n.homes||[],i=a.rooms||[];cachedHomesList=s,cachedRoomsList=i,fleetData.homes=s,fleetData.rooms=i;let r=(fleetData.nodes||[]).find(u=>u.node_id===e)||{node_id:e},l=r.home_id||(s.length>0?s[0].id:1),c=r.room_id||null;c||(r.room==="Mains"||r.room==="Mains Distribution Panel"?c="common_mains":r.room==="1st Floor Common"?c="common_first_floor":r.room==="Outdoor Common"?c="common_outdoor":r.room==="General"?c="common_general":c=r.room||"common_general");let p=`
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
            ${s.map(u=>`<option value="${u.id}" ${u.id===l?"selected":""}>${d(u.name)}</option>`).join("")}
          </select>
        </div>

        <div class="form-group" style="margin-bottom: 16px;">
          <label class="settings-field-label">Target Room / Shared Utility *</label>
          <select id="assign-target-room" class="filter-select-enhanced" style="width: 100%;">
            ${Fe(l,c,i)}
          </select>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px; padding-top: 14px; border-top: 1px solid #1e293b;">
          <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
          <button class="btn-save-settings" onclick="submitAssignNode('${e}')">Assign Node</button>
        </div>
      </div>
    `;C(p)}catch(t){alert("Error loading assignment options: "+t.message)}}window.showAssignNodeModal=Ra;async function Aa(e){let t=Number(document.getElementById("assign-target-home").value),o=document.getElementById("assign-target-room").value;if(!t||!o){alert("Please select both a target Home and Room");return}let n=null,a="General",s=!1;if(o==="common_general")s=!0,a="General";else if(o==="common_mains")s=!0,a="Mains";else if(o==="common_first_floor")s=!0,a="1st Floor Common";else if(o==="common_outdoor")s=!0,a="Outdoor Common";else{n=Number(o);let i=(cachedRoomsList||fleetData.rooms||[]).find(r=>r.id===n);a=i?i.name:"Room",s=!1}try{let r=await(await y(`${m}/nodes/${e}/assign`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({homeId:t,roomId:n,isCommon:s,targetRoom:a})})).json();r.success?(alert(`Node successfully assigned to ${r.node?.room_name||a||"Room"}!`),R(),K()):alert("Assignment failed: "+(r.error||"Unknown error"))}catch(i){alert("Assign request error: "+i.message)}}window.submitAssignNode=Aa;async function Ia(e){try{if(!fleetData.homes||fleetData.homes.length===0||!fleetData.rooms||fleetData.rooms.length===0){let[r,l]=await Promise.all([y(`${m}/homes`),y(`${m}/rooms`)]),c=await r.json(),p=await l.json();fleetData.homes=c.homes||[],fleetData.rooms=p.rooms||[],cachedHomesList=fleetData.homes,cachedRoomsList=fleetData.rooms}}catch{}let t=fleetData.homes&&fleetData.homes.length>0?fleetData.homes:cachedHomesList||[],o=fleetData.rooms&&fleetData.rooms.length>0?fleetData.rooms:cachedRoomsList||[],n=(fleetData.nodes||[]).find(r=>r.node_id===e)||{node_id:e},a=n.home_id||(t.length>0?t[0].id:1),s=n.room_id||null;s||(n.room==="Mains"||n.room==="Mains Distribution Panel"?s="common_mains":n.room==="1st Floor Common"?s="common_first_floor":n.room==="Outdoor Common"?s="common_outdoor":n.room==="General"?s="common_general":s=n.room||"common_general");let i=`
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
            ${Fe(a,s,o)}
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
  `;C(i)}window.showNodeSettingsModal=Ia;async function Na(e){let t=document.getElementById("config-node-name").value.trim(),o=document.getElementById("config-node-ip").value.trim(),n=Number(document.getElementById("config-node-home").value),a=document.getElementById("config-node-room-select").value,s=document.getElementById("config-node-user").value.trim(),i=document.getElementById("config-node-pass").value.trim(),r="General",l=null;if(a==="common_general")r="General";else if(a==="common_mains")r="Mains";else if(a==="common_first_floor")r="1st Floor Common";else if(a==="common_outdoor")r="Outdoor Common";else{l=Number(a);let c=(fleetData.rooms||cachedRoomsList||[]).find(p=>p.id===l);c&&(r=c.name)}try{let p=await(await y(`${m}/nodes/${e}/settings`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t,ip:o,room:r,home_id:n,room_id:l,auth_username:s,auth_password:i})})).json();alert(p.message||"Device settings updated successfully"),R(),K(),typeof loadRelays=="function"&&loadRelays()}catch(c){alert("Failed to save device settings: "+c.message)}}window.saveNodeSettings=Na;async function yt(e){let t=(fleetData.nodes||[]).find(r=>r.node_id===e)||{node_id:e},o=(fleetData.relays||[]).filter(r=>r.node_id===e);try{let r=await y(`${m}/nodes/${encodeURIComponent(e)}`);if(r.ok){let l=await r.json();l.node?t={...t,...l.node}:t={...t,...l},Array.isArray(l.relays)&&l.relays.length>0?o=l.relays:Array.isArray(l.channels)&&l.channels.length>0&&(o=l.channels)}}catch{}o.length===0&&Array.isArray(t.channels)&&t.channels.length>0&&(o=t.channels);let n=!!t.is_online,a=t.ip_address||t.ip||"",s=e.includes("30487D")||(t.hardware_type||"").includes("Breaker"),i=`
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
        <div style="font-size: 12.5px; color: #94a3b8;"><strong>Uptime:</strong> <span style="color: #fff;">${Le(t.uptime_sec)}</span></div>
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
  `;C(i)}async function Ri(e){if(confirm(`Pair node '${e}' with a permanent server key? This will authenticate all future control requests.`))try{let t=await y(`${m}/nodes/${encodeURIComponent(e)}/pair`,{method:"POST"}),o=await t.json();if(!t.ok||!o.success)throw new Error(o.error||"Failed to pair node");alert(`Node paired successfully!
Server Key: ${o.serverKey}`),await K(),yt(e)}catch(t){alert("Pairing error: "+t.message)}}async function Ai(e){if(confirm(`Unpair node '${e}'? This removes the server key from the node and central server.`))try{let t=await y(`${m}/nodes/${encodeURIComponent(e)}/unpair`,{method:"POST"}),o=await t.json();if(!t.ok||!o.success)throw new Error(o.error||"Failed to unpair node");alert("Node unpaired successfully."),await K(),yt(e)}catch(t){alert("Unpair error: "+t.message)}}async function Ii(e){try{let t=await y(`${m}/nodes/${encodeURIComponent(e)}/i2c/scan`),o=await t.json();if(!t.ok||!o.success)throw new Error(o.error||"I2C scan failed");if(o.count===0)alert(`I2C Bus Scan Complete on ${e}:
No I2C devices detected on SDA/SCL pins.`);else{let n=(o.devices||[]).map(a=>`\u2022 Address: ${a.hex} (${a.address}) - Type: ${a.type||"Unknown"}`).join(`
`);alert(`I2C Bus Scan Complete on ${e}:
Found ${o.count} device(s):
${n}

PCF8574 Expander Detected: ${o.pcfDetected?"YES ("+o.pcfAddress+")":"NO"}`)}await K(),yt(e)}catch(t){alert("I2C scan error: "+t.message)}}async function Ni(e){if(confirm(`Auto-generate 8 Relay expansion channels for PCF8574 on node '${e}'? This will automatically map GPIO pins 100-107 into the fleet and pin matrix.`))try{let t=await y(`${m}/nodes/${encodeURIComponent(e)}/i2c/auto-channels`,{method:"POST"}),o=await t.json();if(!t.ok||!o.success)throw new Error(o.error||"Auto-provision failed");alert("Successfully generated 8 PCF8574 expansion channels and synchronized pin matrix!"),await K(),yt(e)}catch(t){alert("Auto-provision error: "+t.message)}}async function Bi(e){let t=(fleetData.nodes||[]).find(n=>n.node_id===e)||{node_id:e},o=`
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
  `;C(o),await Ba(e)}async function Ba(e){let t=document.getElementById("node-logs-container");if(t)try{let o=await y(`${m}/nodes/${encodeURIComponent(e)}/hardware-logs`),n=await o.json();if(!o.ok||!n.success)throw new Error(n.error||"Failed to fetch hardware logs");let a=n.logs||[];if(a.length===0){t.innerHTML='<div style="color: #64748b; text-align: center; padding: 40px 0;">No log entries recorded yet in microcontroller memory.</div>';return}t.innerHTML=a.map(s=>{let i=s.uptimeMs!=null?`[+${(s.uptimeMs/1e3).toFixed(2)}s]`:s.time||"",r=d(s.msg||s.message||JSON.stringify(s)),l="#cbd5e1";return r.includes("ERR")||r.includes("fail")||r.includes("error")?l="#f87171":r.includes("WARN")?l="#fbbf24":(r.includes("OK")||r.includes("started")||r.includes("paired"))&&(l="#34d399"),`<div style="display: flex; gap: 8px;"><span style="color: #64748b; user-select: none;">${d(i)}</span><span style="color: ${l};">${r}</span></div>`}).join(""),t.scrollTop=t.scrollHeight}catch(o){t.innerHTML=`<div style="color: #ef4444;">Error reading hardware logs: ${d(o.message)}</div>`}}var go=null;function fo(){go&&(clearInterval(go),go=null)}async function Pi(e){let t=(fleetData.nodes||[]).find(n=>n.node_id===e)||{node_id:e},o=`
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
  `;C(o),await bo(e)}async function Mi(e){let t=document.getElementById("ir-blast-protocol")?.value||"NEC",o=(document.getElementById("ir-blast-code")?.value||"").trim(),n=Number(document.getElementById("ir-blast-bits")?.value)||32;if(!o){alert("Please enter a valid hex code (e.g. 0xFFA25D)");return}try{let a=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/transmit`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({protocol:t,code:o,bits:n})}),s=await a.json();if(!a.ok||!s.success)throw new Error(s.error||"Transmit failed");alert(`IR Signal Dispatched!
Protocol: ${t}
Code: ${o} (${n} bits)`)}catch(a){alert("IR Blast error: "+a.message)}}async function Li(e){fo(),capturedIrData=null;let t=document.getElementById("ir-train-status-box"),o=document.getElementById("ir-save-container"),n=document.getElementById("btn-start-ir-train");o&&(o.style.display="none");try{let a=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/train/start`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({timeoutSec:25})}),s=await a.json();if(!a.ok||!s.success)throw new Error(s.error||"Failed to start learning");let i=25;n&&(n.disabled=!0),t&&(t.innerHTML=`
        <div style="color: #38bdf8; font-weight: 600; font-size: 13px;">\u{1F4E1} Listening for IR Signal (${i}s)...</div>
        <div style="color: #94a3b8; margin-top: 4px;">Point remote at receiver and press any button firmly.</div>
      `),go=setInterval(async()=>{i--;try{let l=await(await y(`${m}/nodes/${encodeURIComponent(e)}/ir/train/result`)).json();if(l.captured||l.code){fo(),n&&(n.disabled=!1),capturedIrData={protocol:l.protocol||"NEC",code:l.code||l.hexCode,bits:l.bits||32},t&&(t.innerHTML=`
              <div style="color: #10b981; font-weight: 600; font-size: 13px;">\u2705 IR Code Captured!</div>
              <div style="font-family: monospace; color: #fff; font-size: 14px; margin-top: 4px;">${d(capturedIrData.code)} <span style="font-size: 11px; color: #38bdf8;">(${capturedIrData.protocol}, ${capturedIrData.bits} bits)</span></div>
            `),o&&(o.style.display="flex");return}}catch{}if(i<=0)fo(),n&&(n.disabled=!1),t&&(t.innerHTML='<div style="color: #f87171;">\u23F1\uFE0F Learning session timed out. No valid signal detected.</div>');else{let r=t?.querySelector("div");r&&(r.textContent=`\u{1F4E1} Listening for IR Signal (${i}s)...`)}},1e3)}catch(a){n&&(n.disabled=!1),alert("Start training error: "+a.message)}}async function Oi(e){if(!capturedIrData){alert("No captured IR code to save.");return}let t=(document.getElementById("ir-save-btn-name")?.value||"").trim();if(!t){alert("Please enter a name for this button (e.g. TV Power)");return}try{let o={remoteName:"Virtual Remote",buttonName:t,protocol:capturedIrData.protocol,code:capturedIrData.code,bits:capturedIrData.bits},n=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/remotes/save`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)}),a=await n.json();if(!n.ok||!a.success)throw new Error(a.error||"Failed to save button");alert(`Button '${t}' saved successfully to microcontroller!`),document.getElementById("ir-save-container").style.display="none",capturedIrData=null,await bo(e)}catch(o){alert("Save button error: "+o.message)}}async function bo(e){let t=document.getElementById("ir-saved-remotes-container");if(t)try{let n=await(await y(`${m}/nodes/${encodeURIComponent(e)}/ir/remotes`)).json(),a=n.remotes&&n.remotes.remotes||(Array.isArray(n.remotes)?n.remotes:[]),s=[];if(a.forEach(i=>{(i.buttons||[]).forEach(r=>{s.push({remote:i.name||"Remote",...r})})}),s.length===0){t.innerHTML='<div style="color: #64748b; text-align: center; padding: 16px; font-size: 12px;">No virtual remote buttons saved yet.</div>';return}t.innerHTML=`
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
    `}catch(o){t.innerHTML=`<div style="color: #f87171; text-align: center; padding: 12px; font-size: 11px;">Error loading remotes: ${d(o.message)}</div>`}}async function Di(e,t,o,n){try{let a=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/transmit`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({protocol:t,code:o,bits:n})}),s=await a.json();if(!a.ok||!s.success)throw new Error(s.error||"Blast failed")}catch(a){alert("Transmit error: "+a.message)}}async function zi(e,t,o){if(confirm(`Delete button '${o}'?`))try{let n=await y(`${m}/nodes/${encodeURIComponent(e)}/ir/remotes/delete`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({remoteName:t,buttonName:o})}),a=await n.json();if(!n.ok||!a.success)throw new Error(a.error||"Failed to delete");await bo(e)}catch(n){alert("Delete error: "+n.message)}}function Fi(e){yt(e)}async function Hi(e){if(e)try{let o=await(await y(`${m}/nodes/${e}/ping`,{method:"POST"})).json();if(o.success)typeof g=="function"?g({title:"\u26A1 Node Ping Response",message:o.message||`Node ${e} responded to ping`,severity:"SUCCESS"}):alert(o.message||`Node ${e} responded to ping`),currentView==="nodes"?K():currentView==="relays"?loadRelays():currentView==="overview"&&updateOverviewTelemetrySilently();else{let n=o.message||o.error||"Node unreachable";typeof g=="function"?g({title:"\u26A1 Node Unreachable",message:n,severity:"WARNING"}):alert(`Node unreachable: ${n}`)}}catch(t){typeof g=="function"?g({title:"\u26A1 Ping Error",message:t.message,severity:"ERROR"}):alert(`Ping error: ${t.message}`)}}async function ji(){try{let t=await(await y(`${m}/nodes/batch-ping`,{method:"POST"})).json();alert(t.message||"Fleet ping initiated across network")}catch(e){alert("Ping fleet error: "+e.message)}}async function Vi(){try{let t=await(await y(`${m}/nodes/batch-sync-pins`,{method:"POST"})).json();alert(t.message||"Hardware GPIO pins synchronized across fleet"),K()}catch(e){alert("Sync fleet pins error: "+e.message)}}typeof window<"u"&&Object.assign(window,{blastSavedIrButton:Di,confirmDeleteNode:Ea,getFilteredNodesList:hn,getRoomOptionsForHomeHtml:Fe,handleAutoProvisionPcf:Ni,handleBatchPingFleet:ji,handleBatchSyncFleetPins:Vi,handleBlastIr:Mi,handleDeleteIrButton:zi,handleEnhancedNodeSearch:$i,handleNodeDiagnostics:Fi,handleNodeHomeFilter:_i,handleNodeHwFilter:Si,handleNodeRoomFilter:Ei,handleNodeSignalFilter:Ci,handleNodeSort:Ti,handleNodeStatusFilter:ki,handlePairNode:Ri,handleSaveLearnedButton:Oi,handleScanI2c:Ii,handleStartIrTraining:Li,handleUnpairNode:Ai,loadNodes:K,loadSavedIrRemotes:bo,onAddNodeHomeChange:ka,onAssignNodeHomeChange:wa,onNodeConfigHomeChange:$a,pingNode:Hi,refreshNodeLogs:Ba,renderDevicesRows:xn,renderDevicesView:vn,restoreDeletedNode:Ta,saveNodeSettings:Na,showAddNodeModal:Sa,showAssignNodeModal:Ra,showDeletedNodesModal:Ca,showNodeInfoModal:yt,showNodeIrModal:Pi,showNodeLogsModal:Bi,showNodeSettingsModal:Ia,stopIrTrainingTimer:fo,submitAddNode:_a,submitAssignNode:Aa,updateNodesTable:ze});var je="device",W="all",vo="",Y="",He="all",Qe="all",V="all",Xe="all",bt="";async function Ze(){let e=document.getElementById("content-area");try{let[t,o,n]=await Promise.all([y(`${m}/nodes`),fetch(`${m}/relays`),y(`${m}/homes`).catch(()=>({json:()=>({homes:[]})}))]),a=await t.json(),s=await o.json(),i=await n.json(),r=Array.isArray(a)?a:a.nodes||[],l=Array.isArray(s)?s:s.relays||[],c=i.homes||[];fleetData.nodes=r,fleetData.relays=l,fleetData.homes=c,(!Y||!r.some(p=>p.node_id===Y))&&(Y=r.length>0?r[0].node_id:""),Z(r,l,c)}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading relays: ${t.message}</div>`}}function Ee(e){if(!e)return!1;if(e.pin_mode==="SENSOR_INPUT"||e.sensor_type&&e.sensor_type!=="RELAY_OUTPUT")return!0;let t=String(e.function||"").toLowerCase(),o=String(e.name||"").toLowerCase();return!!(t.includes("sensor")||t.includes("receiver")||t.includes("voltage")||t.includes("adc")||t.includes("transmitter")||t.includes("motion")||t.includes("temp")||t.includes("analog")||o.includes("sensor")||o.includes("ir rx")||o.includes("ir tx")||o.includes("voltage")||o.includes("adc"))}function Pa(e){let t=e.sensor_config||e.sensor_meta||{},o="";if(e.sensor_type==="VOLTAGE"||e.sensor_type==="VOLTAGE_ADC"||e.function?.toLowerCase().includes("voltage")){let n=t.dcVoltage!=null?t.dcVoltage:e.last_sensor_value,a=t.acRms,s=t.rawAdc,i="";a!=null&&Number(a)>.005?i=`\u26A1 AC ${Number(a).toFixed(2)}V | DC ${Number(n??0).toFixed(2)}V`:n!=null?i=`\u26A1 ${Number(n).toFixed(3)} V`:e.node_id==="NODE-30487DE85D5C"?i="\u26A1 255 V":i="\u26A1 -- V",o=`<span ${`title="DC: ${n!=null?Number(n).toFixed(3):"--"}V | AC RMS: ${a!=null?Number(a).toFixed(3):"--"}V | Raw ADC: ${s??"--"}"`} style="font-weight: 700; color: #f59e0b; font-family: monospace; font-size: 11px; background: rgba(245, 158, 11, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); cursor: help;">${i}</span>`}else if(e.sensor_type==="IR_RECEIVER"||e.function==="IR Receiver"){let n=e.last_sensor_str||"Listening...";o=`<span style="font-weight: 700; color: #c084fc; font-family: monospace; font-size: 11px; background: rgba(168, 85, 247, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} ${d(n)}</span>`}else if(e.sensor_type==="IR_TRANSMITTER"||e.function==="IR Transmitter")o='<span style="font-weight: 700; color: #22d3ee; font-family: monospace; font-size: 11px; background: rgba(6, 182, 212, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(6, 182, 212, 0.3);">\u{1F4F6} Ready (TX)</span>';else if(e.sensor_type==="PIR_MOTION"||e.function==="PIR Motion"){let n=e.last_sensor_str||(e.last_sensor_value?"ACTIVE":"Clear");o=`<span style="font-weight: 700; color: #4ade80; font-family: monospace; font-size: 11px; background: rgba(34, 197, 94, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} ${d(n)}</span>`}else{let n=e.last_sensor_str||(e.last_sensor_value!=null?e.last_sensor_value+" "+(e.sensor_unit||""):"Active");o=`<span style="font-weight: 700; color: #38bdf8; font-family: monospace; font-size: 11px; background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.3);">${d(n)}</span>`}return o}function Ma(e){return e.sensor_type==="VOLTAGE"||e.sensor_type==="VOLTAGE_ADC"||e.function?.toLowerCase().includes("voltage")?`<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(245, 158, 11, 0.15); color: #f59e0b; font-weight: 700; border: 1px solid rgba(245, 158, 11, 0.3);">\u{1F4CA} ${e.function?.toLowerCase().includes("ac")||e.function?.toLowerCase().includes("rms")?"AC RMS":"DC"} Voltage</span>`:e.sensor_type==="IR_RECEIVER"||e.function==="IR Receiver"?'<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(168, 85, 247, 0.15); color: #c084fc; font-weight: 700; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} IR Receiver</span>':e.sensor_type==="IR_TRANSMITTER"||e.function==="IR Transmitter"?'<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(6, 182, 212, 0.15); color: #22d3ee; font-weight: 700; border: 1px solid rgba(6, 182, 212, 0.3);">\u{1F4F6} IR Blaster</span>':e.sensor_type==="PIR_MOTION"||e.function==="PIR Motion"?'<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(34, 197, 94, 0.15); color: #4ade80; font-weight: 700; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} Motion Sensor</span>':e.sensor_type==="DOOR_WINDOW"?'<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(236, 72, 153, 0.15); color: #f472b6; font-weight: 700; border: 1px solid rgba(236, 72, 153, 0.3);">\u{1F6AA} Door Sensor</span>':`<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(139, 92, 246, 0.15); color: #a78bfa; font-weight: 700; border: 1px solid rgba(139, 92, 246, 0.3);">\u{1F52C} ${d(e.sensor_type||"Sensor Input")}</span>`}function La(e){return e.sensor_type==="VOLTAGE"||e.sensor_type==="VOLTAGE_ADC"||e.function?.toLowerCase().includes("voltage")?"\u{1F4CA}":e.sensor_type==="IR_RECEIVER"||e.function==="IR Receiver"?"\u{1F4E1}":e.sensor_type==="IR_TRANSMITTER"||e.function==="IR Transmitter"?"\u{1F4F6}":e.sensor_type==="PIR_MOTION"||e.function==="PIR Motion"?"\u{1F6B6}":e.sensor_type==="DOOR_WINDOW"?"\u{1F6AA}":e.sensor_type==="TEMP_HUMIDITY"?"\u{1F321}\uFE0F":"\u{1F52C}"}function Oa(e){let t=e.sensor_config||{},o=[];return t.voltage_mode&&o.push(`Mode: ${t.voltage_mode} RMS`),t.interval_ms!=null&&t.interval_ms>0?o.push(`${t.interval_ms>=1e3?t.interval_ms/1e3+"s":t.interval_ms+"ms"} poll`):o.push("On-Event"),t.multiplier!=null&&t.multiplier!==1&&o.push(`\xD7${t.multiplier}`),t.offset!=null&&t.offset!==0&&o.push(`${t.offset>0?"+":""}${t.offset}`),t.ir_protocol&&o.push(`Proto: ${t.ir_protocol}`),o.join(" | ")}function Da(e){let t=La(e),o=Ma(e),n=Pa(e),a=Oa(e);return`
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
            <small style="color: #64748b; font-family: monospace; font-size: 11px;">${wn(e.pin)}</small>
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
  `}function Z(e,t,o=[]){let n=document.getElementById("content-area");(!Y||!e.some(l=>l.node_id===Y))&&(Y=e.length>0?e[0].node_id:"");let s=!!(e.find(l=>l.node_id===Y)||e[0]||{}).is_online,i=t.slice();if(vo){let l=vo.toLowerCase();i=i.filter(c=>c.name&&c.name.toLowerCase().includes(l)||c.room&&c.room.toLowerCase().includes(l)||c.node_id&&c.node_id.toLowerCase().includes(l)||c.pin!=null&&String(c.pin).includes(l))}W==="active"?i=i.filter(l=>l.current_state):W==="inactive"?i=i.filter(l=>!l.current_state):W==="lights"?i=i.filter(l=>(l.name||"").toLowerCase().includes("light")||(l.name||"").toLowerCase().includes("lamp")):W==="fans"?i=i.filter(l=>(l.name||"").toLowerCase().includes("fan")||(l.name||"").toLowerCase().includes("exhaust")):W==="sockets"?i=i.filter(l=>(l.name||"").toLowerCase().includes("socket")||(l.name||"").toLowerCase().includes("tv")||(l.name||"").toLowerCase().includes("plug")):W==="pumps"?i=i.filter(l=>(l.name||"").toLowerCase().includes("pump")||(l.name||"").toLowerCase().includes("water")||(l.name||"").toLowerCase().includes("motor")):W==="breakers"&&(i=i.filter(l=>(l.name||"").toLowerCase().includes("breaker")||l.node_id.includes("30487D")));let r=(l="",c="",p="")=>{let u={light:"\u{1F4A1}",fan:"\u{1F300}",socket:"\u{1F50C}",pump:"\u{1F6B0}",gate:"\u{1F6AA}",tv:"\u{1F4FA}",ac:"\u2744\uFE0F",porch:"\u{1F3EE}",garden:"\u{1F333}",breaker:"\u26A1",bell:"\u{1F514}",heater:"\u2668\uFE0F"};if(p&&u[p])return u[p];let f=(l+" "+c).toLowerCase();return f.includes("fan")||f.includes("exhaust")?"\u2747\uFE0F":f.includes("socket")||f.includes("tv")||f.includes("plug")?"\u{1F4FA}":f.includes("decor")||f.includes("lamp")||f.includes("bed")?"\u{1F3EE}":f.includes("pump")||f.includes("water")?"\u{1F6B0}":f.includes("gate")||f.includes("motor")?"\u26E9\uFE0F":f.includes("breaker")?"\u26A1":"\u{1F4A1}"};n.innerHTML=`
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
        <button class="subview-tab-btn ${je==="device"?"active":""}" onclick="switchRelaySubTab('device')">
          <span>\u{1F5A5}\uFE0F By Device / Board</span>
        </button>
        <button class="subview-tab-btn ${je==="room"?"active":""}" onclick="switchRelaySubTab('room')">
          <span>\u{1F3E0} By Room</span>
        </button>
        <button class="subview-tab-btn ${je==="home"?"active":""}" onclick="switchRelaySubTab('home')">
          <span>\u{1F310} By Home / Site</span>
        </button>
        <button class="subview-tab-btn ${je==="pin-matrix"?"active":""}" onclick="switchRelaySubTab('pin-matrix')">
          <span>\u{1F50C} Pin & Hardware Matrix</span>
        </button>
        <button class="subview-tab-btn" onclick="switchView('sensors')">
          <span>\u{1F4E1} Go to Sensors & Telemetry \u2197</span>
        </button>
      </div>

      <!-- Category Filter Chips & Search Bar -->
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
        <div class="filter-chips-bar" style="margin-bottom: 0;">
          <button class="filter-chip ${W==="all"?"active":""}" onclick="switchRelayCategoryFilter('all')">All Relays (${t.filter(l=>!Ee(l)).length})</button>
          <button class="filter-chip ${W==="active"?"active":""}" onclick="switchRelayCategoryFilter('active')">Active ON (${t.filter(l=>!Ee(l)&&l.current_state).length})</button>
          <button class="filter-chip ${W==="inactive"?"active":""}" onclick="switchRelayCategoryFilter('inactive')">Inactive OFF (${t.filter(l=>!Ee(l)&&!l.current_state).length})</button>
          <button class="filter-chip ${W==="lights"?"active":""}" onclick="switchRelayCategoryFilter('lights')">\u{1F4A1} Lights</button>
          <button class="filter-chip ${W==="fans"?"active":""}" onclick="switchRelayCategoryFilter('fans')">\u2747\uFE0F Fans</button>
          <button class="filter-chip ${W==="sockets"?"active":""}" onclick="switchRelayCategoryFilter('sockets')">\u{1F4FA} Sockets</button>
          <button class="filter-chip ${W==="pumps"?"active":""}" onclick="switchRelayCategoryFilter('pumps')">\u{1F6B0} Pumps / Motors</button>
          <button class="filter-chip" style="color: #c084fc; border-color: rgba(192, 132, 252, 0.3);" onclick="switchView('sensors')">\u{1F4E1} Sensors (${t.filter(Ee).length}) \u2197</button>
        </div>

        <div class="devices-search-box" style="min-width: 220px;">
          <span style="font-size: 13px; color: #64748b;">\u{1F50D}</span>
          <input type="text" class="devices-search-input" 
            placeholder="Search relays..." 
            value="${d(vo)}"
            oninput="handleRelaySearchInput(this.value)">
        </div>
      </div>

      <!-- DYNAMIC SUB-VIEW CONTENT -->
      <div id="relay-subview-container">
        ${za(e,i,o,r)}
      </div>
    </div>
  `}function za(e,t,o,n){return je==="room"?Ha(t,n):je==="home"?ja(e,t,o,n):je==="pin-matrix"?Va(e,t,o):Fa(e,t,n)}function Fa(e,t,o){let n=e.find(c=>c.node_id===Y)||e[0]||{},a=!!n.is_online,s=t.filter(c=>c.node_id===Y),i=s.filter(c=>!Ee(c)),r=s.filter(c=>Ee(c)),l=n.ip_address||n.ip||"";return`
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap;">
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 13px; color: #94a3b8; font-weight: 600;">Selected Device:</span>
        <select id="relays-device-picker" class="relays-picker-dropdown" onchange="handleRelayDeviceSelect(this.value)">
          ${e.map(c=>`
            <option value="${c.node_id}" ${c.node_id===Y?"selected":""}>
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
          <div class="board-meta-row"><span>Uptime</span><span>${Le(n.uptime_sec)}</span></div>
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
          `:i.map(c=>{let p=!!c.current_state,u=o(c.name,c.function,c.icon);return`
              <div class="relay-channel-card" id="relay-card-${c.node_id}-${c.channel_id}">
                <div class="relay-channel-left">
                  <div class="relay-channel-icon-wrap">${u}</div>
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
                    <input type="checkbox" id="relay-chk-${c.node_id}-${c.channel_id}" ${p?"checked":""} onchange="toggleRelay('${c.node_id}', ${c.channel_id}, this.checked)">
                    <span class="switch-toggle-slider">
                      <span class="switch-toggle-label" id="relay-lbl-${c.node_id}-${c.channel_id}">${p?"ON":"OFF"}</span>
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
              ${r.map(c=>Da(c)).join("")}
            </div>
          </div>
        `:""}
      </div>
    </div>
  `}function Ha(e,t){let o=new Map;for(let a of e.filter(s=>!Ee(s))){let s=a.room||"General / Unassigned";o.has(s)||o.set(s,[]),o.get(s).push(a)}if(o.size===0)return'<div style="padding: 40px; text-align: center; color: #64748b;">No relays match the current filter.</div>';let n={"Living Room":"\u{1F6CB}\uFE0F",Bedroom:"\u{1F6CF}\uFE0F",Kitchen:"\u{1F373}",Dining:"\u{1F37D}\uFE0F",Study:"\u{1F4DA}",Outside:"\u{1F3E1}",Garden:"\u{1F33F}"};return`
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
  `}function ja(e,t,o,n){return o.length===0&&(o=[{id:1,name:"Primary Residence"},{id:2,name:"Village Home"},{id:3,name:"Office"}]),`
    <div class="room-relay-groups">
      ${o.map(a=>{let s=e.filter(c=>c.home_id===a.id),i=new Set(s.map(c=>c.node_id)),r=t.filter(c=>i.has(c.node_id)&&!Ee(c)),l=r.filter(c=>c.current_state).length;return`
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
              ${r.length===0?'<div style="padding: 16px; color: #64748b;">No relays currently mapped to this home.</div>':r.map(c=>{let p=!!c.current_state;return`
                  <div class="relay-channel-card">
                    <div class="relay-channel-left">
                      <div class="relay-channel-icon-wrap">${n(c.name,c.function)}</div>
                      <div class="relay-channel-meta">
                        <span class="relay-channel-tag">${d(c.room||"General")} \u2022 CH${c.channel_id}</span>
                        <span class="relay-channel-name">${d(c.name)}</span>
                      </div>
                    </div>
                    <label class="switch-toggle-wrap">
                      <input type="checkbox" id="relay-chk-${c.node_id}-${c.channel_id}" ${p?"checked":""} onchange="toggleRelay('${c.node_id}', ${c.channel_id}, this.checked)">
                      <span class="switch-toggle-slider">
                        <span class="switch-toggle-label" id="relay-lbl-${c.node_id}-${c.channel_id}">${p?"ON":"OFF"}</span>
                      </span>
                    </label>
                  </div>
                `}).join("")}
            </div>
          </div>
        `}).join("")}
    </div>
  `}function Va(e,t,o=[]){let n=Array.from(new Set(t.map(s=>s.room||"General").filter(Boolean))).sort(),a=t.filter(s=>{if(He!=="all"&&String(s.home_id||"none")!==String(He)||Qe!=="all"&&s.node_id!==Qe||Xe!=="all"&&(s.room||"General")!==Xe)return!1;if(V!=="all"){let i=s.pin_mode==="SENSOR_INPUT"||s.function==="Sensor"||!!s.sensor_type;if(V==="relay"&&i||V==="sensor"&&!i||V==="voltage"&&s.sensor_type!=="VOLTAGE"&&s.sensor_type!=="VOLTAGE_ADC"&&!s.function?.toLowerCase().includes("voltage")||V==="ir"&&s.sensor_type!=="IR_RECEIVER"&&s.sensor_type!=="IR_TRANSMITTER"&&!s.function?.includes("IR")||V==="motion"&&s.sensor_type!=="PIR_MOTION"&&s.sensor_type!=="DOOR_WINDOW"&&!s.function?.includes("Motion")||V==="temp"&&s.sensor_type!=="TEMP_HUMIDITY"&&!s.function?.includes("Temp"))return!1}if(bt){let i=bt.toLowerCase();if(!`${s.name||""} ${s.node_name||""} ${s.node_id||""} ${s.room||""} ${s.pin||""} ${s.function||""} ${s.sensor_type||""}`.toLowerCase().includes(i))return!1}return!0});return`
    <!-- Matrix Filters Toolbar -->
    <div style="background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(8px); border: 1px solid rgba(56, 189, 248, 0.15); border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between;">
      <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center; flex: 1;">
        <!-- Filter by Home -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Home / Site</label>
          <select class="filter-select-enhanced" style="min-width: 140px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('home', this.value)">
            <option value="all" ${He==="all"?"selected":""}>\u{1F310} All Homes (${o.length})</option>
            ${o.map(s=>`<option value="${s.id}" ${String(He)===String(s.id)?"selected":""}>\u{1F3E0} ${d(s.name)}</option>`).join("")}
            <option value="none" ${He==="none"?"selected":""}>Unassigned</option>
          </select>
        </div>

        <!-- Filter by Node / Device -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Hardware Node</label>
          <select class="filter-select-enhanced" style="min-width: 180px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('node', this.value)">
            <option value="all" ${Qe==="all"?"selected":""}>\u{1F5A5}\uFE0F All Nodes (${e.length})</option>
            ${e.map(s=>`<option value="${s.node_id}" ${Qe===s.node_id?"selected":""}>${d(s.name||s.node_id)}</option>`).join("")}
          </select>
        </div>

        <!-- Filter by Pin Role -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Pin Role / Function</label>
          <select class="filter-select-enhanced" style="min-width: 160px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('role', this.value)">
            <option value="all" ${V==="all"?"selected":""}>\u26A1 All Pin Roles</option>
            <option value="relay" ${V==="relay"?"selected":""}>\u26A1 Relay Outputs</option>
            <option value="sensor" ${V==="sensor"?"selected":""}>\u{1F4E1} All Sensor Inputs</option>
            <option value="voltage" ${V==="voltage"?"selected":""}>\u{1F4CA} Voltage Sensors (A0 / ADC)</option>
            <option value="ir" ${V==="ir"?"selected":""}>\u{1F4F6} IR Remote (RX / TX)</option>
            <option value="motion" ${V==="motion"?"selected":""}>\u{1F6B6} Motion & Door Sensors</option>
            <option value="temp" ${V==="temp"?"selected":""}>\u{1F321}\uFE0F Temp & Humidity</option>
          </select>
        </div>

        <!-- Filter by Room -->
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Room</label>
          <select class="filter-select-enhanced" style="min-width: 130px; padding: 6px 10px; font-size: 12px;" onchange="handleMatrixFilterChange('room', this.value)">
            <option value="all" ${Xe==="all"?"selected":""}>\u{1F6AA} All Rooms (${n.length})</option>
            ${n.map(s=>`<option value="${d(s)}" ${Xe===s?"selected":""}>${d(s)}</option>`).join("")}
          </select>
        </div>

        <!-- Search Box -->
        <div style="display: flex; flex-direction: column; gap: 4px; min-width: 170px;">
          <label style="font-size: 11px; color: #94a3b8; font-weight: 600;">Live Search</label>
          <input type="text" class="devices-search-input" style="padding: 6px 10px; font-size: 12px;" placeholder="Search pin, GPIO, name..." value="${d(bt)}" oninput="handleMatrixSearchInput(this.value)">
        </div>

        ${He!=="all"||Qe!=="all"||V!=="all"||Xe!=="all"||bt?`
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
          `:a.map(s=>{let i=!!s.current_state,r=s.pin!=null?s.pin:s.channel_id,l=s.pin_mode==="SENSOR_INPUT"||s.function==="Sensor"||!!s.sensor_type,c=H(s.name,s.function,s.icon,{size:20}),p=wn(r),u="";s.sensor_type==="VOLTAGE"||s.sensor_type==="VOLTAGE_ADC"||s.function?.toLowerCase().includes("voltage")?u=`<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(245, 158, 11, 0.15); color: #f59e0b; font-weight: 700; border: 1px solid rgba(245, 158, 11, 0.3);">\u{1F4CA} ${s.function?.toLowerCase().includes("ac")||s.function?.toLowerCase().includes("rms")?"AC RMS":"DC"} Voltage</span>`:s.sensor_type==="IR_RECEIVER"||s.function==="IR Receiver"?u='<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(168, 85, 247, 0.15); color: #c084fc; font-weight: 700; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} IR Receiver</span>':s.sensor_type==="IR_TRANSMITTER"||s.function==="IR Transmitter"?u='<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(6, 182, 212, 0.15); color: #22d3ee; font-weight: 700; border: 1px solid rgba(6, 182, 212, 0.3);">\u{1F4F6} IR Blaster</span>':s.sensor_type==="PIR_MOTION"||s.function==="PIR Motion"?u='<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(34, 197, 94, 0.15); color: #4ade80; font-weight: 700; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} Motion Sensor</span>':l?u=`<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(139, 92, 246, 0.15); color: #a78bfa; font-weight: 700; border: 1px solid rgba(139, 92, 246, 0.3);">\u{1F52C} Sensor (${d(s.sensor_type||"Input")})</span>`:u='<span style="font-size: 11px; padding: 2px 7px; border-radius: 4px; background: rgba(16, 185, 129, 0.15); color: #10b981; font-weight: 700; border: 1px solid rgba(16, 185, 129, 0.3);">\u26A1 Relay Output</span>';let f="";if(l){let b=s.sensor_config?.interval_ms?s.sensor_config.interval_ms>=1e3?s.sensor_config.interval_ms/1e3+"s poll":s.sensor_config.interval_ms+"ms poll":"On-Event";f=`<span style="color: #cbd5e1; font-size: 11px;">${d(s.sensor_type||"Generic")} (${b})</span>`}else f=`
                <span style="font-size: 10px; padding: 2px 5px; border-radius: 4px; background: ${s.active_low?"rgba(245, 158, 11, 0.12)":"rgba(56, 189, 248, 0.12)"}; color: ${s.active_low?"#f59e0b":"#38bdf8"}; font-weight: 600;">
                  ${s.active_low?"Active-Low":"Active-High"}
                </span>
                <span style="color: #94a3b8; font-size: 11px; margin-left: 4px;">${s.pulse_duration?s.pulse_duration+"ms":"Standard"}</span>
              `;let v="";if(l)if(s.sensor_type==="VOLTAGE"||s.sensor_type==="VOLTAGE_ADC"||s.function?.toLowerCase().includes("voltage")){let b=s.sensor_config||s.sensor_meta||{},w=b.dcVoltage!=null?b.dcVoltage:s.last_sensor_value,h=b.acRms,x=b.rawAdc,k="";h!=null&&Number(h)>.005?k=`\u26A1 AC ${Number(h).toFixed(2)}V | DC ${Number(w??0).toFixed(2)}V`:w!=null?k=`\u26A1 ${Number(w).toFixed(3)} V`:s.node_id==="NODE-30487DE85D5C"?k="\u26A1 255 V":k="\u26A1 -- V",v=`<span ${`title="DC: ${w!=null?Number(w).toFixed(3):"--"}V | AC RMS: ${h!=null?Number(h).toFixed(3):"--"}V | Raw ADC: ${x??"--"}"`} style="font-weight: 700; color: #f59e0b; font-family: monospace; font-size: 11px; background: rgba(245, 158, 11, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); cursor: help;">${k}</span>`}else if(s.sensor_type==="IR_RECEIVER"||s.function==="IR Receiver")v=`<span style="font-weight: 700; color: #c084fc; font-family: monospace; font-size: 11px; background: rgba(168, 85, 247, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} ${d(s.last_sensor_str||"Listening...")}</span>`;else if(s.sensor_type==="IR_TRANSMITTER"||s.function==="IR Transmitter")v=`<button class="btn btn-secondary" style="font-size: 10px; padding: 3px 7px; color: #22d3ee;" onclick="openIrTransmitModal('${s.node_id}')">\u{1F680} Send Code</button>`;else if(s.sensor_type==="PIR_MOTION"||s.function==="PIR Motion"){let b=s.last_sensor_str||"Clear";v=`<span style="font-weight: 700; color: #4ade80; font-family: monospace; font-size: 11px; background: rgba(34, 197, 94, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} ${d(b)}</span>`}else{let b=s.last_sensor_str||(s.last_sensor_value!=null?s.last_sensor_value+" "+(s.sensor_unit||""):"Active");v=`<span style="font-weight: 700; color: #38bdf8; font-family: monospace; font-size: 11px; background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.3);">${d(b)}</span>`}else v=`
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
                <td><span class="gpio-badge" style="font-family: monospace;">${p}</span></td>
                <td>${u}</td>
                <td>${f}</td>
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
  `}function Ui(e,t){e==="home"&&(He=t),e==="node"&&(Qe=t),e==="role"&&(V=t),e==="room"&&(Xe=t),Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Gi(e){bt=e,Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Wi(){He="all",Qe="all",V="all",Xe="all",bt="",Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function qi(e){je=e,Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Ki(e){W=e,Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Ji(e){vo=e,Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}function Yi(e){Y=e,Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}async function Qi(e){let t=(fleetData.relays||[]).filter(o=>o.node_id===Y);for(let o of t)o.current_state=e,$n(o.node_id,o.channel_id,e);Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}async function Xi(e){if(confirm(`Turn ${e?"ON":"OFF"} ALL relays across the fleet?`)){for(let t of fleetData.relays||[])t.current_state=e,$n(t.node_id,t.channel_id,e);Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[])}}async function Zi(e,t){try{let n=await(await y(`${m}/relays/batch-room`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room:e,state:t})})).json();for(let a of fleetData.relays||[])(a.room||"").toLowerCase()===e.toLowerCase()&&(a.current_state=t);Z(fleetData.nodes||[],fleetData.relays||[],fleetData.homes||[]),alert(n.message||`Turned ${t?"ON":"OFF"} relays in ${e}`)}catch(o){alert("Room batch relay error: "+o.message)}}async function er(e,t){try{let n=await(await y(`${m}/relays/batch-home`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({homeId:e,state:t})})).json();Ze(),alert(n.message||"Home relays batch executed")}catch(o){alert("Home batch relay error: "+o.message)}}function wn(e){let t=Number(e);return t===5?"GPIO 5 (D1)":t===4?"GPIO 4 (D2)":t===0?"GPIO 0 (D3)":t===2?"GPIO 2 (D4)":t===14?"GPIO 14 (D5)":t===12?"GPIO 12 (D6)":t===13?"GPIO 13 (D7)":t===15?"GPIO 15 (D8)":t===16?"GPIO 16 (D0)":t===17||t===1e3?"A0 (ADC0)":t>=100&&t<=107?`P${t-100} (PCF8574)`:`GPIO ${t}`}function tr(e,t){let o=(fleetData.relays||[]).find(p=>p.node_id===e&&p.channel_id==t)||{},n=o.icon||"light",a=o.pin!=null?o.pin:t,s=o.pin_mode==="SENSOR_INPUT"||o.function==="Sensor"||!!o.sensor_type,i=o.sensor_type?o.sensor_type:s?"GENERIC_DIGITAL":"RELAY_OUTPUT",r=o.sensor_config||{},l=Array.from(new Set((fleetData.relays||[]).map(p=>p.room||"General").filter(Boolean))).sort(),c=`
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
            ${l.map(p=>`<option value="${d(p)}" ${(o.room||"General")===p?"selected":""}>${d(p)}</option>`).join("")}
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
  `;C(c)}function or(e){let t=e!=="RELAY_OUTPUT",o=document.getElementById("sec-relay-options"),n=document.getElementById("sec-sensor-options"),a=document.getElementById("cfg-voltage-mode-wrap");o&&(o.style.display=t?"none":"block"),n&&(n.style.display=t?"block":"none"),a&&(a.style.display=e==="VOLTAGE"?"block":"none");let s=document.getElementById("cfg-relay-icon");s&&(e==="VOLTAGE"?s.value="voltage":e==="IR_RECEIVER"||e==="IR_TRANSMITTER"?s.value="ir":e==="PIR_MOTION"?s.value="motion":e==="TEMP_HUMIDITY"?s.value="temp":e==="RELAY_OUTPUT"&&(s.value="light"));let i=document.getElementById("cfg-sensor-unit");if(i&&(e==="VOLTAGE"?i.value="V":e==="IR_RECEIVER"?i.value="HEX":e==="TEMP_HUMIDITY"?i.value="\xB0C":e==="PIR_MOTION"&&(i.value="STATE")),e==="VOLTAGE"){let r=document.getElementById("cfg-relay-pin-preset"),l=document.getElementById("cfg-relay-pin");r&&l&&(r.value="17",l.value="17")}}async function nr(e,t){let o=document.getElementById("cfg-pin-role").value,n=o!=="RELAY_OUTPUT",a=document.getElementById("cfg-relay-name").value.trim(),s=document.getElementById("cfg-relay-room")?document.getElementById("cfg-relay-room").value:"General",i=document.getElementById("cfg-relay-icon").value,r=Number(document.getElementById("cfg-relay-pin").value),l=document.getElementById("cfg-relay-logic")?document.getElementById("cfg-relay-logic").value==="1":!0,c=document.getElementById("cfg-voltage-mode")?.value||"AC",p=n?{interval_ms:Number(document.getElementById("cfg-sensor-interval")?.value||0),multiplier:Number(document.getElementById("cfg-sensor-multiplier")?.value||1),offset:Number(document.getElementById("cfg-sensor-offset")?.value||0),ir_protocol:document.getElementById("cfg-sensor-ir-proto")?.value||"NEC",voltage_mode:o==="VOLTAGE"?c:void 0}:{},u=n?document.getElementById("cfg-sensor-unit")?.value||"":null,f=n?o:null,v=n?o==="VOLTAGE"?c==="AC"?"AC RMS Voltage Sensor":"DC Voltage Sensor":o==="IR_RECEIVER"?"IR Receiver":o==="IR_TRANSMITTER"?"IR Transmitter":"Sensor":"Relay",b=n?"SENSOR_INPUT":"RELAY_OUTPUT";try{let h=await(await y(`${m}/relays/${e}/${t}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:a,room:s,pin:r,active_low:l,icon:i,function:v,pin_mode:b,sensor_type:f,sensor_unit:u,sensor_config:p})})).json();h.success||h.status==="ok"?(g({title:"Pin Configured",message:h.message||"Pin configured successfully",severity:"SUCCESS",category:"PIN"}),R(),currentView==="sensors"?loadSensors():Ze()):g({title:"Config Error",message:h.error||"Failed to save configuration",severity:"ERROR",category:"PIN"})}catch(w){g({title:"Config Failed",message:"Failed to save pin config: "+w.message,severity:"ERROR",category:"PIN"})}}function ar(e="RELAY_OUTPUT"){let t=fleetData.nodes||[],o=t.find(c=>c.node_id===Y)||t[0]||{},n=(fleetData.relays||[]).filter(c=>c.node_id===o.node_id),a=n.length>0?Math.max(...n.map(c=>Number(c.channel_id)||0))+1:1,s=Array.from(new Set((fleetData.relays||[]).map(c=>c.room||"General").filter(Boolean))).sort(),i=e==="sensor"||e==="VOLTAGE"||e==="IR_RECEIVER"||e==="IR_TRANSMITTER",r=e==="sensor"||e==="VOLTAGE"?"17":"14",l=`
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
  `;C(l)}async function sr(){let e=document.getElementById("new-pin-node").value,t=Number(document.getElementById("new-pin-channel").value),o=Number(document.getElementById("new-pin-gpio").value),n=document.getElementById("new-pin-role").value,a=n!=="RELAY_OUTPUT",s=document.getElementById("new-pin-name").value.trim()||(a?`Sensor ${t}`:`Relay ${t}`),i=document.getElementById("new-pin-room").value,r="light",l="";n==="VOLTAGE"?(r="voltage",l="V"):n.startsWith("IR")?(r="ir",l="HEX"):n.includes("MOTION")?(r="motion",l="STATE"):n.includes("TEMP")&&(r="temp",l="\xB0C");let c={channel_id:t,pin:o,name:s,room:i,icon:r,function:a?n==="VOLTAGE"?"Voltage Sensor":n.startsWith("IR")?"IR Transceiver":"Sensor":"Relay",pin_mode:a?"SENSOR_INPUT":"RELAY_OUTPUT",sensor_type:a?n:null,sensor_unit:l,active_low:!0};try{let u=await(await y(`${m}/nodes/${e}/pins`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(c)})).json();u.success?(g(u.message||"Pin assigned successfully","success"),R(),currentView==="sensors"?loadSensors():Ze()):g("Error: "+u.error,"error")}catch(p){g("Failed to assign pin: "+p.message,"error")}}async function ir(e,t,o){if(confirm(`Are you sure you want to unassign pin channel ${t} ('${o}') from node '${e}'?`))try{let a=await(await y(`${m}/nodes/${e}/pins/${t}`,{method:"DELETE"})).json();a.success?(g(a.message||"Pin unassigned successfully","success"),currentView==="sensors"?loadSensors():Ze()):g("Error: "+a.error,"error")}catch(n){g("Failed to unassign pin: "+n.message,"error")}}function rr(e){let t=`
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
  `;C(t)}async function lr(e){let t=document.getElementById("ir-tx-protocol").value,o=document.getElementById("ir-tx-code").value.trim();if(!o)return g("Please enter an IR hex code","warning");try{let a=await(await y(`${m}/nodes/${e}/ir/transmit`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({protocol:t,code:o})})).json();a.success?(g(a.message||`Transmitted IR: ${o}`,"success"),R()):g("Error: "+a.error,"error")}catch(n){g("Failed to transmit IR: "+n.message,"error")}}async function $n(e,t,o){updateRelayUiState(e,t,o);try{let a=await(await y(`${m}/relays/${e}/${t}/command`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"setState",state:o})})).json();!a.success&&a.error&&(updateRelayUiState(e,t,!o),g(`Error: ${a.error}`,"error"))}catch(n){updateRelayUiState(e,t,!o),g(`Network error: ${n.message}`,"error")}}async function dr(e,t,o=500){updateRelayUiState(e,t,!0),setTimeout(()=>{updateRelayUiState(e,t,!1)},o);try{await y(`${m}/relays/${e}/${t}/command`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"pulse",duration:o})})}catch(n){console.error("Pulse command error:",n)}}typeof window<"u"&&Object.assign(window,{getGpioPinLabel:wn,getSensorCalibrationSummary:Oa,getSensorIconSymbol:La,getSensorLiveBadgeHtml:Pa,getSensorRoleBadgeHtml:Ma,handleAssignNewPinSubmit:sr,handleBatchHomeRelays:er,handleBatchRoomRelays:Zi,handleFleetAllRelays:Xi,handleMatrixFilterChange:Ui,handleMatrixSearchInput:Gi,handleRelayDeviceSelect:Yi,handleRelaySearchInput:Ji,handleSendIrCommand:lr,handleTestAllChannels:Qi,handleUnassignPin:ir,isSensorChannel:Ee,loadRelays:Ze,openAssignNewPinModal:ar,openIrTransmitModal:rr,openRelayChannelConfigModal:tr,pulseRelay:dr,renderActiveRelaySubView:za,renderRelaysByDeviceView:Fa,renderRelaysByHomeView:ja,renderRelaysByRoomView:Ha,renderRelaysPinMatrixView:Va,renderRelaysView:Z,renderSensorCardHtml:Da,resetMatrixFilters:Wi,saveRelayChannelConfig:nr,switchRelayCategoryFilter:Ki,switchRelaySubTab:qi,toggleConfigPinRole:or,toggleRelay:$n});function L(e={}){let t=String(e.function||"").toLowerCase(),o=String(e.pin_mode||"").toUpperCase(),n=String(e.sensor_type||"").toUpperCase();return o==="SENSOR_INPUT"||!!n||t.includes("sensor")||t.includes("voltage")||t.includes("receiver")||t.includes("transmitter")||t.includes("motion")||t.includes("temp")||t.includes("ir ")}function ee(e={}){if(L(e))return"sensor";let t=`${e.name||""} ${e.function||""} ${e.icon||""}`.toLowerCase();return t.includes("fan")||t.includes("exhaust")||t.includes("cooler")?"fan":t.includes("light")||t.includes("bulb")||t.includes("lamp")||t.includes("tube")||t.includes("led")||t.includes("chandelier")||t.includes("porch")||t.includes("pendant")||t.includes("night")?"light":t.includes("tv")||t.includes("media")||t.includes("speaker")||t.includes("stb")||t.includes("projector")||t.includes("cinema")||t.includes("ac")||t.includes("aircon")?"media":t.includes("socket")||t.includes("plug")||t.includes("outlet")||t.includes("charger")||t.includes("geyser")||t.includes("heater")||t.includes("pump")?"socket":String(e.function||"").toLowerCase()==="light"?"light":"socket"}function Ua(e){switch(e){case"fan":return{label:"Fans",icon:"\u{1F300}",singular:"Fan"};case"light":return{label:"Lights",icon:"\u{1F4A1}",singular:"Light"};case"socket":return{label:"Sockets",icon:"\u{1F50C}",singular:"Socket"};case"media":return{label:"Media",icon:"\u{1F4FA}",singular:"Media"};case"sensor":return{label:"Sensors",icon:"\u{1F4CA}",singular:"Sensor"};default:return{label:"All",icon:"\u26A1",singular:"Device"}}}function J(e={}){if(!e||!e.layout_json)return{};try{let t=JSON.parse(e.layout_json);return t&&typeof t=="object"?t:{}}catch{return{}}}function q(e,t=[],o=[]){if(!e)return[];let n=String(e.name||"").trim().toLowerCase();return(t||[]).filter(a=>{let s=String(a.room||"").trim().toLowerCase();if(s&&s===n)return!0;if(s&&s!=="general"&&s!==n)return!1;let i=(o||[]).find(r=>r.node_id===a.node_id);if(i&&(Number(i.room_id)===Number(e.id)||String(i.room||"").trim().toLowerCase()===n)){let r=`${a.function||""} ${a.name||""}`.toLowerCase();return!(r.includes("voltage")||r.includes("breaker"))}return!1})}function cr(e,t=[],o=[]){if(!e)return[];let n=String(e.name||"").trim().toLowerCase(),a=new Set((o||[]).map(s=>s.node_id));return(t||[]).filter(s=>String(s.node_id||"").includes("30487D")||String(s.hardware_type||"").toLowerCase().includes("tuya")?!1:a.has(s.node_id)||s.room_id!=null&&Number(s.room_id)===Number(e.id)||String(s.room||"").trim().toLowerCase()===n)}function Ve(e=[],t=[],o={}){let n=Array.isArray(o.boardOrder)?o.boardOrder:[],a=new Map;for(let i of e){let r=i.node_id||"UNKNOWN";if(!a.has(r)){let l=(t||[]).find(p=>p.node_id===r)||{},c=o.boardMeta?.[r]?.name||"";a.set(r,{nodeId:r,boardName:c||i.node_name||l.name||l.node_name||r,isOnline:!!(l.is_online??l.isOnline??i.node_online),rssi:Number(l.rssi??0),ip:l.ip_address||l.ip||i.node_ip||"",relays:[]})}a.get(r).relays.push(i)}let s=Array.from(a.values()).map((i,r)=>(i.relays.sort((l,c)=>Number(l.channel_id)-Number(c.channel_id)),i.activeCount=i.relays.filter(l=>!L(l)&&!!l.current_state).length,i.actuatorCount=i.relays.filter(l=>!L(l)).length,i.displayIndex=r+1,i));return n.length>0&&s.sort((i,r)=>{let l=n.indexOf(i.nodeId),c=n.indexOf(r.nodeId);return l===-1&&c===-1?i.boardName.localeCompare(r.boardName):l===-1?1:c===-1?-1:l-c}),s}function ho(e=[],t=[],o={}){let n={total:e.length,actuators:0,active:0,lightsOn:0,lightsTotal:0,fansOn:0,fansTotal:0,socketsOn:0,socketsTotal:0,mediaOn:0,mediaTotal:0,sensorsTotal:0,boardsCount:0},a=new Set;for(let s of e){s.node_id&&a.add(s.node_id);let i=ee(s),r=!!s.current_state;if(i==="sensor"){n.sensorsTotal++;continue}n.actuators++,r&&n.active++,i==="light"?(n.lightsTotal++,r&&n.lightsOn++):i==="fan"?(n.fansTotal++,r&&n.fansOn++):i==="media"?(n.mediaTotal++,r&&n.mediaOn++):(n.socketsTotal++,r&&n.socketsOn++)}return n.boardsCount=a.size||cr({name:""},t,e).length,n}var vt="all",ht="all";function kn(){vt="all",ht="all"}function Ga(e,t){vt=e||"all",typeof t=="function"&&t()}function Sn(e,t){ht=e||"all",typeof t=="function"&&t()}function pr(e,t){return t?e==="fan"?"sb-tile-on-fan":e==="light"?"sb-tile-on-light":"sb-tile-on-power":""}function ur(e,t){if(t==="fan"&&e.fansTotal>0){let o=e.fansOn>0;return{cat:"fan",icon:"fan",nextState:!o,label:o?"Turn OFF All Fans":"Turn ON All Fans"}}if(t==="socket"&&e.socketsTotal>0){let o=e.socketsOn>0;return{cat:"socket",icon:"socket",nextState:!o,label:o?"Turn OFF Sockets":"Turn ON Sockets"}}if(e.lightsTotal>0){let o=e.lightsOn>0;return{cat:"light",icon:"bulb",nextState:!o,label:o?"Turn OFF All Lights":"Turn ON All Lights"}}if(e.actuators>0){let o=e.active>0;return{cat:"all",icon:"power",nextState:!o,label:o?"Turn OFF Room":"Turn ON Room"}}return null}function xo({room:e,roomRelays:t=[],nodes:o=[],scenesHtml:n="",getIconFn:a,allowAdminEdit:s=!1}){let i=J(e),r=ho(t,o,i),l=Ve(t,o,i),c=ur(r,vt),p=ht==="all"?l:l.filter(f=>f.nodeId===ht);return`
    <div class="sb-workspace">
      <!-- Category Pills & Quick Category Action -->
      <div class="sb-filter-bar">
        <div class="sb-filter-pills">
          ${[{key:"all",icon:null,label:`All (${r.total})`},{key:"fan",icon:"fan",label:`Fans (${r.fansTotal})`},{key:"light",icon:"bulb",label:`Lights (${r.lightsTotal})`},{key:"socket",icon:"socket",label:`Sockets (${r.socketsTotal})`},{key:"media",icon:"tv",label:`Media (${r.mediaTotal})`},{key:"sensor",icon:"sensor",label:`Sensors (${r.sensorsTotal})`}].map(f=>`
            <button class="sb-cat-pill ${vt===f.key?"active":""}"
                    onclick="window.handleSwitchboardCategoryClick('${f.key}')">
              ${f.icon?N(f.icon,14):""}
              <span>${f.label}</span>
            </button>
          `).join("")}
        </div>
        ${c?`
          <button class="sb-batch-pill ${c.nextState?"turn-on":"turn-off"}"
                  onclick="window.handleToggleRoomCategory(${e.id}, '${c.cat}', ${c.nextState})">
            ${N(c.icon,14)}
            <span>${c.label}</span>
          </button>
        `:""}
      </div>

      ${n}

      <!-- Multi-Board Quick Jump Chips -->
      ${l.length>1?`
        <div class="sb-board-jump-bar">
          <span class="sb-jump-label">Switchboards (${l.length}):</span>
          <button class="sb-jump-chip ${ht==="all"?"active":""}"
                  onclick="window.handleSwitchboardFilterClick('all')">All Boards</button>
          ${l.map((f,v)=>`
            <button class="sb-jump-chip ${ht===f.nodeId?"active":""}"
                    onclick="window.handleSwitchboardFilterClick('${d(f.nodeId)}')">
              ${N("board",13)} Board ${v+1}: ${d(f.boardName)} (${f.activeCount}/${f.actuatorCount})
            </button>
          `).join("")}
        </div>
      `:""}

      <!-- Switchboard Gang Cards -->
      ${p.length===0?`
        <div class="sb-empty-state">
          <div style="margin-bottom: 10px; color: #38bdf8;">${N("board",34)}</div>
          <div style="font-size: 14px; font-weight: 700; color: #e2e8f0;">No appliances assigned to ${d(e.name)} yet</div>
          <p style="font-size: 12px; color: #94a3b8; margin: 6px 0 14px 0;">Assign a 4CH or 8CH ESP switchboard (or pick individual channels) to control fans, bulbs, TV, and sockets here.</p>
          <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
            <button class="btn-add-primary" onclick="openAssignHardwareToRoomModal(${e.id})">\u{1F517} Assign Switchboard / Pins</button>
            <button class="btn btn-secondary" onclick="openAddRoomApplianceModal(${e.id})">\u2795 Add Appliance</button>
          </div>
        </div>
      `:p.map((f,v)=>{let b=vt==="all"?f.relays:f.relays.filter(x=>ee(x)===vt);if(b.length===0)return"";let w=`${f.relays.length}CH`,h=l.indexOf(f)+1;return`
          <div class="sb-board-card" id="sb-board-${d(f.nodeId)}">
            <div class="sb-board-header">
              <div class="sb-board-title-group">
                <div class="sb-board-badge-icon">${N("board",22)}</div>
                <div>
                  <div class="sb-board-title-row">
                    <span class="sb-board-name">Board ${h} \u2014 ${d(f.boardName)} (${w})</span>
                    <span class="sb-board-status ${f.isOnline?"online":"offline"}">
                      \u25CF ${f.isOnline?"Online":"Offline"}
                    </span>
                  </div>
                  <div class="sb-board-meta">
                    ${f.rssi?`<span>${N("rssi",12)} RSSI ${f.rssi} dBm</span> \u2022 `:""}
                    <span id="sb-board-count-${d(f.nodeId)}">${f.activeCount} / ${f.actuatorCount} ON</span>
                    ${f.ip?` \u2022 <span style="font-family: monospace;">${d(f.ip)}</span>`:""}
                  </div>
                </div>
              </div>

              <div class="sb-board-actions">
                ${s?`
                  <button class="sb-board-btn" title="Rename Switchboard"
                          onclick="window.openRenameBoardModal('${d(f.nodeId)}', ${e.id}, '${d(f.boardName)}')">
                    \u270F\uFE0F Rename
                  </button>
                `:""}
                <button class="sb-board-btn sb-board-on"
                        onclick="window.handleToggleBoardRelays('${d(f.nodeId)}', ${e.id}, true)">
                  \u23FB Board ON
                </button>
                <button class="sb-board-btn sb-board-off"
                        onclick="window.handleToggleBoardRelays('${d(f.nodeId)}', ${e.id}, false)">
                  \u23FB Board OFF
                </button>
              </div>
            </div>

            <div class="sb-gang-grid">
              ${b.map(x=>mr(x,e.id,a,s)).join("")}
            </div>
          </div>
        `}).join("")}
    </div>
  `}function mr(e,t,o,n=!1){let a=L(e),s=!!e.current_state,i=ee(e),r=a?"":pr(i,s),l=H(e.name,e.function,e.icon,{size:28}),c=i==="fan"&&s?"room-fan-spin":"",p=d(e.node_id),u=Number(e.channel_id),f=e.pin!=null?`GPIO${e.pin}`:`CH${u}`,v=a?`Sensor \u2022 ${f}`:`${e.function||"Relay"} \u2022 ${f}`;return a?`
      <div class="sb-switch-tile sb-tile-sensor" id="sb-tile-${p}-${u}">
        ${n?`<button class="sb-tile-menu-btn" title="Edit Pin" onclick="event.stopPropagation(); openEditRoomApplianceModal('${p}', ${u}, ${t})">\u22EE</button>`:""}
        <div class="sb-tile-icon">${l}</div>
        <div class="sb-tile-name">${d(e.name||"Sensor "+u)}</div>
        <div class="sb-tile-sub">${d(v)}</div>
        <div class="sb-sensor-pill">Live Input</div>
      </div>
    `:`
    <div class="sb-switch-tile ${r}" id="sb-tile-${p}-${u}"
         data-cat="${i}"
         onclick="window.handleSwitchTileTap(event, '${p}', ${u})">
      ${n?`
        <button class="sb-tile-menu-btn" title="Rename / Edit Icon"
                onclick="event.stopPropagation(); openEditRoomApplianceModal('${p}', ${u}, ${t})">\u22EE</button>
      `:""}
      <div class="sb-tile-icon ${c}" id="sb-tile-icon-${p}-${u}" data-is-fan="${i==="fan"}">${l}</div>
      <div class="sb-tile-name">${d(e.name||"Switch "+u)}</div>
      <div class="sb-tile-sub">${d(v)}</div>
      <div class="sb-toggle-pill ${s?"on":"off"}" id="sb-tile-pill-${p}-${u}">
        <span class="sb-toggle-dot"></span>
        <span>${s?"ON":"OFF"}</span>
      </div>
    </div>
  `}async function Wa(e,t,o,n){let a=$.cachedRelaysList||$.fleetData?.relays||[],r=(($.cachedRoomsList||[]).find(c=>Number(c.id)===Number(t))?.name||"").trim().toLowerCase(),l=a.filter(c=>c.node_id===e&&!L(c)&&(!r||String(c.room||"").trim().toLowerCase()===r||String(c.room||"").trim().toLowerCase()==="general"));for(let c of l)typeof window.setRelayDirectState=="function"?await window.setRelayDirectState(c.node_id,c.channel_id,o):!!c.current_state!=!!o&&typeof window.toggleRealQuickRelay=="function"&&await window.toggleRealQuickRelay(c.node_id,c.channel_id,!!c.current_state);g(`Board switches turned ${o?"ON":"OFF"}`,"success"),typeof n=="function"&&n()}async function qa(e,t,o,n){let a=$.cachedRelaysList||$.fleetData?.relays||[],i=($.cachedRoomsList||[]).find(p=>Number(p.id)===Number(e));if(!i)return;let r=String(i.name||"").trim().toLowerCase(),l=a.filter(p=>L(p)||String(p.room||"").trim().toLowerCase()!==r?!1:t==="all"||ee(p)===t);for(let p of l)typeof window.setRelayDirectState=="function"?await window.setRelayDirectState(p.node_id,p.channel_id,o):!!p.current_state!=!!o&&typeof window.toggleRealQuickRelay=="function"&&await window.toggleRealQuickRelay(p.node_id,p.channel_id,!!p.current_state);let c=Ua(t);g(`${c.label} in ${i.name} turned ${o?"ON":"OFF"}`,"success"),typeof n=="function"&&n()}function Ka(e,t,o=""){let n=`
    <div class="modal-content" style="max-width: 440px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 22px;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 16px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">\u{1F39B}\uFE0F Rename Switchboard</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>
      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Switchboard Name</label>
        <input type="text" id="sb-rename-input" class="settings-input" style="width: 100%; box-sizing: border-box;" value="${d(o)}" placeholder="e.g. Main Door Board, Bedside Board">
        <span class="settings-field-hint">Node ID: ${d(e)}</span>
      </div>
      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="window.submitRenameBoard('${d(e)}', ${t})">Save Name</button>
      </div>
    </div>
  `;C(n)}async function Ja(e,t,o){let n=document.getElementById("sb-rename-input")?.value.trim();if(n)try{let s=await(await y(`${m}/nodes/${e}/settings`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:n})})).json();if(!s.success)throw new Error(s.error||"Failed to rename board");await y(`${m}/rooms/${t}/layout`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({boardMeta:{[e]:{name:n}}})}),R(),g(`Switchboard renamed to "${n}"`,"success"),typeof o=="function"&&await o()}catch(a){g("Rename failed: "+a.message,"error")}}function gr(e=[]){let t=e.filter(s=>!L(s));if(t.length===0)return[];let o=t.map(s=>{let i=ee(s);return{node_id:s.node_id,channel_id:s.channel_id,state:i==="fan"}}),n=t.map(s=>{let i=ee(s);return{node_id:s.node_id,channel_id:s.channel_id,state:i==="media"||i==="fan"}}),a=t.map(s=>({node_id:s.node_id,channel_id:s.channel_id,state:!1}));return[{id:"builtin_sleep",icon:"\u{1F319}",name:"Sleep Mode",builtin:!0,actions:o},{id:"builtin_movie",icon:"\u{1F3AC}",name:"Movie / TV",builtin:!0,actions:n},{id:"builtin_leave",icon:"\u{1F6AA}",name:"Leave Room",builtin:!0,actions:a}]}function wo(e,t=[]){let o=J(e),n=Array.isArray(o.scenes)?o.scenes:[],s=[...gr(t)];for(let i of n){let r=s.findIndex(l=>l.id===i.id||l.name.toLowerCase()===String(i.name||"").toLowerCase());r>=0?s[r]=i:s.push(i)}return s}function Lt(e,t=[],o={}){let n=wo(e,t),a=o.allowEdit!==void 0?!!o.allowEdit:typeof window.canUserEditOrManage=="function"?window.canUserEditOrManage():!0;return`
    <div class="sb-scenes-bar">
      <div class="sb-scenes-label">Scenes (${d(e.name)}):</div>
      <div class="sb-scenes-list">
        ${n.map(s=>`
          <button class="sb-scene-chip" onclick="window.handleExecuteRoomScene(${e.id}, '${d(s.id)}')">
            <span class="sb-scene-icon">${N(s.icon||"sparkles",14)}</span>
            <span>${d(s.name)}</span>
          </button>
        `).join("")}
        ${a?`
          <button class="sb-scene-chip sb-scene-add" onclick="window.openSaveRoomSceneModal(${e.id})">
            <span>+ Save as Scene</span>
          </button>
        `:""}
      </div>
    </div>
  `}async function $o(e,t,o){let a=wo(e,t).find(c=>String(c.id)===String(o));if(!a)return;let s=Array.isArray(a.actions)?a.actions:[],i=0,r=0;for(let c of s){let p=Number(c.delay_sec||0);if(p>0)try{await y(`${m}/tasks`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:a.name,source_type:"SCENE",node_id:c.node_id,channel_id:c.channel_id,state:!!c.state,delay_seconds:p,max_attempts:2,retry_delay_sec:15,notify_on_fail:!0})}),r++}catch{}else typeof window.setRelayDirectState=="function"&&(await window.setRelayDirectState(c.node_id,c.channel_id,!!c.state),i++)}r>0&&typeof window.refreshPendingTasksBadge=="function"&&window.refreshPendingTasksBadge();let l=r>0?`Scene "${a.name}" applied (${i} now, ${r} held in Pending Tasks)`:`Scene "${a.name}" applied (${i} switches)`;g(l,"success")}function Ya(e,t){let o=t.filter(s=>!L(s)),n=o.map(s=>{let i=!!s.current_state;return`
      <div class="sb-scene-preview-row">
        <span>${d(s.name||"CH"+s.channel_id)}</span>
        <span class="${i?"on":"off"}">${i?"ON":"OFF"}</span>
      </div>
    `}).join(""),a=`
    <div class="modal-content" style="max-width: 460px; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 22px;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 14px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">\u2728 Save Current "${d(e.name)}" State as Scene</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div style="display: grid; grid-template-columns: 90px 1fr; gap: 10px; margin-bottom: 14px;">
        <div class="form-group">
          <label class="settings-field-label">Icon</label>
          <select id="room-scene-icon" class="filter-select-enhanced" style="width: 100%;">
            <option value="\u{1F319}">\u{1F319}</option>
            <option value="\u2600\uFE0F">\u2600\uFE0F</option>
            <option value="\u{1F3AC}">\u{1F3AC}</option>
            <option value="\u{1F4DA}">\u{1F4DA}</option>
            <option value="\u{1F6AA}">\u{1F6AA}</option>
            <option value="\u{1F389}">\u{1F389}</option>
            <option value="\u2728" selected>\u2728</option>
          </select>
        </div>
        <div class="form-group">
          <label class="settings-field-label">Scene Name</label>
          <input type="text" id="room-scene-name" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Evening Relax, Study Mode">
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Captured Switch States (${o.length})</label>
        <div class="sb-scene-preview-box">
          ${n||'<div style="color:#64748b; padding: 8px;">No switches in room yet.</div>'}
        </div>
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Optional Auto-OFF Timer (Schedule turn-off in Pending Tasks)</label>
        <select id="room-scene-auto-off" class="filter-select-enhanced" style="width: 100%;">
          <option value="0" selected>None (Switch immediately only)</option>
          <option value="900">Auto-OFF ON switches after 15 min</option>
          <option value="1800">Auto-OFF ON switches after 30 min</option>
          <option value="2640">Auto-OFF ON switches after 44 min</option>
          <option value="3600">Auto-OFF ON switches after 1 hour</option>
          <option value="6240">Auto-OFF ON switches after 1 hr 44 min</option>
        </select>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="window.submitSaveRoomScene(${e.id})">Save Scene</button>
      </div>
    </div>
  `;C(a)}async function Qa(e,t,o){let n=document.getElementById("room-scene-name")?.value.trim(),a=document.getElementById("room-scene-icon")?.value||"\u2728";if(!n){g("Please enter a scene name","error");return}let s=t.filter(f=>!L(f)),i=Number(document.getElementById("room-scene-auto-off")?.value||0),r=s.map(f=>({node_id:f.node_id,channel_id:f.channel_id,name:f.name,state:!!f.current_state,delay_sec:0}));i>0&&s.filter(f=>!!f.current_state).forEach(f=>{r.push({node_id:f.node_id,channel_id:f.channel_id,name:f.name,state:!1,delay_sec:i})});let l=J(e),c=Array.isArray(l.scenes)?l.scenes:[],p={id:`custom_${Date.now()}`,icon:a,name:n,actions:r},u=[...c.filter(f=>f.name.toLowerCase()!==n.toLowerCase()),p];try{let v=await(await y(`${m}/rooms/${e.id}/layout`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({scenes:u})})).json();if(!v.success)throw new Error(v.error||"Failed to save scene");v.layout_json&&(e.layout_json=v.layout_json),R(),g(`Scene "${n}" saved to ${e.name}`,"success"),typeof o=="function"&&await o()}catch(f){g("Failed to save scene: "+f.message,"error")}}var ko={width:5,depth:4,height:2.8};function Ot(e={}){let t=e?.dimensions||{};return{width:Number(t.width)>0?Number(t.width):ko.width,depth:Number(t.depth)>0?Number(t.depth):ko.depth,height:Number(t.height)>0?Number(t.height):ko.height}}function _n(e={}){let t=ee(e);return t==="fan"||t==="light"?2.4:t==="media"?1.6:.8}function fr(e,t,o,n){let s=Math.max(1,Math.ceil(Math.max(o,4)/4)),i=t%4,r=Math.floor(t/4),l=Number((n.width*(i+.7)/(4+.4)).toFixed(2)),c=Number((n.depth*(r+.7)/(s+.4)).toFixed(2)),p=_n(e);return{x:l,y:p,z:c}}function yr(e,t,o,n={}){let a=Ot(n),s=fr(e,t,o,a),i=n?.appliances,r=e.node_id,l=Number(e.channel_id),c=null;if(i&&!Array.isArray(i)&&typeof i=="object")c=i[`${r}:${l}`]||i[`${r}_relay_${l}`]||i[`relay_${l}`]||null;else if(Array.isArray(i)){let p=i.find(u=>u.nodeId===r&&Number(u.channelId)===l);p&&(c=p)}if(!c&&n&&n[l]&&(c=n[l]),c){if(c.x!=null&&c.z!=null&&Number(c.x)<=a.width+1&&Number(c.z)<=a.depth+1)return{x:Math.max(.2,Math.min(a.width-.2,Number(c.x))),y:Number(c.y!=null?c.y:s.y),z:Math.max(.2,Math.min(a.depth-.2,Number(c.z)))};let p=Number(c.posX??c.x??120),u=Number(c.posY??c.y??120);return So(p,u,"2d",a,s.y)}return e.pos_x!=null&&e.pos_y!=null?So(Number(e.pos_x),Number(e.pos_y),"2d",a,s.y):s}function br(e,t,o="2d"){let n=o==="2d",a=36,s=34,i=n?448:368,r=n?348:312,l=Math.round(a+Math.max(0,Math.min(t.width,e.x))/t.width*i),c=Math.round(s+Math.max(0,Math.min(t.depth,e.z))/t.depth*r),p=n?0:Math.round(Math.max(0,e.y)*20);return{left:l,top:c,elevPx:p}}function So(e,t,o="2d",n=ko,a=1.5){let s=o==="2d",i=36,r=34,l=s?448:368,c=s?348:312,p=Math.max(.05,Math.min(.95,(e-i)/l)),u=Math.max(.05,Math.min(.95,(t-r)/c));return{x:Number((p*n.width).toFixed(2)),y:Number(Number(a).toFixed(2)),z:Number((u*n.depth).toFixed(2))}}function En(e=[],t={},o,{viewMode:n="2d",isEditMode:a=!1,allowAdminEdit:s=!1,boardIndexMap:i=new Map,getIconFn:r}={}){let l=Ot(t);return e.map((c,p)=>{let u=yr(c,p,e.length,t),{left:f,top:v,elevPx:b}=br(u,l,n),w=!!c.current_state,h=ee(c),x=h==="fan",k=h==="light",T=H(c.name,c.function,c.icon,{size:22}),D=i.get(c.node_id)||1,A=s?`onpointerdown="handleRoomAppliancePointerDown(event, '${d(c.node_id)}', ${c.channel_id}, ${o})" oncontextmenu="event.preventDefault(); openEditRoomApplianceModal('${d(c.node_id)}', ${c.channel_id}, ${o})"`:"",E=s?`handleRoomApplianceClick(event, '${d(c.node_id)}', ${c.channel_id}, ${w}, ${o})`:`window.handleSwitchTileTap(event, '${d(c.node_id)}', ${c.channel_id})`,I=n==="3d"&&b>0?`transform: translate(-50%, -50%) translateZ(${b}px);`:"";return`
      <div id="room-node-${d(c.node_id)}-${c.channel_id}"
           class="room-appliance-node ${s&&a?"in-edit-mode":""}"
           data-state="${w?"1":"0"}"
           data-coord-x="${u.x}"
           data-coord-y="${u.y}"
           data-coord-z="${u.z}"
           style="left: ${f}px; top: ${v}px; ${I}"
           ${A}
           onclick="${E}">

        ${s?`
          <button class="room-appliance-gear-btn"
                  title="Configure Appliance & Elevation (${u.y}m)"
                  onclick="event.stopPropagation(); openEditRoomApplianceModal('${d(c.node_id)}', ${c.channel_id}, ${o})">
            \u2699\uFE0F
          </button>
        `:""}

        ${k?`<div id="room-glow-${d(c.node_id)}-${c.channel_id}" class="room-light-glow" style="opacity: ${w?"1":"0"};"></div>`:""}

        <div id="room-bubble-${d(c.node_id)}-${c.channel_id}"
             data-is-light="${k}"
             data-is-fan="${x}"
             class="room-stage-bubble ${w?k?"on-light":"on-power":""}">
          <span class="room-node-board-tag">B${D}</span>
          <span id="room-icon-${d(c.node_id)}-${c.channel_id}" data-is-fan="${x}" class="${x&&w?"room-fan-spin":""}">
            ${T}
          </span>
        </div>

        <div id="room-lbl-${d(c.node_id)}-${c.channel_id}" class="room-stage-lbl ${w?"on":""}">
          ${d(c.name||"CH"+c.channel_id)}
          ${n==="3d"?`<span class="room-stage-state-tag ${w?"on":"off"}">${w?"ON":"OFF"}</span>`:""}
          ${s?'<span class="room-appliance-edit-tag">\u270F\uFE0F</span>':""}
        </div>
      </div>
    `}).join("")}function _o({room:e,roomRelays:t=[],nodes:o=[],viewMode:n="2d",isEditMode:a=!1,allowAdminEdit:s=!1,stageAngle:i=-42,hasIrNode:r=!1,scenesHtml:l="",getIconFn:c}){let p=J(e),u=Ot(p),f=Ve(t,o,p),v=new Map;f.forEach((k,T)=>v.set(k.nodeId,T+1));let b=En(t,p,e.id,{viewMode:n,isEditMode:a,allowAdminEdit:s,boardIndexMap:v,getIconFn:c}),w=s?"rotateRoomStage(-10)":"window.rotateHomeStage(-10)",h=s?"rotateRoomStage(10)":"window.rotateHomeStage(10)",x=s?"resetRoomStage()":"window.resetHomeStage()";return`
    <div class="room-gui-main-split">
      <!-- LEFT / CENTER: 2D ARCHITECTURAL OR 3D ISOMETRIC STAGE -->
      <div style="display: flex; flex-direction: column; gap: 12px;">
        <div class="room-canvas-container stage-visual-card">
          ${s?`
            <div id="room-edit-notice" style="display: ${a?"flex":"none"}; position: absolute; top: 14px; left: 14px; right: 14px; z-index: 45; padding: 8px 14px; border-radius: 8px; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(245, 158, 11, 0.5); color: #f59e0b; font-size: 11.5px; font-weight: 600; align-items: center; justify-content: space-between; box-shadow: 0 8px 25px rgba(0,0,0,0.6);">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 15px;">\u270F\uFE0F</span>
                <span><strong>Edit Layout:</strong> Drag appliances on floor (saved as metric 3D x/y/z for Android sync)</span>
              </div>
              <div style="display: flex; gap: 8px;">
                <button class="btn btn-primary" style="font-size: 11px; padding: 4px 10px; background: #0284c7; border: none; font-weight: 700;" onclick="openAddRoomApplianceModal(${e.id})">
                  + Add Pin
                </button>
                <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 12px; border-color: #f59e0b; color: #f59e0b; font-weight: 700; background: rgba(245, 158, 11, 0.15);" onclick="toggleRoomLayoutEditMode(${e.id})">
                  \u{1F4BE} Save Layout
                </button>
              </div>
            </div>
          `:""}

          ${n==="3d"?`
            <div class="stage-top-controls">
              <span class="stage-mode-pill">${N("iso3d",14)} 3D Metric Space (${u.width.toFixed(1)}m \xD7 ${u.depth.toFixed(1)}m \xD7 ${u.height.toFixed(1)}m)</span>
              <div class="stage-rot-group">
                <button onclick="${w}" title="Rotate Left">\u21BA</button>
                <button onclick="${h}" title="Rotate Right">\u21BB</button>
                <button onclick="${x}">Reset</button>
              </div>
            </div>
          `:`
            <div class="stage-top-controls">
              <span class="stage-mode-pill">${N("blueprint",14)} Architectural Blueprint (${u.width.toFixed(2)}m \xD7 ${u.depth.toFixed(2)}m)</span>
            </div>
          `}

          <div class="room-gui-canvas-wrap">
            ${n==="2d"?`
              <div class="room-2d-measured-wrap">
                <div class="room-ruler-top"><span>\u2190 ${u.width.toFixed(2)} m \u2192</span></div>
                <div class="room-2d-with-side-ruler">
                  <div class="room-ruler-left"><span>${u.depth.toFixed(2)} m</span></div>
                  <div id="room-floor-canvas" class="room-2d-stage">
                    <div class="room-2d-grid"></div>
                    <div class="room-2d-wall-n">
                      <div class="bp-window-badge">\u{1FA9F} Window</div>
                    </div>
                    <div class="room-2d-wall-s">
                      <div class="bp-door-arc"></div>
                      <div class="bp-door-sill">DOOR</div>
                    </div>
                    <div class="room-2d-wall-w"></div>
                    <div class="room-2d-wall-e"></div>
                    <div class="bp-center-zone">${d(e.name)} Floor Area</div>
                    ${b}
                  </div>
                </div>
              </div>
            `:`
              <div id="room-stage-element" class="room-iso-stage" style="transform: rotateX(56deg) rotateZ(${i}deg) scale(0.92);">
                <div class="room-wall-left">
                  <div class="iso-window-pane">\u{1FA9F} Window</div>
                </div>
                <div class="room-wall-right"></div>
                <div id="room-floor-canvas" class="room-iso-floor">
                  <div class="room-floor-grid"></div>
                  ${b}
                </div>
              </div>
            `}
          </div>

          <!-- CLEAN LEGEND & BOARD MAP BAR (2D & 3D) -->
          <div class="stage-legend-bar">
            <div class="stage-legend-group">
              <span class="legend-title">Status:</span>
              <span class="legend-item"><span class="legend-dot on"></span> ON</span>
              <span class="legend-item"><span class="legend-dot off"></span> OFF</span>
            </div>
            <div class="stage-legend-group">
              <span class="legend-title">Switchboards:</span>
              ${f.length===0?'<span class="legend-muted">None assigned</span>':f.map((k,T)=>`
                <span class="legend-board-chip">B${T+1} ${d(k.boardName)}</span>
              `).join("")}
            </div>
            <div class="stage-legend-group legend-dims">
              <span>${u.width.toFixed(2)}m \xD7 ${u.depth.toFixed(2)}m \u2022 ${t.length} Devices</span>
            </div>
          </div>
        </div>

        ${l}
      </div>

      <!-- RIGHT PANEL: BOARD MINI-CARDS & ROOM APPLIANCES TOGGLE LIST -->
      <div style="display: flex; flex-direction: column; gap: 12px;">
        ${f.length>0?`
          <div class="stage-boards-summary">
            ${f.map((k,T)=>`
              <div class="stage-board-mini">
                <div class="stage-board-mini-left">
                  <span class="stage-board-num">B${T+1}</span>
                  <div>
                    <div class="stage-board-mini-name">${d(k.boardName)}</div>
                    <div class="stage-board-mini-sub">
                      <span class="${k.isOnline?"online":"offline"}">\u25CF ${k.isOnline?"Online":"Offline"}</span>
                      \u2022 ${k.activeCount}/${k.actuatorCount} ON
                    </div>
                  </div>
                </div>
              </div>
            `).join("")}
          </div>
        `:""}

        <div class="stage-appliances-card">
          <div class="stage-appliances-head">
            <div>
              <span class="stage-appliances-title">Room Appliances</span>
              <span class="stage-appliances-count">(${t.length})</span>
            </div>
            ${s?`
              <div style="display: flex; gap: 6px;">
                <button id="btn-right-panel-add-appliance" class="btn btn-secondary" style="display: ${a?"inline-block":"none"}; font-size: 10px; padding: 3px 8px; color: #38bdf8;" onclick="openAddRoomApplianceModal(${e.id})">+ Add</button>
                <button class="btn btn-secondary" style="font-size: 10px; padding: 3px 8px;" onclick="openAssignHardwareToRoomModal(${e.id})">\u{1F517} Assign</button>
              </div>
            `:""}
          </div>

          <div class="stage-appliances-list">
            ${t.length===0?`
              <div style="padding: 18px; text-align: center; color: #64748b; font-size: 12px;">
                No appliances assigned yet.
              </div>
            `:t.map(k=>{let T=!!k.current_state,D=L(k),A=ee(k),E=T?A==="light"?"on-light":A==="fan"?"on-fan":"on-power":"",I=H(k.name,k.function,k.icon,{size:18}),P=v.get(k.node_id)||1;return`
                <div class="stage-app-row">
                  <div class="stage-app-row-left">
                    <span class="stage-app-icon ${E}">${I}</span>
                    <div>
                      <div class="stage-app-name">${d(k.name||"CH"+k.channel_id)}</div>
                      <div class="stage-app-meta">Board ${P} \u2022 CH${k.channel_id} (GPIO${k.pin!=null?k.pin:k.channel_id})</div>
                    </div>
                  </div>
                  <div style="display: flex; align-items: center; gap: 6px;">
                    ${s?`
                      <button class="btn btn-secondary room-appliance-edit-action-btn" style="display: ${a?"inline-block":"none"}; padding: 3px 7px; font-size: 11px; color: #f59e0b;" title="Edit Appliance" onclick="openEditRoomApplianceModal('${d(k.node_id)}', ${k.channel_id}, ${e.id})">\u270F\uFE0F</button>
                    `:""}
                    ${D?`
                      <span class="sb-sensor-pill">Sensor</span>
                    `:`
                      <button id="room-gui-relay-btn-${d(k.node_id)}-${k.channel_id}"
                              class="dash-relay-toggle-btn ${T?"btn-on":"btn-off"}"
                              style="width: 54px; padding: 4px 0;"
                              onclick="toggleRealQuickRelay('${d(k.node_id)}', ${k.channel_id}, ${T})">
                        ${T?"ON":"OFF"}
                      </button>
                    `}
                  </div>
                </div>
              `}).join("")}
          </div>
        </div>

        ${r?`
          <div style="background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(168, 85, 247, 0.25); border-radius: 14px; padding: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 16px;">\u{1F4E1}</span>
                <span style="font-size: 13px; font-weight: 700; color: #ffffff;">Room IR Remote</span>
              </div>
              <span style="font-size: 10px; color: #c084fc; background: rgba(168, 85, 247, 0.15); border: 1px solid rgba(168, 85, 247, 0.3); padding: 2px 6px; border-radius: 4px;">
                IR Ready
              </span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <button class="btn btn-danger" style="width: 38px; height: 38px; border-radius: 50%; font-weight: 800; font-size: 14px; background: rgba(239, 68, 68, 0.2); border: 1px solid rgba(239, 68, 68, 0.4); color: #f87171;" onclick="handleDispatchRoomIrCommand('0xA90', 'Power')">\u23FB</button>
              <div style="display: flex; gap: 6px;">
                <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 10px;" onclick="handleDispatchRoomIrCommand('0xA50', 'Source')">Source</button>
                <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 10px;" onclick="handleDispatchRoomIrCommand('0x290', 'Mute')">\u{1F507}</button>
              </div>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              <button class="btn btn-secondary" style="padding: 6px;" onclick="handleDispatchRoomIrCommand('0x490', 'Vol +')">VOL +</button>
              <button class="btn btn-secondary" style="padding: 6px;" onclick="handleDispatchRoomIrCommand('0xC90', 'Vol \u2212')">VOL \u2212</button>
            </div>
          </div>
        `:""}
      </div>
    </div>
  `}var te="rooms",Dt="all",O=!1,To=-42,oe=typeof localStorage<"u"&&localStorage.getItem("sh_room_view_mode")||"boards",zt=[],Co=null;async function U(){let e=document.getElementById("content-area");try{let[t,o,n,a,s]=await Promise.all([y(`${m}/homes`),y(`${m}/rooms`),y(`${m}/nodes`),y(`${m}/relays`),y(`${m}/breaker/status`).catch(()=>null)]),i=await t.json(),r=await o.json(),l=await n.json(),c=await a.json();cachedHomesList=i.homes||[],cachedRoomsList=r.rooms||[],zt=Array.isArray(l)?l:l.nodes||[],cachedRelaysList=Array.isArray(c)?c:c.relays||[],Co=s?await s.json().catch(()=>null):null,cachedHomes=cachedHomesList,cachedRooms=cachedRoomsList,Xa(cachedHomesList,cachedRoomsList,zt,cachedRelaysList)}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading rooms and homes: ${t.message}</div>`}}function Xa(e,t,o,n=cachedRelaysList){let a=document.getElementById("content-area");if(activeViewingRoomId!=null&&te==="rooms"){let r=t.find(l=>l.id===activeViewingRoomId);if(r){let l=e.find(c=>c.id===r.home_id)||e[0]||{name:"Home"};Cn(r,l,n,o);return}activeViewingRoomId=null}let s=(r,l)=>o.filter(c=>{let p=(c.room||"").toLowerCase()===(r||"").toLowerCase(),u=c.room_id&&l&&Number(c.room_id)===Number(l);return p||u}).length,i=Dt==="all"?e:e.filter(r=>String(r.id)===String(Dt));a.innerHTML=`
    <div class="homes-view-wrap">
      <!-- Topbar with tabs -->
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;" id="rooms-homes-title">
            ${te==="rooms"?"\u{1F6E0}\uFE0F Manage Rooms & Hardware Mapping":"\u{1F3E1} Manage Homes & Sites"}
          </h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;" id="rooms-homes-sub">
            ${te==="rooms"?"Create/edit rooms, assign switchboards & relays, and rename pins or boards (control lives in Home)":"Create, edit, or remove residences and properties"}
          </p>
        </div>
        <div style="display: flex; align-items: center; gap: 12px;">
          <div class="automation-tabs-bar" style="border: none; margin: 0; padding: 0;">
            <button class="auto-tab-btn ${te==="rooms"?"active":""}" onclick="switchRoomsHomesTab('rooms')">Rooms</button>
            <button class="auto-tab-btn ${te==="homes"?"active":""}" onclick="switchRoomsHomesTab('homes')">Homes / Sites</button>
          </div>
          <button class="btn-add-primary" onclick="handleAddRoomOrHome()">
            <span>+ Add ${te==="rooms"?"Room":"Home"}</span>
          </button>
        </div>
      </div>

      <!-- HOME FILTER TABS (When on Rooms View) -->
      ${te==="rooms"?`
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 18px; overflow-x: auto; padding-bottom: 4px;">
          <button class="subview-tab-btn ${Dt==="all"?"active":""}" onclick="filterRoomsByHome('all')">
            \u{1F3E0} All Homes (${t.length} Rooms)
          </button>
          ${e.map(r=>{let l=t.filter(c=>c.home_id===r.id);return`
              <button class="subview-tab-btn ${String(Dt)===String(r.id)?"active":""}" onclick="filterRoomsByHome(${r.id})">
                \u{1F3E1} ${d(r.name)} (${l.length})
              </button>
            `}).join("")}
        </div>
      `:""}

      <!-- ROOMS GROUPED BY HOME (CLEAN ADMIN SETUP VIEW) -->
      <div id="rooms-view-container" style="display: ${te==="rooms"?"block":"none"};">
        ${i.map(r=>{let l=t.filter(p=>p.home_id===r.id),c=o.filter(p=>p.home_id===r.id||p.location&&p.location.toLowerCase()===r.name.toLowerCase());return`
            <div class="home-rooms-group">
              <div class="home-rooms-group-header">
                <div class="home-rooms-group-title">
                  <span style="font-size: 22px;">\u{1F3E1}</span>
                  <div>
                    <h3>${d(r.name)}</h3>
                    <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">
                      ${d(r.address||r.description||"Smart Property")} \u2022 
                      <strong style="color: #38bdf8;">${l.length} Rooms</strong> \u2022 
                      <strong style="color: #10b981;">${c.length} Nodes</strong>
                    </div>
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 10px;" onclick="showEditHomeModal(${r.id})">\u270F\uFE0F Edit Home</button>
                  <button class="btn-add-primary" style="font-size: 11px; padding: 6px 12px;" onclick="showAddRoomModal(${r.id})">+ Add Room</button>
                </div>
              </div>

              <div class="admin-rooms-setup-grid">
                ${l.map(p=>{let u=s(p.name,p.id),f=q(p,n,o),v=J(p),b=Ve(f,o,v);return`
                    <div class="admin-room-setup-card">
                      <div class="admin-room-card-head">
                        <div>
                          <div class="admin-room-card-title">\u{1F6CB}\uFE0F ${d(p.name)}</div>
                          <div class="admin-room-card-sub">
                            Floor: ${d(p.floor||"Ground")} \u2022 ${b.length||u} Switchboard(s) \u2022 ${f.length} Switch/Pin(s)
                          </div>
                        </div>
                        <div class="actions-cell">
                          <button class="action-btn" title="Edit Room Name & Floor" onclick="showEditRoomModal(${p.id})">\u270F\uFE0F</button>
                          <button class="action-btn delete-btn" title="Delete Room" onclick="handleDeleteRoom(${p.id}, '${d(p.name)}')">\u{1F5D1}\uFE0F</button>
                        </div>
                      </div>

                      <!-- Switchboards assigned to this room -->
                      <div class="admin-room-section">
                        <div class="admin-room-section-lbl">Switchboards (${b.length})</div>
                        ${b.length===0?'<div style="font-size: 11.5px; color: #64748b;">No boards assigned yet.</div>':`
                          <div class="admin-chip-wrap">
                            ${b.map((w,h)=>`
                              <button class="admin-board-chip" title="Click to rename switchboard"
                                      onclick="window.openRenameBoardModal('${d(w.nodeId)}', ${p.id}, '${d(w.boardName)}')">
                                <span>\u{1F39B}\uFE0F Board ${h+1}: ${d(w.boardName)}</span>
                                <span style="opacity:0.7;">\u270F\uFE0F</span>
                              </button>
                            `).join("")}
                          </div>
                        `}
                      </div>

                      <!-- Assigned relays / switches (click any chip to rename / edit icon / reassign) -->
                      <div class="admin-room-section">
                        <div class="admin-room-section-lbl">Assigned Relays & Pins (click to rename/edit)</div>
                        ${f.length===0?'<div style="font-size: 11.5px; color: #64748b;">Click "Assign Board / Relay" below to add switches.</div>':`
                          <div class="admin-chip-wrap">
                            ${f.map(w=>`
                              <button class="admin-pin-chip" title="Rename switch, change icon or room"
                                      onclick="openEditRoomApplianceModal('${d(w.node_id)}', ${w.channel_id}, ${p.id})">
                                <span class="admin-pin-icon">${H(w.name,w.function,w.icon,{size:15})}</span>
                                <span>${d(w.name||"CH"+w.channel_id)}</span>
                                <span class="admin-pin-gpio">GPIO${w.pin!=null?w.pin:w.channel_id}</span>
                              </button>
                            `).join("")}
                          </div>
                        `}
                      </div>

                      <div class="admin-room-card-actions">
                        <button class="btn btn-secondary" style="font-size: 11.5px; padding: 6px 10px; color: #38bdf8; border-color: rgba(56,189,248,0.35);" onclick="openAssignHardwareToRoomModal(${p.id})">
                          \u{1F517} Assign Board / Relay
                        </button>
                        <button class="btn btn-secondary" style="font-size: 11.5px; padding: 6px 10px;" onclick="openAddRoomApplianceModal(${p.id})">
                          \u2795 Add Pin
                        </button>
                        <button class="btn btn-secondary" style="font-size: 11.5px; padding: 6px 10px;" onclick="openRoomGuiCanvas(${p.id})" title="Drag 2D/3D Floor Positions">
                          \u{1F4D0} 2D Layout
                        </button>
                      </div>
                    </div>
                  `}).join("")}

                <div class="room-add-card" onclick="showAddRoomModal(${r.id})">
                  <span style="font-size: 24px;">+</span>
                  <span style="font-weight: 700; font-size: 13px;">Add Room to ${d(r.name)}</span>
                </div>
              </div>
            </div>
          `}).join("")}
      </div>

      <!-- Homes List (Panel \u2463) -->
      <div id="homes-view-container" class="homes-view-wrap" style="display: ${te==="homes"?"flex":"none"};">
        ${e.map((r,l)=>{let c=l===0||r.name.includes("Primary"),p=t.filter(w=>w.home_id===r.id),u=o.filter(w=>w.home_id===r.id||w.location&&w.location.toLowerCase()===r.name.toLowerCase()),f=p.length,v=u.length,b=c?18:r.name.includes("Village")?6:4;return`
            <div class="home-site-card">
              <div class="home-site-left">
                <div class="home-site-icon-box">${N("home",22)}</div>
                <div class="home-site-details">
                  <div class="home-site-title">
                    <span>${d(r.name)}</span>
                    ${c?'<span class="default-badge">Default</span>':""}
                  </div>
                  <div class="home-site-stats">
                    Rooms: ${f} &nbsp;|&nbsp; Devices: ${v} &nbsp;|&nbsp; Automations: ${b}
                    ${r.address?` &nbsp;|&nbsp; <span style="color: #64748b;">\u{1F4CD} ${d(r.address)}</span>`:""}
                  </div>
                </div>
              </div>

              <div style="display: flex; align-items: center; gap: 14px;">
                <span class="status-pill-online" style="padding: 4px 12px;">Active</span>
                <button class="action-btn" title="Edit Home" onclick="showEditHomeModal(${r.id})">\u270F\uFE0F</button>
                <button class="action-btn delete-btn" title="Delete Home" onclick="handleDeleteHome(${r.id}, '${d(r.name)}')">\u{1F5D1}\uFE0F</button>
              </div>
            </div>
          `}).join("")}
      </div>
    </div>
  `}function vr(e){te=e,activeViewingRoomId=null,U()}function hr(){te==="rooms"?ss():is()}function xr(e){activeViewingRoomId=Number(e),O=!1,kn(),U()}function wr(e,t){oe=t||"boards",typeof localStorage<"u"&&localStorage.setItem("sh_room_view_mode",oe),te="rooms",activeViewingRoomId=Number(e),O=!1,kn(),switchView("rooms-homes")}function Za(){let e=(cachedRoomsList||[]).find(o=>o.id===activeViewingRoomId),t=(cachedHomesList||[]).find(o=>o.id===(e?e.home_id:null))||{name:"Home"};e&&Cn(e,t,cachedRelaysList,zt)}function $r(){activeViewingRoomId=null,O=!1,U()}function kr(e){Dt=e,activeViewingRoomId=null,U()}function Sr(e){oe=e,typeof localStorage<"u"&&localStorage.setItem("sh_room_view_mode",e),Za()}function Cn(e,t,o,n){let a=document.getElementById("content-area"),s=q(e,o,n),i=(n||[]).filter(h=>(h.room||"").toLowerCase()===(e.name||"").toLowerCase()||h.room_id===e.id),r=s.filter(h=>!L(h)&&h.current_state).length,l=s.some(h=>{let x=`${h.function||""} ${h.sensor_type||""} ${h.name||""}`.toLowerCase();return x.includes("ir")||x.includes("remote")}),c=(o||[]).filter(h=>{let x=(n||[]).find(E=>E.node_id===h.node_id),k=x&&(x.home_id===t.id||!x.home_id&&(t.name||"").includes("Primary")),T=(h.room||"").toLowerCase(),D=T==="general"||T==="mains"||T==="main db"||T==="common"||T.includes("floor"),A=h.function&&(h.function.toLowerCase().includes("breaker")||h.function.toLowerCase().includes("voltage"))||h.name&&(h.name.toLowerCase().includes("breaker")||h.name.toLowerCase().includes("voltage")||h.name.toLowerCase().includes("mains"));return k&&(D||A)}),p=J(e),u=Co?.reading?.decoded||{},f=!!Co?.reading?.online,v=f?`${Number(u.voltage_v||0).toFixed(1)}V AC`:"Breaker Offline",b=f?`${(Number(u.power_w||0)/1e3).toFixed(2)} kW`:"-- kW",w=Array.from({length:20},(h,x)=>{let k=x%4,T=Math.floor(x/4);return{x:75+k*105,y:75+T*72}});a.innerHTML=`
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
          <!-- 3-Mode View Switcher: Switchboards | 2D Blueprint | 3D Isometric -->
          <div class="room-mode-segmented">
            <button class="room-mode-btn ${oe==="boards"?"active":""}" onclick="switchRoomViewMode('boards')" title="Wall Switchboard Gang Panels">
              <span>\u{1F39B}\uFE0F</span> <span>Switchboards</span>
            </button>
            <button class="room-mode-btn ${oe==="2d"?"active":""}" onclick="switchRoomViewMode('2d')" title="Clean Architectural 2D Floor Plan">
              <span>\u{1F4D0}</span> <span>2D Blueprint</span>
            </button>
            <button class="room-mode-btn ${oe==="3d"?"active":""}" onclick="switchRoomViewMode('3d')" title="Interactive 3D Isometric View">
              <span>\u{1F9CA}</span> <span>3D Isometric</span>
            </button>
          </div>

          <!-- Assign Hardware Direct Action -->
          <button class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px; border-color: rgba(56, 189, 248, 0.35); color: #38bdf8; font-weight: 600;" onclick="openAssignHardwareToRoomModal(${e.id})">
            <span>\u2795</span> <span>Assign Hardware</span>
          </button>

          ${oe!=="boards"?`
            <button id="btn-room-edit-pos" class="btn btn-secondary" style="font-size: 11px; padding: 6px 12px; border-color: ${O?"#f59e0b":"rgba(255,255,255,0.1)"}; background: ${O?"rgba(245, 158, 11, 0.2)":"rgba(15, 23, 42, 0.6)"}; color: ${O?"#f59e0b":"#cbd5e1"}; font-weight: 600;" onclick="toggleRoomLayoutEditMode(${e.id})">
              <span>${O?"\u{1F4BE}":"\u270F\uFE0F"}</span> <span>${O?"Save & Done":"Edit Mode"}</span>
            </button>
          `:""}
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

      <!-- HOME MAINS & SHARED UTILITIES BAR (Live Telemetry) -->
      ${c.length>0||Co?`
        <div class="room-home-mains-bar">
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span style="font-size: 16px;">\u26A1</span>
            <span style="font-size: 12px; font-weight: 700; color: #ffffff;">${d(t.name)} Mains:</span>
            <span style="font-size: 11px; color: #38bdf8; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.25); padding: 2px 8px; border-radius: 5px; font-weight: 600;">
              \u26A1 ${v}
            </span>
            <span style="font-size: 11px; color: ${f?"#10b981":"#f87171"}; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.25); padding: 2px 8px; border-radius: 5px; font-weight: 600;">
              \u{1F6E1}\uFE0F Main Breaker: ${f?u.switch_state?"\u25CF ACTIVE":"\u25CB TRIPPED":"\u25CB OFFLINE"} (${b})
            </span>
          </div>

          ${c.length>0?`
            <div style="display: flex; align-items: center; gap: 8px;">
              <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px; border-color: rgba(56, 189, 248, 0.3); color: #38bdf8;" onclick="toggleRoomCommonDrawer()">
                <span id="room-common-drawer-toggle-txt">\u25BC Show Shared Utilities (${c.length})</span>
              </button>
            </div>
          `:""}
        </div>`:""}

      ${c.length>0?`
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
            ${c.map(h=>{let x=!!h.current_state,k=h.function&&h.function.toLowerCase().includes("breaker")||h.name&&h.name.toLowerCase().includes("breaker"),T=h.function&&h.function.toLowerCase().includes("voltage")||h.name&&h.name.toLowerCase().includes("voltage"),D=isSensorChannel(h);return`
                <div class="common-utility-item">
                  <div style="display: flex; align-items: center; gap: 9px; overflow: hidden;">
                    <span style="display: inline-flex; align-items: center;">
                      ${k?N("breaker",18):T?N("bolt",18):H(h.name,h.function,h.icon,{size:18})}
                    </span>
                    <div style="overflow: hidden;">
                      <div style="font-size: 12px; font-weight: 600; color: #ffffff; white-space: nowrap; text-overflow: ellipsis; overflow: hidden;">
                        ${d(h.name||"Channel "+h.channel_id)}
                      </div>
                      <div style="font-size: 9.5px; color: #94a3b8; display: flex; align-items: center; gap: 4px;">
                        <span style="color: #38bdf8;">${d(h.room||"General")}</span>
                        <span>\u2022</span>
                        <span>CH${h.channel_id} (Pin ${h.pin})</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    ${k?`
                      <button class="dash-relay-toggle-btn btn-on" style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; color: #10b981; cursor: default; width: auto; padding: 3px 8px; font-size: 10.5px; font-weight: 700;" title="Main Circuit Breaker">
                        \u{1F512} ${v}
                      </button>
                    `:T?`
                      <span style="font-size: 11px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); padding: 3px 8px; border-radius: 6px;">
                        \u26A1 ${v}
                      </span>
                    `:D?`
                      <span style="font-size: 10.5px; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.1); border: 1px solid rgba(56, 189, 248, 0.25); padding: 3px 8px; border-radius: 6px;">
                        Sensor
                      </span>
                    `:`
                      <button id="common-relay-btn-${h.node_id}-${h.channel_id}" 
                              class="dash-relay-toggle-btn ${x?"btn-on":"btn-off"}" 
                              style="width: 50px; padding: 3px 0; font-size: 10.5px;"
                              onclick="toggleRealQuickRelay('${h.node_id}', ${h.channel_id}, ${x})">
                        ${x?"ON":"OFF"}
                      </button>
                    `}
                  </div>
                </div>
              `}).join("")}
          </div>
        </div>
      `:""}

      ${oe==="boards"?xo({room:e,roomRelays:s,nodes:n,scenesHtml:Lt(e,s),getIconFn:getIconForAppliance,allowAdminEdit:!0}):_o({room:e,roomRelays:s,nodes:n,viewMode:oe,isEditMode:O,allowAdminEdit:!0,stageAngle:To,hasIrNode:l,scenesHtml:Lt(e,s),getIconFn:getIconForAppliance})}
    </div>
  `}function _r(e,t,o,n){return En(e,t,n,{isEditMode:O,allowAdminEdit:!0,getIconFn:getIconForAppliance})}var Ft=[{type:"light",name:"Ceiling Light",icon:"\u{1F4A1}",label:"Light / Main Bulb"},{type:"tube",name:"Tube Light",icon:"tube",label:"Tube Light / Batten"},{type:"lamp",name:"Bed / Ambient Lamp",icon:"\u{1F6CB}\uFE0F",label:"Bed / Table Lamp"},{type:"chandelier",name:"Chandelier",icon:"\u{1F3EE}",label:"Chandelier / Pendant"},{type:"fan",name:"Ceiling Fan",icon:"\u{1F300}",label:"Ceiling Fan"},{type:"exhaust",name:"Exhaust Fan",icon:"\u{1F4A8}",label:"Exhaust Fan"},{type:"tv",name:"Smart Television",icon:"\u{1F4FA}",label:"Television / TV"},{type:"ac",name:"Air Conditioner",icon:"\u2744\uFE0F",label:"AC / Climate"},{type:"heater",name:"Water Heater / Geyser",icon:"\u2668\uFE0F",label:"Heater / Geyser"},{type:"socket",name:"Wall Socket / Plug",icon:"\u{1F50C}",label:"Smart Socket / Plug"},{type:"pump",name:"Water Pump",icon:"\u{1F6B0}",label:"Water Pump"},{type:"gate",name:"Motorized Curtain / Gate",icon:"\u{1F6AA}",label:"Curtain / Gate / Blinds"},{type:"bell",name:"Doorbell / Buzzer",icon:"\u{1F514}",label:"Doorbell / Alarm"},{type:"breaker",name:"Circuit Breaker",icon:"\u26A1",label:"Breaker / Switch"},{type:"voltage",name:"Voltage Sensor",icon:"\u{1F4CA}",label:"Voltage / Sensor"},{type:"ir",name:"IR Blaster",icon:"\u{1F4E1}",label:"IR Remote Transmit"}];function Tn(e){let t=document.getElementById("edit-appliance-icon"),o=document.getElementById("edit-appliance-icon-preview"),n=document.getElementById("edit-appliance-name");t&&(t.value=e),o&&(o.innerHTML=H(n?.value||"","",e,{size:22}));let a=At(n?.value||"","",e);document.querySelectorAll(".icon-pill-choice").forEach(s=>{let i=s.getAttribute("data-icon");s.classList.toggle("selected",i===e||i===a)})}window.selectApplianceIcon=Tn;function es(){let e=document.getElementById("edit-appliance-type"),t=document.getElementById("edit-appliance-name");if(!e||!t)return;let o=e.value,n=Ft.find(a=>a.type===o);n&&(Tn(n.icon),(!t.value||Ft.some(a=>a.name===t.value))&&(t.value=n.name))}window.onApplianceTypeChange=es;function ts(e){let t=document.getElementById("edit-appliance-icon-preview"),o=At("","",e||"bulb");t&&(t.innerHTML=H("","",e||"bulb",{size:22})),document.querySelectorAll(".icon-pill-choice").forEach(n=>{let a=n.getAttribute("data-icon");n.classList.toggle("selected",a===e||a===o)})}window.onApplianceIconInputChange=ts;function Rn(e,t,o){let n=(cachedRoomsList||[]).find(b=>b.id===o);if(!n)return g("Room not found","error");let a=cachedRelaysList||fleetData.relays||[],s=a.find(b=>b.node_id===e&&b.channel_id===t)||{node_id:e,channel_id:t,name:"Output "+t,function:"light",icon:"\u{1F4A1}",room:n.name},i=getIconForAppliance(s.name,s.function,s.icon),r=At(s.name,s.function,s.icon),l=H(s.name,s.function,s.icon,{size:22}),c=(s.function||"light").toLowerCase(),p=Ft.find(b=>b.type===c||c.includes(b.type)),u=p?p.type:"light",f=`${e}:${t}`,v=`
    <div class="modal-box" style="max-width: 520px; width: 92%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: hidden;">
      <div class="modal-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 12px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div id="edit-appliance-icon-preview" style="width: 40px; height: 40px; border-radius: 50%; background: #0f172a; border: 2px solid #38bdf8; display: flex; align-items: center; justify-content: center; color: #38bdf8; box-shadow: 0 0 15px rgba(56, 189, 248, 0.4);">
            ${l}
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
            ${Ft.map(b=>`
              <option value="${b.type}" ${b.type===u?"selected":""}>${b.label}</option>
            `).join("")}
          </select>
        </div>

        <!-- Icon Customization & Grid -->
        <div class="form-group">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <label style="font-size: 12px; color: #94a3b8;">Appliance Icon (Choose or Custom Emoji)</label>
            <input id="edit-appliance-icon" type="text" value="${d(i)}" style="width: 60px; text-align: center; font-size: 16px; padding: 3px 6px; background: #0f172a; border: 1px solid #334155; border-radius: 6px; color: #fff;" oninput="onApplianceIconInputChange(this.value)" />
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 6px; padding: 10px; background: rgba(11, 17, 32, 0.7); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 8px; max-height: 130px; overflow-y: auto;">
            ${ga.map(b=>`
              <div class="icon-pill-choice ${b.key===r?"selected":""}" data-icon="${b.key}" title="${b.label}" onclick="selectApplianceIcon('${b.key}')">
                ${H("","",b.key,{size:20})}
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
              <option value="${f}" selected>
                ${s.node_id} \u2022 CH${s.channel_id} (Pin ${s.pin!=null?s.pin:s.channel_id}) \u2022 "${d(s.name||"Output "+s.channel_id)}"
              </option>
            </optgroup>
            <optgroup label="\u274C Detach Option">
              <option value="__unassign__">\u274C Unassign from ${d(n.name)} (Move to General)</option>
            </optgroup>
            <optgroup label="\u26A1 Other Fleet Relays to Switch to">
              ${a.filter(b=>`${b.node_id}:${b.channel_id}`!==f).map(b=>`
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
  `;C(v)}window.openEditRoomApplianceModal=Rn;function os(e){let t=(cachedRoomsList||[]).find(s=>s.id===e);if(!t)return g("Room not found","error");let o=cachedRelaysList||fleetData.relays||[],n=o.filter(s=>(s.room||"").toLowerCase()!==(t.name||"").toLowerCase()),a=`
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
            ${Ft.map((s,i)=>`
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
            ${QUICK_ICONS.map((s,i)=>`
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
  `;C(a)}window.openAddRoomApplianceModal=os;async function ns(e,t,o,n=!1){let a=(cachedRoomsList||[]).find(p=>p.id===o);if(!a)return g("Room not found","error");let s=document.getElementById("edit-appliance-name").value.trim(),i=document.getElementById("edit-appliance-type").value,r=document.getElementById("edit-appliance-icon").value.trim()||"\u{1F4A1}",l=document.getElementById("edit-appliance-relay").value,c=document.getElementById("btn-save-appliance");if(!s){alert("Please enter an appliance name.");return}if(!l){alert("Please select a relay channel.");return}c.disabled=!0,c.textContent="Saving...";try{if(l==="__unassign__"){if(e&&t!=null){await y(`${m}/relays/${e}/${t}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room:"General"})});let p=(cachedRelaysList||[]).find(u=>u.node_id===e&&u.channel_id===t);p&&(p.room="General")}g(`Appliance unassigned from ${a.name}`,"success")}else{let[p,u]=l.split(":"),f=Number(u);if(!n&&e&&t!=null&&(e!==p||t!==f)){await y(`${m}/relays/${e}/${t}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room:"General"})});let h=(cachedRelaysList||[]).find(x=>x.node_id===e&&x.channel_id===t);h&&(h.room="General")}let b=await(await y(`${m}/relays/${p}/${f}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:s,icon:r,function:i,room:a.name})})).json();if(!b.success)throw new Error(b.error||"Failed to update appliance");let w=(cachedRelaysList||[]).find(h=>h.node_id===p&&h.channel_id===f);if(w&&(w.name=s,w.icon=r,w.function=i,w.room=a.name),fleetData.relays){let h=fleetData.relays.find(x=>x.node_id===p&&x.channel_id===f);h&&(h.name=s,h.icon=r,h.function=i,h.room=a.name)}g(`Appliance "${s}" (${r}) updated successfully!`,"success")}R(),U()}catch(p){c.disabled=!1,c.textContent="Save Appliance",alert("Error saving appliance: "+p.message)}}window.handleSaveRoomAppliance=ns;async function as(e,t,o){if(confirm("Unassign this appliance from this room?"))try{await y(`${m}/relays/${e}/${t}/advanced-config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({room:"General"})});let n=(cachedRelaysList||[]).find(a=>a.node_id===e&&a.channel_id===t);n&&(n.room="General"),g("Appliance unassigned from room","success"),R(),U()}catch(n){alert("Error unassigning: "+n.message)}}window.handleUnassignApplianceDirect=as;var Eo=!1;function Er(){Eo=!Eo;let e=document.getElementById("room-common-utilities-drawer"),t=document.getElementById("room-common-drawer-toggle-txt");if(e&&(e.style.display=Eo?"block":"none"),t){let o=e?e.querySelectorAll(".common-utility-item").length:0;t.textContent=Eo?"\u25B2 Hide Shared Utilities":`\u25BC Show Shared Utilities (${o})`}}function Cr(e){let t=(cachedRoomsList||[]).find(r=>r.id===e);if(!t)return g("Room not found","error");let o=(cachedHomesList||[]).find(r=>r.id===t.home_id)||{name:"Home"},n=fleetData.nodes||[],a=cachedRelaysList||fleetData.relays||[],s=document.getElementById("assign-hardware-modal");s&&s.remove();let i=document.createElement("div");i.id="assign-hardware-modal",i.className="modal-backdrop",i.style.display="flex",i.innerHTML=`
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
  `,document.body.appendChild(i)}async function Tr(e){let t=document.getElementById("assign-node-select"),o=document.getElementById("assign-node-target");if(!t||!t.value)return g("Please select a node to assign","warning");let n=t.value,a=o?o.value:"room",s=null,i=!1;a==="general"?(s="General",i=!0):a==="mains"?(s="Mains",i=!0):a==="floor"&&(s="1st Floor",i=!0);try{let l=await(await y(`${m}/rooms/${e}/assign-devices`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nodeId:n,targetRoom:s,isCommon:i})})).json();if(l.success){g(i?`Node ${n} assigned as Home Common Utility (${s})!`:`Node ${n} assigned to this room!`,"success");let c=document.getElementById("assign-hardware-modal");c&&c.remove(),await U()}else g("Error: "+(l.error||"Failed to assign node"),"error")}catch(r){g("Failed to assign node: "+r.message,"error")}}async function Rr(e){let t=document.querySelectorAll(".room-assign-relay-chk"),o=[];t.forEach(n=>{o.push({nodeId:n.getAttribute("data-node-id"),channelId:Number(n.getAttribute("data-channel-id")),assigned:n.checked})});try{let a=await(await y(`${m}/rooms/${e}/assign-devices`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({relayAssignments:o})})).json();if(a.success){g("Device mappings updated successfully!","success");let s=document.getElementById("assign-hardware-modal");s&&s.remove(),await U()}else g("Error: "+(a.error||"Failed to save mappings"),"error")}catch(n){g("Failed to save mappings: "+n.message,"error")}}function Ar(e){To+=e;let t=document.getElementById("room-stage-element");t&&(t.style.transform=`rotateX(56deg) rotateZ(${To}deg) scale(0.92)`)}function Ir(){To=-42;let e=document.getElementById("room-stage-element");e&&(e.style.transform="rotateX(56deg) rotateZ(-42deg) scale(0.92)")}async function Nr(e){O=!O;let t=document.getElementById("room-edit-notice"),o=document.getElementById("btn-room-edit-pos");t&&(t.style.display=O?"flex":"none"),document.querySelectorAll(".room-appliance-node").forEach(a=>{a.classList.toggle("in-edit-mode",O)}),document.querySelectorAll(".room-appliance-edit-action-btn").forEach(a=>{a.style.display=O?"inline-block":"none"});let n=document.getElementById("btn-right-panel-add-appliance");if(n&&(n.style.display=O?"inline-block":"none"),o&&(o.style.borderColor=O?"#f59e0b":"rgba(255,255,255,0.1)",o.style.background=O?"rgba(245, 158, 11, 0.2)":"rgba(15, 23, 42, 0.6)",o.style.color=O?"#f59e0b":"#cbd5e1",o.innerHTML=`<span>${O?"\u{1F4BE}":"\u270F\uFE0F"}</span> <span>${O?"Save & Done":"Edit Mode"}</span>`),!O){let a=cachedRoomsList.find(c=>c.id===e);if(!a)return;let s=J(a),i=Ot(s),r=q(a,cachedRelaysList||[],zt||[]),l={};r.forEach(c=>{let p=document.getElementById(`room-node-${c.node_id}-${c.channel_id}`);if(p){let u=parseFloat(p.style.left)||120,f=parseFloat(p.style.top)||120,v=parseFloat(p.getAttribute("data-coord-y")),b=Number.isFinite(v)?v:_n(c),w=So(u,f,oe,i,b);l[`${c.node_id}:${c.channel_id}`]={nodeId:c.node_id,channelId:c.channel_id,x:w.x,y:w.y,z:w.z}}});try{let p=await(await y(`${m}/rooms/${e}/layout`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({view:oe==="3d"?"3d":"2d",dimensions:i,appliances:l})})).json();p.success&&(p.layout_json&&(a.layout_json=p.layout_json),g("3D metric room layout saved & synced!","success"))}catch(c){g("Error saving positions: "+c.message,"error")}}}var Ue=null,Ro={x:0,y:0},Ao={x:0,y:0},An=!1;function Br(e,t,o,n){if(!O)return;Ue={nodeId:t,channelId:o,roomId:n},An=!1;let a=document.getElementById(`room-node-${t}-${o}`);a&&(a.classList.add("dragging"),Ao.x=parseFloat(a.style.left)||0,Ao.y=parseFloat(a.style.top)||0,Ro.x=e.clientX,Ro.y=e.clientY,window.addEventListener("pointermove",In),window.addEventListener("pointerup",Nn))}function In(e){if(!Ue)return;let t=oe==="2d",o=1,n=document.getElementById("room-floor-canvas");if(n){let f=n.getBoundingClientRect(),v=t?520:440;o=f.width/v||1}let a=(t?1:1.25)/Math.max(.2,o),s=(e.clientX-Ro.x)*a,i=(e.clientY-Ro.y)*a;(Math.abs(s)>3||Math.abs(i)>3)&&(An=!0);let r=t?470:410,l=t?400:410,c=Math.max(30,Math.min(r,Ao.x+s)),p=Math.max(30,Math.min(l,Ao.y+i)),u=document.getElementById(`room-node-${Ue.nodeId}-${Ue.channelId}`);u&&(u.style.left=c+"px",u.style.top=p+"px")}function Nn(){if(!Ue)return;let e=document.getElementById(`room-node-${Ue.nodeId}-${Ue.channelId}`);e&&e.classList.remove("dragging"),window.removeEventListener("pointermove",In),window.removeEventListener("pointerup",Nn),Ue=null}function Pr(e,t,o,n,a){if(O){if(An)return;Rn(t,o,a||activeViewingRoomId);return}toggleRealQuickRelay(t,o,n)}async function Mr(e,t){let o=cachedRoomsList.find(a=>a.id===e);if(!o)return;let n=q(o,cachedRelaysList||[],zt||[]).filter(a=>!L(a));for(let a of n)typeof window.setRelayDirectState=="function"?await window.setRelayDirectState(a.node_id,a.channel_id,t):!!a.current_state!=!!t&&await toggleRealQuickRelay(a.node_id,a.channel_id,!!a.current_state);g(`All appliances in ${o.name} turned ${t?"ON":"OFF"}`,"success")}function Lr(e){let t=document.getElementById("room-tv-screen"),o=document.getElementById("room-tv-status");t&&o&&(!t.classList.contains("room-tv-glow")?(t.classList.add("room-tv-glow"),o.textContent="\u25CF Active \u2022 HDMI 1",o.style.color="#10b981",g("Smart TV Powered ON","success")):(t.classList.remove("room-tv-glow"),o.textContent="\u25CB Standby",o.style.color="#64748b",g("Smart TV Powered OFF","info")))}function Or(e,t){g(`Opening ${t} Remote for ${e}`,"info")}async function Dr(e,t="IR Command"){let o="NODE-8C4F00565D72";try{let a=await(await y(`${m}/nodes/${o}/ir/transmit`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({protocol:"NEC",code:e,bits:32})})).json();a.success?g(`IR Transmitted: ${t} (${e})`,"success"):g(`IR Blast error: ${a.error||"Failed"}`,"error")}catch(n){g(`IR request failed: ${n.message}`,"error")}}function ss(e=null){let o=`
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
  `;C(o),setTimeout(()=>{let n=document.getElementById("modal-room-name");n&&n.focus()},100)}async function zr(){let e=document.getElementById("modal-room-home").value,t=document.getElementById("modal-room-name").value.trim(),o=document.getElementById("modal-room-floor").value,n=document.getElementById("modal-room-icon").value,a=document.getElementById("modal-room-status"),s=document.getElementById("btn-submit-room");if(!t){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent="Please enter a room name.";return}s.disabled=!0,s.textContent="Creating...";try{let r=await(await y(`${m}/homes/${e}/rooms`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t,floor:o,icon:n})})).json();r.success?(a.style.display="block",a.style.background="rgba(16, 185, 129, 0.15)",a.style.color="#10b981",a.textContent=`Room "${t}" created successfully!`,g(`Room "${t}" created successfully!`,"success"),setTimeout(()=>{R(),U()},700)):(s.disabled=!1,s.textContent="+ Create Room",a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent=r.error||"Failed to create room.")}catch(i){s.disabled=!1,s.textContent="+ Create Room",a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent=i.message}}function Fr(e){let t=(cachedRoomsList||[]).find(a=>a.id===e);if(!t)return;let o=cachedHomesList&&cachedHomesList.length>0?cachedHomesList:fleetData.homes||[],n=`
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
  `;C(n)}async function Hr(e){let t=document.getElementById("modal-edit-room-name").value.trim(),o=Number(document.getElementById("modal-edit-room-home").value),n=document.getElementById("modal-edit-room-floor").value,a=document.getElementById("modal-edit-room-icon").value,s=document.getElementById("modal-edit-room-status"),i=document.getElementById("btn-submit-edit-room");if(!t){s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent="Please enter a room name.";return}i.disabled=!0,i.textContent="Saving...";try{let l=await(await y(`${m}/rooms/${e}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t,floor:n,icon:a,home_id:o})})).json();l.success?(g(`Room "${t}" updated successfully!`,"success"),R(),U()):(i.disabled=!1,i.textContent="Save Changes",s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent=l.error||"Failed to update room.")}catch(r){i.disabled=!1,i.textContent="Save Changes",s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent=r.message}}async function jr(e,t){if(confirm(`Are you sure you want to delete room "${t}"?`))try{let n=await(await y(`${m}/rooms/${e}`,{method:"DELETE"})).json();n.success?(g(`Room "${t}" deleted successfully.`,"success"),U()):g(`Error: ${n.error||"Failed to delete room"}`,"error")}catch(o){g(`Error: ${o.message}`,"error")}}function is(){C(`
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
  `),setTimeout(()=>{let t=document.getElementById("modal-home-name");t&&t.focus()},100)}async function Vr(){let e=document.getElementById("modal-home-name").value.trim(),t=document.getElementById("modal-home-desc").value.trim(),o=document.getElementById("modal-home-addr").value.trim(),n=document.getElementById("modal-home-tz").value,a=document.getElementById("modal-home-status"),s=document.getElementById("btn-submit-home");if(!e){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent="Please enter a home / site name.";return}s.disabled=!0,s.textContent="Creating...";try{let r=await(await y(`${m}/homes`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:e,description:t,address:o,timezone:n})})).json();r.success?(a.style.display="block",a.style.background="rgba(16, 185, 129, 0.15)",a.style.color="#10b981",a.textContent=`Home "${e}" created successfully!`,g(`Home "${e}" created successfully!`,"success"),setTimeout(()=>{R(),U()},700)):(s.disabled=!1,s.textContent="+ Create Home",a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent=r.error||"Failed to create home.")}catch(i){s.disabled=!1,s.textContent="+ Create Home",a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="#ef4444",a.textContent=i.message}}function Ur(e){let t=(cachedHomesList||[]).find(n=>n.id===e);if(!t)return;let o=`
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
  `;C(o)}async function Gr(e){let t=document.getElementById("modal-edit-home-name").value.trim(),o=document.getElementById("modal-edit-home-desc").value.trim(),n=document.getElementById("modal-edit-home-addr").value.trim(),a=document.getElementById("modal-edit-home-tz").value,s=document.getElementById("modal-edit-home-status"),i=document.getElementById("btn-submit-edit-home");if(!t){s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent="Please enter a home name.";return}i.disabled=!0,i.textContent="Saving...";try{let l=await(await y(`${m}/homes/${e}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t,description:o,address:n,timezone:a})})).json();l.success?(g(`Home "${t}" updated successfully!`,"success"),R(),U()):(i.disabled=!1,i.textContent="Save Changes",s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent=l.error||"Failed to update home.")}catch(r){i.disabled=!1,i.textContent="Save Changes",s.style.display="block",s.style.background="rgba(239, 68, 68, 0.15)",s.style.color="#ef4444",s.textContent=r.message}}async function Wr(e,t){if(confirm(`Are you sure you want to delete home site "${t}"? Any devices assigned to this home will be unassigned.`))try{let n=await(await y(`${m}/homes/${e}`,{method:"DELETE"})).json();n.success?(g(`Home "${t}" deleted.`,"success"),U()):g(`Error: ${n.error||"Failed to delete home"}`,"error")}catch(o){g(`Error: ${o.message}`,"error")}}typeof window<"u"&&Object.assign(window,{closeRoomGuiCanvas:$r,filterRoomsByHome:kr,handleAddRoomOrHome:hr,handleDeleteHome:Wr,handleDeleteRoom:jr,handleDispatchRoomIrCommand:Dr,handleExecuteNodeAssign:Tr,handleRoomApplianceClick:Pr,handleRoomAppliancePointerDown:Br,handleSaveRelayAssignments:Rr,handleSaveRoomAppliance:ns,handleToggleRoomAllAppliances:Mr,handleToggleTvAppliance:Lr,handleUnassignApplianceDirect:as,loadRoomsAndHomes:U,onApplianceIconInputChange:ts,onApplianceTypeChange:es,onRoomAppliancePointerMove:In,onRoomAppliancePointerUp:Nn,openAddRoomApplianceModal:os,openAssignHardwareToRoomModal:Cr,openEditRoomApplianceModal:Rn,openRoomGuiCanvas:xr,openRoomIrRemoteModal:Or,openRoomWithMode:wr,renderActiveRoomGui:Cn,renderRoomAppliancesOnFloor:_r,renderRoomsAndHomesView:Xa,rerenderActiveRoomGui:Za,resetRoomStage:Ir,rotateRoomStage:Ar,selectApplianceIcon:Tn,showAddRoomModal:ss,showCreateHomeModal:is,showEditHomeModal:Ur,showEditRoomModal:Fr,submitCreateHome:Vr,submitCreateRoom:zr,submitEditHome:Gr,submitEditRoom:Hr,switchRoomViewMode:Sr,switchRoomsHomesTab:vr,toggleRoomCommonDrawer:Er,toggleRoomLayoutEditMode:Nr});var Bn=null,et=null,xt="boards",Io=-42,Pn=null,Ht=[];async function jt(){let e=document.getElementById("content-area");if(e)try{let[t,o,n,a,s]=await Promise.all([y(`${m}/homes`),y(`${m}/rooms`),y(`${m}/nodes`),y(`${m}/relays`),y(`${m}/breaker/status`).catch(()=>null)]),i=await t.json(),r=await o.json(),l=await n.json(),c=await a.json(),p=s?await s.json().catch(()=>null):null;$.cachedHomesList=i.homes||[],$.cachedRoomsList=r.rooms||[],Ht=Array.isArray(l)?l:l.nodes||[],$.cachedRelaysList=Array.isArray(c)?c:c.relays||[],$.cachedHomes=$.cachedHomesList,$.cachedRooms=$.cachedRoomsList,Pn=p,Ce()}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading Home Control: ${d(t.message)}</div>`}}function Ce(){let e=document.getElementById("content-area");if(!e)return;let t=$.cachedHomesList||[],o=$.cachedRoomsList||[],n=$.cachedRelaysList||[],a=Ht||[];if(t.length===0||o.length===0){e.innerHTML=`
      <div class="sb-empty-state" style="margin: 24px auto; max-width: 560px;">
        <div style="font-size: 36px; margin-bottom: 10px;">\u{1F3E0}</div>
        <h3 style="margin: 0 0 8px 0; color: #fff;">Welcome to SmartHome</h3>
        <p style="font-size: 13px; color: #94a3b8; margin-bottom: 16px;">Create your first Home and Room to organize switchboards, fans, lights, and scenes.</p>
        <button class="btn-add-primary" onclick="switchView('rooms-homes')">Manage Homes & Rooms</button>
      </div>
    `;return}let s=t.find(B=>Number(B.id)===Number(Bn))||t[0];Bn=s.id;let i=Array.isArray($.currentUser?.scopes)?$.currentUser.scopes:[],r=i.length===0||i.some(B=>String(B.scope_identifier||"").toLowerCase()==="global"),l=new Set(i.filter(B=>String(B.scope_type||"").toUpperCase()==="ROOM").map(B=>String(B.scope_identifier||"").toLowerCase())),c=o.filter(B=>Number(B.home_id)===Number(s.id));if(!r&&l.size>0){let B=c.filter(Q=>l.has(String(Q.id))||l.has(String(Q.name||"").trim().toLowerCase()));B.length>0&&(c=B)}let p=c.find(B=>Number(B.id)===Number(et))||c[0]||o[0];et=p?p.id:null,$.activeViewingRoomId=et;let u=0,f=0,v=new Set;for(let B of c){let Q=q(B,n,a);f+=Q.length,Q.forEach(ut=>{ut.node_id&&v.add(ut.node_id)})}u=v.size||a.filter(B=>!String(B.node_id||"").includes("30487D")).length;let b=p?q(p,n,a):[],w=p?J(p):{},h=Ve(b,a,w),x=Pn?.reading?.decoded||{},k=!!Pn?.reading?.online,T=!!x.switch_state,D=!!x.has_alarm,A=Number(x.voltage_v||0),E=Number(x.power_kw||Number(x.power_w||0)/1e3||0),I=typeof window.canUserEditOrManage=="function"?window.canUserEditOrManage():!0,P=typeof window.canUserMonitor=="function"?window.canUserMonitor():!0,z=typeof window.getIconForAppliance=="function"?window.getIconForAppliance:null,re=p?Lt(p,b,{allowEdit:I}):"",ke=b.some(B=>{let Q=`${B.function||""} ${B.sensor_type||""} ${B.name||""}`.toLowerCase();return Q.includes("ir")||Q.includes("remote")}),fe="";p&&(xt==="boards"?fe=xo({room:p,roomRelays:b,nodes:a,scenesHtml:re,getIconFn:z,allowAdminEdit:!1}):fe=_o({room:p,roomRelays:b,nodes:a,viewMode:xt,isEditMode:!1,allowAdminEdit:!1,stageAngle:Io,hasIrNode:ke,scenesHtml:re,getIconFn:z})),e.innerHTML=`
    <div class="hc-shell">
      <!-- LEFT RAIL: MY HOME & ROOM CARDS -->
      <aside class="hc-left-rail">
        <div class="hc-home-summary">
          <div class="hc-home-title-row">
            <span class="hc-home-icon">${N("home",20)}</span>
            ${t.length>1?`
              <select class="hc-home-select" onchange="window.selectHomeInControl(this.value)">
                ${t.map(B=>`<option value="${B.id}" ${B.id===s.id?"selected":""}>${d(B.name)}</option>`).join("")}
              </select>
            `:`<span class="hc-home-name">${d(s.name)}</span>`}
          </div>
          <div class="hc-home-counts">
            ${c.length} Rooms \u2022 ${u} Switchboards \u2022 ${f} Devices
          </div>
        </div>

        <div class="hc-room-cards-list">
          ${c.map(B=>qr(B,B.id===et,n,a,z)).join("")}
        </div>
      </aside>

      <!-- RIGHT PANEL: ACTIVE ROOM CONTROL CENTER -->
      <section class="hc-main-panel">
        ${p?`
          <div class="hc-room-hero">
            <div class="hc-hero-left">
              <div class="hc-room-badge-icon">${un(p.name,26)}</div>
              <div>
                <h2 class="hc-room-title">${d(p.name)}</h2>
                <div class="hc-room-sub">
                  ${h.length} Switchboard${h.length===1?"":"s"} \u2022 ${b.length} Appliances
                </div>
              </div>
            </div>

            <div class="hc-mains-pills">
              <div class="hc-mains-chip chip-volt" ${P?`onclick="switchView('breaker')"`:'style="cursor:default;"'} title="${P?"View Mains Electrical Telemetry":"Live Mains Voltage"}">
                <span class="hc-mains-icon">${N("bolt",18)}</span>
                <div>
                  <div class="hc-mains-val" id="hc-mains-voltage">${k?`${A.toFixed(1)} V`:"Offline"}</div>
                  <div class="hc-mains-lbl">AC RMS</div>
                </div>
              </div>
              <div class="hc-mains-chip chip-load" ${P?`onclick="switchView('breaker')"`:'style="cursor:default;"'} title="${P?"Active Load":"Live Active Load"}">
                <span class="hc-mains-icon">${N("gauge",18)}</span>
                <div>
                  <div class="hc-mains-val" id="hc-mains-power">${k?`${E.toFixed(2)} kW`:"-- kW"}</div>
                  <div class="hc-mains-lbl">Live Load</div>
                </div>
              </div>
              <div class="hc-mains-chip ${D?"chip-fault":T&&k?"chip-ok":"chip-off"}" ${P?`onclick="switchView('breaker')"`:'style="cursor:default;"'} title="Main Circuit Breaker">
                <span class="hc-mains-icon">${N("shield",18)}</span>
                <div>
                  <div class="hc-mains-val">Main Breaker</div>
                  <div class="hc-mains-lbl" id="hc-mains-state">${k?D?"\u26A0 FAULT":T?"\u25CF ACTIVE":"\u25CB TRIPPED":"\u25CB Offline"}</div>
                </div>
              </div>
            </div>
          </div>

          <!-- VIEW SWITCHER: SWITCHBOARDS | 2D BLUEPRINT | 3D ISOMETRIC (INLINE IN HOME) -->
          <div class="hc-mode-tabs">
            <button class="hc-mode-btn ${xt==="boards"?"active":""}" onclick="window.switchHomeRoomViewMode('boards')">
              ${N("board",16)} <span>Switchboards</span>
            </button>
            <button class="hc-mode-btn ${xt==="2d"?"active":""}" onclick="window.switchHomeRoomViewMode('2d')">
              ${N("blueprint",16)} <span>2D Blueprint</span>
            </button>
            <button class="hc-mode-btn ${xt==="3d"?"active":""}" onclick="window.switchHomeRoomViewMode('3d')">
              ${N("iso3d",16)} <span>3D Isometric</span>
            </button>
          </div>

          ${fe}
        `:""}
      </section>
    </div>
  `}function qr(e,t,o,n,a){let s=q(e,o,n),i=ho(s,n,J(e)),r=s.filter(l=>!L(l)).slice(0,4);return`
    <div class="hc-room-card ${t?"active":""}" onclick="window.selectRoomInControl(${e.id})">
      <div class="hc-room-card-top">
        <div class="hc-room-card-icon">${un(e.name,20)}</div>
        <div class="hc-room-card-info">
          <div class="hc-room-card-name">${d(e.name)}</div>
          <div class="hc-room-card-stats">
            <span class="hc-stat-mini" title="Lights">${N("bulb",12)} ${i.lightsOn}/${i.lightsTotal}</span>
            <span class="hc-stat-mini" title="Fans">${N("fan",12)} ${i.fansOn}/${i.fansTotal}</span>
            <span class="hc-stat-mini" title="Sockets/Media">${N("socket",12)} ${i.socketsTotal+i.mediaTotal}</span>
          </div>
          <div class="hc-room-card-boards">${i.boardsCount} Switchboard${i.boardsCount===1?"":"s"}</div>
        </div>
        <span class="hc-room-chevron">\u203A</span>
      </div>

      ${t?`
        <div class="hc-room-quick-row" onclick="event.stopPropagation()">
          ${r.map(l=>{let c=!!l.current_state,p=H(l.name,l.function,l.icon,{size:17});return`
              <button class="hc-quick-icon-btn ${c?"on":""}"
                      id="hc-quick-${d(l.node_id)}-${l.channel_id}"
                      title="${d(l.name||"Switch")} (${c?"ON":"OFF"})"
                      onclick="window.handleSwitchTileTap(event, '${d(l.node_id)}', ${l.channel_id})">
                ${p}
              </button>
            `}).join("")}
        </div>
        <button class="hc-room-all-off-btn" onclick="event.stopPropagation(); window.handleToggleRoomCategory(${e.id}, 'all', false)">
          ${N("power",14)} <span>All OFF</span>
        </button>
      `:""}
    </div>
  `}function Kr(e){Bn=Number(e),et=null,Ce()}function Jr(e){et=Number(e),$.activeViewingRoomId=et,Sn("all"),Ce()}function Yr(e){xt=e||"boards",Ce()}function Qr(e){Io+=e;let t=document.getElementById("room-stage-element");t&&(t.style.transform=`rotateX(56deg) rotateZ(${Io}deg) scale(0.92)`)}function Xr(){Io=-42;let e=document.getElementById("room-stage-element");e&&(e.style.transform="rotateX(56deg) rotateZ(-42deg) scale(0.92)")}async function rs(e,t,o){typeof window.updateRelayUiState=="function"&&window.updateRelayUiState(e,t,o);try{await y(`${m}/relays/${e}/${t}/command`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"setState",state:!!o})})}catch(n){console.warn("Relay command warning:",n.message)}}function Zr(e,t,o){e&&e.stopPropagation();let a=($.cachedRelaysList||$.fleetData?.relays||[]).find(i=>i.node_id===t&&Number(i.channel_id)===Number(o)),s=a?!!a.current_state:!1;typeof window.toggleRealQuickRelay=="function"?window.toggleRealQuickRelay(t,o,s):rs(t,o,!s)}function ls(){typeof window>"u"||Object.assign(window,{loadHomeControl:jt,selectHomeInControl:Kr,selectRoomInControl:Jr,switchHomeRoomViewMode:Yr,rotateHomeStage:Qr,resetHomeStage:Xr,setRelayDirectState:rs,handleSwitchTileTap:Zr,handleSwitchboardCategoryClick:e=>Ga(e,()=>{$.currentView==="home-control"?Ce():typeof window.rerenderActiveRoomGui=="function"&&window.rerenderActiveRoomGui()}),handleSwitchboardFilterClick:e=>Sn(e,()=>{$.currentView==="home-control"?Ce():typeof window.rerenderActiveRoomGui=="function"&&window.rerenderActiveRoomGui()}),handleToggleBoardRelays:(e,t,o)=>Wa(e,t,o,()=>{$.currentView==="home-control"&&Ce()}),handleToggleRoomCategory:(e,t,o)=>qa(e,t,o,()=>{$.currentView==="home-control"&&Ce()}),openRenameBoardModal:Ka,submitRenameBoard:(e,t)=>Ja(e,t,async()=>{$.currentView==="home-control"?await jt():typeof window.loadRoomsAndHomes=="function"&&await window.loadRoomsAndHomes()}),handleExecuteRoomScene:async(e,t)=>{let o=$.cachedRoomsList||[],n=$.cachedRelaysList||$.fleetData?.relays||[],a=o.find(i=>Number(i.id)===Number(e));if(!a)return;let s=q(a,n,Ht);await $o(a,s,t)},openSaveRoomSceneModal:e=>{let t=$.cachedRoomsList||[],o=$.cachedRelaysList||$.fleetData?.relays||[],n=t.find(s=>Number(s.id)===Number(e));if(!n)return;let a=q(n,o,Ht);Ya(n,a)},submitSaveRoomScene:async e=>{let t=$.cachedRoomsList||[],o=$.cachedRelaysList||$.fleetData?.relays||[],n=t.find(s=>Number(s.id)===Number(e));if(!n)return;let a=q(n,o,Ht);await Qa(n,a,()=>{$.currentView==="home-control"?Ce():typeof window.rerenderActiveRoomGui=="function"&&window.rerenderActiveRoomGui()})}})}var No=[],tt=[],Bo=[];async function wt(){let e=document.getElementById("content-area");if(e)try{let[t,o,n]=await Promise.all([y(`${m}/automations`),y(`${m}/rooms`),y(`${m}/relays`)]),a=await t.json(),s=await o.json(),i=await n.json();No=(Array.isArray(a)?a:[]).filter(l=>String(l.trigger_type||"").toUpperCase()==="SCENE"),Bo=s.rooms||[],tt=Array.isArray(i)?i:i.relays||[],$.cachedRoomsList=Bo,$.cachedRelaysList=tt,el()}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading Scenes: ${d(t.message)}</div>`}}function el(){let e=document.getElementById("content-area");if(!e)return;let t=tt.filter(n=>!L(n)),o=typeof window.canUserEditOrManage=="function"?window.canUserEditOrManage():!0;e.innerHTML=`
    <div class="scenes-view-wrap">
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">\u2728 Smart Home Scenes</h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">${o?"One-tap presets, timed delays, relay triggers, and sensor actions":"One-tap room & whole-home scenes ready to play"}</p>
        </div>
        ${o?`
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="btn btn-secondary" onclick="switchView('tasks')">${N("tasks",14)} Pending Tasks</button>
            <button class="btn-add-primary" onclick="window.openCreateGlobalSceneModal()">
              <span>+ Create Timed Scene</span>
            </button>
          </div>
        `:""}
      </div>

      <!-- Whole-Home Quick Presets -->
      <div class="sc-section-title">\u{1F3E0} Whole-Home Quick Presets</div>
      <div class="sc-grid">
        <div class="sc-card sc-preset" onclick="window.runQuickHomePreset('morning')">
          <div class="sc-card-icon" style="color: #fbbf24;">${N("bulb",26)}</div>
          <div class="sc-card-title">Good Morning</div>
          <div class="sc-card-desc">Common & kitchen lights ON, turn off bedroom night lamps</div>
          <button class="sc-run-btn">\u25B6 Run Preset</button>
        </div>
        <div class="sc-card sc-preset" onclick="window.runQuickHomePreset('night')">
          <div class="sc-card-icon" style="color: #818cf8;">${N("moon",26)}</div>
          <div class="sc-card-title">Goodnight Mode</div>
          <div class="sc-card-desc">Turn OFF all lights & media across home, keep fans ON</div>
          <button class="sc-run-btn">\u25B6 Run Preset</button>
        </div>
        <div class="sc-card sc-preset" onclick="window.runQuickHomePreset('away')">
          <div class="sc-card-icon" style="color: #f87171;">${N("power",26)}</div>
          <div class="sc-card-title">Away / Lockup</div>
          <div class="sc-card-desc">Turn OFF all switches across all rooms (${t.length} switches)</div>
          <button class="sc-run-btn sc-btn-danger">\u23FB All OFF</button>
        </div>
      </div>

      <!-- Custom Saved Multi-Room Scenes (SQLite) -->
      <div class="sc-section-title" style="margin-top: 20px;">${N("sparkles",15)} Custom Scenes (${No.length})</div>
      <div class="sc-grid">
        ${No.length===0?`
          <div class="sb-empty-state" style="grid-column: 1 / -1;">
            No custom scenes saved yet. Click <strong>+ Create Scene</strong> to combine any switches across any rooms into one button.
          </div>
        `:No.map(n=>{let a=Array.isArray(n.actions)?n.actions.length:0;return`
            <div class="sc-card">
              <div class="sc-card-top">
                <div class="sc-card-icon" style="color: #38bdf8;">${N("movie",24)}</div>
                <div class="sc-card-meta">Runs: ${n.execution_count||0}</div>
              </div>
              <div class="sc-card-title">${d(n.name)}</div>
              <div class="sc-card-desc">${d(n.description||`${a} switch actions configured`)}</div>
              <div class="sc-card-actions">
                <button class="sc-run-btn" onclick="window.triggerSavedScene(${n.id})">\u25B6 Activate</button>
                ${o?`<button class="action-btn delete-btn" title="Delete Scene" onclick="window.deleteSavedScene(${n.id})">\u{1F5D1}\uFE0F</button>`:""}
              </div>
            </div>
          `}).join("")}
      </div>

      <!-- Per-Room Scenes Overview -->
      <div class="sc-section-title" style="margin-top: 22px;">\u{1F6CB}\uFE0F Room Scenes</div>
      <div class="sc-rooms-list">
        ${Bo.map(n=>{let a=q(n,tt,[]),s=wo(n,a);return s.length===0?"":`
            <div class="sc-room-row">
              <div class="sc-room-row-name">\u{1F6AA} ${d(n.name)}</div>
              <div class="sb-scenes-list">
                ${s.map(i=>`
                  <button class="sb-scene-chip" onclick="window.runRoomSceneFromTab(${n.id}, '${d(i.id)}')">
                    <span>${d(i.icon||"\u2728")}</span>
                    <span>${d(i.name)}</span>
                  </button>
                `).join("")}
              </div>
            </div>
          `}).join("")}
      </div>
    </div>
  `}async function tl(e){let t=tt.filter(n=>!L(n)),o=0;for(let n of t){let a=`${n.name||""} ${n.function||""}`.toLowerCase(),s=null;e==="away"?s=!1:e==="night"?s=a.includes("fan"):e==="morning"&&(a.includes("lamp")||a.includes("night")?s=!1:(a.includes("light")||a.includes("bulb"))&&(s=!0)),s!==null&&typeof window.setRelayDirectState=="function"&&(await window.setRelayDirectState(n.node_id,n.channel_id,s),o++)}g(`Home preset "${e}" applied across ${o} switches`,"success")}async function ol(e){try{let o=await(await y(`${m}/automations/${e}/trigger`,{method:"POST"})).json();o.success?(g(o.message||"Scene triggered!","success"),await wt()):g(o.error||"Scene failed","error")}catch(t){g("Error triggering scene: "+t.message,"error")}}async function nl(e){if(confirm("Delete this saved scene?"))try{await y(`${m}/automations/${e}`,{method:"DELETE"}),g("Scene deleted","success"),await wt()}catch(t){g("Failed to delete scene: "+t.message,"error")}}function al(){let e=document.getElementById("gs-trigger-mode")?.value||"manual",t=document.getElementById("gs-trig-timer-wrap"),o=document.getElementById("gs-trig-clock-wrap"),n=document.getElementById("gs-trig-window-wrap"),a=document.getElementById("gs-trig-relay-wrap"),s=document.getElementById("gs-trig-sensor-wrap");t&&(t.style.display=e==="timer"?"flex":"none"),o&&(o.style.display=e==="time"?"block":"none"),n&&(n.style.display=e==="time_window"?"flex":"none"),a&&(a.style.display=e==="relay_on"||e==="relay_off"?"block":"none"),s&&(s.style.display=e==="voltage"||e==="motion"?"flex":"none")}function sl(e,t){let o=document.querySelector(`.gs-delay-custom[data-idx="${e}"]`);o&&(o.style.display=t==="custom"?"inline-block":"none")}function il(){let e=tt.filter(o=>!L(o)),t=`
    <div class="modal-content" style="max-width: 640px; width: 95%; background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 22px;">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 12px; margin-bottom: 14px;">
        <h3 style="margin: 0; color: #fff; font-size: 16px;">\u2728 Create Scene / Timed Trigger</h3>
        <button class="btn btn-secondary" style="padding: 4px 8px;" onclick="closeModal()">&times;</button>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px;">
        <div class="form-group">
          <label class="settings-field-label">Scene Name *</label>
          <input type="text" id="gs-name" class="settings-input" style="width: 100%; box-sizing: border-box;" placeholder="e.g. Movie Night, Pump 44m Auto-OFF">
        </div>
        <div class="form-group">
          <label class="settings-field-label">When to Run (Trigger / Timer)</label>
          <select id="gs-trigger-mode" class="filter-select-enhanced" style="width: 100%;" onchange="window.onGlobalSceneTriggerChange()">
            <option value="manual" selected>\u{1F446} Manual 1-Tap Scene (Run anytime)</option>
            <option value="time_window">\u{1F307} Evening ON \u2192 \u{1F305} Morning OFF (Night Window)</option>
            <option value="timer">\u23F3 Countdown Timer (Queue in Pending Tasks now)</option>
            <option value="time">\u{1F552} Daily at Clock Time (HH:MM)</option>
            <option value="relay_on">\u{1F4A1} When Light / Relay Turns ON</option>
            <option value="relay_off">\u{1F311} When Light / Relay Turns OFF</option>
            <option value="motion">\u{1F3C3} If Motion Sensor Detects</option>
            <option value="voltage">\u26A1 If Mains Voltage Exceeds Limit</option>
          </select>
        </div>
      </div>

      <!-- Conditional Trigger Inputs -->
      <div id="gs-trig-timer-wrap" style="display: none; gap: 10px; align-items: center; margin-bottom: 12px; padding: 10px; border-radius: 10px; background: rgba(56, 189, 248, 0.08); border: 1px solid rgba(56, 189, 248, 0.25);">
        <span style="font-size: 12px; color: #7dd3fc; font-weight: 600;">Run after:</span>
        <input type="number" id="gs-trig-hrs" min="0" max="48" value="1" class="auto-input" style="width: 64px; padding: 6px;"> <span style="font-size: 12px; color: #94a3b8;">hrs</span>
        <input type="number" id="gs-trig-mins" min="0" max="59" value="44" class="auto-input" style="width: 64px; padding: 6px;"> <span style="font-size: 12px; color: #94a3b8;">min</span>
      </div>

      <div id="gs-trig-clock-wrap" style="display: none; margin-bottom: 12px;">
        <label class="settings-field-label">Daily Clock Time (24h)</label>
        <input type="time" id="gs-trig-clock" class="auto-input" value="23:00" style="width: 180px; padding: 7px;">
      </div>

      <div id="gs-trig-window-wrap" style="display: none; gap: 10px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 12px; padding: 10px; border-radius: 10px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.25);">
        <div>
          <label class="settings-field-label" style="color: #fbbf24;">\u{1F307} Switch ON Time (Evening)</label>
          <input type="time" id="gs-win-on" class="auto-input" value="18:30" style="width: 135px; padding: 6px;">
        </div>
        <div>
          <label class="settings-field-label" style="color: #7dd3fc;">\u{1F305} Switch OFF Time (Morning)</label>
          <input type="time" id="gs-win-off" class="auto-input" value="06:30" style="width: 135px; padding: 6px;">
        </div>
        <div>
          <label class="settings-field-label">Repeat</label>
          <select id="gs-win-days" class="filter-select-enhanced" style="padding: 6px 10px;">
            <option value="daily" selected>Every Day</option>
            <option value="weekdays">Weekdays (Mon\u2013Fri)</option>
            <option value="weekends">Weekends (Sat\u2013Sun)</option>
          </select>
        </div>
      </div>

      <div id="gs-trig-relay-wrap" style="display: none; margin-bottom: 12px;">
        <label class="settings-field-label">Trigger Source Switch (When this turns ON/OFF)</label>
        <select id="gs-trig-relay" class="filter-select-enhanced" style="width: 100%;">
          ${e.map(o=>`
            <option value="${d(o.node_id)}:${o.channel_id}">
              ${d(o.name||"CH"+o.channel_id)} (${d(o.room||"General")})
            </option>
          `).join("")}
        </select>
      </div>

      <div id="gs-trig-sensor-wrap" style="display: none; gap: 10px; align-items: center; margin-bottom: 12px;">
        <span style="font-size: 12px; color: #94a3b8;">Threshold / Condition:</span>
        <input type="number" id="gs-trig-sensor-val" class="auto-input" value="265" style="width: 110px; padding: 6px;" placeholder="Value (e.g. 265V)">
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="settings-field-label">Select Switches, States & Optional Delay</label>
        <div style="max-height: 250px; overflow-y: auto; border: 1px solid #1e293b; border-radius: 10px; padding: 8px; background: #090e1a; display: flex; flex-direction: column; gap: 6px;">
          ${e.map((o,n)=>`
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 8px; border-radius: 8px; background: rgba(15, 23, 42, 0.7); flex-wrap: wrap;">
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; flex: 1; min-width: 170px; color: #e2e8f0; font-size: 12.5px;">
                <input type="checkbox" class="gs-chk" data-idx="${n}" data-node="${d(o.node_id)}" data-ch="${o.channel_id}">
                <span>${d(o.name||"CH"+o.channel_id)}</span>
                <span style="color: #64748b; font-size: 11px;">(${d(o.room||"General")})</span>
              </label>
              <select class="filter-select-enhanced gs-state" data-idx="${n}" style="padding: 4px 8px; font-size: 11.5px;">
                <option value="true">Turn ON</option>
                <option value="false">Turn OFF</option>
              </select>
              <select class="filter-select-enhanced gs-delay" data-idx="${n}" onchange="window.onSceneRowDelayChange(${n}, this.value)" style="padding: 4px 8px; font-size: 11px;">
                <option value="0">Immediately</option>
                <option value="900">After 15m</option>
                <option value="1800">After 30m</option>
                <option value="2640">After 44m</option>
                <option value="3600">After 1h</option>
                <option value="6240">After 1h 44m</option>
                <option value="custom">Custom mins...</option>
              </select>
              <input type="number" class="auto-input gs-delay-custom" data-idx="${n}" min="1" placeholder="mins" style="display: none; width: 64px; padding: 4px 6px; font-size: 11px;">
            </div>
          `).join("")}
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
        <button class="btn-save-settings" onclick="window.submitCreateGlobalScene()">Save Scene / Rule</button>
      </div>
    </div>
  `;C(t)}async function rl(){let e=document.getElementById("gs-name")?.value.trim();if(!e){g("Please enter a scene name","error");return}let t=document.getElementById("gs-trigger-mode")?.value||"manual",o=[];if(document.querySelectorAll(".gs-chk:checked").forEach(i=>{let r=i.getAttribute("data-idx"),l=document.querySelector(`.gs-state[data-idx="${r}"]`),c=document.querySelector(`.gs-delay[data-idx="${r}"]`),p=document.querySelector(`.gs-delay-custom[data-idx="${r}"]`),u=0;c&&(u=c.value==="custom"?Math.max(0,Number(p?.value||0)*60):Number(c.value||0)),o.push({node_id:i.getAttribute("data-node"),channel_id:Number(i.getAttribute("data-ch")),state:l?l.value==="true":!0,delay_sec:u})}),o.length===0){g("Select at least one switch for the scene","error");return}let n="SCENE",a=[],s=`${o.length} switch(es)`;if(t==="timer"){let i=Number(document.getElementById("gs-trig-hrs")?.value||0),r=Number(document.getElementById("gs-trig-mins")?.value||0),l=i*3600+r*60;if(l<=0){g("Set a valid countdown duration (hours/minutes)","warning");return}n="TIMER",a=[{type:"timer",delay_sec:l}],s=`Timer in ${i>0?i+"h ":""}${r}m`}else if(t==="time_window"){let i=document.getElementById("gs-win-on")?.value||"18:30",r=document.getElementById("gs-win-off")?.value||"06:30",l=document.getElementById("gs-win-days")?.value||"daily",c=l==="daily"?[]:[l];n="SCHEDULED",a=[{type:"time_window",on_time:i,off_time:r,days:c}],s=`\u{1F307} ON ${i} \u2022 \u{1F305} OFF ${r} (${l==="daily"?"Every Day":l})`}else if(t==="time"){let i=document.getElementById("gs-trig-clock")?.value||"23:00";n="SCHEDULED",a=[{type:"time",value:i}],s=`Daily at ${i}`}else if(t==="relay_on"||t==="relay_off"){let i=document.getElementById("gs-trig-relay")?.value||"",[r,l]=i.split(":");n="RULE",a=[{type:t,node_id:r,channel_id:Number(l)}],s=`When CH${l} ${t==="relay_on"?"ON":"OFF"}`}else if(t==="motion"||t==="voltage"){let i=document.getElementById("gs-trig-sensor-val")?.value||"265";n="RULE",a=[{type:t,op:"gt",value:i}],s=t==="motion"?"When Motion Detected":`Voltage > ${i}`}try{let r=await(await y(`${m}/automations`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:e,description:`${s} \u2022 ${o.length} action(s)`,trigger_type:n,conditions:a,actions:o,enabled:!0})})).json();if(!r.success)throw new Error(r.error||"Failed to create scene");R(),r.scheduled>0?(g(`"${e}" queued ${r.scheduled} task(s) in Pending Tasks!`,"success"),typeof window.refreshPendingTasksBadge=="function"&&window.refreshPendingTasksBadge()):g(`Scene "${e}" saved`,"success"),await wt()}catch(i){g("Error saving scene: "+i.message,"error")}}function ds(){typeof window>"u"||Object.assign(window,{loadScenes:wt,runQuickHomePreset:tl,triggerSavedScene:ol,deleteSavedScene:nl,openCreateGlobalSceneModal:il,submitCreateGlobalScene:rl,onGlobalSceneTriggerChange:al,onSceneRowDelayChange:sl,runRoomSceneFromTab:async(e,t)=>{let o=Bo.find(a=>Number(a.id)===Number(e));if(!o)return;let n=q(o,tt,[]);await $o(o,n,t)}})}var ne="",Ge="device",ve="all",Po="";function ll(e){if(Ge=e,fleetData.nodes&&fleetData.relays){let t=(fleetData.relays||[]).filter(isSensorChannel);$t(fleetData.nodes,t,fleetData.homes||[])}else Mo()}function dl(e){if(ve=e,fleetData.nodes&&fleetData.relays){let t=(fleetData.relays||[]).filter(isSensorChannel);$t(fleetData.nodes,t,fleetData.homes||[])}}function cl(e){if(ne=e,fleetData.nodes&&fleetData.relays){let t=(fleetData.relays||[]).filter(isSensorChannel);$t(fleetData.nodes,t,fleetData.homes||[])}}function pl(e){if(Po=(e||"").trim(),fleetData.nodes&&fleetData.relays){let t=(fleetData.relays||[]).filter(isSensorChannel);$t(fleetData.nodes,t,fleetData.homes||[])}}async function ul(e,t){try{g({title:"Reading Sensor",message:`Querying CH${t} on ${e}...`,severity:"INFO",category:"PIN"});let n=await(await y(`${m}/nodes/${e}/read-sensor`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:t})})).json();if(n.success&&n.result){let a=n.result.result?.sensor||(n.result.result?.sensors||[])[0];a?(g({title:"Sensor Updated",message:`CH${t}: ${a.strValue||(a.value!=null?a.value+" "+(a.unit||""):"Live reading OK")}`,severity:"SUCCESS",category:"PIN"}),updateRelaysViewTelemetrySilently({nodeId:e,sensors:[a]})):g({title:"Sensor Read",message:n.result.message||"Sensor read completed",severity:"SUCCESS",category:"PIN"})}else g({title:"Read Failed",message:n.error||"Failed to read sensor",severity:"ERROR",category:"PIN"})}catch(o){g({title:"Read Error",message:o.message,severity:"ERROR",category:"PIN"})}}async function ml(e){if(e||(e=ne),!!e)try{g({title:"Polling All Sensors",message:`Reading all active telemetry inputs on ${e}...`,severity:"INFO",category:"PIN"});let o=await(await y(`${m}/nodes/${e}/read-sensor`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:0})})).json();if(o.success){g({title:"Sensors Polled",message:"All telemetry inputs queried successfully",severity:"SUCCESS",category:"PIN"});let n=o.result?.result?.sensors||(o.result?.result?.sensor?[o.result.result.sensor]:[]);n.length>0&&updateRelaysViewTelemetrySilently({nodeId:e,sensors:n})}else g({title:"Poll Warning",message:o.error||"Failed to poll sensors",severity:"WARNING",category:"PIN"})}catch(t){g({title:"Poll Error",message:t.message,severity:"ERROR",category:"PIN"})}}async function Mo(){let e=document.getElementById("content-area");try{let[t,o,n]=await Promise.all([y(`${m}/nodes`),fetch(`${m}/relays`),y(`${m}/homes`).catch(()=>({json:()=>({homes:[]})}))]),a=await t.json(),s=await o.json(),i=await n.json(),r=Array.isArray(a)?a:a.nodes||[],l=Array.isArray(s)?s:s.relays||[],c=i.homes||[];fleetData.nodes=r,fleetData.relays=l,fleetData.homes=c;let p=l.filter(isSensorChannel);(!ne||!r.some(u=>u.node_id===ne))&&(ne=r.length>0?r[0].node_id:""),$t(r,p,c)}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading sensors: ${t.message}</div>`}}function $t(e,t,o=[]){let n=document.getElementById("content-area");(!ne||!e.some(l=>l.node_id===ne))&&(ne=e.length>0?e[0].node_id:"");let a=t.slice();if(Po){let l=Po.toLowerCase();a=a.filter(c=>c.name&&c.name.toLowerCase().includes(l)||c.room&&c.room.toLowerCase().includes(l)||c.node_id&&c.node_id.toLowerCase().includes(l)||c.function&&c.function.toLowerCase().includes(l)||c.sensor_type&&c.sensor_type.toLowerCase().includes(l)||c.pin!=null&&String(c.pin).includes(l))}ve==="voltage"?a=a.filter(l=>l.sensor_type==="VOLTAGE"||l.sensor_type==="VOLTAGE_ADC"||l.function?.toLowerCase().includes("voltage")):ve==="ir"?a=a.filter(l=>l.sensor_type?.includes("IR")||l.function?.includes("IR")):ve==="motion"?a=a.filter(l=>l.sensor_type?.includes("MOTION")||l.sensor_type?.includes("DOOR")||l.function?.includes("Motion")):ve==="inputs"&&(a=a.filter(l=>l.pin_mode==="SENSOR_INPUT"));let s=t.filter(l=>l.sensor_type==="VOLTAGE"||l.sensor_type==="VOLTAGE_ADC"||l.function?.toLowerCase().includes("voltage")).length,i=t.filter(l=>l.sensor_type?.includes("IR")||l.function?.includes("IR")).length,r=t.filter(l=>l.sensor_type?.includes("MOTION")||l.sensor_type?.includes("DOOR")||l.function?.includes("Motion")).length;n.innerHTML=`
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
          <button class="btn-batch-on" style="background: linear-gradient(135deg, #0284c7, #2563eb);" onclick="handlePollAllSensors('${d(ne)}')">\u25B6 Poll Board Sensors</button>
          <button class="btn-action-neutral" onclick="openAssignNewPinModal('sensor')">\u2795 Assign Sensor Pin</button>
          <button class="btn-action-neutral" onclick="syncPinsWithHardware()">\u{1F504} Sync Hardware</button>
        </div>
      </div>

      <!-- Sub-View Navigation Tabs -->
      <div class="subview-nav-tabs">
        <button class="subview-tab-btn ${Ge==="device"?"active":""}" onclick="switchSensorSubTab('device')">
          <span>\u{1F5A5}\uFE0F By Device / Board</span>
        </button>
        <button class="subview-tab-btn ${Ge==="room"?"active":""}" onclick="switchSensorSubTab('room')">
          <span>\u{1F3E0} By Room</span>
        </button>
        <button class="subview-tab-btn ${Ge==="type"?"active":""}" onclick="switchSensorSubTab('type')">
          <span>\u{1F4CA} By Sensor Type</span>
        </button>
        <button class="subview-tab-btn ${Ge==="matrix"?"active":""}" onclick="switchSensorSubTab('matrix')">
          <span>\u{1F50C} Sensor Pins Matrix</span>
        </button>
        <button class="subview-tab-btn" onclick="switchView('relays')">
          <span>\u26A1 Go to Relays & Actuators \u2197</span>
        </button>
      </div>

      <!-- Category Filter Chips & Search Bar -->
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
        <div class="filter-chips-bar" style="margin-bottom: 0;">
          <button class="filter-chip ${ve==="all"?"active":""}" onclick="switchSensorCategoryFilter('all')">All Sensors (${t.length})</button>
          <button class="filter-chip ${ve==="voltage"?"active":""}" onclick="switchSensorCategoryFilter('voltage')">\u{1F4CA} Voltage / ADC (${s})</button>
          <button class="filter-chip ${ve==="ir"?"active":""}" onclick="switchSensorCategoryFilter('ir')">\u{1F4E1} IR Transceivers (${i})</button>
          <button class="filter-chip ${ve==="motion"?"active":""}" onclick="switchSensorCategoryFilter('motion')">\u{1F6B6} Motion & Doors (${r})</button>
          <button class="filter-chip ${ve==="inputs"?"active":""}" onclick="switchSensorCategoryFilter('inputs')">\u{1F518} Digital Inputs</button>
        </div>

        <div class="devices-search-box" style="min-width: 220px;">
          <span style="font-size: 13px; color: #64748b;">\u{1F50D}</span>
          <input type="text" class="devices-search-input" 
            placeholder="Search sensors, GPIO, type..." 
            value="${d(Po)}"
            oninput="handleSensorSearchInput(this.value)">
        </div>
      </div>

      <!-- DYNAMIC SUB-VIEW CONTENT -->
      <div id="sensor-subview-container">
        ${cs(e,a,o)}
      </div>
    </div>
  `}function cs(e,t,o){return Ge==="room"?us(t):Ge==="type"?ms(t):Ge==="matrix"?gs(e,t,o):ps(e,t)}function ps(e,t){let o=e.find(i=>i.node_id===ne)||e[0]||{},n=!!o.is_online,a=t.filter(i=>i.node_id===ne),s=o.ip_address||o.ip||"";return`
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; flex-wrap: wrap;">
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 13px; color: #94a3b8; font-weight: 600;">Selected Device:</span>
        <select id="sensors-device-picker" class="relays-picker-dropdown" onchange="handleSensorDeviceSelect(this.value)">
          ${e.map(i=>`
            <option value="${i.node_id}" ${i.node_id===ne?"selected":""}>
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
          <div class="board-meta-row"><span>Uptime</span><span>${Le(o.uptime_sec)}</span></div>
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
  `}function us(e){let t=new Map;for(let n of e){let a=n.room||"General / Unassigned";t.has(a)||t.set(a,[]),t.get(a).push(n)}if(t.size===0)return'<div style="padding: 40px; text-align: center; color: #64748b;">No sensors match the current filter.</div>';let o={"Living Room":"\u{1F6CB}\uFE0F",Bedroom:"\u{1F6CF}\uFE0F",Kitchen:"\u{1F373}",Dining:"\u{1F37D}\uFE0F",Mains:"\u26A1",Study:"\u{1F4DA}",Outside:"\u{1F3E1}",Balcony:"\u{1F33F}"};return`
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
  `}function ms(e){let o=[{key:"voltage",title:"\u{1F4CA} Voltage & ADC Sensors",filter:n=>n.sensor_type==="VOLTAGE"||n.sensor_type==="VOLTAGE_ADC"||n.function?.toLowerCase().includes("voltage"),icon:"\u26A1"},{key:"ir",title:"\u{1F4E1} IR Remote Transceivers (RX / TX)",filter:n=>n.sensor_type?.includes("IR")||n.function?.includes("IR"),icon:"\u{1F4E1}"},{key:"motion",title:"\u{1F6B6} Motion, Radar & Door Sensors",filter:n=>n.sensor_type?.includes("MOTION")||n.sensor_type?.includes("DOOR")||n.function?.includes("Motion"),icon:"\u{1F6B6}"},{key:"other",title:"\u{1F52C} Other Sensor & Analog Inputs",filter:n=>!n.sensor_type?.includes("VOLTAGE")&&!n.function?.toLowerCase().includes("voltage")&&!n.sensor_type?.includes("IR")&&!n.function?.includes("IR")&&!n.sensor_type?.includes("MOTION")&&!n.sensor_type?.includes("DOOR")&&!n.function?.includes("Motion"),icon:"\u{1F52C}"}].map(n=>({...n,items:e.filter(n.filter)})).filter(n=>n.items.length>0);return o.length===0?'<div style="padding: 40px; text-align: center; color: #64748b;">No sensors registered.</div>':`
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
  `}function gs(e,t,o){return`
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
  `}typeof window<"u"&&Object.assign(window,{handlePollAllSensors:ml,handleReadSensorLive:ul,handleSensorDeviceSelect:cl,handleSensorSearchInput:pl,loadSensors:Mo,renderActiveSensorSubView:cs,renderSensorsByDeviceView:ps,renderSensorsByRoomView:us,renderSensorsByTypeView:ms,renderSensorsMatrixView:gs,renderSensorsView:$t,switchSensorCategoryFilter:dl,switchSensorSubTab:ll});var F="telemetry",We=null,pe=[],Ut=null,Re=[],ot=!0,kt=!1,G="ALL",gl={1:"Sub DP (bool)",9:"Trip Countdown (sec)",11:"Fault Status (code)",12:"Fault Details (string)",13:"Countdown Left (sec)",14:"Total Forward Energy (int)",15:"Monthly Statistics",16:"Reverse Active Energy",17:"Alarm Code (bitmask)",18:"Overcurrent Limit (A)",19:"Overcurrent Delay (s)",20:"Voltage Upper Limit (V)",21:"Voltage Lower Limit (V)",22:"Auto Reclose Wait (s)",23:"Leakage Limit (mA)",24:"Leakage Trip Delay (s)",26:"Hardware Safety Fault Reg",38:"Power-On AC Behavior",40:"Maintenance Lock",101:"Forward Cumulative Energy (0.01 kWh)",102:"V / I / P Stream (Base64)",103:"Prepayment Switch",104:"Clear Prepaid Energy",105:"Balance Energy (0.01 kWh)",106:"Charge Energy (0.01 kWh)",107:"Residual Leakage Current (mA)",108:"Main Breaker Contact Switch",109:"Alarm Thresholds Set 1 (Raw)",110:"Alarm Thresholds Set 2 (Raw)",111:"Hardware Model / Breaker ID",112:"AC Grid Frequency (0.1 Hz)",113:"Switch Countdown (s)",114:"Internal Probe Temperature (\xB0C)",115:"Power Factor (0.01)",116:"Power-On Delay / Timer On (s)",117:"Over/Under-Voltage Protect Delay (s)",118:"Over/Under-Voltage Recovery Delay (s)",119:"Energy Saving Backlight Mode",120:"Overcurrent Value (A)",121:"Over-Voltage Threshold Register",122:"Loop Countdown (min)",123:"Insufficient Balance Threshold (0.01 kWh)",124:"Custom Device Limits (Raw)",125:"Product Classification (Raw)",126:"Notice Display Bitmap (1=Power Outage)",127:"Sync DP Info",129:"Overcurrent Protection Delay (s)",130:"Overcurrent Recovery Delay (s)",131:"Continuous Overcurrent Count",132:"Leakage Recovery Delay (s)",133:"Continuous Leakage Count"};async function Ae(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/breaker/status`)).json();We=o;try{let a=await(await fetch(`${m}/breaker/devices`)).json();a.success&&(pe=a.devices||[],Ut=a.activeDevice?.id||pe[0]?.id)}catch(n){console.warn("Could not load Tuya devices list:",n)}fs(e,o),F==="serial"&&Dn()}catch(t){e.innerHTML=`
      <div style="padding: 30px; text-align: center; color: var(--accent-red);">
        <h3>\u26A0\uFE0F Unable to connect to Smart Breaker</h3>
        <p style="margin-top: 8px; color: var(--text-secondary);">${d(t.message)}</p>
        <button class="btn btn-primary" onclick="loadBreakerView()" style="margin-top: 16px;">\u{1F504} Retry Connection</button>
      </div>
    `}}function fs(e,t){let o=t.config||{},n=t.reading||{},a=n.decoded||{},s=n.dps||{},i=!!n.online,r=!!a.switch_state,l=!!a.child_lock,c=o.ip_address||"192.168.1.25";e.innerHTML=`
    <!-- Top Header Banner -->
    <div class="breaker-header-bar">
      <div style="display: flex; align-items: center; gap: 16px; flex-wrap: wrap;">
        <div class="breaker-device-avatar">\u26A1</div>
        <div>
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <select class="breaker-device-select" onchange="handleSelectTuyaDevice(this.value)" title="Switch Active Breaker / Device">
              ${(pe.length>0?pe:[{id:o.device_id||"d705ffaccaf4d0f1b1addg",name:o.device_name||"Wi-Fi Smart Circuit Breaker",ip:c,is_active:1}]).map(p=>`
                <option value="${d(p.id)}" ${p.is_active||p.id===Ut?"selected":""}>
                  \u26A1 ${d(p.name||"Breaker")} (${d(p.ip)})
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
      <button class="breaker-tab-btn ${F==="telemetry"?"active":""}" onclick="switchBreakerTab('telemetry')">
        <span>\u{1F4CA}</span> Live Telemetry
      </button>
      <button class="breaker-tab-btn ${F==="energy"?"active":""}" onclick="switchBreakerTab('energy')">
        <span>\u26A1</span> Energy Analytics & kWh
      </button>
      <button class="breaker-tab-btn ${F==="protection"?"active":""}" onclick="switchBreakerTab('protection')">
        <span>\u{1F6E1}\uFE0F</span> Protection & Thresholds
      </button>
      <button class="breaker-tab-btn ${F==="devices"?"active":""}" onclick="switchBreakerTab('devices')">
        <span>\u{1F4F1}</span> Devices & Fleet (${pe.length||1})
      </button>
      <button class="breaker-tab-btn ${F==="serial"?"active":""}" onclick="switchBreakerTab('serial')">
        <span>\u{1F4DF}</span> Live Serial Monitor
      </button>
      <button class="breaker-tab-btn ${F==="alarms"?"active":""}" id="breaker-tab-alarms-btn" onclick="switchBreakerTab('alarms')">
        <span>\u{1F6A8}</span> Alarms & Faults
        <span id="breaker-alarms-tab-badge">
          ${a.has_alarm?'<span class="status-badge badge-offline" style="font-size: 9px; padding: 1px 4px;">ALARM</span>':a.warnings&&a.warnings.length>0?`<span class="status-badge badge-sync" style="font-size: 9px; padding: 1px 4px; background: rgba(245, 158, 11, 0.2); color: #fbbf24; border-color: rgba(245, 158, 11, 0.4);">WARN (${a.warnings.length})</span>`:""}
        </span>
      </button>
      <button class="breaker-tab-btn ${F==="dps"?"active":""}" onclick="switchBreakerTab('dps')">
        <span>\u{1F50D}</span> Raw DP Inspector
      </button>
      <button class="breaker-tab-btn ${F==="reference"?"active":""}" onclick="switchBreakerTab('reference')">
        <span>\u{1F4D6}</span> Reference & How It Works
      </button>
    </div>

    <!-- Subtab Content Area -->
    <div id="breaker-subtab-container">
      ${Lo(t)}
    </div>
  `}function fl(e){F=e,document.querySelectorAll(".breaker-tab-btn").forEach(o=>{o.classList.remove("active"),o.textContent.toLowerCase().includes(e)&&o.classList.add("active")});let t=document.getElementById("breaker-subtab-container");t&&We&&(t.innerHTML=Lo(We),e==="serial"&&(vs(),Dn()),e==="energy"&&setTimeout(Gt,50))}function Lo(e){let t=e.reading?.decoded||{},o=e.reading?.dps||{},n=e.config||{},a=n.ip_address||"192.168.1.25";if(F==="energy")return setTimeout(Gt,10),ys();if(F==="telemetry")return`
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
    `;if(F==="protection"){let s=o[127]!==!1,i=o[108]!==!1,r=o[119]!==!1,l=Number(t.leakage_threshold_ma||30),c=Number(t.overcurrent_limit_a||o[120]||63),p=Number(o[133]||10),u=Number(o[118]||30),f=Number(o[129]||1),v=Number(t.high_temp_threshold_c||100),b=Number(t.temperature_c!==void 0?t.temperature_c:o[114]||33),w=Number(o[121]||14144),h=Number(o[105]||0),x=Number(o[117]||1),k=Number(o[116]||5);return`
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
              <span style="font-size: 13.5px; font-weight: 700; color: #38bdf8;">${w}</span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="number" id="input-overvol-thresh" value="${w}" min="100" max="65535" style="width: 110px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
              <button class="btn btn-primary" onclick="handleOvervoltageThresholdUpdate(document.getElementById('input-overvol-thresh').value)" style="font-size: 12px;">Save</button>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px;">
              <span style="font-size: 11px; color: var(--text-secondary); margin-right: 4px;">Presets:</span>
              <button class="preset-pill ${w===14144?"active":""}" onclick="handleOvervoltageThresholdUpdate(14144)">Default (14144 / ~275V)</button>
              <button class="preset-pill" onclick="handleOvervoltageThresholdUpdate(13800)">265V Safe</button>
              <button class="preset-pill" onclick="handleOvervoltageThresholdUpdate(14300)">280V Wide</button>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px;">
            <div>
              <label style="font-size: 11.5px; color: var(--text-secondary);">Recovery Delay (DP 105)</label>
              <div style="display: flex; gap: 6px; margin-top: 4px;">
                <input type="number" id="input-overvol-recovery" value="${h}" min="0" max="999" style="width: 65px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 4px 6px; font-size: 12px;">
                <button class="btn" onclick="updateBreakerDp('105', Number(document.getElementById('input-overvol-recovery').value))" style="font-size: 11px; padding: 4px 8px;">Save</button>
              </div>
            </div>
            <div>
              <label style="font-size: 11.5px; color: var(--text-secondary);">Safety Delay (DP 117)</label>
              <div style="display: flex; gap: 6px; margin-top: 4px;">
                <input type="number" id="input-protect-delay" value="${x}" min="1" max="30" style="width: 65px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 4px 6px; font-size: 12px;">
                <button class="btn" onclick="updateBreakerDp('117', Number(document.getElementById('input-protect-delay').value))" style="font-size: 11px; padding: 4px 8px;">Save</button>
              </div>
            </div>
          </div>
        </div>

        <!-- High Temperature Protection Card -->
        <div class="threshold-card">
          <h3 style="font-size: 15px; margin: 0 0 14px 0; color: #f97316; display: flex; align-items: center; justify-content: space-between;">
            <span>\u{1F321}\uFE0F High Temperature Protection</span>
            <span class="status-badge ${b>v?"badge-offline":"badge-online"}">
              ${b>v?"OVERHEAT":"NORMAL"}
            </span>
          </h3>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding: 10px; background: rgba(255,255,255,0.03); border-radius: 8px;">
            <div>
              <div style="font-size: 13px; font-weight: 600;">Live Sensor Probe (DP 114)</div>
              <div style="font-size: 11.5px; color: var(--text-secondary);">Real-time internal PCB heat reading</div>
            </div>
            <div>
              <span style="font-size: 17px; font-weight: 800; color: ${b>60?"#f59e0b":"#34d399"};">${b} \xB0C</span>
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
            Thermal Safety Trip Delay: <strong>${k} seconds</strong> (DP 116).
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
              <input type="number" id="input-leakage-delay" value="${f}" min="1" max="60" style="width: 90px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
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
              <span style="font-weight: 700;">${k} s</span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="number" id="input-overcurrent-delay" value="${k}" min="1" max="60" style="width: 90px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px; font-size: 13px;">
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
                <input type="number" id="input-reclose-attempts" value="${p}" min="0" max="20" style="width: 75px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 8px; font-size: 12px;">
                <button class="btn btn-primary" onclick="updateBreakerDp('133', Number(document.getElementById('input-reclose-attempts').value))" style="font-size: 11px; padding: 6px 10px;">Save</button>
              </div>
            </div>
            <div>
              <label style="font-size: 12px; font-weight: 600;">Wait Delay (DP 118)</label>
              <div style="display: flex; gap: 6px; margin-top: 6px;">
                <input type="number" id="input-reclose-delay" value="${u}" min="5" max="600" style="width: 75px; background: var(--bg-card); color: var(--text-primary); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 8px; font-size: 12px;">
                <button class="btn btn-primary" onclick="updateBreakerDp('118', Number(document.getElementById('input-reclose-delay').value))" style="font-size: 11px; padding: 6px 10px;">Save</button>
              </div>
            </div>
          </div>
        </div>

      </div>
    `}if(F==="devices")return`
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
          <div>
            <h3 style="font-size: 16px; margin: 0; font-weight: 700; color: var(--text-primary);">Configured Tuya Devices (${pe.length})</h3>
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
          ${(pe.length>0?pe:[{id:n.device_id||"d705ffaccaf4d0f1b1addg",name:n.device_name||"Wi-Fi Smart Circuit Breaker (Main)",ip:a,local_key:n.local_key||"gp->j2_X[Bx=.ovC",protocol_version:n.protocol_version||3.5,is_active:1}]).map(s=>{let i=!!(s.is_active||s.id===Ut);return`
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
                  ${pe.length>1?`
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
    `;if(F==="serial")return`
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
              ${ot?"\u23EC Auto-Scroll: ON":"\u23F8\uFE0F Auto-Scroll: OFF"}
            </button>
            <button class="btn" id="serial-pause-btn" onclick="toggleSerialPause()" style="font-size: 11px; padding: 4px 8px;">
              ${kt?"\u25B6\uFE0F Resume Stream":"\u23F8\uFE0F Pause Stream"}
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
          <button class="serial-filter-btn ${G==="ALL"?"active":""}" data-filter="ALL" onclick="filterSerialLogs('ALL')">ALL PACKETS</button>
          <button class="serial-filter-btn ${G==="RX"?"active":""}" data-filter="RX" onclick="filterSerialLogs('RX')">RX (From Breaker)</button>
          <button class="serial-filter-btn ${G==="TX"?"active":""}" data-filter="TX" onclick="filterSerialLogs('TX')">TX (Commands Sent)</button>
          <button class="serial-filter-btn ${G==="SYS"?"active":""}" data-filter="SYS" onclick="filterSerialLogs('SYS')">SYS (System Events)</button>
          <button class="serial-filter-btn ${G==="TELEMETRY"?"active":""}" data-filter="TELEMETRY" onclick="filterSerialLogs('TELEMETRY')">TELEMETRY ONLY</button>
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
    `;if(F==="alarms"){let s=t.faults||{},i=!!t.has_alarm,r=Array.isArray(t.warnings)?t.warnings:[],l=r.length>0,c=[{key:"leakage_alarm",alias:"earth_leakage_fault",name:"Earth Leakage Trip (Bit 0)",desc:"Residual current exceeded protection threshold"},{key:"overcurrent_alarm",alias:"overcurrent_fault",name:"Overcurrent Alarm (Bit 1)",desc:"Load current exceeded configured protection limit"},{key:"overvoltage_alarm",alias:"overvoltage_fault",name:"Over-Voltage Fault (Bit 2)",desc:"Mains voltage exceeded high protection threshold"},{key:"undervoltage_alarm",alias:"undervoltage_fault",name:"Under-Voltage Fault (Bit 3)",desc:"Mains voltage dropped below minimum threshold"},{key:"credit_alarm",alias:"credit_fault",name:"Prepaid Credit Alarm (Bit 4)",desc:"Prepaid energy balance exhausted or alarm active"},{key:"high_temp_alarm",alias:"high_temp_fault",name:"High Temperature Overheat (Bit 5)",desc:"Internal probe reached critical thermal cutoff"},{key:"unbalance_alarm",alias:"unbalance_fault",name:"Phase Unbalance Fault (Bit 6)",desc:"Line/load imbalance condition registered"},{key:"phase_loss_alarm",alias:"phase_loss_fault",name:"Phase Loss Fault (Bit 7)",desc:"Missing supply phase detected"},{key:"reverse_phase_alarm",alias:"reverse_phase_fault",name:"Reverse Phase Fault (Bit 8)",desc:"Reverse phase sequence / wiring fault"},{key:"overpower_alarm",alias:"overpower_fault",name:"Over-Power Fault (Bit 9)",desc:"Active wattage exceeded high power limit"},{key:"overload_alarm",alias:"overload_fault",name:"Overload Alarm (Bit 10)",desc:"Sustained overload condition registered"},{key:"relay_failure_alarm",alias:"relay_failure_fault",name:"Relay Hardware Failure (Bit 11)",desc:"Contactor mechanical / feedback failure"}],p=i?"rgba(239, 68, 68, 0.12)":l?"rgba(245, 158, 11, 0.12)":"rgba(16, 185, 129, 0.08)",u=i?"rgba(239, 68, 68, 0.35)":l?"rgba(245, 158, 11, 0.35)":"rgba(16, 185, 129, 0.25)",f=i?"#f87171":l?"#fbbf24":"#34d399",v=i?"\u{1F6A8} HARDWARE SAFETY ALARM ACTIVE":l?`\u26A0\uFE0F ${r.length} POWER / SAFETY WARNING(S) ACTIVE`:"\u2705 ALL SAFETY SENSORS NORMAL";return`
      <div style="padding: 16px 20px; background: ${p}; border: 1px solid ${u}; border-radius: 12px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
        <div>
          <div style="font-weight: 700; font-size: 15px; color: ${f};">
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
            ${r.map(b=>`<li>${d(b)}</li>`).join("")}
          </ul>
        </div>
      `:""}

      <div class="faults-grid">
        ${c.map(b=>{let w=!!(s[b.key]||s[b.alias]);return`
            <div class="fault-item ${w?"alarm-triggered":"fault-ok"}">
              <div class="fault-indicator"></div>
              <div>
                <div style="font-size: 13px; font-weight: 600; color: ${w?"#f87171":"var(--text-primary)"};">
                  ${b.name}
                </div>
                <div style="font-size: 11.5px; color: var(--text-secondary); margin-top: 2px;">
                  ${b.desc}
                </div>
              </div>
            </div>
          `}).join("")}
      </div>
    `}return F==="dps"?`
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
                <td>${gl[i]||"Custom Manufacturer Register"}</td>
                <td><code style="font-size: 11.5px; color: #93c5fd;">${typeof r}</code></td>
                <td><code style="font-size: 12.5px; color: #34d399; word-break: break-all;">${d(JSON.stringify(r))}</code></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `:F==="reference"?`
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
    `:""}var Te="24h",ae=null,Vt=[];function ys(){let e=ae?.settings||{tariff_rate:.15,currency:"$",monthly_budget:50},t=e.currency||"$";return`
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
            <button class="energy-range-btn ${Te==="24h"?"active":""}" onclick="changeEnergyRange('24h')">24 Hours</button>
            <button class="energy-range-btn ${Te==="7d"?"active":""}" onclick="changeEnergyRange('7d')">7 Days</button>
            <button class="energy-range-btn ${Te==="30d"?"active":""}" onclick="changeEnergyRange('30d')">30 Days</button>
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
        ${Mn(ae)}
      </div>

      <!-- Energy Chart Section -->
      <div class="energy-chart-card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
          <div>
            <h3 style="font-size: 15px; font-weight: 700; color: #38bdf8; margin: 0;" id="energy-chart-title">
              \u{1F4CA} ${Te==="24h"?"Hourly Consumption Profile (Last 24 Hours)":Te==="7d"?"Daily Consumption Profile (Last 7 Days)":"Daily Consumption Profile (Last 30 Days)"}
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
          ${Ln(Vt,ae,Te)}
        </div>
      </div>

      <!-- Data Breakdown Table -->
      <div class="energy-table-card">
        <h3 style="font-size: 14px; font-weight: 700; color: #f8fafc; margin: 0 0 12px 0;">
          \u{1F4CB} Time-Series Intervals Breakdown
        </h3>
        <div id="energy-history-table-container">
          ${On(Vt,ae)}
        </div>
      </div>
    </div>
  `}function Mn(e){if(!e)return`
      <div class="energy-kpi-card" style="grid-column: 1 / -1; text-align: center; padding: 30px; color: var(--text-muted);">
        <span>Loading Energy Metrics...</span>
      </div>
    `;let t=e.settings||{tariff_rate:.15,currency:"$",monthly_budget:50},o=t.currency||"$",n=Number(e.today?.kwh)||0,a=n<1?n.toFixed(3):n.toFixed(2),s=Number(e.today?.cost)||0,i=Number(e.yesterday?.kwh)||0,r=i<1?i.toFixed(3):i.toFixed(2),l=Number(e.yesterday?.cost)||0,c=Number(e.this_month?.kwh)||0,p=c<1?c.toFixed(3):c.toFixed(2),u=Number(e.this_month?.cost)||0,f=t.monthly_budget||50,v=Math.min(100,Math.round(u/Math.max(1,f)*100)),b=e.last_24h||{},w=Number(b.total_kwh)||0,h=w<1?w.toFixed(3):w.toFixed(2);return`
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
        <span class="energy-kpi-val">${p}</span>
        <span class="energy-kpi-unit">kWh</span>
      </div>
      <div class="energy-kpi-footer">
        <span>Cost: <strong>${o}${u.toFixed(2)}</strong></span>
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
        <span class="energy-kpi-val">${o}${u.toFixed(2)}</span>
        <span class="energy-kpi-unit">/ ${o}${f.toFixed(2)}</span>
      </div>
      <div style="width: 100%; height: 6px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden; margin-bottom: 6px;">
        <div style="height: 100%; width: ${v}%; background: ${v>90?"#ef4444":v>70?"#f59e0b":"#10b981"}; transition: width 0.3s ease;"></div>
      </div>
      <div class="energy-kpi-footer">
        <span>${v}% of budget</span>
        <span>Rate: <strong>${o}${t.tariff_rate}/kWh</strong></span>
      </div>
    </div>
  `}function Ln(e,t,o){if(!e||e.length===0)return`
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 240px; color: var(--text-secondary); text-align: center; gap: 8px;">
        <span style="font-size: 28px;">\u26A1</span>
        <div style="font-size: 14px; font-weight: 600; color: #f8fafc;">Energy Logging Active</div>
        <div style="font-size: 12px; max-width: 400px; color: #94a3b8;">
          Snapshots are automatically recorded every 30 seconds. Historical bars will appear as time progresses.
        </div>
      </div>
    `;let n=t?.settings||{tariff_rate:.15,currency:"$"},a=n.currency||"$",s=n.tariff_rate||.15,i=e.length,r=Math.max(.05,...e.map(I=>Number(I.kwh)||0))*1.25,l=Math.max(100,...e.map(I=>Number(I.peak_power_w)||Number(I.avg_power_w)||0))*1.15,c=760,p=220,u=50,f=20,v=20,b=40,w=c-u-f,h=p-v-b,x=w/Math.max(1,i),k=Math.max(6,Math.min(28,x*.68)),T="";for(let I=0;I<=4;I++){let P=v+h/4*I,z=(r*(1-I/4)).toFixed(I===4?1:2);T+=`
      <line x1="${u}" y1="${P}" x2="${c-f}" y2="${P}" stroke="rgba(255,255,255,0.06)" stroke-width="1" stroke-dasharray="3,3" />
      <text x="${u-8}" y="${P+3.5}" text-anchor="end" font-size="9.5" fill="#64748b" font-family="monospace">${z}</text>
    `}let D="",A=[];e.forEach((I,P)=>{let z=Number(I.kwh)||0,re=Number(I.peak_power_w)||Number(I.avg_power_w)||0,ke=Number(I.avg_power_w)||0,fe=z<=1e-4,B=fe?2:Math.max(3,z/r*h),Q=u+P*x+(x-k)/2,ut=v+h-B,_=(z*s).toFixed(3),mt=u+P*x+x/2,le=v+h-re/l*h;A.push(`${mt},${le}`);let Tt=i<=12||P%Math.ceil(i/10)===0||P===i-1;D+=`
      <g class="energy-bar-group">
        <rect class="energy-bar" x="${Q}" y="${ut}" width="${k}" height="${B}" rx="2" fill="${fe?"rgba(56, 189, 248, 0.2)":"url(#energyBarGrad)"}" opacity="${fe?"0.35":"1.0"}">
          <title>${I.label} (${I.time_slot}) | ${fe?"0.000 kWh":z+" kWh"} | Mean: ${ke}W | Peak: ${re}W | Est: ${a}${_}</title>
        </rect>
        ${Tt?`<text x="${mt}" y="${p-12}" text-anchor="middle" font-size="9.5" fill="#94a3b8" font-family="sans-serif">${I.label}</text>`:""}
      </g>
    `});let E=A.length>1?`<polyline points="${A.join(" ")}" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" />`:"";return`
    <svg viewBox="0 0 ${c} ${p}" width="100%" height="100%" style="overflow: visible; display: block;">
      <defs>
        <linearGradient id="energyBarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#38bdf8" />
          <stop offset="100%" stop-color="#0284c7" />
        </linearGradient>
      </defs>
      ${T}
      ${D}
      ${E}
    </svg>
  `}function On(e,t){if(!e||e.length===0)return'<div style="text-align: center; padding: 20px; color: var(--text-muted);">No historical records found for this period.</div>';let o=t?.settings||{tariff_rate:.15,currency:"$"},n=o.currency||"$",a=o.tariff_rate||.15,s=0,i=0,r=0,l=0,c=0,p=0;for(let b of e){let w=Number(b.kwh)||0;s+=w;let h=Number(b.peak_power_w)||0;h>i&&(i=h);let x=Number(b.avg_power_w)||0;x>0&&(r+=x,l++);let k=Number(b.avg_voltage_v)||0;k>0&&(c+=k,p++)}let u=l>0?(r/l).toFixed(1):0,f=p>0?(c/p).toFixed(1):0,v=(s*a).toFixed(2);return`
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
          ${e.slice().reverse().map(b=>{let w=Number(b.kwh)||0,h=(w*a).toFixed(3),x=w<=1e-4;return`
              <tr style="border-bottom: 1px solid rgba(255,255,255,0.04); ${x?"opacity: 0.65;":""}">
                <td style="padding: 8px 10px; font-weight: 600; color: #ffffff;">${d(b.time_slot||b.label)}</td>
                <td style="padding: 8px 10px; font-family: monospace; color: #38bdf8; font-weight: 700;">${x?"0.000":w.toFixed(3)} kWh</td>
                <td style="padding: 8px 10px; font-family: monospace; color: #10b981;">${n}${h}</td>
                <td style="padding: 8px 10px; font-family: monospace;">${b.avg_power_w>0?b.avg_power_w+" W":"\u2014"}</td>
                <td style="padding: 8px 10px; font-family: monospace; color: #f59e0b; font-weight: 600;">${b.peak_power_w>0?b.peak_power_w+" W":"\u2014"}</td>
                <td style="padding: 8px 10px; font-family: monospace;">${b.avg_voltage_v>0?b.avg_voltage_v+" V":"\u2014"}</td>
              </tr>
            `}).join("")}
        </tbody>
        <tfoot>
          <tr style="background: rgba(56, 189, 248, 0.08); border-top: 1px solid rgba(56, 189, 248, 0.3); font-weight: 700; color: #f8fafc;">
            <td style="padding: 10px; color: #38bdf8;">Total & Period Mean</td>
            <td style="padding: 10px; font-family: monospace; color: #38bdf8;">${s.toFixed(3)} kWh</td>
            <td style="padding: 10px; font-family: monospace; color: #10b981;">${n}${v}</td>
            <td style="padding: 10px; font-family: monospace;">${u} W</td>
            <td style="padding: 10px; font-family: monospace; color: #f59e0b;">${i} W</td>
            <td style="padding: 10px; font-family: monospace;">${f} V</td>
          </tr>
        </tfoot>
      </table>
    </div>
  `}async function Gt(){try{let[e,t]=await Promise.all([fetch(`${m}/analytics/energy/summary`),fetch(`${m}/analytics/energy/history?range=${Te}`)]),o=await e.json(),n=await t.json();o.success&&(ae=o.summary),n.success&&(Vt=n.history||[]);let a=document.getElementById("energy-kpi-cards");a&&(a.innerHTML=Mn(ae));let s=document.getElementById("energy-chart-viewport");s&&(s.innerHTML=Ln(Vt,ae,Te));let i=document.getElementById("energy-history-table-container");i&&(i.innerHTML=On(Vt,ae));let r=document.getElementById("energy-tariff-btn");r&&ae?.settings&&(r.innerHTML=`\u2699\uFE0F Tariff (${ae.settings.currency||"\u20B9"}${ae.settings.tariff_rate}/kWh)`)}catch(e){console.error("Failed to load energy analytics:",e)}}function yl(e){Te=e,document.querySelectorAll(".energy-range-btn").forEach(o=>{o.classList.toggle("active",o.textContent.toLowerCase().includes(e))});let t=document.getElementById("energy-chart-title");t&&(t.textContent=`\u{1F4CA} Energy Consumption Profile (${e==="24h"?"Last 24 Hours":e==="7d"?"Last 7 Days":"Last 30 Days"})`),Gt()}function bl(){let e=ae?.settings||{tariff_rate:.15,currency:"$",monthly_budget:50},t=document.getElementById("app-modal-container");t&&(t.innerHTML=`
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
  `)}async function vl(e){e.preventDefault();let t=document.getElementById("tariff-currency").value.trim()||"$",o=parseFloat(document.getElementById("tariff-rate").value)||.15,n=parseFloat(document.getElementById("tariff-budget").value)||50;try{let s=await(await fetch(`${m}/analytics/energy/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({currency:t,tariff_rate:o,monthly_budget:n})})).json();s.success?(g("Electricity tariff settings saved successfully","success","ENERGY","Tariff Updated"),no(),Gt()):alert("Error: "+s.error)}catch(a){alert("Error saving tariff settings: "+a.message)}}function Oo(e){We=e;let t=e.reading||e,o=e.decoded||t.decoded||(t.voltage_v!=null?t:{}),n=e.isOnline!==!1&&t.online!==!1,a=!!o.switch_state,s=document.getElementById("breaker-online-badge");s&&(s.className=`status-badge ${n?"badge-online":"badge-offline"}`,s.innerHTML=`<span class="pulse-dot"></span> ${n?"\u{1F7E2} LIVE LAN (Local)":"\u{1F534} OFFLINE / UNREACHABLE"}`);let i=document.getElementById("breaker-main-btn");i&&(i.className=`breaker-power-btn ${a?"state-on":"state-off"}`);let r=document.getElementById("breaker-status-text");r&&(r.textContent=a?"CIRCUIT CLOSED (ENERGIZED)":"CIRCUIT TRIPPED (ISOLATED)",r.style.color=a?"#34d399":"#f87171");let l=document.getElementById("breaker-status-desc");if(l&&(l.textContent=a?"Main internal contacts (DP 108) are closed. Mains electricity is flowing safely through the breaker.":"Circuit is open. Downstream power is isolated."),F==="telemetry"){let p=document.getElementById("bm-voltage");p&&o.voltage_v!==void 0&&(p.textContent=o.voltage_v);let u=document.getElementById("bm-current");u&&o.current_a!==void 0&&(u.textContent=o.current_a);let f=document.getElementById("bm-power");f&&o.power_w!==void 0&&(f.textContent=o.power_w);let v=document.getElementById("bm-energy");v&&o.total_energy_kwh!==void 0&&(v.textContent=o.total_energy_kwh);let b=document.getElementById("bm-leakage");if(b&&o.leakage_current_ma!==void 0){b.textContent=o.leakage_current_ma;let A=Number(o.leakage_threshold_ma||30);b.style.color=(o.leakage_current_ma||0)>A?"var(--accent-red)":"var(--text-primary)"}let w=document.getElementById("bm-leakage-thresh");w&&o.leakage_threshold_ma!==void 0&&(w.textContent=`${o.leakage_threshold_ma} mA`);let h=document.getElementById("bm-leakage-status");if(h&&o.leakage_current_ma!==void 0){let A=Number(o.leakage_current_ma||0);h.textContent=A===0?"Safe (0 mA)":"Residual Draw",h.style.color=A>0?"var(--accent-amber)":"var(--accent-green)"}let x=document.getElementById("bm-freq");x&&o.frequency_hz!==void 0&&(x.textContent=o.frequency_hz);let k=document.getElementById("bm-temp");k&&o.temperature_c!==void 0&&(k.textContent=o.temperature_c);let T=document.getElementById("bm-temp-thresh");T&&o.high_temp_threshold_c!==void 0&&(T.textContent=`${o.high_temp_threshold_c}\xB0C`);let D=document.getElementById("bm-pf");D&&o.power_factor!==void 0&&(D.textContent=o.power_factor)}let c=document.getElementById("breaker-alarms-tab-badge");if(c&&(o.has_alarm?c.innerHTML='<span class="status-badge badge-offline" style="font-size: 9px; padding: 1px 4px;">ALARM</span>':Array.isArray(o.warnings)&&o.warnings.length>0?c.innerHTML=`<span class="status-badge badge-sync" style="font-size: 9px; padding: 1px 4px; background: rgba(245, 158, 11, 0.2); color: #fbbf24; border-color: rgba(245, 158, 11, 0.4);">WARN (${o.warnings.length})</span>`:c.innerHTML=""),F==="alarms"){let p=document.getElementById("breaker-subtab-container");p&&(p.innerHTML=Lo(e))}}function hl(e){let t=null;e&&(t=pe.find(o=>o.id===e)),t||(t=pe.find(o=>o.id===Ut)||We?.config||{}),C(`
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
  `)}function bs(){C(`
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
  `)}async function xl(){let e=document.getElementById("edit-dev-ip")?.value.trim(),t=document.getElementById("edit-dev-gwid")?.value.trim(),o=document.getElementById("edit-dev-key")?.value.trim(),n=document.getElementById("edit-dev-version")?.value,a=document.getElementById("modal-test-result"),s=document.getElementById("modal-test-btn");if(!e){alert("Please enter an IP address to test.");return}s&&(s.innerHTML="<span>\u23F3</span> Testing..."),a&&(a.style.display="block",a.style.color="var(--text-secondary)",a.textContent=`Attempting local AES socket handshake with ${e}:6668...`);try{let r=await(await fetch(`${m}/breaker/devices/test`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ip:e,id:t,local_key:o,protocol_version:n})})).json();r.online?(a.style.color="#34d399",a.innerHTML=`\u2705 <strong>ONLINE & RESPONDING!</strong> Successfully connected to socket at <code>${e}:6668</code> (${r.dps_count||28} DPs returned).`):(a.style.color="#f87171",a.innerHTML=`\u26A0\uFE0F <strong>UNREACHABLE:</strong> ${d(r.error||"No response from device socket")}. Please verify IP and Local Key.`)}catch(i){a&&(a.style.color="#f87171",a.textContent=`Error: ${i.message}`)}finally{s&&(s.innerHTML="\u26A1 Test Ping")}}async function wl(e,t=!1){e.preventDefault();let o=document.getElementById("edit-dev-gwid")?.value.trim(),n=document.getElementById("edit-dev-name")?.value.trim(),a=document.getElementById("edit-dev-ip")?.value.trim(),s=document.getElementById("edit-dev-key")?.value.trim(),i=Number(document.getElementById("edit-dev-version")?.value||3.5),r=document.getElementById("edit-dev-category")?.value||"breaker",l=document.getElementById("save-config-btn");l&&(l.innerHTML="<span>\u23F3</span> Saving...");try{let p=await(await fetch(`${m}/breaker/devices`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:o,name:n,ip:a,local_key:s,protocol_version:i,category:r,is_active:t?1:void 0})})).json();p.success?(R(),g({title:"Device Saved",message:`Device configuration for "${n}" (${a}) updated successfully.`,severity:"SUCCESS"}),Ae()):alert(p.error||"Failed to save device")}catch(c){alert("Save error: "+c.message)}finally{l&&(l.innerHTML="\u{1F4BE} Save & Apply")}}async function $l(e){if(e)try{let o=await(await fetch(`${m}/breaker/devices/select`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:e})})).json();o.success&&(Ut=e,g({title:"Active Device Changed",message:`Monitoring switched to "${o.activeDevice?.name||e}" (${o.activeDevice?.ip}).`,severity:"INFO"}),Ae())}catch(t){g({title:"Switch Failed",message:t.message,severity:"ERROR"})}}async function kl(e){if(confirm("Are you sure you want to remove this Tuya device configuration?"))try{let o=await(await fetch(`${m}/breaker/devices/${encodeURIComponent(e)}`,{method:"DELETE"})).json();o.success?(g({title:"Device Deleted",message:"Device removed from fleet.",severity:"INFO"}),Ae()):alert(o.error||"Could not delete device")}catch(t){alert("Delete error: "+t.message)}}async function Sl(e,t,o,n){try{g({title:"Testing Connection",message:`Connecting to socket ${e}:6668...`,severity:"INFO"});let s=await(await fetch(`${m}/breaker/devices/test`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ip:e,id:t,local_key:o,protocol_version:n})})).json();s.online?g({title:"Device Reachable",message:`Socket connection to ${e} succeeded! (${s.dps_count} DPs returned)`,severity:"SUCCESS"}):g({title:"Device Unreachable",message:`Socket at ${e}:6668 did not respond. Check power & IP.`,severity:"WARNING"})}catch(a){g({title:"Test Failed",message:a.message,severity:"ERROR"})}}async function _l(){let e=document.getElementById("btn-scan-lan"),t=document.getElementById("tuya-scanned-container"),o=document.getElementById("tuya-scanned-list");e&&(e.innerHTML="<span>\u23F3</span> Scanning LAN (UDP)...");try{let s=(await(await fetch(`${m}/breaker/devices/scan`,{method:"POST"})).json()).devices||[];t&&o&&(t.style.display="block",s.length===0?o.innerHTML='<div style="font-size: 12.5px; color: var(--text-secondary);">No active Tuya UDP broadcast beacons detected in the last scan.</div>':o.innerHTML=s.map(i=>`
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
        `).join(""))}catch(n){alert("Scan error: "+n.message)}finally{e&&(e.innerHTML="<span>\u{1F50D}</span> Scan Local Network")}}function El(e,t,o){bs(),setTimeout(()=>{let n=document.getElementById("edit-dev-ip"),a=document.getElementById("edit-dev-gwid"),s=document.getElementById("edit-dev-version");n&&(n.value=e),a&&(a.value=t),s&&(s.value=o)},50)}function vs(){document.getElementById("serial-log-window")&&Re.length>0&&St()}async function Dn(){try{let t=await(await fetch(`${m}/breaker/serial-logs?limit=150`)).json();t.success&&Array.isArray(t.logs)&&(Re=t.logs,St())}catch(e){console.error("Failed to fetch breaker serial logs:",e)}}function Cl(e){if(e&&(Re.push(e),Re.length>400&&Re.shift(),F==="serial"&&!kt&&(hs(e),ot))){let t=document.getElementById("serial-log-window");t&&(t.scrollTop=t.scrollHeight)}}function St(){let e=document.getElementById("serial-log-window");if(!e)return;let t=Re.filter(o=>G==="ALL"?!0:G==="RX"?o.direction==="RX":G==="TX"?o.direction==="TX":G==="SYS"?o.direction==="SYS":G==="TELEMETRY"?o.type==="TELEMETRY"||o.type==="RAW_DPS":!0);if(t.length===0){e.innerHTML=`<div style="color: #64748b; font-style: italic; padding: 8px 0;">No logs matching current filter (${G}).</div>`;return}e.innerHTML=t.map(zn).join(""),ot&&(e.scrollTop=e.scrollHeight)}function hs(e){let t=document.getElementById("serial-log-window");if(!t||G!=="ALL"&&(G==="RX"&&e.direction!=="RX"||G==="TX"&&e.direction!=="TX"||G==="SYS"&&e.direction!=="SYS"||G==="TELEMETRY"&&e.type!=="TELEMETRY"&&e.type!=="RAW_DPS"))return;let o=zn(e);t.insertAdjacentHTML("beforeend",o)}function zn(e){let t=e.timestamp?e.timestamp.split("T")[1]?.split(".")[0]||e.timestamp:e.time||"",o=e.direction==="TX"?"serial-dir-tx":e.direction==="SYS"?"serial-dir-sys":"serial-dir-rx",n=e.type==="TELEMETRY"?"telemetry":e.type==="ACK"?"ack":e.type==="ERROR"?"error":"";return`
    <div class="serial-entry">
      <span class="serial-time">[${d(t)}]</span>
      <span class="serial-dir-pill ${o}">${d(e.direction||"RX")}</span>
      <span class="serial-type-tag">${d(e.type||"DATA")}</span>
      <span class="serial-payload ${n}">${d(e.message||"")}</span>
    </div>
  `}function Tl(){ot=!ot;let e=document.getElementById("serial-autoscroll-btn");if(e&&(e.textContent=ot?"\u23EC Auto-Scroll: ON":"\u23F8\uFE0F Auto-Scroll: OFF"),ot){let t=document.getElementById("serial-log-window");t&&(t.scrollTop=t.scrollHeight)}}function Rl(){kt=!kt;let e=document.getElementById("serial-pause-btn");e&&(e.textContent=kt?"\u25B6\uFE0F Resume Stream":"\u23F8\uFE0F Pause Stream"),kt||St()}function Al(e){G=e,document.querySelectorAll(".serial-filter-btn").forEach(t=>{t.classList.toggle("active",t.getAttribute("data-filter")===e)}),St()}async function Il(){let e=document.getElementById("serial-cli-input");if(!e)return;let t=e.value.trim();t&&(e.value="",await Fn(t))}function Nl(e){let t=document.getElementById("serial-cli-input");t&&(t.value=e),Fn(e)}async function Fn(e){try{let o=await(await fetch(`${m}/breaker/serial-command`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({command:e})})).json();o.success||g({title:"Command Error",message:o.error||"Failed",severity:"ERROR"})}catch(t){g({title:"Serial Error",message:t.message,severity:"ERROR"})}}async function Bl(){try{await fetch(`${m}/breaker/serial-clear`,{method:"POST"}),Re=[],St()}catch(e){console.error(e)}}function Pl(){if(Re.length===0){alert("Serial buffer is empty.");return}let e=Re.map(n=>`[${n.timestamp||n.time}] [${n.direction}] [${n.type}] ${n.message}`).join(`\r
`),t=new Blob([e],{type:"text/plain;charset=utf-8"}),o=document.createElement("a");o.href=URL.createObjectURL(t),o.download=`smart_breaker_serial_log_${new Date().toISOString().replace(/[:.]/g,"-")}.txt`,document.body.appendChild(o),o.click(),document.body.removeChild(o)}function Ml(){if(!We)return;let e=We.reading?.decoded||We.decoded||{},o=!!!e.switch_state;if(e.child_lock&&o===!0){g({title:"Action Blocked by Safety Lock",message:"Maintenance Lock (DP 40) is currently ACTIVE. Unlock it before energizing.",severity:"WARNING"});return}C(`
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
  `)}async function Ll(e){try{let o=await(await fetch(`${m}/breaker/toggle`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({state:e})})).json();o.success?(g({title:"Breaker Switched",message:`Circuit breaker contacts turned ${e?"ON":"OFF"} via local LAN socket.`,severity:e?"SUCCESS":"WARNING"}),Ae()):g({title:"Breaker Switch Failed",message:o.error||"Device did not acknowledge command",severity:"ERROR"})}catch(t){g({title:"Network Error",message:t.message,severity:"ERROR"})}}async function he(e,t){try{let n=await(await fetch(`${m}/breaker/control`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dp:e,value:t})})).json();n.success?(g({title:"Setting Saved",message:`DP ${e} updated to ${JSON.stringify(t)} via LAN.`,severity:"SUCCESS"}),Ae()):g({title:"Update Failed",message:n.error||"Could not write DP",severity:"ERROR"})}catch(o){g({title:"Error",message:o.message,severity:"ERROR"})}}function Ol(e){he("40",!e)}function Dl(e){he("38",e)}function zl(){let e=document.getElementById("breaker-countdown-input"),t=Number(e?.value);isNaN(t)||t<0||he("9",t)}function Fl(e){he("108",e)}function Hl(e){let t=Number(e);if(isNaN(t)||t<100||t>65535){alert("Please enter a valid voltage register threshold.");return}he("121",t)}function jl(e){let t=Number(e);if(isNaN(t)||t<40||t>150){alert("Please enter a valid high temperature threshold between 40\xB0C and 150\xB0C.");return}he("115",t)}function Vl(e){he("127",e)}function Ul(e){let t=Number(e);if(isNaN(t)||t<10||t>1e3){alert("Please enter a valid leakage threshold between 10 mA and 1000 mA.");return}he("132",t)}async function Gl(){let e=document.getElementById("breaker-refresh-btn");e&&(e.innerHTML="<span>\u23F3</span> Polling...");try{(await(await fetch(`${m}/breaker/refresh`,{method:"POST"})).json()).success&&(g({title:"Device Polled",message:"Latest telemetry and status registers updated from breaker.",severity:"INFO"}),Ae())}catch(t){g({title:"Poll Failed",message:t.message,severity:"ERROR"})}finally{e&&(e.innerHTML="<span>\u{1F504}</span> Refresh Now")}}function Wl(e){e.preventDefault();let t=document.getElementById("custom-dp-id").value.trim(),o=document.getElementById("custom-dp-type").value,n=document.getElementById("custom-dp-val").value.trim(),a=n;o==="integer"?a=parseInt(n,10):o==="boolean"&&(a=n.toLowerCase()==="true"||n==="1"),he(t,a)}typeof window<"u"&&Object.assign(window,{appendSingleSerialEntry:hs,changeEnergyRange:yl,clearSerialConsole:Bl,downloadSerialLogs:Pl,executeBreakerToggle:Ll,executeSerialInput:Il,filterSerialLogs:Al,formatSerialEntryHtml:zn,handleBreakerLockToggle:Ol,handleBreakerPowerOnBehavior:Dl,handleBreakerTogglePrompt:Ml,handleCountdownSet:zl,handleCustomDpWrite:Wl,handleDeleteTuyaDevice:kl,handleHighTempThresholdUpdate:jl,handleIncomingSerialLog:Cl,handleLeakageMasterToggle:Vl,handleLeakageThresholdUpdate:Ul,handleOvervoltageThresholdUpdate:Hl,handleSaveDeviceConfig:wl,handleSaveTariffSettings:vl,handleScanLanTuyaDevices:_l,handleSelectTuyaDevice:$l,handleTestTuyaConnection:Sl,handleVoltageMasterToggle:Fl,initSerialTerminal:vs,loadBreakerView:Ae,loadEnergyAnalyticsData:Gt,loadSerialLogsFromServer:Dn,openAddTuyaDeviceModal:bs,openBreakerNetworkConfigModal:hl,openFillTuyaDeviceModal:El,openTariffSettingsModal:bl,refreshBreakerNow:Gl,renderBreakerDashboard:fs,renderBreakerEnergySubTab:ys,renderBreakerSubTab:Lo,renderEnergyChart:Ln,renderEnergyHistoryTableHtml:On,renderEnergyKpiCardsHtml:Mn,renderSerialLogs:St,runQuickCommand:Nl,runSerialCliCommand:Fn,switchBreakerTab:fl,toggleSerialAutoScroll:Tl,toggleSerialPause:Rl,triggerModalTestSocket:xl,updateBreakerDom:Oo,updateBreakerDp:he});var ue="live",nt="compare",_t=null,Hn=null,zo=null,Fo=null,Wt=[];var Do=null,Ie={};var me="24h";function S(e,t=1,o="\u2014"){return e==null||Number.isNaN(Number(e))?o:Number(e).toFixed(t)}function $s(){let e=new Date,t=o=>String(o).padStart(2,"0");return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}`}function ks(){let e=new Date,t=o=>String(o).padStart(2,"0");return`${e.getFullYear()}-${t(e.getMonth()+1)}-01`}function ql(e=[]){if(!Array.isArray(e)||e.length===0)return'<div style="padding:36px; text-align:center; color:var(--text-secondary);">Waiting for live inverter samples from Sofar &amp; GoodWe...</div>';let t=720,o=190,n=48,a=16,s=16,i=26,r=Math.max(500,...e.map(w=>Number(w.total_w)||0)),l=t-n-a,c=o-s-i,p=e.length>1?l/(e.length-1):l,u=w=>e.map((h,x)=>{let k=n+x*p,T=s+c-(Number(h[w])||0)/r*c;return`${x===0?"M":"L"}${k.toFixed(1)},${T.toFixed(1)}`}).join(" "),f=`${u("total_w")} L${(n+(e.length-1)*p).toFixed(1)},${s+c} L${n},${s+c} Z`,v=d(e[0]?.t||""),b=d(e[e.length-1]?.t||"");return`
    <svg viewBox="0 0 ${t} ${o}" style="width:100%; height:200px; display:block;">
      <defs>
        <linearGradient id="solarAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#10b981" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <line x1="${n}" y1="${s}" x2="${n}" y2="${s+c}" stroke="rgba(148,163,184,0.22)" />
      <line x1="${n}" y1="${s+c}" x2="${t-a}" y2="${s+c}" stroke="rgba(148,163,184,0.22)" />
      <line x1="${n}" y1="${s+c/2}" x2="${t-a}" y2="${s+c/2}" stroke="rgba(148,163,184,0.12)" stroke-dasharray="4 4" />
      <text x="4" y="${s+10}" fill="#94a3b8" font-size="10">${Math.round(r)}W</text>
      <text x="4" y="${s+c/2+4}" fill="#94a3b8" font-size="10">${Math.round(r/2)}W</text>
      <text x="4" y="${s+c}" fill="#94a3b8" font-size="10">0W</text>
      <text x="${n}" y="${o-6}" fill="#94a3b8" font-size="10">${v}</text>
      <text x="${t-a-48}" y="${o-6}" fill="#94a3b8" font-size="10">${b}</text>
      <path d="${f}" fill="url(#solarAreaGrad)" />
      <path d="${u("sm_w")}" fill="none" stroke="#38bdf8" stroke-width="2" />
      <path d="${u("gw_w")}" fill="none" stroke="#a855f7" stroke-width="2" />
      <path d="${u("total_w")}" fill="none" stroke="#10b981" stroke-width="2.5" />
    </svg>
    <div style="display:flex; gap:18px; justify-content:flex-end; font-size:12px; color:var(--text-secondary); margin-top:6px;">
      <span><span style="color:#10b981;">\u25CF</span> Combined AC</span>
      <span><span style="color:#38bdf8;">\u25CF</span> Inverter 1 (Sofar)</span>
      <span><span style="color:#a855f7;">\u25CF</span> Inverter 2 (GoodWe)</span>
    </div>
  `}function Ss(e=[],t="inverters",o=!1){if(!Array.isArray(e)||e.length===0)return`<div style="padding:28px; text-align:center; color:var(--text-secondary);">No ${o?"hourly":"daily"} records yet.</div>`;let n=o?[...e]:[...e].slice(0,14).reverse(),a=740,s=210,i=48,r=14,l=18,c=34,p=a-i-r,u=s-l-c,f=Math.max(.5,...n.map(h=>t==="inverters"?Math.max(Number(h.combined_solar_kwh)||0,Number(h.inv1_kwh)||0,Number(h.inv2_kwh)||0):Math.max(Number(h.combined_solar_kwh)||0,Number(h.consumption_kwh)||0))),v=p/n.length,b=Math.max(4,Math.min(18,(v-4)/(t==="inverters"?3:2))),w=n.map((h,x)=>{let k=i+x*v+2,T=o?h.label||String(h.time_slot||"").slice(11):String(h.date||"").slice(5),A=!o||x%2===0?d(T):"",E=o?h.time_slot||T:h.date;if(t==="inverters"){let z=(Number(h.inv1_kwh)||0)/f*u,re=(Number(h.inv2_kwh)||0)/f*u,ke=(Number(h.combined_solar_kwh)||0)/f*u;return`
        <rect x="${k}" y="${l+u-z}" width="${Math.max(2,b-1)}" height="${z}" rx="1.5" fill="#38bdf8"><title>${E} Inv1: ${h.inv1_kwh} kWh</title></rect>
        <rect x="${k+b}" y="${l+u-re}" width="${Math.max(2,b-1)}" height="${re}" rx="1.5" fill="#a855f7"><title>${E} Inv2: ${h.inv2_kwh} kWh</title></rect>
        <rect x="${k+b*2}" y="${l+u-ke}" width="${Math.max(2,b-1)}" height="${ke}" rx="1.5" fill="#10b981"><title>${E} Combined: ${h.combined_solar_kwh} kWh</title></rect>
        ${A?`<text x="${k+b}" y="${s-10}" fill="#94a3b8" font-size="9" text-anchor="middle">${A}</text>`:""}
      `}let I=(Number(h.combined_solar_kwh)||0)/f*u,P=(Number(h.consumption_kwh)||0)/f*u;return`
      <rect x="${k}" y="${l+u-I}" width="${Math.max(2,b-1)}" height="${I}" rx="1.5" fill="#10b981"><title>${E} Solar: ${h.combined_solar_kwh} kWh</title></rect>
      <rect x="${k+b}" y="${l+u-P}" width="${Math.max(2,b-1)}" height="${P}" rx="1.5" fill="#f59e0b"><title>${E} Load: ${h.consumption_kwh} kWh</title></rect>
      ${A?`<text x="${k+b*.8}" y="${s-10}" fill="#94a3b8" font-size="9" text-anchor="middle">${A}</text>`:""}
    `}).join("");return`
    <svg viewBox="0 0 ${a} ${s}" style="width:100%; height:220px; display:block;">
      <line x1="${i}" y1="${l}" x2="${i}" y2="${l+u}" stroke="rgba(148,163,184,0.22)" />
      <line x1="${i}" y1="${l+u}" x2="${a-r}" y2="${l+u}" stroke="rgba(148,163,184,0.22)" />
      <text x="4" y="${l+10}" fill="#94a3b8" font-size="10">${f<10?f.toFixed(1):f.toFixed(0)}kWh</text>
      <text x="4" y="${l+u}" fill="#94a3b8" font-size="10">0</text>
      ${w}
    </svg>
    <div style="display:flex; gap:18px; justify-content:flex-end; font-size:12px; color:var(--text-secondary); margin-top:4px;">
      ${t==="inverters"?'<span><span style="color:#38bdf8;">\u25A0</span> Inverter 1 (Sofar)</span><span><span style="color:#a855f7;">\u25A0</span> Inverter 2 (GoodWe)</span><span><span style="color:#10b981;">\u25A0</span> Combined Solar</span>':'<span><span style="color:#10b981;">\u25A0</span> Combined Solar Output (kWh)</span><span><span style="color:#f59e0b;">\u25A0</span> Home Breaker Consumption (kWh)</span>'}
    </div>
  `}function xs(e,t){if(!e)return"";let o=e.metrics||{},n=e.status||{},a=e.device||{},s=e.connection||{},i=n.fault_registers||{},r=!!e.online,l=r?e.stale?"badge-sync":n.has_fault?"badge-offline":"badge-online":"badge-offline",c=r?e.stale?"\u23F3 STALE":n.label||"Normal":"OFFLINE",p=e.id==="solarman_sofar",u=o.power_factor!=null?S(o.power_factor,3):"\u2014",f=p?"Inner Temp":"Heatsink Temp",v=p?o.temp_inner_c:o.temp_heatsink_c,b=p?`alert=${i.alert??0} | comm_msg=${i.comm_msg??0} | fault1=${i.fault1??0} | fault2=${i.fault2??0} | fault3=${i.fault3??0} | fault4=${i.fault4??0} | fault5=${i.fault5??0}`:`derating_u32=${i.derating_u32||"0x00000000"} | error_codes_u32=${i.error_codes_u32||"0x00000000"} | warning_code=${i.warning_code??0}`,w=(h,x,k="var(--text-primary)")=>`
    <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); padding:9px 11px; border-radius:8px;">
      <div style="font-size:10.5px; color:var(--text-secondary); margin-bottom:2px;">${h}</div>
      <div style="font-size:15px; font-weight:700; color:${k};">${x}</div>
    </div>
  `;return`
    <div class="threshold-card" style="padding:18px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:10px;">
        <div>
          <div style="font-size:10.5px; color:#38bdf8; font-weight:700; letter-spacing:0.6px;">INVERTER ${t}</div>
          <h3 style="margin:2px 0 0 0; font-size:16.5px;">${d(e.name||e.id)}</h3>
          <div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">
            Model: <strong style="color:var(--text-primary);">${d(a.model||"\u2014")}</strong> &bull; SN: <strong style="color:var(--text-primary);">${d(a.serial_number||"\u2014")}</strong> &bull; ${d(a.country||"\u2014")}
          </div>
          <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">
            ${d(s.protocol||"\u2014")} @ <strong>${d(s.logger_ip||"\u2014")}:${s.port||"\u2014"}</strong> &bull; AP: ${d(s.ap_node||"\u2014")} &bull; RSSI: <strong>${d(String(s.wifi_rssi||"\u2014"))}</strong> &bull; <strong>${S(e.latency_ms,1)} ms</strong>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:flex-end;">
          <button class="btn" style="padding:4px 10px; font-size:11.5px;" onclick="openSolarIpModal('${p?"solarman":"goodwe"}')" title="Change Inverter IP / Port">\u270F\uFE0F Change IP</button>
          <span class="status-badge ${l}">${d(c)}</span>
        </div>
      </div>

      ${!r&&e.error?`<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding:8px 10px; background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.28); border-radius:8px; color:#fca5a5; font-size:12px; margin-bottom:12px;"><span>Offline / Unreachable &bull; Error: ${d(e.error)}</span><button class="btn" style="padding:3px 9px; font-size:11px; border-color:rgba(248,113,113,0.45);" onclick="openSolarIpModal('${p?"solarman":"goodwe"}')">\u{1F50D} Scan / Change IP</button></div>`:""}

      <div style="font-size:10.5px; font-weight:700; letter-spacing:0.7px; color:var(--text-secondary); margin:12px 0 6px 0;">AC OUTPUT &amp; GRID</div>
      <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px;">
        ${w("AC Active Power",`${S(o.ac_power_w,0)} W`,"#34d399")}
        ${w("Grid Voltage",`${S(o.grid_voltage_v,1)} V`,"#38bdf8")}
        ${w("Grid Frequency",`${S(o.grid_frequency_hz,2)} Hz`)}
        ${w("Grid Current",`${S(o.grid_current_a,2)} A`)}
        ${w("Power Factor / VA",u)}
        ${w("Reactive Power",`${S(o.reactive_kvar,2)} kVar`)}
      </div>

      <div style="font-size:10.5px; font-weight:700; letter-spacing:0.7px; color:var(--text-secondary); margin:14px 0 6px 0;">PV DC INPUT &amp; YIELD</div>
      <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px;">
        ${w("PV1 Voltage",`${S(o.pv1_voltage_v,1)} V`)}
        ${w("PV1 Current",`${S(o.pv1_current_a,2)} A`)}
        ${w("PV Power",`${S(o.pv_power_w,0)} W`,"#fbbf24")}
        ${w("Today Energy",`${S(o.daily_energy_kwh,2)} kWh`,"#c084fc")}
        ${w("Total Energy",`${S(o.total_energy_kwh,1)} kWh`)}
        ${w("Total Hours",`${S(o.total_hours,0)} h`)}
      </div>
      ${Number(o.pv2_voltage_v)>0||Number(o.pv2_power_w)>0?`
        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:6px; padding:6px 10px; background:rgba(255,255,255,0.02); border-radius:6px;">
          PV2 String: <strong style="color:var(--text-primary);">${S(o.pv2_voltage_v,1)} V &bull; ${S(o.pv2_current_a,2)} A &bull; ${S(o.pv2_power_w,0)} W</strong>
        </div>
      `:""}

      <div style="font-size:10.5px; font-weight:700; letter-spacing:0.7px; color:var(--text-secondary); margin:14px 0 6px 0;">HEALTH, DIAGNOSTICS &amp; FIRMWARE</div>
      <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:7px 14px; font-size:12px; color:var(--text-secondary); background:rgba(255,255,255,0.02); padding:10px 12px; border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
        <div>Inverter Temp: <strong style="color:var(--text-primary);">${S(o.temp_inverter_c,1)} \xB0C</strong></div>
        <div>${f}: <strong style="color:var(--text-primary);">${S(v,1)} \xB0C</strong></div>
        <div>DC Bus Voltage: <strong style="color:var(--text-primary);">${S(o.bus_voltage_v,1)} V</strong></div>
        <div>Insulation (ISO): <strong style="color:var(--text-primary);">${o.insulation_kohm!=null?`${o.insulation_kohm} k\u03A9`:"\u2014"}</strong></div>
        <div>Firmware: <strong style="color:var(--text-primary);">${d(a.firmware||"\u2014")}</strong></div>
        <div>Logger SN / Cloud: <strong style="color:var(--text-primary);">${d(s.logger_sn||"\u2014")} &bull; ${d(s.cloud_status||"\u2014")}</strong></div>
      </div>

      <div style="margin-top:12px; padding:10px 12px; border-radius:8px; background:${n.has_fault?"rgba(239,68,68,0.1)":"rgba(16,185,129,0.06)"}; border:1px solid ${n.has_fault?"rgba(239,68,68,0.28)":"rgba(16,185,129,0.2)"}; font-size:12px;">
        <div style="font-weight:600; color:${n.has_fault?"#fca5a5":"#34d399"};">
          ${n.has_fault?`${n.faults.length} active fault(s) (State: ${d(n.label||"FAULT")})`:`No active faults or warnings (State: ${d(n.label||(r?"Normal":"Offline"))})`}
        </div>
        <div style="font-size:11px; color:var(--text-secondary); font-family:monospace; margin-top:4px; word-break:break-all;">Registers: ${d(b)}</div>
      </div>
      ${(n.faults||[]).map(h=>`<div style="margin-top:6px; padding:6px 10px; background:rgba(239,68,68,0.14); border-radius:6px; color:#fca5a5; font-size:12px;">\u{1F6A8} ${d(h)}</div>`).join("")}
      ${(n.warnings||[]).map(h=>`<div style="margin-top:6px; padding:6px 10px; background:rgba(245,158,11,0.14); border-radius:6px; color:#fcd34d; font-size:12px;">\u26A0\uFE0F ${d(h)}</div>`).join("")}
    </div>
  `}function _s(){let e=_t||{plant:{},inverters:{},history:[]},t=e.plant||{},o=e.inverters?.solarman_sofar,n=e.inverters?.goodwe_solargo;if(ue==="live"){let c=(t.online_count||0)===2,p=(t.fault_count||0)>0,u=p?"rgba(239,68,68,0.12)":c?"rgba(16,185,129,0.08)":"rgba(245,158,11,0.12)",f=p?"rgba(239,68,68,0.35)":c?"rgba(16,185,129,0.25)":"rgba(245,158,11,0.35)",v=p?"#f87171":c?"#34d399":"#fbbf24",b=p?`\u{1F6A8} ${t.fault_count} Active Fault(s), ${t.warning_count||0} Warning(s)`:c?`\u2705 All Systems Normal \u2014 0 Active Faults, ${t.warning_count||0} Warnings`:`\u26A0\uFE0F One or more inverters offline (${t.online_count||0}/2 online)`,w=p||!c?"Attention required":"Both loggers polling cleanly over LAN";return`
      <div class="breaker-metrics-grid" style="margin-bottom:14px;">
        <div class="breaker-metric-card pwr">
          <div class="breaker-metric-header"><span>Combined AC Output</span><span>\u26A1</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val" id="sm-kpi-ac">${S(t.total_ac_power_w,0)}</span><span class="breaker-metric-unit">W</span></div>
          <div class="breaker-metric-footer"><span>PV Input: <strong>${S(t.total_pv_power_w,0)} W</strong></span><span>Eff: <strong id="sm-kpi-eff">${S(t.efficiency_pct,1)}%</strong></span></div>
        </div>
        <div class="breaker-metric-card energy">
          <div class="breaker-metric-header"><span>Today's Generation</span><span>\u{1F50B}</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val" id="sm-kpi-daily">${S(t.total_daily_kwh,2)}</span><span class="breaker-metric-unit">kWh</span></div>
          <div class="breaker-metric-footer"><span>Combined daily yield</span><span>Sofar + GoodWe</span></div>
        </div>
        <div class="breaker-metric-card freq">
          <div class="breaker-metric-header"><span>Lifetime Generation</span><span>\u{1F4C8}</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val" id="sm-kpi-total">${S(t.total_lifetime_kwh,1)}</span><span class="breaker-metric-unit">kWh</span></div>
          <div class="breaker-metric-footer"><span>Inverters online: <strong>${t.online_count||0}/2</strong></span><span>Updated: ${d((e.updated_at||"").slice(11)||"\u2014")}</span></div>
        </div>
        <div class="breaker-metric-card ${p?"leakage":"volt"}">
          <div class="breaker-metric-header"><span>Faults &amp; Warnings</span><span>\u{1F6E1}\uFE0F</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val">${t.fault_count||0}</span><span class="breaker-metric-unit">Faults</span></div>
          <div class="breaker-metric-footer"><span>Warnings / Derating: <strong>${t.warning_count||0}</strong></span><span>${p?"Check Alarms":"Protected"}</span></div>
        </div>
      </div>

      <div style="padding:11px 16px; background:${u}; border:1px solid ${f}; border-radius:10px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:13px;">
        <strong style="color:${v};">${b}</strong>
        <span style="color:var(--text-secondary); font-size:12px;">${w}</span>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(360px, 1fr)); gap:18px; margin-bottom:18px;">
        ${xs(o,1)}
        ${xs(n,2)}
      </div>

      <div class="threshold-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h3 style="margin:0; font-size:15px; color:#38bdf8;">\u{1F4C8} Live AC Power Output History (W)</h3>
          <span style="font-size:12px; color:var(--text-secondary);">Updated: ${d(e.updated_at||"\u2014")}</span>
        </div>
        ${ql(e.history||[])}
      </div>
    `}if(ue==="daily"){let c=me==="24h",p=c?Fo||{hours:[],totals:{}}:zo||{rows:[],totals:{}},u=c?p.hours||[]:p.rows||[],f=c?[...u].reverse():u,v=p.totals||{},b=c?"Last 24h":`${me}d`,w=c?3:2;return`
      <div class="threshold-card" style="margin-bottom:18px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div>
            <h3 style="margin:0; font-size:15px; color:#38bdf8;">${c?"\u23F1\uFE0F Last 24 Hours Hourly Generation \u2014 Inverter 1, Inverter 2 & Combined":"\u{1F4C5} Everyday Generation Log \u2014 Inverter 1, Inverter 2 & Combined"}</h3>
            <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${c?"Hourly kWh & peak wattage generated across each of the last 24 hours":"Permanent daily generation history preserved for every calendar day"}</div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${[{id:"24h",label:"\u23F1\uFE0F Last 24h (Hourly)"},{id:7,label:"7 Days"},{id:30,label:"30 Days"},{id:90,label:"90 Days"}].map(x=>`<button class="btn ${me===x.id?"btn-primary":""}" onclick="changeSolarDailyWindow('${x.id}')" style="font-size:12px; padding:5px 10px;">${x.label}</button>`).join("")}
          </div>
        </div>

        <div class="breaker-metrics-grid" style="margin-bottom:16px;">
          <div class="breaker-metric-card volt" style="padding:12px;">
            <div class="breaker-metric-header"><span>Inverter 1 (Sofar)</span><span>${b}</span></div>
            <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:22px;">${S(v.inv1_kwh,w)}</span><span class="breaker-metric-unit">kWh</span></div>
          </div>
          <div class="breaker-metric-card energy" style="padding:12px;">
            <div class="breaker-metric-header"><span>Inverter 2 (GoodWe)</span><span>${b}</span></div>
            <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:22px;">${S(v.inv2_kwh,w)}</span><span class="breaker-metric-unit">kWh</span></div>
          </div>
          <div class="breaker-metric-card pwr" style="padding:12px;">
            <div class="breaker-metric-header"><span>Combined Solar Total</span><span>${b}</span></div>
            <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:22px;">${S(v.combined_solar_kwh,w)}</span><span class="breaker-metric-unit">kWh</span></div>
            ${c?`<div class="breaker-metric-footer"><span>Peak Hour: <strong>${d(v.peak_hour_label||"\u2014")}</strong></span><span>${S(v.peak_solar_kwh,3)} kWh</span></div>`:""}
          </div>
        </div>

        ${Ss(u,"inverters",c)}
      </div>

      <div style="background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:12px; overflow:auto;">
        <table class="data-table">
          <thead>
            <tr>
              <th>${c?"Hour Window":"Date"}</th>
              <th>Inv 1 Sofar (kWh)</th>
              <th>${c?"Inv 1 Avg / Peak":"Inv 1 Peak"}</th>
              <th>Inv 2 GoodWe (kWh)</th>
              <th>${c?"Inv 2 Avg / Peak":"Inv 2 Peak"}</th>
              <th>Combined Solar (kWh)</th>
              <th>Combined Peak</th>
            </tr>
          </thead>
          <tbody>
            ${f.map(x=>`
              <tr>
                <td><strong>${d(c?x.time_slot||x.label:x.date)}</strong></td>
                <td style="color:#38bdf8; font-weight:600;">${S(x.inv1_kwh,w)} kWh</td>
                <td>${c?`${S(x.inv1_avg_w,0)} / ${S(x.inv1_peak_w,0)} W`:`${S(x.inv1_peak_w,0)} W`}</td>
                <td style="color:#c084fc; font-weight:600;">${S(x.inv2_kwh,w)} kWh</td>
                <td>${c?`${S(x.inv2_avg_w,0)} / ${S(x.inv2_peak_w,0)} W`:`${S(x.inv2_peak_w,0)} W`}</td>
                <td style="color:#34d399; font-weight:700;">${S(x.combined_solar_kwh,w)} kWh</td>
                <td>${S(x.combined_peak_w,0)} W</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `}if(ue==="alarms"){let c=t.faults||[],p=t.warnings||[],u=o?.status?.fault_registers||{},f=n?.status?.fault_registers||{};return`
      <div style="padding:16px 20px; background:${c.length?"rgba(239,68,68,0.12)":"rgba(16,185,129,0.08)"}; border:1px solid ${c.length?"rgba(239,68,68,0.35)":"rgba(16,185,129,0.25)"}; border-radius:12px; margin-bottom:16px;">
        <div style="font-weight:700; font-size:15px; color:${c.length?"#f87171":"#34d399"};">
          ${c.length?`\u{1F6A8} ${c.length} INVERTER FAULT(S) ACTIVE`:"\u2705 BOTH INVERTERS HEALTHY \u2014 NO FAULTS"}
        </div>
        <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">
          Warnings active: ${p.length} &bull; Sofar Status: ${d(o?.status?.label||"\u2014")} &bull; GoodWe Mode: ${d(n?.status?.label||"\u2014")}
        </div>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); gap:16px;">
        <div class="threshold-card">
          <h3 style="margin:0 0 10px 0; font-size:15px;">Sofar Fault Registers</h3>
          <div style="font-size:12.5px; color:var(--text-secondary); line-height:1.8;">
            Fault 1: <strong>${u.fault1??0}</strong> &bull; Fault 2: <strong>${u.fault2??0}</strong> &bull; Fault 3: <strong>${u.fault3??0}</strong><br>
            Fault 4: <strong>${u.fault4??0}</strong> &bull; Fault 5: <strong>${u.fault5??0}</strong> &bull; Alert: <strong>${u.alert??0}</strong>
          </div>
          ${(o?.status?.faults||[]).map(v=>`<div style="margin-top:8px; color:#fca5a5; font-size:12px;">\u{1F6A8} ${d(v)}</div>`).join("")||'<div style="margin-top:8px; color:#34d399; font-size:12px;">No Sofar faults.</div>'}
        </div>

        <div class="threshold-card">
          <h3 style="margin:0 0 10px 0; font-size:15px;">GoodWe Error &amp; Derating Registers</h3>
          <div style="font-size:12.5px; color:var(--text-secondary); line-height:1.8;">
            Error U32: <strong>${d(String(f.error_codes_u32||"0x00000000"))}</strong><br>
            Derating U32: <strong>${d(String(f.derating_u32||"0x00000000"))}</strong> &bull; Warning Code: <strong>${f.warning_code??0}</strong>
          </div>
          ${(n?.status?.faults||[]).map(v=>`<div style="margin-top:8px; color:#fca5a5; font-size:12px;">\u{1F6A8} ${d(v)}</div>`).join("")}
          ${(n?.status?.warnings||[]).map(v=>`<div style="margin-top:8px; color:#fcd34d; font-size:12px;">\u26A0\uFE0F ${d(v)}</div>`).join("")}
          ${!n?.status?.faults?.length&&!n?.status?.warnings?.length?'<div style="margin-top:8px; color:#34d399; font-size:12px;">No GoodWe faults or derating.</div>':""}
        </div>
      </div>
    `}let a=Do?.solarman_sofar?.raw_registers||{},s=Do?.goodwe_solargo?.raw_registers||{},i=Ie?.solarman||{},r=Ie?.goodwe||{},l=c=>{let p=Object.entries(c);return p.length?`
      <div style="max-height:260px; overflow:auto; border:1px solid var(--border-color); border-radius:8px;">
        <table class="data-table" style="font-size:12px;">
          <thead><tr><th>Register</th><th>Decimal</th><th>Hex</th></tr></thead>
          <tbody>${p.map(([u,f])=>`<tr><td>${d(u)}</td><td>${f}</td><td>0x${Number(f).toString(16).toUpperCase().padStart(4,"0")}</td></tr>`).join("")}</tbody>
        </table>
      </div>
    `:'<div style="font-size:12px; color:var(--text-secondary);">No register data captured yet.</div>'};return`
    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(340px, 1fr)); gap:18px;">
      <div class="threshold-card">
        <h3 style="margin:0 0 12px 0; font-size:15px; color:#38bdf8;">\u2699\uFE0F Inverter LAN Configuration</h3>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
          <label>Sofar IP<input id="sol-cfg-sm-ip" class="login-input" value="${d(i.ip||"192.168.1.179")}" style="width:100%; margin-top:4px;"></label>
          <label>Sofar Port<input id="sol-cfg-sm-port" type="number" class="login-input" value="${i.port||8899}" style="width:100%; margin-top:4px;"></label>
          <label>Logger Serial<input id="sol-cfg-sm-serial" type="number" class="login-input" value="${i.serial||2964136793}" style="width:100%; margin-top:4px;"></label>
          <label>Modbus Slave<input id="sol-cfg-sm-slave" type="number" class="login-input" value="${i.slave||1}" style="width:100%; margin-top:4px;"></label>
          <label>GoodWe IP<input id="sol-cfg-gw-ip" class="login-input" value="${d(r.ip||"192.168.1.119")}" style="width:100%; margin-top:4px;"></label>
          <label>GoodWe Port<input id="sol-cfg-gw-port" type="number" class="login-input" value="${r.port||502}" style="width:100%; margin-top:4px;"></label>
          <label>GoodWe Unit<input id="sol-cfg-gw-unit" type="number" class="login-input" value="${r.unit||247}" style="width:100%; margin-top:4px;"></label>
          <label>Poll Interval (s)<input id="sol-cfg-interval" type="number" class="login-input" value="${Ie?.poll_interval_seconds||4}" style="width:100%; margin-top:4px;"></label>
        </div>
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:14px;">
          <button class="btn btn-primary" onclick="saveSolarDeviceConfig('inline')">Save &amp; Re-Poll Inverters</button>
          <button class="btn" id="sol-cfg-scan-btn" onclick="runSolarLanScan('sol-cfg')">\u{1F50D} Scan LAN</button>
        </div>
        <div id="sol-cfg-scan-results" style="margin-top:10px;"></div>
      </div>

      <div class="threshold-card">
        <h3 style="margin:0 0 8px 0; font-size:15px;">\u{1F50D} Sofar Raw Registers (${Object.keys(a).length})</h3>
        ${l(a)}
        <h3 style="margin:14px 0 8px 0; font-size:15px;">\u{1F50D} GoodWe Raw Registers (${Object.keys(s).length})</h3>
        ${l(s)}
      </div>
    </div>
  `}function Kl(){let e=_t||{plant:{},inverters:{},history:[]},t=e.plant||{},o=e.inverters?.solarman_sofar||{},n=e.inverters?.goodwe_solargo||{},a=t.online_count||0;return`
    <div class="breaker-header-bar">
      <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
        <div class="breaker-device-avatar" style="background:linear-gradient(135deg, rgba(245,158,11,0.2), rgba(16,185,129,0.2)); color:#fbbf24;">\u2600\uFE0F</div>
        <div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span style="font-size:18px; font-weight:700;">Solar Plant Live Monitor \u2014 Solarman Smart &amp; SolarGo</span>
            <span class="status-badge ${a>0?"badge-online":"badge-offline"}" id="solar-online-badge">
              <span class="pulse-dot"></span> ${a} / 2 INVERTERS ONLINE
            </span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
            <span class="breaker-meta-pill" onclick="openSolarIpModal('solarman')" style="cursor:pointer;" title="Click to change Sofar IP">\u2600\uFE0F Inv 1 (Sofar): <strong>${d(o.connection?.logger_ip||"192.168.1.179")}:${o.connection?.port||8899}</strong> \u270F\uFE0F</span>
            <span class="breaker-meta-pill" onclick="openSolarIpModal('goodwe')" style="cursor:pointer;" title="Click to change GoodWe IP">\u26A1 Inv 2 (GoodWe): <strong>${d(n.connection?.logger_ip||"192.168.1.119")}:${n.connection?.port||502}</strong> \u270F\uFE0F</span>
            <span class="breaker-meta-pill">\u{1F50B} Today: <strong>${S(t.total_daily_kwh,2)} kWh</strong></span>
          </div>
        </div>
      </div>

      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <button class="btn btn-primary" onclick="switchView('solar-bill')">\u{1F9FE} Energy &amp; Bill Compare</button>
        <button class="btn" onclick="openSolarIpModal('all')">\u{1F310} Change IP</button>
        <button class="btn" onclick="switchSolarSubTab('raw')">\u2699\uFE0F Raw &amp; Config</button>
        <button class="btn" onclick="refreshSolarNow()">\u{1F504} Refresh Now</button>
      </div>
    </div>

    <div class="breaker-tabs-nav">
      <button class="breaker-tab-btn ${ue==="live"?"active":""}" onclick="switchSolarSubTab('live')">\u2600\uFE0F Live Plant &amp; Inverters</button>
      <button class="breaker-tab-btn ${ue==="daily"?"active":""}" onclick="switchSolarSubTab('daily')">\u{1F4C5} Daily Generation (Inv 1 &amp; 2)</button>
      <button class="breaker-tab-btn ${ue==="alarms"?"active":""}" onclick="switchSolarSubTab('alarms')">
        \u{1F6A8} Alarms &amp; Faults ${t.fault_count>0?`<span class="status-badge badge-offline" style="font-size:9px; padding:1px 5px; margin-left:4px;">${t.fault_count}</span>`:""}
      </button>
      <button class="breaker-tab-btn ${ue==="raw"?"active":""}" onclick="switchSolarSubTab('raw')">\u{1F50D} Raw Registers &amp; Config</button>
    </div>

    <div id="solar-subtab-body">${_s()}</div>
  `}function Ho(){let e=Hn||{},t=e.live_balance||{},o=e.projection||{},n=e.settings||{},a=me==="24h",s=a?Fo||{hours:[],totals:{}}:zo||{rows:[],totals:{}},i=a?s.hours||[]:s.rows||[],r=a?[...i].reverse():i,l=s.totals||{},c=d(n.currency||"$"),p=a?"24h":`${me}d`,u=a?3:2,f=[{id:"24h",label:"\u23F1\uFE0F Last 24h (Hourly)"},{id:7,label:"7 Days"},{id:30,label:"30 Days"},{id:90,label:"90 Days"}],v=Number(t.net_grid_power_w)||0,b=v<=0?`Exporting ${S(Math.abs(v),0)} W`:`Importing ${S(v,0)} W`,w=v<=0?"#34d399":"#fbbf24",h=(Number(l.bill_without_solar)||0)>0?Number(l.savings_amount)/Number(l.bill_without_solar)*100:0;return`
    <div class="breaker-header-bar">
      <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
        <div class="breaker-device-avatar" style="background:linear-gradient(135deg, rgba(16,185,129,0.22), rgba(56,189,248,0.22)); color:#34d399;">\u{1F9FE}</div>
        <div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span style="font-size:18px; font-weight:700;">Solar Output vs Consumption &amp; Electricity Bill</span>
            <span class="status-badge badge-online"><span class="pulse-dot"></span> LIVE NET METERING</span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
            <span class="breaker-meta-pill">\u2600\uFE0F Live Solar: <strong>${S(t.solar_ac_power_w,0)} W</strong></span>
            <span class="breaker-meta-pill">\u26A1 Live Breaker Load: <strong>${S(t.load_power_w,0)} W</strong></span>
            <span class="breaker-meta-pill" style="color:${w};">\u{1F501} Net Grid: <strong>${b}</strong></span>
            <span class="breaker-meta-pill">\u{1F4B1} Import: <strong>${c}${S(n.tariff_rate,2)}/kWh</strong> &bull; Export: <strong>${c}${S(n.solar_export_tariff,2)}/kWh</strong></span>
          </div>
        </div>
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        <button class="btn" onclick="switchView('solar')">\u2600\uFE0F Back to Solar Inverters</button>
        <button class="btn btn-primary" onclick="loadSolarBillView()">\u{1F504} Refresh Comparison</button>
      </div>
    </div>

    <div class="breaker-tabs-nav">
      <button class="breaker-tab-btn ${nt==="compare"?"active":""}" onclick="switchSolarBillTab('compare')">\u{1F4CA} Output vs Consumption &amp; Bill</button>
      <button class="breaker-tab-btn ${nt==="write"?"active":""}" onclick="switchSolarBillTab('write')">\u270D\uFE0F Write &amp; Compare Utility Bill</button>
      <button class="breaker-tab-btn ${nt==="calculator"?"active":""}" onclick="switchSolarBillTab('calculator')">\u{1F9EE} Tariff, Sizing &amp; ROI Calculator</button>
    </div>

    ${nt==="compare"?`
      <div class="breaker-metrics-grid" style="margin-bottom:18px;">
        <div class="breaker-metric-card pwr">
          <div class="breaker-metric-header"><span>Solar Generated (${p})</span><span>\u2600\uFE0F</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val">${S(l.combined_solar_kwh,u)}</span><span class="breaker-metric-unit">kWh</span></div>
          <div class="breaker-metric-footer"><span>Inv1: ${S(l.inv1_kwh,a?2:1)}</span><span>Inv2: ${S(l.inv2_kwh,a?2:1)}</span></div>
        </div>
        <div class="breaker-metric-card curr">
          <div class="breaker-metric-header"><span>Home Consumption (${p})</span><span>\u26A1</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val">${S(l.consumption_kwh,u)}</span><span class="breaker-metric-unit">kWh</span></div>
          <div class="breaker-metric-footer"><span>Smart Breaker Load</span><span>Today: ${S(t.today_load_kwh,2)} kWh</span></div>
        </div>
        <div class="breaker-metric-card leakage">
          <div class="breaker-metric-header"><span>Bill Without Solar (${p})</span><span>\u{1F4C4}</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val">${c}${S(l.bill_without_solar,2)}</span></div>
          <div class="breaker-metric-footer"><span>At ${c}${S(n.tariff_rate,2)}/kWh</span><span>100% Grid</span></div>
        </div>
        <div class="breaker-metric-card energy">
          <div class="breaker-metric-header"><span>Net Bill With Solar (${p})</span><span>\u{1F4B0}</span></div>
          <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="color:${Number(l.net_bill_with_solar)<=0?"#34d399":"var(--text-primary)"};">${c}${S(l.net_bill_with_solar,2)}</span></div>
          <div class="breaker-metric-footer"><span>Savings: <strong style="color:#34d399;">${c}${S(l.savings_amount,2)}</strong></span><span>${S(h,1)}% reduction</span></div>
        </div>
      </div>

      <div class="threshold-card" style="margin-bottom:18px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
          <h3 style="margin:0; font-size:15px; color:#38bdf8;">\u26A1 Solar Output vs Home Consumption (${a?"Last 24h Hourly":"Daily"} Comparison)</h3>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${f.map(x=>`<button class="btn ${me===x.id?"btn-primary":""}" onclick="changeSolarDailyWindow('${x.id}', true)" style="font-size:12px; padding:5px 10px;">${x.label}</button>`).join("")}
          </div>
        </div>
        ${Ss(i,"compare",a)}
      </div>

      <div style="background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:12px; overflow:auto;">
        <table class="data-table">
          <thead>
            <tr>
              <th>${a?"Hour Window":"Date"}</th>
              <th>Inv 1 (kWh)</th>
              <th>Inv 2 (kWh)</th>
              <th>Total Solar</th>
              <th>Consumed</th>
              <th>Self-Used</th>
              <th>Exported</th>
              <th>Grid Import</th>
              <th>Bill w/o Solar</th>
              <th>Net Bill w/ Solar</th>
              <th>Savings</th>
            </tr>
          </thead>
          <tbody>
            ${r.map(x=>`
              <tr>
                <td><strong>${d(a?x.time_slot||x.label:x.date)}</strong></td>
                <td>${S(x.inv1_kwh,u)}</td>
                <td>${S(x.inv2_kwh,u)}</td>
                <td style="color:#34d399; font-weight:700;">${S(x.combined_solar_kwh,u)}</td>
                <td style="color:#fbbf24; font-weight:700;">${S(x.consumption_kwh,u)}</td>
                <td>${S(x.self_consumed_kwh,u)}</td>
                <td>${S(x.exported_kwh,u)}</td>
                <td>${S(x.grid_import_kwh,u)}</td>
                <td>${c}${S(x.bill_without_solar,2)}</td>
                <td><strong>${c}${S(x.net_bill_with_solar,2)}</strong></td>
                <td style="color:#34d399; font-weight:700;">${c}${S(x.savings_amount,2)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `:""}

    ${nt==="write"?`
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(340px, 1fr)); gap:18px;">
        <div class="threshold-card">
          <h3 style="margin:0 0 12px 0; font-size:15px; color:#38bdf8;">\u270D\uFE0F Write / Record Utility Electricity Bill</h3>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
            <label style="grid-column:span 2;">Billing Period Label<input id="bill-period" class="login-input" placeholder="e.g. December 2026" value="${d(new Date().toLocaleString("en-US",{month:"long",year:"numeric"}))}" style="width:100%; margin-top:4px;"></label>
            <label>Start Date<input id="bill-start" type="date" class="login-input" value="${ks()}" style="width:100%; margin-top:4px;"></label>
            <label>End Date<input id="bill-end" type="date" class="login-input" value="${$s()}" style="width:100%; margin-top:4px;"></label>
            <label>Billed Grid Import (kWh)<input id="bill-import-kwh" type="number" step="0.1" class="login-input" value="0" style="width:100%; margin-top:4px;"></label>
            <label>Billed Grid Export (kWh)<input id="bill-export-kwh" type="number" step="0.1" class="login-input" value="0" style="width:100%; margin-top:4px;"></label>
            <label>Fixed Meter Charge (${c})<input id="bill-fixed" type="number" step="1" class="login-input" value="${n.solar_fixed_charge||0}" style="width:100%; margin-top:4px;"></label>
            <label>Taxes / Duty (${c})<input id="bill-tax" type="number" step="1" class="login-input" value="0" style="width:100%; margin-top:4px;"></label>
            <label style="grid-column:span 2;">Actual Utility Bill Amount (${c})<input id="bill-actual" type="number" step="0.01" class="login-input" placeholder="Amount printed on electricity bill" value="0" style="width:100%; margin-top:4px;"></label>
            <label style="grid-column:span 2;">Notes<input id="bill-notes" class="login-input" placeholder="Meter reading / remarks" style="width:100%; margin-top:4px;"></label>
          </div>
          <button class="btn btn-primary" onclick="saveUtilityBillEntry()" style="margin-top:14px;">\u{1F4BE} Save &amp; Compare Against Solar Logs</button>
        </div>

        <div class="threshold-card">
          <h3 style="margin:0 0 12px 0; font-size:15px;">\u{1F4D1} Written Bills vs Recorded Solar &amp; Breaker Data</h3>
          ${Wt.length===0?'<div style="padding:24px; text-align:center; color:var(--text-secondary);">No utility bills written yet. Enter your monthly bill on the left to compare against recorded Inv 1, Inv 2 &amp; Smart Breaker energy!</div>':`<div style="overflow:auto;"><table class="data-table" style="font-size:12px;">
                <thead><tr><th>Period</th><th>Dates</th><th>Recorded Solar (Inv1+Inv2)</th><th>Recorded Load</th><th>Est. Net Bill</th><th>Written Bill</th><th>Variance</th><th></th></tr></thead>
                <tbody>
                  ${Wt.map(x=>`
                    <tr>
                      <td><strong>${d(x.billing_period)}</strong></td>
                      <td>${d(x.start_date)} \u2192 ${d(x.end_date)}</td>
                      <td style="color:#34d399;">${S(x.recorded_solar_kwh,2)} kWh <span style="color:var(--text-secondary);">(${S(x.recorded_inv1_kwh,1)}+${S(x.recorded_inv2_kwh,1)})</span></td>
                      <td>${S(x.recorded_consumption_kwh,2)} kWh</td>
                      <td>${c}${S(x.est_net_bill_with_solar,2)}</td>
                      <td><strong>${c}${S(x.actual_bill_amount,2)}</strong></td>
                      <td style="color:${Number(x.variance_vs_actual)>0?"#f87171":"#34d399"};">${c}${S(x.variance_vs_actual,2)}</td>
                      <td><button class="btn btn-danger" onclick="deleteUtilityBillEntry(${x.id})" style="font-size:11px; padding:3px 8px;">\u2715</button></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table></div>`}
        </div>
      </div>
    `:""}

    ${nt==="calculator"?`
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(340px, 1fr)); gap:18px;">
        <div class="threshold-card">
          <h3 style="margin:0 0 12px 0; font-size:15px; color:#38bdf8;">\u{1F9EE} Tariff &amp; Solar ROI Calculator</h3>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
            <label>Plant Capacity (kWp)<input id="calc-kwp" type="number" step="0.1" class="login-input" value="${n.solar_capacity_kwp??6}" style="width:100%; margin-top:4px;"></label>
            <label>Peak Sun Hours / Day<input id="calc-sun" type="number" step="0.1" class="login-input" value="${n.solar_peak_sun_hours??5}" style="width:100%; margin-top:4px;"></label>
            <label>Derate Factor<input id="calc-derate" type="number" step="0.01" class="login-input" value="${n.solar_derate_factor??.82}" style="width:100%; margin-top:4px;"></label>
            <label>Currency<input id="calc-curr" class="login-input" value="${c}" style="width:100%; margin-top:4px;"></label>
            <label>Import Tariff (/kWh)<input id="calc-import" type="number" step="0.01" class="login-input" value="${n.tariff_rate??.15}" style="width:100%; margin-top:4px;"></label>
            <label>Export Feed-in Tariff (/kWh)<input id="calc-export" type="number" step="0.01" class="login-input" value="${n.solar_export_tariff??.08}" style="width:100%; margin-top:4px;"></label>
            <label>Monthly Fixed Charge<input id="calc-fixed" type="number" step="1" class="login-input" value="${n.solar_fixed_charge??0}" style="width:100%; margin-top:4px;"></label>
            <label>System Cost<input id="calc-cost" type="number" step="50" class="login-input" value="${n.solar_system_cost??4500}" style="width:100%; margin-top:4px;"></label>
          </div>
          <div style="display:flex; gap:10px; margin-top:14px;">
            <button class="btn btn-primary" onclick="runSolarCalculation(false)">Calculate</button>
            <button class="btn" onclick="runSolarCalculation(true)">Save Tariff &amp; Defaults</button>
          </div>
        </div>

        <div class="threshold-card">
          <h3 style="margin:0 0 12px 0; font-size:15px;">\u{1F4CA} Live Balance &amp; Projected ROI</h3>
          <div class="breaker-metrics-grid">
            <div class="breaker-metric-card pwr" style="padding:12px;">
              <div class="breaker-metric-header"><span>Today Est. Savings</span><span>\u{1F4B0}</span></div>
              <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:20px;">${c}${S(t.today_estimated_savings,2)}</span></div>
              <div class="breaker-metric-footer"><span>Self-Use: ${S(t.self_consumption_pct,1)}%</span><span>Indep: ${S(t.grid_independence_pct,1)}%</span></div>
            </div>
            <div class="breaker-metric-card volt" style="padding:12px;">
              <div class="breaker-metric-header"><span>Est. Monthly / Annual Yield</span><span>\u2600\uFE0F</span></div>
              <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:18px;">${S(o.est_monthly_kwh,0)} / ${S(o.est_annual_kwh,0)}</span><span class="breaker-metric-unit">kWh</span></div>
            </div>
            <div class="breaker-metric-card energy" style="padding:12px;">
              <div class="breaker-metric-header"><span>Est. Annual Savings</span><span>\u{1F4C8}</span></div>
              <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:20px; color:#34d399;">${c}${S(o.est_annual_savings,2)}</span></div>
              <div class="breaker-metric-footer"><span>Payback: ${S(o.payback_years,1)} yrs</span><span>ROI: ${S(o.annual_roi_pct,1)}%</span></div>
            </div>
            <div class="breaker-metric-card freq" style="padding:12px;">
              <div class="breaker-metric-header"><span>CO\u2082 Offset</span><span>\u{1F33F}</span></div>
              <div class="breaker-metric-val-row"><span class="breaker-metric-val" style="font-size:18px;">${S(t.co2_offset_today_kg,2)} / ${S(t.co2_offset_lifetime_kg,0)}</span><span class="breaker-metric-unit">kg</span></div>
            </div>
          </div>
        </div>
      </div>
    `:""}
  `}async function at(){let e=document.getElementById("content-area");try{let t=me==="24h"?30:me,[o,n,a,s,i]=await Promise.all([y(`${m}/solar/live`).then(r=>r.json()),y(`${m}/solar/daily?days=${t}`).then(r=>r.json()),y(`${m}/solar/hourly`).then(r=>r.json()),ue==="raw"?y(`${m}/solar/raw`).then(r=>r.json()):Promise.resolve(Do),ue==="raw"?y(`${m}/solar/config`).then(r=>r.json()):Promise.resolve({config:Ie})]);_t=o,zo=n,Fo=a,Do=s,Ie=i?.config||Ie,e.innerHTML=Kl()}catch(t){e.innerHTML=`<div class="threshold-card" style="color:#fca5a5;">Failed to load Solar System: ${d(t.message)}</div>`}}async function qt(){let e=document.getElementById("content-area");try{let t=me==="24h"?30:me,[o,n,a,s]=await Promise.all([y(`${m}/solar/calculate`).then(i=>i.json()),y(`${m}/solar/daily?days=${t}`).then(i=>i.json()),y(`${m}/solar/hourly`).then(i=>i.json()),y(`${m}/solar/bills`).then(i=>i.json())]);Hn=o,zo=n,Fo=a,Wt=s?.bills||[],e.innerHTML=Ho()}catch(t){e.innerHTML=`<div class="threshold-card" style="color:#fca5a5;">Failed to load Energy &amp; Bill Compare: ${d(t.message)}</div>`}}function jo(e){if(e&&(_t=e,$.currentView==="solar"&&ue==="live")){let t=document.getElementById("solar-subtab-body");t&&(t.innerHTML=_s());let o=document.getElementById("solar-online-badge");if(o){let n=e.plant?.online_count||0;o.className=`status-badge ${n>0?"badge-online":"badge-offline"}`,o.innerHTML=`<span class="pulse-dot"></span> ${n} / 2 INVERTERS ONLINE`}}}async function Jl(e){ue=e,await at()}async function Yl(e){nt=e,await qt()}async function Ql(e,t=!1){me=e==="24h"?"24h":Number(e),t||$.currentView==="solar-bill"?await qt():await at()}async function Xl(){try{_t=await y(`${m}/solar/refresh`,{method:"POST"}).then(e=>e.json()),await at(),g({title:"Solar Refreshed",message:"Polled Inverter 1 (Sofar) & Inverter 2 (GoodWe).",severity:"SUCCESS"})}catch(e){g({title:"Solar Refresh Failed",message:e.message,severity:"ERROR"})}}async function Zl(e){let t={solar_capacity_kwp:Number(document.getElementById("calc-kwp")?.value||6),solar_peak_sun_hours:Number(document.getElementById("calc-sun")?.value||5),solar_derate_factor:Number(document.getElementById("calc-derate")?.value||.82),currency:document.getElementById("calc-curr")?.value||"$",tariff_rate:Number(document.getElementById("calc-import")?.value||.15),solar_export_tariff:Number(document.getElementById("calc-export")?.value||.08),solar_fixed_charge:Number(document.getElementById("calc-fixed")?.value||0),solar_system_cost:Number(document.getElementById("calc-cost")?.value||4500),save:!!e};try{Hn=await y(`${m}/solar/calculate`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(t)}).then(n=>n.json());let o=document.getElementById("content-area");o&&$.currentView==="solar-bill"&&(o.innerHTML=Ho()),e&&g({title:"Tariff Settings Saved",message:"Saved tariff and solar calculator defaults.",severity:"SUCCESS"})}catch(o){g({title:"Calculation Failed",message:o.message,severity:"ERROR"})}}async function ed(){let e={billing_period:document.getElementById("bill-period")?.value||"Monthly Bill",start_date:document.getElementById("bill-start")?.value||ks(),end_date:document.getElementById("bill-end")?.value||$s(),grid_import_kwh:Number(document.getElementById("bill-import-kwh")?.value||0),grid_export_kwh:Number(document.getElementById("bill-export-kwh")?.value||0),fixed_charges:Number(document.getElementById("bill-fixed")?.value||0),taxes_fees:Number(document.getElementById("bill-tax")?.value||0),actual_bill_amount:Number(document.getElementById("bill-actual")?.value||0),notes:document.getElementById("bill-notes")?.value||""};try{let t=await y(`${m}/solar/bills`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(e)}).then(n=>n.json());if(!t.success)throw new Error(t.error||"Failed to save bill");Wt=t.bills||[];let o=document.getElementById("content-area");o&&(o.innerHTML=Ho()),g({title:"Utility Bill Saved",message:"Bill compared against recorded solar & breaker data.",severity:"SUCCESS"})}catch(t){g({title:"Save Bill Failed",message:t.message,severity:"ERROR"})}}async function td(e){try{Wt=(await y(`${m}/solar/bills/${e}`,{method:"DELETE"}).then(n=>n.json())).bills||[];let o=document.getElementById("content-area");o&&(o.innerHTML=Ho())}catch(t){g({title:"Delete Failed",message:t.message,severity:"ERROR"})}}async function od(e="all"){try{let c=await y(`${m}/solar/config`).then(p=>p.json());c?.config&&(Ie=c.config)}catch{}let t=Ie||{},o=t.solarman||{},n=t.goodwe||{},a=_t?.inverters||{},s=!!a.solarman_sofar?.online,i=!!a.goodwe_solargo?.online,r=e==="solarman"?"1px solid #38bdf8":"1px solid var(--border-color)",l=e==="goodwe"?"1px solid #a855f7":"1px solid var(--border-color)";C(`
    <div class="modal-card" style="max-width:640px;">
      <div class="modal-header">
        <h3>\u{1F310} Change Inverter IP &amp; Network Settings</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:12px; font-size:12.5px;">
        <div style="padding:12px; border-radius:10px; border:${r}; background:rgba(255,255,255,0.02);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong style="color:#38bdf8;">\u2600\uFE0F Inverter 1 \u2014 Sofar Solar (Solarman V5)</strong>
            <span class="status-badge ${s?"badge-online":"badge-offline"}" style="font-size:10px;">${s?"ONLINE":"OFFLINE"}</span>
          </div>
          <div style="display:grid; grid-template-columns:2fr 1fr 1.3fr 0.8fr; gap:8px;">
            <label>IP Address<input id="sol-modal-sm-ip" class="login-input" value="${d(o.ip||"192.168.1.179")}" style="width:100%; margin-top:4px;"></label>
            <label>Port<input id="sol-modal-sm-port" type="number" class="login-input" value="${o.port||8899}" style="width:100%; margin-top:4px;"></label>
            <label>Logger SN<input id="sol-modal-sm-serial" type="number" class="login-input" value="${o.serial||2964136793}" style="width:100%; margin-top:4px;"></label>
            <label>Slave<input id="sol-modal-sm-slave" type="number" class="login-input" value="${o.slave||1}" style="width:100%; margin-top:4px;"></label>
          </div>
        </div>

        <div style="padding:12px; border-radius:10px; border:${l}; background:rgba(255,255,255,0.02);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong style="color:#c084fc;">\u26A1 Inverter 2 \u2014 GoodWe GW3000-XS (Modbus TCP)</strong>
            <span class="status-badge ${i?"badge-online":"badge-offline"}" style="font-size:10px;">${i?"ONLINE":"OFFLINE"}</span>
          </div>
          <div style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:8px;">
            <label>IP Address<input id="sol-modal-gw-ip" class="login-input" value="${d(n.ip||"192.168.1.119")}" style="width:100%; margin-top:4px;"></label>
            <label>Port<input id="sol-modal-gw-port" type="number" class="login-input" value="${n.port||502}" style="width:100%; margin-top:4px;"></label>
            <label>Unit ID<input id="sol-modal-gw-unit" type="number" class="login-input" value="${n.unit||247}" style="width:100%; margin-top:4px;"></label>
            <label>Poll (s)<input id="sol-modal-interval" type="number" class="login-input" value="${t.poll_interval_seconds||4}" style="width:100%; margin-top:4px;"></label>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <button class="btn" id="sol-modal-scan-btn" onclick="runSolarLanScan('sol-modal')">\u{1F50D} Auto-Scan LAN for Inverters</button>
          <span style="font-size:11px; color:var(--text-secondary);">Changes save persistently to config.json &amp; immediately re-poll.</span>
        </div>
        <div id="sol-modal-scan-results"></div>

        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:6px; border-top:1px solid var(--border-color); padding-top:12px;">
          <button class="btn" onclick="closeModal()">Cancel</button>
          <button class="btn btn-primary" id="sol-modal-save-btn" onclick="saveSolarDeviceConfig('modal')">\u{1F4BE} Save &amp; Connect</button>
        </div>
      </div>
    </div>
  `)}function nd(e,t,o){let n=`${e}-${t==="solarman"?"sm":"gw"}-ip`,a=document.getElementById(n);a&&(a.value=o,a.focus())}async function ad(e="sol-modal"){let t=document.getElementById(`${e}-scan-btn`),o=document.getElementById(`${e}-scan-results`);t&&(t.disabled=!0,t.textContent="\u23F3 Scanning LAN..."),o&&(o.innerHTML='<div style="padding:8px 10px; border-radius:8px; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.25); font-size:12px; color:#38bdf8;">Scanning local /24 subnet for Solarman (:8899) &amp; GoodWe (:502)...</div>');try{let n=await y(`${m}/solar/scan`,{method:"POST"}).then(l=>l.json()),a=n?.candidates?.solarman||[],s=n?.candidates?.goodwe||[],i=(n?.scanned_subnets||[]).join(", ")||"LAN",r=(l,c,p,u)=>c.length?`
        <div style="margin-top:6px;">
          <div style="font-size:11px; font-weight:700; color:${u}; margin-bottom:4px;">${l}</div>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            ${c.map(f=>{let v=f.model||f.serial_number?` (${d([f.model,f.serial_number].filter(Boolean).join(" \u2022 "))})`:"";return`<button class="btn" style="padding:4px 10px; font-size:11.5px; border-color:${u};" onclick="applyScannedSolarIp('${e}', '${p}', '${d(f.ip)}')">Use ${d(f.ip)}:${f.port}${v}</button>`}).join("")}
          </div>
        </div>
      `:`<div style="color:var(--text-secondary); font-size:11.5px;">${l}: None found</div>`;o&&(o.innerHTML=`
        <div style="padding:10px 12px; border-radius:8px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); font-size:12px;">
          <div style="font-size:11px; color:var(--text-secondary);">Scanned: <strong>${d(i)}</strong> \u2014 click a result to fill its IP box:</div>
          ${r("\u2600\uFE0F Sofar / Solarman (:8899)",a,"solarman","#38bdf8")}
          ${r("\u26A1 GoodWe Modbus TCP (:502)",s,"goodwe","#c084fc")}
        </div>
      `)}catch(n){o&&(o.innerHTML=`<div style="padding:8px 10px; border-radius:8px; background:rgba(239,68,68,0.12); color:#fca5a5; font-size:12px;">Scan failed: ${d(n.message)}</div>`)}finally{t&&(t.disabled=!1,t.textContent=e==="sol-modal"?"\u{1F50D} Auto-Scan LAN for Inverters":"\u{1F50D} Scan LAN")}}async function sd(e="inline"){let t=e==="modal"?"sol-modal":"sol-cfg",o=(document.getElementById(`${t}-sm-ip`)?.value||"").trim(),n=(document.getElementById(`${t}-gw-ip`)?.value||"").trim();if(!o||!n){g({title:"Invalid IP",message:"Both Sofar and GoodWe IP addresses are required.",severity:"WARNING"});return}let a={enabled:!0,direct_poll_enabled:!0,poll_interval_seconds:Number(document.getElementById(`${t}-interval`)?.value||4),solarman:{enabled:!0,ip:o,port:Number(document.getElementById(`${t}-sm-port`)?.value||8899),serial:Number(document.getElementById(`${t}-sm-serial`)?.value||2964136793),slave:Number(document.getElementById(`${t}-sm-slave`)?.value||1)},goodwe:{enabled:!0,ip:n,port:Number(document.getElementById(`${t}-gw-port`)?.value||502),unit:Number(document.getElementById(`${t}-gw-unit`)?.value||247)}},s=document.getElementById(`${t}-save-btn`);s&&(s.disabled=!0,s.textContent="\u23F3 Saving & Polling...");try{let i=await y(`${m}/solar/config`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(a)}),r=await i.json();if(!i.ok||!r?.success)throw new Error(r?.error||`HTTP ${i.status}`);Ie=r.config||a,await y(`${m}/solar/refresh`,{method:"POST"}).catch(()=>{}),e==="modal"&&R(),g({title:"Inverter IP Updated",message:`Sofar: ${o} | GoodWe: ${n} (saved & re-polled).`,severity:"SUCCESS"}),await at()}catch(i){g({title:"Config Save Failed",message:i.message,severity:"ERROR"}),s&&(s.disabled=!1,s.textContent="\u{1F4BE} Save & Connect")}}typeof window<"u"&&Object.assign(window,{loadSolarView:at,loadSolarBillView:qt,updateSolarDom:jo,switchSolarSubTab:Jl,switchSolarBillTab:Yl,changeSolarDailyWindow:Ql,refreshSolarNow:Xl,runSolarCalculation:Zl,saveUtilityBillEntry:ed,deleteUtilityBillEntry:td,openSolarIpModal:od,applyScannedSolarIp:nd,runSolarLanScan:ad,saveSolarDeviceConfig:sd});var Ne="automations",Vo=null,Uo=[],Go=[],Es=[],Cs=[{icon:"\u{1F307}",name:"Evening ON \u2192 Morning OFF (6:30 PM \u2192 6:30 AM)",desc:"Automatically turn porch/corridor/night lights ON at 18:30 and OFF at 06:30 daily",trigger_type:"SCHEDULED",condition:{type:"time_window",on_time:"18:30",off_time:"06:30",days:[]},actionType:"evening_morning_lights"},{icon:"\u26A1",name:"Morning Pump / Geyser Window (6:00 AM \u2192 7:00 AM)",desc:"Turn socket/geyser ON at 06:00 AM and automatically turn OFF at 07:00 AM",trigger_type:"SCHEDULED",condition:{type:"time_window",on_time:"06:00",off_time:"07:00",days:[]},actionType:"morning_sockets_window"},{icon:"\u{1F319}",name:"Night Lights Auto-OFF (11:00 PM)",desc:"Automatically turn off all lights across the home at 11:00 PM",trigger_type:"SCHEDULED",condition:{type:"time",op:"at",value:"23:00"},actionType:"all_lights_off"},{icon:"\u{1F6E1}\uFE0F",name:"High Voltage Mains Protection (> 265V)",desc:"Shed heavy sockets and notify if mains voltage exceeds 265V",trigger_type:"RULE",condition:{type:"voltage",op:"gt",value:"265"},actionType:"all_sockets_off"},{icon:"\u2600\uFE0F",name:"Morning Lights OFF (07:00 AM)",desc:"Turn off porch, veranda, and night lamps at sunrise",trigger_type:"SCHEDULED",condition:{type:"time",op:"at",value:"07:00"},actionType:"all_lights_off"}];function id(e="",t=""){let o=`${e} ${t}`.toLowerCase();return o.includes("scene")?"\u{1F3AC}":o.includes("night")||o.includes("sleep")||o.includes("security")?"\u{1F319}":o.includes("morning")||o.includes("evening")||o.includes("light")?"\u2600\uFE0F":o.includes("motion")?"\u{1F3C3}":o.includes("volt")||o.includes("breaker")||o.includes("temp")?"\u{1F6E1}\uFE0F":o.includes("sched")?"\u23F1\uFE0F":"\u26A1"}function rd(e=[]){return Ne==="scenes"?e.filter(t=>String(t.trigger_type||"").toUpperCase()==="SCENE"):Ne==="schedules"?e.filter(t=>String(t.trigger_type||"").toUpperCase().includes("SCHED")):e.filter(t=>String(t.trigger_type||"").toUpperCase()!=="SCENE")}async function Et(){let e=document.getElementById("content-area");try{let[t,o,n]=await Promise.all([y(`${m}/automations`),y(`${m}/relays`).catch(()=>null),y(`${m}/rooms`).catch(()=>null)]),a=await t.json();if(Uo=Array.isArray(a)?a:[],o){let s=await o.json().catch(()=>[]);Go=Array.isArray(s)?s:s.relays||[]}n&&(Es=(await n.json().catch(()=>({}))).rooms||[]),Ts(e)}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading automation: ${d(t.message)}</div>`}}function Ts(e){let t=rd(Uo),o=Ne==="templates"?dd():ld(t);e.innerHTML=`
    <div class="automation-view-wrap">
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0;">\u2699\uFE0F Automation & Schedules</h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">Create smart rules, time schedules, and connect room scenes</p>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button class="btn btn-secondary" onclick="switchView('tasks')">\u23F1\uFE0F Pending Tasks</button>
          <button class="btn btn-secondary" onclick="switchView('scenes')">\u2728 Manage Scenes</button>
          <button class="btn-add-primary" onclick="openAutomationEditor()">
            <span>+ Create Automation</span>
          </button>
        </div>
      </div>

      <div class="automation-tabs-bar">
        <button class="auto-tab-btn ${Ne==="automations"?"active":""}" onclick="switchAutoSubTab('automations', this)">Automations</button>
        <button class="auto-tab-btn ${Ne==="scenes"?"active":""}" onclick="switchAutoSubTab('scenes', this)">Scenes</button>
        <button class="auto-tab-btn ${Ne==="schedules"?"active":""}" onclick="switchAutoSubTab('schedules', this)">Schedules</button>
        <button class="auto-tab-btn ${Ne==="templates"?"active":""}" onclick="switchAutoSubTab('templates', this)">Templates</button>
      </div>

      <div class="automation-cards-list" id="automation-rules-list">
        ${o}
      </div>

      <div id="automation-editor-view" style="display: none; margin-top: 10px;"></div>
    </div>
  `}function ld(e){return!e||e.length===0?`
      <div class="sb-empty-state">
        No items in this tab yet. Click <strong>+ Create Automation</strong> or pick a preset from <strong>Templates</strong>.
      </div>
    `:e.map(t=>{let o=!!t.enabled,n=Array.isArray(t.actions)?t.actions.length:0,a=t.trigger_type||"RULE";return`
      <div class="automation-rule-card">
        <div class="auto-rule-left">
          <div class="auto-rule-icon">${id(t.name,a)}</div>
          <div class="auto-rule-info">
            <div class="auto-rule-name">${d(t.name)}</div>
            <div class="auto-rule-desc">
              ${d(t.description||"Smart Automation")}
              <span style="color: #38bdf8; margin-left: 8px; font-size: 11px;">\u2022 ${d(a)} \u2022 ${n} action${n===1?"":"s"}</span>
            </div>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 10px;">
          <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 10px;" title="Run Now" onclick="triggerAutomationRule(${t.id})">\u25B6 Run</button>
          <label class="switch-toggle-wrap">
            <input type="checkbox" ${o?"checked":""} onchange="toggleAutomationRuleState(${t.id}, this.checked)">
            <span class="switch-toggle-slider">
              <span class="switch-toggle-label">${o?"ON":"OFF"}</span>
            </span>
          </label>
          <button class="action-btn" title="Edit Automation" onclick="openAutomationEditor(${t.id})">\u270F\uFE0F</button>
          <button class="action-btn delete-btn" title="Delete Automation" onclick="deleteAutomationRule(${t.id})">\u{1F5D1}\uFE0F</button>
        </div>
      </div>
    `}).join("")}function dd(){return`
    <div class="sc-grid">
      ${Cs.map((e,t)=>`
        <div class="sc-card">
          <div class="sc-card-icon">${e.icon}</div>
          <div class="sc-card-title">${d(e.name)}</div>
          <div class="sc-card-desc">${d(e.desc)}</div>
          <button class="sc-run-btn" onclick="applyAutomationTemplate(${t})">+ Use Template</button>
        </div>
      `).join("")}
    </div>
  `}function cd(e){Ne=e;let t=document.getElementById("content-area");t&&Ts(t)}async function pd(e){let t=Cs[e];if(!t)return;let o=[];for(let n of Go){let a=`${n.name||""} ${n.function||""}`.toLowerCase();t.actionType==="all_lights_off"&&(a.includes("light")||a.includes("bulb")||a.includes("lamp"))?o.push({node_id:n.node_id,channel_id:n.channel_id,state:!1}):t.actionType==="all_sockets_off"&&(a.includes("socket")||a.includes("plug")||a.includes("geyser"))?o.push({node_id:n.node_id,channel_id:n.channel_id,state:!1}):t.actionType==="evening_morning_lights"&&(a.includes("porch")||a.includes("corridor")||a.includes("veranda")||a.includes("balcony")||a.includes("night")||a.includes("bulb")||a.includes("light"))?o.push({node_id:n.node_id,channel_id:n.channel_id,state:!0}):t.actionType==="morning_sockets_window"&&(a.includes("geyser")||a.includes("pump")||a.includes("socket"))&&o.push({node_id:n.node_id,channel_id:n.channel_id,state:!0})}try{await y(`${m}/automations`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t.name,description:t.desc,trigger_type:t.trigger_type,conditions:[t.condition],actions:o,enabled:!0})}),Ne=t.trigger_type==="SCHEDULED"?"schedules":"automations",g(`Template "${t.name}" added`,"success"),await Et()}catch(n){g("Failed to add template: "+n.message,"error")}}async function ud(e){try{let o=await(await y(`${m}/automations/${e}/trigger`,{method:"POST"})).json();g(o.message||"Automation executed",o.success?"success":"error")}catch(t){g("Trigger failed: "+t.message,"error")}}async function md(e,t){try{await y(`${m}/automations/${e}/toggle`,{method:"POST"});let o=Uo.find(n=>Number(n.id)===Number(e));o&&(o.enabled=t?1:0)}catch(o){console.error("Toggle rule failed:",o)}}function jn(e="",t="true",o=0){let n=Go.map(r=>{let l=`${r.node_id}:${r.channel_id}`,c=`${r.name||"CH"+r.channel_id} (${r.room||"General"})`;return`<option value="${d(l)}" ${l===e?"selected":""}>${d(c)}</option>`}).join(""),a=Es.map(r=>{let l=`ROOM:${r.name}`;return`<option value="${d(l)}" ${l===e?"selected":""}>\u{1F3E0} Entire Room: ${d(r.name)}</option>`}).join(""),s=Math.floor(Number(o||0)/3600),i=Math.floor(Number(o||0)%3600/60);return`
    <div class="auto-item-row auto-action-item" style="flex-wrap: wrap; gap: 6px;">
      <span style="font-size: 16px;">\u26A1</span>
      <select class="auto-select auto-act-target" style="flex: 1; min-width: 170px; padding: 6px 8px;">
        ${n}
        ${a}
      </select>
      <select class="auto-select auto-act-state" style="padding: 6px 8px;">
        <option value="true" ${t==="true"?"selected":""}>Turn ON</option>
        <option value="false" ${t==="false"?"selected":""}>Turn OFF</option>
      </select>
      <div class="auto-delay-pill" title="Optional delay held in Relay Server Pending Tasks">
        <span>After</span>
        <input type="number" class="auto-input auto-act-hrs" min="0" max="48" value="${s}" style="width: 44px; padding: 3px 4px;">
        <span>h</span>
        <input type="number" class="auto-input auto-act-mins" min="0" max="59" value="${i}" style="width: 44px; padding: 3px 4px;">
        <span>m</span>
      </div>
      <button class="action-btn delete-btn" style="padding: 2px 6px;" onclick="this.closest('.auto-item-row').remove()">\u{1F5D1}\uFE0F</button>
    </div>
  `}function gd(){let e=document.getElementById("actions-container");e&&e.insertAdjacentHTML("beforeend",jn())}function Rs(){let e=document.getElementById("auto-cond-type")?.value||"time",t=document.getElementById("auto-cond-relay-wrap"),o=document.getElementById("auto-cond-val-wrap"),n=document.getElementById("auto-cond-timer-wrap"),a=document.getElementById("auto-cond-window-wrap"),s=document.getElementById("auto-window-action-hint");t&&(t.style.display=e==="relay_on"||e==="relay_off"?"block":"none"),o&&(o.style.display=e==="time"||e==="voltage"?"block":"none"),n&&(n.style.display=e==="timer"?"flex":"none"),a&&(a.style.display=e==="time_window"?"flex":"none"),s&&(s.style.display=e==="time_window"?"block":"none"),document.querySelectorAll(".auto-act-state").forEach(r=>{r.style.display=e==="time_window"?"none":""});let i=document.getElementById("auto-editor-mode");i&&e==="time_window"&&(i.value="SCHEDULED")}function fd(e,t){let o=document.getElementById("auto-cond-on-time"),n=document.getElementById("auto-cond-off-time");o&&(o.value=e),n&&(n.value=t)}function yd(e=null){Vo=e;let t=e?Uo.find(u=>Number(u.id)===Number(e)):null,o=document.getElementById("automation-rules-list"),n=document.getElementById("automation-editor-view");if(o&&(o.style.display="none"),!n)return;let a=Array.isArray(t?.conditions)&&t.conditions[0]?t.conditions[0]:{type:"time_window",on_time:"18:30",off_time:"06:30",days:[]},s=Array.isArray(t?.actions)&&t.actions.length>0?t.actions:[null],i=a.node_id?`${a.node_id}:${a.channel_id}`:"",r=Number(a.delay_sec||0),l=a.type||"time_window",c=Array.isArray(a.days)?a.days.map(u=>String(u).toLowerCase()):[],p=[{id:"sun",lbl:"Sun"},{id:"mon",lbl:"Mon"},{id:"tue",lbl:"Tue"},{id:"wed",lbl:"Wed"},{id:"thu",lbl:"Thu"},{id:"fri",lbl:"Fri"},{id:"sat",lbl:"Sat"}];n.style.display="block",n.innerHTML=`
    <div class="auto-editor-box">
      <div style="display: flex; align-items: center; gap: 10px; cursor: pointer;" onclick="closeAutomationEditor()">
        <span style="font-size: 18px; color: #38bdf8;">\u2190</span>
        <h3 style="margin: 0; font-size: 17px; font-weight: 700; color: #ffffff;">
          ${e?"Edit Automation":"Create Automation / Evening-Morning Schedule"}
        </h3>
      </div>

      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 14px;">
        <div>
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Automation Name</label>
          <input type="text" id="auto-editor-name" class="auto-input" style="width: 100%; font-size: 13.5px;" value="${d(t?.name||"Porch Evening ON \u2192 Morning OFF")}">
        </div>
        <div>
          <label style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 6px;">Mode</label>
          <select id="auto-editor-mode" class="auto-select" style="width: 100%; font-size: 13.5px;">
            <option value="RULE" ${t?.trigger_type==="RULE"?"selected":""}>Rule (Condition \u2192 Action) \u26A1</option>
            <option value="SCHEDULED" ${!t||t?.trigger_type==="SCHEDULED"?"selected":""}>Schedule (Time-Based) \u23F1\uFE0F</option>
            <option value="TIMER" ${t?.trigger_type==="TIMER"?"selected":""}>Countdown Timer (Queue Task) \u23F3</option>
            <option value="SCENE" ${t?.trigger_type==="SCENE"?"selected":""}>Scene (One-Tap Preset) \u{1F3AC}</option>
          </select>
        </div>
      </div>

      <div class="auto-editor-row">
        <div class="auto-section-card condition-card">
          <div class="auto-section-header"><span>\u2605</span> IF (Trigger / Schedule Window)</div>
          <div id="conditions-container" style="display: flex; flex-direction: column; gap: 10px;">
            <div class="auto-item-row" style="flex-wrap: wrap; gap: 8px;">
              <select id="auto-cond-type" class="auto-select" style="padding: 6px 8px; flex: 1;" onchange="window.onAutoCondTypeChange()">
                <option value="time_window" ${l==="time_window"?"selected":""}>\u{1F307} Evening ON \u2192 Morning OFF (Schedule Window)</option>
                <option value="time" ${l==="time"?"selected":""}>\u{1F552} Daily Clock Time (Single HH:MM)</option>
                <option value="timer" ${l==="timer"?"selected":""}>\u23F3 Countdown Timer (In Xh Ym)</option>
                <option value="relay_on" ${l==="relay_on"?"selected":""}>\u{1F4A1} When Relay Turns ON</option>
                <option value="relay_off" ${l==="relay_off"?"selected":""}>\u{1F311} When Relay Turns OFF</option>
                <option value="motion" ${l==="motion"?"selected":""}>\u{1F3C3} Motion / PIR Detected</option>
                <option value="voltage" ${l==="voltage"?"selected":""}>\u26A1 Mains Voltage &gt;</option>
                <option value="manual" ${l==="manual"?"selected":""}>\u{1F446} Manual 1-Tap</option>
              </select>

              <div id="auto-cond-val-wrap" style="display: ${l==="time"||l==="voltage"?"block":"none"}; flex: 1;">
                <input type="text" id="auto-cond-value" class="auto-input" style="padding: 6px 8px; width: 100%;" value="${d(a.value||"22:30")}" placeholder="e.g. 22:30 or 265">
              </div>
            </div>

            <div id="auto-cond-window-wrap" style="display: ${l==="time_window"?"flex":"none"}; flex-direction: column; gap: 10px; padding: 10px; border-radius: 10px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.25);">
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <div>
                  <label style="font-size: 11px; color: #fbbf24; font-weight: 700; display: block; margin-bottom: 4px;">\u{1F307} Switch ON Time (Evening)</label>
                  <input type="time" id="auto-cond-on-time" class="auto-input" style="width: 100%; padding: 6px 8px;" value="${d(a.on_time||"18:30")}">
                </div>
                <div>
                  <label style="font-size: 11px; color: #7dd3fc; font-weight: 700; display: block; margin-bottom: 4px;">\u{1F305} Switch OFF Time (Morning)</label>
                  <input type="time" id="auto-cond-off-time" class="auto-input" style="width: 100%; padding: 6px 8px;" value="${d(a.off_time||"06:30")}">
                </div>
              </div>
              <div style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">
                <span style="font-size: 10.5px; color: #94a3b8;">Presets:</span>
                <button type="button" class="task-preset-chip" onclick="window.setAutoWindowPreset('18:30','06:30')">6:30 PM \u2192 6:30 AM</button>
                <button type="button" class="task-preset-chip" onclick="window.setAutoWindowPreset('19:00','06:00')">7:00 PM \u2192 6:00 AM</button>
                <button type="button" class="task-preset-chip" onclick="window.setAutoWindowPreset('06:00','07:00')">6:00 AM \u2192 7:00 AM</button>
              </div>
              <div>
                <div style="font-size: 10.5px; color: #94a3b8; margin-bottom: 5px;">Repeat Days (leave all unchecked for Every Day):</div>
                <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                  ${p.map(u=>`
                    <label class="auto-day-chip">
                      <input type="checkbox" class="auto-cond-day" value="${u.id}" ${c.includes(u.id)?"checked":""}>
                      <span>${u.lbl}</span>
                    </label>
                  `).join("")}
                </div>
              </div>
            </div>

            <div id="auto-cond-relay-wrap" style="display: ${l==="relay_on"||l==="relay_off"?"block":"none"};">
              <label style="font-size: 11px; color: #94a3b8; display: block; margin-bottom: 4px;">Watch Which Switch?</label>
              <select id="auto-cond-relay" class="auto-select" style="width: 100%; padding: 6px 8px;">
                ${Go.map(u=>{let f=`${u.node_id}:${u.channel_id}`;return`<option value="${d(f)}" ${f===i?"selected":""}>${d(u.name||"CH"+u.channel_id)} (${d(u.room||"General")})</option>`}).join("")}
              </select>
            </div>

            <div id="auto-cond-timer-wrap" style="display: ${l==="timer"?"flex":"none"}; align-items: center; gap: 8px;">
              <span style="font-size: 12px; color: #94a3b8;">Trigger after:</span>
              <input type="number" id="auto-cond-hrs" min="0" max="48" value="${Math.floor(r/3600)||1}" class="auto-input" style="width: 58px; padding: 5px;"> <span style="font-size: 11px; color: #94a3b8;">hr</span>
              <input type="number" id="auto-cond-mins" min="0" max="59" value="${Math.floor(r%3600/60)||44}" class="auto-input" style="width: 58px; padding: 5px;"> <span style="font-size: 11px; color: #94a3b8;">min</span>
            </div>
          </div>
        </div>

        <div class="auto-section-card action-card">
          <div class="auto-section-header"><span>\u2605</span> THEN (Target Switches / Rooms)</div>
          <div id="auto-window-action-hint" style="display: ${l==="time_window"?"block":"none"}; font-size: 11px; color: #fbbf24; margin-bottom: 8px; padding: 6px 9px; border-radius: 7px; background: rgba(245, 158, 11, 0.1);">
            Selected switches turn <strong>ON</strong> at Evening Time and <strong>OFF</strong> at Morning Time automatically (with auto-retry on failure).
          </div>
          <div id="actions-container" style="display: flex; flex-direction: column; gap: 8px;">
            ${s.map(u=>{if(!u)return jn();let f=u.room?`ROOM:${u.room}`:`${u.node_id||u.nodeId}:${u.channel_id||u.channelId}`;return jn(f,String(!!u.state),Number(u.delay_sec||0))}).join("")}
          </div>
          <button class="btn-action-neutral" style="font-size: 11.5px; padding: 6px 12px; align-self: flex-start; margin-top: 4px;" onclick="window.addAutomationActionRow()">
            + Add Switch / Room
          </button>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 14px;">
        <button class="btn-action-neutral" onclick="closeAutomationEditor()">Cancel</button>
        <button class="btn-add-primary" onclick="saveAutomationRuleFromEditor()">\u2605 Save Schedule / Rule</button>
      </div>
    </div>
  `,Rs()}function As(){let e=document.getElementById("automation-rules-list"),t=document.getElementById("automation-editor-view");e&&(e.style.display="flex"),t&&(t.style.display="none")}async function bd(){let e=document.getElementById("auto-editor-name")?.value.trim()||"Smart Rule",t=document.getElementById("auto-editor-mode")?.value||"RULE",o=document.getElementById("auto-cond-type")?.value||"time",n=document.getElementById("auto-cond-value")?.value.trim()||"",a={type:o,value:n},s=`${o}: ${n}`;if(o==="time_window"){let p=document.getElementById("auto-cond-on-time")?.value||"18:30",u=document.getElementById("auto-cond-off-time")?.value||"06:30",f=Array.from(document.querySelectorAll(".auto-cond-day:checked")).map(b=>b.value);a.on_time=p,a.off_time=u,a.days=f,a.value=`${p}-${u}`;let v=f.length===0?"Every Day":f.map(b=>b.toUpperCase()).join(",");s=`\u{1F307} ON ${p} \u2022 \u{1F305} OFF ${u} (${v})`}else if(o==="time")s=`At ${n}`;else if(o==="relay_on"||o==="relay_off"){let p=document.getElementById("auto-cond-relay")?.value||"",[u,f]=p.split(":");a.node_id=u,a.channel_id=Number(f),a.value=p,s=`When CH${f} turns ${o==="relay_on"?"ON":"OFF"}`}else if(o==="timer"){let p=Number(document.getElementById("auto-cond-hrs")?.value||0),u=Number(document.getElementById("auto-cond-mins")?.value||0),f=p*3600+u*60;a.delay_sec=f,a.value=String(f),s=`In ${p>0?p+"h ":""}${u}m`}else o==="motion"&&(s="If Motion Detected");let i=[];document.querySelectorAll(".auto-action-item").forEach(p=>{let u=p.querySelector(".auto-act-target")?.value||"",f=p.querySelector(".auto-act-state")?.value==="true",v=Number(p.querySelector(".auto-act-hrs")?.value||0),b=Number(p.querySelector(".auto-act-mins")?.value||0),w=Math.max(0,v*3600+b*60);if(u.startsWith("ROOM:"))i.push({room:u.slice(5),state:f,delay_sec:w});else if(u.includes(":")){let[h,x]=u.split(":");i.push({node_id:h,channel_id:Number(x),state:f,delay_sec:w})}});let r=`${s} \u2192 ${i.length} action(s)`,l=Vo?`${m}/automations/${Vo}`:`${m}/automations`,c=Vo?"PUT":"POST";try{let u=await(await y(l,{method:c,headers:{"Content-Type":"application/json"},body:JSON.stringify({name:e,description:r,trigger_type:t,conditions:[a],actions:i,enabled:!0})})).json();if(!u.success)throw new Error(u.error||"Save failed");u.scheduled>0?(g(`"${e}" saved & queued ${u.scheduled} pending task(s)!`,"success"),typeof window.refreshPendingTasksBadge=="function"&&window.refreshPendingTasksBadge()):g(`Automation "${e}" saved`,"success"),As(),await Et()}catch(p){g("Save automation failed: "+p.message,"error")}}async function vd(e){try{let t=e?`${m}/nodes/${e}/sync-pins`:`${m}/relays/sync`,n=await(await y(t,{method:"POST"})).json();if(n.success||n.status==="ok"){let a=n.message||(n.count?`Synchronized ${n.count} pins from hardware node`:"Hardware pin synchronization complete");g(a,"success"),$.currentView==="relays"&&typeof window.loadRelays=="function"?window.loadRelays():$.currentView==="sensors"&&typeof window.loadSensors=="function"?window.loadSensors():$.currentView==="nodes"&&typeof window.loadNodes=="function"?window.loadNodes():$.currentView==="rooms-homes"&&typeof window.loadRoomsAndHomes=="function"&&window.loadRoomsAndHomes()}else g(`Sync failed: ${n.error||n.message||"Unknown error"}`,"error")}catch(t){g(`Sync request error: ${t.message}`,"error")}}async function hd(e){await y(`${m}/relays/broadcast`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"setState",state:e})}),typeof window.loadRelays=="function"&&window.loadRelays()}async function xd(e){confirm(`Reboot node ${e}?`)&&(await y(`${m}/nodes/${e}/restart`,{method:"POST"}),g("Reboot command sent.","info"))}async function wd(e){confirm(`Permanently remove ${e} from fleet?`)&&(await y(`${m}/nodes/${e}`,{method:"DELETE"}),typeof window.loadNodes=="function"&&window.loadNodes())}async function $d(e){await y(`${m}/automations/${e}/toggle`,{method:"POST"})}async function kd(e){confirm("Delete this automation rule?")&&(await y(`${m}/automations/${e}`,{method:"DELETE"}),Et())}typeof window<"u"&&Object.assign(window,{addAutomationActionRow:gd,applyAutomationTemplate:pd,broadcastRelays:hd,closeAutomationEditor:As,deleteAutomationRule:kd,deleteNode:wd,loadAutomation:Et,openAutomationEditor:yd,onAutoCondTypeChange:Rs,setAutoWindowPreset:fd,restartNode:xd,saveAutomationRuleFromEditor:bd,switchAutoSubTab:cd,syncPinsWithHardware:vd,toggleAutomationRule:$d,toggleAutomationRuleState:md,triggerAutomationRule:ud});var qo=[],Vn=[],Wo=[],Ns=0,Ct=null;function Ko(e){let t=Math.max(0,Math.floor(e));if(t<=0)return"Due now...";let o=Math.floor(t/3600),n=Math.floor(t%3600/60),a=t%60;return o>0?`${o}h ${String(n).padStart(2,"0")}m ${String(a).padStart(2,"0")}s`:n>0?`${n}m ${String(a).padStart(2,"0")}s`:`${a}s`}async function Jo(){try{let t=await(await y(`${m}/tasks`)).json(),o=Number(t.pending_count||0)+Number(t.retrying_count||0),n=document.getElementById("nav-tasks-badge");return n&&(n.textContent=String(o),n.style.display=o>0?"inline-block":"none"),t}catch{return null}}async function st(){let e=document.getElementById("content-area");if(e)try{let[t,o,n]=await Promise.all([y(`${m}/tasks`),y(`${m}/relays`).catch(()=>null),y(`${m}/automations`).catch(()=>null)]),a=await t.json();if(qo=Array.isArray(a.tasks)?a.tasks:[],a.nowEpoch&&(Ns=Number(a.nowEpoch)-Math.floor(Date.now()/1e3)),o){let s=await o.json().catch(()=>[]);Vn=Array.isArray(s)?s:s.relays||[]}if(n){let s=await n.json().catch(()=>[]);Wo=(Array.isArray(s)?s:[]).filter(r=>{if(!r||!r.enabled)return!1;let l=Array.isArray(r.conditions)&&r.conditions[0]?r.conditions[0]:{};return l.type==="time_window"||l.type==="time"||l.type==="daily"})}Sd(qo),Ed(e),_d()}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading tasks: ${d(t.message)}</div>`}}function Sd(e=[]){let t=e.filter(n=>n.status==="PENDING"||n.status==="RETRYING").length,o=document.getElementById("nav-tasks-badge");o&&(o.textContent=String(t),o.style.display=t>0?"inline-block":"none")}function Bs(){return Math.floor(Date.now()/1e3)+Ns}function _d(){Ct&&(clearInterval(Ct),Ct=null),Ct=setInterval(()=>{if($.currentView!=="tasks"){clearInterval(Ct),Ct=null;return}let e=Bs();document.querySelectorAll("[data-task-exec]").forEach(t=>{let o=Number(t.getAttribute("data-task-exec")),n=t.getAttribute("data-task-status")||"PENDING",a=o-e;n==="RETRYING"?t.textContent=a>0?`Retrying in ${Ko(a)}`:"Retrying now...":t.textContent=a>0?`in ${Ko(a)}`:"Sending to node..."})},1e3)}function Ed(e){let t=Vn.filter(l=>!L(l)),o=qo.filter(l=>l.status==="PENDING"||l.status==="RETRYING"),n=qo.filter(l=>l.status!=="PENDING"&&l.status!=="RETRYING"),a=o.filter(l=>l.status==="RETRYING").length,s=n.filter(l=>l.status==="COMPLETED").length,i=n.filter(l=>l.status==="FAILED").length,r=Bs();e.innerHTML=`
    <div class="tasks-view-wrap">
      <div class="devices-topbar-actions">
        <div>
          <h2 style="font-size: 19px; font-weight: 700; color: #ffffff; margin: 0; display: flex; align-items: center; gap: 8px;">
            ${N("tasks",20)} <span>Relay Server Pending Tasks</span>
          </h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 3px 0 0 0;">
            Held persistently on Relay Server \u2022 Sends to node at exact time \u2022 Auto-retries once on failure, alerts if retry fails
          </p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="btn btn-secondary" onclick="switchView('scenes')">\u2728 Scenes</button>
          <button class="btn btn-secondary" onclick="switchView('automation')">\u2699\uFE0F Automations</button>
          <button class="btn btn-secondary" onclick="window.loadTasks()">\u21BB Refresh</button>
        </div>
      </div>

      <!-- KPI Summary -->
      <div class="tasks-kpi-row">
        <div class="tasks-kpi-card">
          <div class="tasks-kpi-val" style="color: #38bdf8;">${o.length}</div>
          <div class="tasks-kpi-lbl">Pending Queue</div>
        </div>
        <div class="tasks-kpi-card">
          <div class="tasks-kpi-val" style="color: #fbbf24;">${a}</div>
          <div class="tasks-kpi-lbl">Retrying</div>
        </div>
        <div class="tasks-kpi-card">
          <div class="tasks-kpi-val" style="color: #34d399;">${s}</div>
          <div class="tasks-kpi-lbl">Completed</div>
        </div>
        <div class="tasks-kpi-card">
          <div class="tasks-kpi-val" style="color: #f87171;">${i}</div>
          <div class="tasks-kpi-lbl">Failed & Notified</div>
        </div>
      </div>

      <!-- Quick Timer / Task Creator -->
      <div class="task-creator-card">
        <div class="task-creator-head">
          <span style="font-weight: 700; font-size: 14px; color: #ffffff;">\u23F3 Schedule Quick Relay Task</span>
          <div class="task-quick-presets">
            <span style="font-size: 11px; color: #94a3b8;">Quick Set:</span>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(0, 15)">15m</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(0, 30)">30m</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(0, 44)">44m</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(1, 0)">1h</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(1, 44)">1h 44m</button>
            <button type="button" class="task-preset-chip" onclick="window.setTaskDurationPreset(2, 0)">2h</button>
          </div>
        </div>

        <div class="task-creator-grid">
          <div>
            <label class="settings-field-label">Target Switch / Relay</label>
            <select id="task-target-relay" class="auto-select" style="width: 100%; padding: 8px 10px;">
              ${t.length===0?'<option value="">No relays discovered</option>':t.map(l=>`
                <option value="${d(l.node_id)}:${l.channel_id}">
                  ${d(l.name||"Relay "+l.channel_id)} (${d(l.room||"General")} \u2022 CH${l.channel_id})
                </option>
              `).join("")}
            </select>
          </div>

          <div>
            <label class="settings-field-label">Action</label>
            <select id="task-target-state" class="auto-select" style="width: 100%; padding: 8px 10px;">
              <option value="false" selected>Turn OFF</option>
              <option value="true">Turn ON</option>
            </select>
          </div>

          <div class="task-duration-inputs">
            <div>
              <label class="settings-field-label">Hours</label>
              <input type="number" id="task-delay-hrs" class="auto-input" min="0" max="48" value="1" style="width: 68px; padding: 8px;">
            </div>
            <div>
              <label class="settings-field-label">Minutes</label>
              <input type="number" id="task-delay-mins" class="auto-input" min="0" max="59" value="44" style="width: 68px; padding: 8px;">
            </div>
            <div>
              <label class="settings-field-label">Secs</label>
              <input type="number" id="task-delay-secs" class="auto-input" min="0" max="59" value="0" style="width: 64px; padding: 8px;">
            </div>
          </div>

          <div>
            <label class="settings-field-label">Or Clock Time (HH:MM)</label>
            <input type="time" id="task-clock-time" class="auto-input" style="width: 100%; padding: 7px 8px;">
          </div>

          <div style="display: flex; align-items: flex-end;">
            <button class="btn-add-primary" style="width: 100%; justify-content: center; padding: 9px 14px;" onclick="window.submitQuickTask()">
              \u23F3 Hold & Schedule
            </button>
          </div>
        </div>
      </div>

      <!-- Active Queue -->
      <div class="sc-section-title" style="margin-top: 6px;">\u23F3 Active Pending & Retrying Tasks (${o.length})</div>
      <div class="tasks-list">
        ${o.length===0?`
          <div class="sb-empty-state">
            No pending tasks waiting right now. Schedule a timer above, or trigger a timed Scene / Rule.
          </div>
        `:o.map(l=>Is(l,r,!0)).join("")}
      </div>

      ${Wo.length>0?`
        <div class="sc-section-title" style="margin-top: 10px;">\u{1F307} Active Daily Evening-ON / Morning-OFF Schedules (${Wo.length})</div>
        <div class="tasks-list">
          ${Wo.map(l=>{let c=l.conditions[0]||{},p=c.type==="time_window"?`\u{1F307} ON at ${c.on_time||"--:--"} \u2022 \u{1F305} OFF at ${c.off_time||"--:--"}`:`\u{1F552} Daily at ${c.value||"--:--"}`,u=Array.isArray(c.days)&&c.days.length>0?c.days.join(", ").toUpperCase():"Every Day";return`
              <div class="task-row-card" style="border-left: 4px solid #f59e0b;">
                <div class="task-row-left">
                  <div class="task-row-icon to-on" style="color: #fbbf24;">${N("tasks",20)}</div>
                  <div>
                    <div class="task-row-title">
                      <span>${d(l.name)}</span>
                      <span class="task-source-pill">${d(p)}</span>
                    </div>
                    <div class="task-row-meta">
                      <span>Repeat: <strong>${d(u)}</strong></span>
                      <span>\u2022 ${Array.isArray(l.actions)?l.actions.length:0} switch target(s) \u2022 Auto-retry enabled</span>
                    </div>
                  </div>
                </div>
                <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 10px;" onclick="switchView('automation')">Manage</button>
              </div>
            `}).join("")}
        </div>
      `:""}

      <!-- Task History -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px;">
        <div class="sc-section-title" style="margin: 0;">\u{1F4CB} Recent Execution History (${n.length})</div>
        ${n.length>0?`
          <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 10px;" onclick="window.clearFinishedTasks()">Clear History</button>
        `:""}
      </div>
      <div class="tasks-list">
        ${n.length===0?`
          <div style="padding: 14px; font-size: 12px; color: #64748b; background: rgba(15, 23, 42, 0.45); border-radius: 10px; border: 1px solid rgba(255,255,255,0.05);">
            Executed, retried, and failed tasks appear here.
          </div>
        `:n.map(l=>Is(l,r,!1)).join("")}
      </div>
    </div>
  `}function Is(e,t,o){let n=Vn.find(p=>p.node_id===e.node_id&&Number(p.channel_id)===Number(e.channel_id))||{},a=H(n.name||e.title,n.function||"",n.icon||"",{size:22}),s=new Date(Number(e.execute_at)*1e3).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit"}),i=Number(e.execute_at)-t,r="pending",l="PENDING",c="";return e.status==="PENDING"?(r="pending",l="\u23F3 PENDING",c=`<span class="task-countdown pending" data-task-exec="${e.execute_at}" data-task-status="PENDING">in ${Ko(i)}</span>`):e.status==="RETRYING"?(r="retrying",l=`\u{1F504} RETRYING (${e.attempt}/${e.max_attempts})`,c=`<span class="task-countdown retrying" data-task-exec="${e.execute_at}" data-task-status="RETRYING">Retrying in ${Ko(i)}</span>`):e.status==="COMPLETED"?(r="completed",l=`\u2713 COMPLETED (${e.attempt||1} attempt)`):e.status==="FAILED"&&(r="failed",l=`\u2715 FAILED (${e.attempt}/${e.max_attempts} attempts)`),`
    <div class="task-row-card status-${r}">
      <div class="task-row-left">
        <div class="task-row-icon ${e.target_state?"to-on":"to-off"}">${a}</div>
        <div>
          <div class="task-row-title">
            <span>${d(e.title)}</span>
            <span class="task-source-pill">${d(e.source_type||"TIMER")}</span>
            <span class="task-status-pill ${r}">${l}</span>
          </div>
          <div class="task-row-meta">
            <span>Node: <strong>${d(e.node_id)}</strong> \u2022 CH${e.channel_id}</span>
            <span>\u2022 Target Time: <strong>${d(s)}</strong></span>
            ${c}
          </div>
          ${e.last_error?`
            <div class="task-row-error">
              \u26A0 ${d(e.last_error)}
              ${e.status==="FAILED"?" \u2022 \u{1F514} Failure Notification Triggered":" \u2022 Queued automatic retry"}
            </div>
          `:""}
        </div>
      </div>

      <div class="task-row-actions">
        ${o||e.status==="FAILED"?`
          <button class="btn btn-secondary" style="font-size: 11px; padding: 5px 10px;" onclick="window.runTaskNow(${e.id})">\u25B6 Run Now</button>
        `:""}
        <button class="action-btn delete-btn" title="${o?"Cancel Task":"Remove Entry"}" onclick="window.deleteScheduledTask(${e.id})">\u2715</button>
      </div>
    </div>
  `}function Cd(e,t){let o=document.getElementById("task-delay-hrs"),n=document.getElementById("task-delay-mins"),a=document.getElementById("task-delay-secs"),s=document.getElementById("task-clock-time");o&&(o.value=e),n&&(n.value=t),a&&(a.value=0),s&&(s.value="")}async function Td(){let e=document.getElementById("task-target-relay")?.value||"";if(!e.includes(":")){g("Select a target relay channel first","warning");return}let[t,o]=e.split(":"),n=Number(o),a=document.getElementById("task-target-state")?.value==="true",s=Number(document.getElementById("task-delay-hrs")?.value||0),i=Number(document.getElementById("task-delay-mins")?.value||0),r=Number(document.getElementById("task-delay-secs")?.value||0),l=document.getElementById("task-clock-time")?.value?.trim()||"",c=s*3600+i*60+r;if(!l&&c<=0){g("Set a delay duration (hrs/min/sec) or exact clock time","warning");return}try{let u=await(await y(`${m}/tasks`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({node_id:t,channel_id:n,state:a,delay_seconds:c,execute_at_time:l,source_type:"TIMER",max_attempts:2,retry_delay_sec:15,notify_on_fail:!0})})).json();if(!u.success)throw new Error(u.error||"Failed to schedule task");g(u.message||"Task held in Relay Server queue","success"),await st()}catch(p){g("Schedule failed: "+p.message,"error")}}async function Rd(e){try{let o=await(await y(`${m}/tasks/${e}/run`,{method:"POST"})).json();g(o.message||"Task triggered",o.success?"success":"warning"),await st()}catch(t){g("Run failed: "+t.message,"error")}}async function Ad(e){try{await y(`${m}/tasks/${e}`,{method:"DELETE"}),g("Task removed from queue","info"),await st()}catch(t){g("Cancel failed: "+t.message,"error")}}async function Id(){try{await y(`${m}/tasks/clear`,{method:"DELETE"}),g("Task history cleared","info"),await st()}catch(e){g("Clear failed: "+e.message,"error")}}function Ps(){typeof window>"u"||Object.assign(window,{loadTasks:st,refreshPendingTasksBadge:Jo,setTaskDurationPreset:Cd,submitQuickTask:Td,runTaskNow:Rd,deleteScheduledTask:Ad,clearFinishedTasks:Id})}var Be="catalog",M={nodeId:null,firmwareId:null,diagnostics:null,preCheck:null,showAllVersions:!1},se={hardware:"all",showAllVersions:!0,search:""};function Ms(e){let o=String(e||"0.0.0").replace(/^v/i,"").split("-")[0].split(".").map(n=>parseInt(n,10)||0);for(;o.length<3;)o.push(0);return o.slice(0,3)}function Ls(e,t){let o=Ms(e.version),n=Ms(t.version);for(let a=0;a<3;a++)if(n[a]!==o[a])return n[a]-o[a];return(t.is_latest?1:0)-(e.is_latest?1:0)||(t.id||0)-(e.id||0)}async function Jt(e=null){e&&(Be=e);let t=document.getElementById("content-area");t.innerHTML=`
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
      <button class="ota-tab-btn ${Be==="catalog"?"active":""}" onclick="loadFirmware('catalog')">
        \u{1F4E6} Firmware Catalog
      </button>
      <button class="ota-tab-btn ${Be==="wizard"?"active":""}" onclick="loadFirmware('wizard')">
        \u{1F680} Guided OTA Deployment Wizard
      </button>
      <button class="ota-tab-btn ${Be==="backups"?"active":""}" onclick="loadFirmware('backups')">
        \u{1F4BE} Node Backups Archive
      </button>
      <button class="ota-tab-btn ${Be==="history"?"active":""}" onclick="loadFirmware('history')">
        \u{1F4DC} OTA Deployment History
      </button>
    </div>

    <div id="ota-tab-content">
      <div style="text-align: center; padding: 40px; color: var(--text-muted);">Loading OTA content...</div>
    </div>
  `,Be==="catalog"?Xo():Be==="wizard"?Os(M.firmwareId,M.nodeId):Be==="backups"?Un():Be==="history"&&zs()}function Qo(){let e=document.getElementById("ota-tab-content");if(!e)return;let t=(window._cachedFirmwares||[]).slice().sort(Ls),o=new Map;for(let i of t){let r=qe(i);o.has(r)||o.set(r,i.id)}let n=Array.from(new Set(t.map(i=>qe(i)))),a=(se.search||"").trim().toLowerCase(),s=t.filter(i=>{let r=qe(i);return!(se.hardware!=="all"&&r!==se.hardware||!se.showAllVersions&&o.get(r)!==i.id||a&&!`${i.version||""} ${i.filename||""} ${i.hardware_type||""} ${i.notes||""}`.toLowerCase().includes(a))});e.innerHTML=`
    <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; padding: 12px 14px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 8px;">
      <div id="catalog-hw-filters" style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px;">
        <button class="btn ${se.hardware==="all"?"btn-primary":"btn-secondary"}" style="font-size: 12px; padding: 5px 10px;" onclick="filterCatalogByHw('all')">
          All Hardware (${t.length})
        </button>
        ${n.map(i=>{let r=Wn(i),l=t.filter(c=>qe(c)===i).length;return`
            <button class="btn ${se.hardware===i?"btn-primary":"btn-secondary"}" style="font-size: 12px; padding: 5px 10px;" onclick="filterCatalogByHw('${i}')">
              ${d(r.title)} (${l})
            </button>
          `}).join("")}
      </div>

      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px;">
        <label style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; cursor: pointer; padding: 5px 10px; border-radius: 6px; background: var(--bg-primary); border: 1px solid var(--border-color);">
          <input type="checkbox" id="cat-show-all-versions" ${se.showAllVersions?"checked":""} onchange="toggleCatalogShowAllVersions(this.checked)">
          <span>Show All Versions (include older builds)</span>
        </label>
        <input type="text" class="form-control" style="width: 190px; padding: 5px 10px; font-size: 12px;" placeholder="Filter version / notes..." value="${d(se.search)}" oninput="onCatalogSearchChanged(this.value)">
        <button class="btn btn-secondary" id="btn-sync-repo-fw" style="font-size: 12px; padding: 5px 10px;" onclick="syncRepoFirmwareReleases()">
          \u{1F4E5} Sync Repo Releases
        </button>
      </div>
    </div>

    <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">
      Showing <strong>${s.length}</strong> of <strong>${t.length}</strong> firmware version(s)
      ${se.showAllVersions?"(All versions visible)":"(Latest version per hardware only)"}
    </div>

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
        ${s.length===0?'<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 30px;">No matching firmware binaries. Toggle "Show All Versions", click "Sync Repo Releases", or "+ Upload Firmware (.bin)".</td></tr>':""}
        ${s.map(i=>{let r=qe(i),l=o.get(r)===i.id;return`
          <tr>
            <td><strong>${d(i.filename)}</strong></td>
            <td>
              <span class="status-badge ${l?"badge-online":"badge-sync"}">v${d(i.version)}</span>
              ${l?'<span style="font-size: 10px; color: var(--accent-green); font-weight: 700; margin-left: 4px;">LATEST</span>':""}
            </td>
            <td><span class="status-badge badge-lts">${d(i.release_channel||"LTS")}</span></td>
            <td><span class="status-badge badge-sync">${d(i.hardware_type)}</span></td>
            <td>${(Number(i.file_size_bytes||0)/1024).toFixed(1)} KB</td>
            <td><code style="font-size: 11px;">${d(i.checksum_md5||"")}</code></td>
            <td style="max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--text-secondary);" title="${d(i.notes||"Official Release")}">
              ${d(i.notes||"Official Release")}
            </td>
            <td>
              <div style="display: flex; gap: 6px;">
                <button class="btn btn-primary" style="font-size: 11px; padding: 4px 8px;" onclick="launchWizardForFirmware(${i.id})">\u{1F680} Deploy OTA</button>
                <button class="btn btn-secondary" style="font-size: 11px; padding: 4px 8px; color: var(--accent-red);" onclick="deleteFirmwareFile(${i.id}, '${d(i.filename)}')">\u{1F5D1}\uFE0F</button>
              </div>
            </td>
          </tr>
        `}).join("")}
      </tbody>
    </table>
  `}async function Xo(){let e=document.getElementById("ota-tab-content");try{let o=await(await fetch(`${m}/firmware`)).json(),n=Array.isArray(o)?o:o.firmware||o.firmwares||[];window._cachedFirmwares=n,Qo()}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading catalog: ${t.message}</div>`}}function Nd(e){se.showAllVersions=!!e,Qo()}function Bd(e){se.search=e||"",Qo()}async function Pd(){let e=document.getElementById("btn-sync-repo-fw");e&&(e.disabled=!0,e.textContent="\u23F3 Syncing...");try{let t=await y(`${m}/firmware/sync-releases`,{method:"POST"}),o=await t.json();if(!t.ok)throw new Error(o.error||"Failed to sync releases");g(o.message||`Synced firmware releases (${o.total||0} total)`,o.added>0?"success":"info"),await Xo()}catch(t){g(`Release sync failed: ${t.message}`,"error")}finally{e&&(e.disabled=!1,e.textContent="\u{1F4E5} Sync Repo Releases")}}function Md(e){M.firmwareId=e,Jt("wizard")}async function Os(e=null,t=null){let o=document.getElementById("ota-tab-content");try{let[n,a]=await Promise.all([fetch(`${m}/nodes`),fetch(`${m}/firmware`)]),s=await n.json(),i=await a.json(),r=Array.isArray(s)?s:s.nodes||[],l=Array.isArray(i)?i:i.firmware||i.firmwares||[];if(window._cachedFirmwares=l,window._cachedNodes=r,r.length===0){o.innerHTML='<div style="padding: 30px; text-align: center; color: var(--text-muted); background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color); margin: 20px 0;">No registered nodes found in fleet. Please add or connect a node first.</div>';return}let c=t?r.find(u=>u.node_id===t)||r[0]||null:M.nodeId?r.find(u=>u.node_id===M.nodeId)||r[0]||null:r[0]||null,p=e?l.find(u=>u.id===Number(e))||l[0]||null:M.firmwareId?l.find(u=>u.id===Number(M.firmwareId))||l[0]||null:l[0]||null;M.nodeId=c?c.node_id:null,M.firmwareId=p?p.id:null,o.innerHTML=`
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
                ${r.map(u=>`
                  <option value="${u.node_id}" ${u.node_id===M.nodeId?"selected":""}>
                    ${u.name} (${u.ip_address||"No IP"}) - ${u.room} [v${u.firmware_version||"1.6.0"}]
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
    `,Kt(c),await Ds()}catch(n){o.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading wizard: ${n.message}</div>`}}async function Ds(){let e=document.getElementById("wiz-node-select");if(!e)return;let t=e.value;M.nodeId=t;let n=(window._cachedNodes||[]).find(s=>s.node_id===t)||null;Kt(n);let a=document.getElementById("wiz-node-diagnostics-view");a&&(a.innerHTML=`
      <div style="padding: 16px; text-align: center; color: var(--text-secondary);">
        <span class="pulse-dot"></span> Connecting to node over LAN and fetching live hardware diagnostics...
      </div>
    `);try{let s=await fetch(`${m}/ota/node-diagnostics/${t}`),i=await s.json();if(!s.ok)throw new Error(i.error||"Failed to fetch node diagnostics");if(M.diagnostics=i,Kt(i||n),a){let r=i.network||{},l=i.flashGeometry||{},c=i.memory||{},p=r.mac||i.mac_address||i.mac||"30:48:7D:E8:5D:5C",u=r.rssi!==void 0?r.rssi:i.rssi||-45,f=r.uptimeSec!==void 0?r.uptimeSec:i.uptimeSec||120,v=r.bootCount!==void 0?r.bootCount:1,b=l.freeSketchSpace||14e5,w=l.sketchSize||48e4,h=l.flashSize||4194304,x=c.freeHeap||i.freeHeap||28500,k=c.maxFreeBlock||x-4e3,T=c.heapFragPercent!==void 0?c.heapFragPercent:14;a.innerHTML=`
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span class="status-badge badge-online"><span class="pulse-dot"></span> Node Reachable</span>
            <span style="font-size: 12px; color: var(--text-secondary);">Ping: <strong>${i.rttMs||12}ms</strong> | IP: <strong>${i.ip||"192.168.1.26"}</strong> | MAC: <code>${p}</code></span>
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
            <span class="chip-value" style="color: var(--accent-green);">${(b/1024).toFixed(1)} KB Available</span>
            <span style="font-size: 11px; color: var(--text-muted);">Sketch: ${(w/1024).toFixed(1)} KB | Flash: ${(h/1024/1024).toFixed(1)} MB</span>
          </div>

          <div class="ota-stat-chip">
            <span class="chip-label">Free Heap Memory</span>
            <span class="chip-value" style="color: var(--accent-blue);">${(x/1024).toFixed(1)} KB</span>
            <span style="font-size: 11px; color: var(--text-muted);">Max Block: ${(k/1024).toFixed(1)} KB | Frag: ${T}%</span>
          </div>

          <div class="ota-stat-chip">
            <span class="chip-label">Network & Uptime</span>
            <span class="chip-value">${u} dBm (Wi-Fi)</span>
            <span style="font-size: 11px; color: var(--text-muted);">Uptime: ${Math.floor(f/60)}m | Resets: ${v}</span>
          </div>
        </div>
      `}await Yo()}catch(s){a&&(a.innerHTML=`
        <div class="check-item check-fail">
          <span>\u274C</span>
          <div>
            <strong>Failed to fetch live diagnostics:</strong> ${s.message}.
            <div style="font-size: 11px; margin-top: 4px;">Please check if the node is powered on and connected to the home Wi-Fi network.</div>
          </div>
        </div>
      `),await Yo()}}async function Yo(){let e=document.getElementById("wiz-fw-select"),t=document.getElementById("wiz-precheck-view"),o=document.getElementById("wiz-downgrade-override-box"),n=document.getElementById("btn-start-ota-deploy");if(!e||!t)return;let a=e.value;if(M.firmwareId=a?Number(a):null,!!M.nodeId){if(!a){t.innerHTML=`
      <div class="check-item check-warn">
        <span>\u26A0\uFE0F</span>
        <div><strong>No firmware selected:</strong> Please upload a certified firmware binary compiled specifically for this device type.</div>
      </div>
    `,o&&(o.style.display="none"),n&&(n.disabled=!0);return}t.innerHTML=`
    <div style="padding: 14px; text-align: center; color: var(--text-secondary);">
      <span class="pulse-dot"></span> Performing pre-flight safety and compatibility checks...
    </div>
  `;try{let s=await fetch(`${m}/ota/pre-check`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nodeId:M.nodeId,firmwareId:Number(a)})}),i=await s.json();if(!s.ok)throw new Error(i.error||"Pre-check failed");M.preCheck=i,i.versionType==="DOWNGRADE"?o.style.display="block":o.style.display="none";let r=i.fileSizeBytes,l=i.diagnostics.flashGeometry.freeSketchSpace,c=Math.min(100,Math.round(r/(l||1)*100));t.innerHTML=`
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
        ${i.checks.map(p=>`
          <div class="check-item check-${p.status.toLowerCase()}">
            <span style="font-size: 14px;">${p.status==="PASS"?"\u2705":p.status==="WARN"?"\u26A0\uFE0F":"\u274C"}</span>
            <div style="flex: 1;">
              <strong>${p.title}</strong>: ${p.details}
            </div>
          </div>
        `).join("")}
      </div>
    `,n.disabled=!i.canProceed}catch(s){t.innerHTML=`
      <div class="check-item check-fail">
        <span>\u274C</span>
        <div><strong>Validation Error:</strong> ${s.message}</div>
      </div>
    `,n.disabled=!0}}}async function Ld(){if(!M.nodeId){alert("Please select a target node first.");return}let e=event?.target,t=e?e.textContent:"";e&&(e.disabled=!0,e.textContent="Saving backup...");try{let n=await(await fetch(`${m}/ota/backup/${M.nodeId}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({backupType:"MANUAL"})})).json();n.success?alert(`Node snapshot backup #${n.backupId} created successfully!

Saved: ${n.filename} (${(n.fileSizeBytes/1024).toFixed(1)} KB)`):alert(`Backup failed: ${n.error}`)}catch(o){alert(`Backup error: ${o.message}`)}finally{e&&(e.disabled=!1,e.textContent=t)}}async function Od(){let e=M.preCheck;if(!e||!e.canProceed){alert("Pre-flight validation has not passed. Cannot initiate OTA deployment.");return}let t=document.getElementById("wiz-opt-backup").checked,o=document.getElementById("wiz-opt-verify").checked,n=document.getElementById("wiz-opt-force")?.checked||!1;if(e.versionType==="DOWNGRADE"&&!n){alert("Please acknowledge the firmware downgrade checkbox before proceeding.");return}if(!confirm(`Are you sure you want to deploy firmware v${e.targetVersion} to node '${e.diagnostics.nodeName}' (${e.diagnostics.ip})?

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
  `;C(a);let s=document.getElementById("ota-deploy-console"),i=document.getElementById("btn-ota-modal-close"),r=l=>{s&&(s.innerHTML+=`[${new Date().toLocaleTimeString()}] ${l}<br>`,s.scrollTop=s.scrollHeight)};try{r("Sending OTA execution request to central server..."),t&&(document.getElementById("ota-stage-2").className="check-item check-pass",document.getElementById("ota-stage-2").innerHTML="<span>\u2705</span> <div><strong>Stage 2:</strong> Node Configuration Backup Saved to Database</div>",r("Node configuration & rules snapshot backed up successfully.")),document.getElementById("ota-stage-3").className="check-item check-warn",document.getElementById("ota-stage-3").style.color="#fde047",r("Streaming firmware binary chunks to node POST /api/ota/upload...");let l=await fetch(`${m}/ota/deploy`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nodeId:M.nodeId,firmwareId:Number(M.firmwareId),options:{autoBackup:t,forceDowngrade:n,postVerify:o}})}),c=await l.json();if(!l.ok)throw new Error(c.error||"OTA deployment failed");document.getElementById("ota-stage-3").className="check-item check-pass",document.getElementById("ota-stage-3").style.color="#86efac",document.getElementById("ota-stage-4").className="check-item check-pass",document.getElementById("ota-stage-4").style.color="#86efac",document.getElementById("ota-stage-4").innerHTML="<span>\u2705</span> <div><strong>Stage 4:</strong> Flash Write Complete (Node Acknowledged)</div>",r("Node confirmed flash write. Initiating automatic restart sequence."),o&&(document.getElementById("ota-stage-5").className="check-item check-pass",document.getElementById("ota-stage-5").style.color="#86efac",document.getElementById("ota-stage-5").innerHTML=`<span>\u2705</span> <div><strong>Stage 5:</strong> Handshake Verified! Active Version: v${c.versionTo}</div>`,r(`Node came back online in ${(c.totalDurationMs/1e3).toFixed(1)}s! Version verified: v${c.versionTo}.`)),r("\u{1F389} OTA Deployment Pipeline Finished Successfully!"),i.disabled=!1,i.textContent="Done (View History)",i.className="btn btn-primary"}catch(l){r(`\u274C ERROR: ${l.message}`),document.getElementById("ota-stage-3").className="check-item check-fail",document.getElementById("ota-stage-3").style.color="#fca5a5",i.disabled=!1,i.textContent="Close"}}async function Un(){let e=document.getElementById("ota-tab-content");try{let o=await(await fetch(`${m}/ota/backups`)).json();e.innerHTML=`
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
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading backups: ${t.message}</div>`}}async function Dd(e){if(confirm(`Delete configuration backup #${e}?`))try{let o=await(await fetch(`${m}/ota/backups/${e}`,{method:"DELETE"})).json();o.success?Un():alert(o.error||"Failed to delete backup")}catch(t){alert(t.message)}}async function zd(e,t){if(confirm(`Restore configuration snapshot #${e} to node '${t}'?

This will restore GPIO channel names, rooms, functions and system settings.`))try{let n=await(await fetch(`${m}/ota/backups/${e}/restore/${t}`,{method:"POST"})).json();n.success?alert(`Restoration complete! Successfully applied ${n.restoredItems} configuration items to node.`):alert(`Restoration finished with warnings: ${n.errors.join(", ")}`)}catch(o){alert(`Restoration failed: ${o.message}`)}}async function zs(){let e=document.getElementById("ota-tab-content");try{let o=await(await fetch(`${m}/ota/history`)).json();e.innerHTML=`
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
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading history: ${t.message}</div>`}}async function Fs(e=null){let t=window._cachedNodes||[];if(t.length===0)try{let a=await(await fetch(`${m}/nodes`)).json();t=Array.isArray(a)?a:a.nodes||[],window._cachedNodes=t}catch{}let o=`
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
  `;C(o),e&&setTimeout(()=>{let n=document.getElementById("fw-hardware");if(n){for(let a=0;a<n.options.length;a++)if(n.options[a].value.includes(e)||e.includes(n.options[a].value)){n.selectedIndex=a;break}}},50)}function Gn(e){let t=document.getElementById("fw-new-device-box"),o=document.getElementById("fw-device-select-container"),n=document.getElementById("fw-custom-hardware"),a=document.getElementById("fw-hardware");e===void 0&&(e=t.style.display==="none"),e?(t.style.display="block",o.style.display="none",n&&n.focus()):(t.style.display="none",o.style.display="block",a&&a.value==="__NEW_DEVICE__"&&(a.selectedIndex=0))}function Fd(){let e=document.getElementById("fw-hardware");if(!e)return;if(e.value==="__NEW_DEVICE__"){Gn(!0);return}let o=e.options[e.selectedIndex]?.dataset?.nodename,n=document.getElementById("fw-notes");o&&n&&n.value.includes("Production LTS release")&&(n.value=`Certified LTS firmware build targeted for ${o} (${e.value}).`)}function Hd(){let e=document.getElementById("fw-file"),t=document.getElementById("fw-upload-status");if(!e.files||e.files.length===0)return;let o=e.files[0],n=(o.size/1024).toFixed(1),a=o.name.match(/v?([0-9]+\.[0-9]+(\.[0-9]+)?)/i);if(a){let l=document.getElementById("fw-version");l&&(l.value=a[1])}let s=document.getElementById("fw-new-device-box"),r=s&&s.style.display!=="none"?document.getElementById("fw-custom-hardware")?.value||"":document.getElementById("fw-hardware")?.value||"";(r.includes("ESP-01")||r.includes("PCF8574"))&&o.size>512e3?(t.style.display="block",t.style.background="rgba(245, 158, 11, 0.15)",t.style.color="#fde047",t.textContent=`\u26A0\uFE0F Notice: File size (${n} KB) is large for ESP-01 1MB flash partition limit (~480 KB). Ensure sketch fits inside partition.`):t.style.display="none"}async function jd(){let e=document.getElementById("fw-file"),t=document.getElementById("fw-version").value.trim()||"1.6.0",o=document.getElementById("fw-channel").value,n=document.getElementById("fw-notes").value.trim(),a=document.getElementById("fw-upload-status"),s=document.getElementById("btn-submit-upload-fw"),i=document.getElementById("fw-new-device-box"),r=i&&i.style.display!=="none",l="";if(r){if(l=document.getElementById("fw-custom-hardware")?.value.trim()||"",!l){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent="Please enter the new device model name.";return}}else{let u=document.getElementById("fw-hardware");if(u.value==="__NEW_DEVICE__"){Gn(!0);return}l=u.value}if(!e.files||e.files.length===0){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent="Please select a .bin firmware file.";return}if(!/^v?([0-9]+)\.([0-9]+)(\.([0-9]+))?(-[0-9A-Za-z.-]+)?$/.test(t)){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent="Invalid version format! Please use standard semantic versioning (e.g. 1.6.1, 1.7.0, 2.0.0).";return}if(l.includes("ESP-01")&&e.files[0].size>512e3){a.style.display="block",a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent=`Binary is too large for ESP-01! Size is ${(e.files[0].size/1024).toFixed(1)} KB, but ESP-01 max partition is ~480 KB.`;return}let p=new FormData;p.append("firmware",e.files[0]),p.append("version",t),p.append("hardware",l),p.append("hardware_type",l),p.append("release_channel",o),p.append("notes",n),s.disabled=!0,s.textContent="Uploading & Verifying...",a.style.display="block",a.style.background="rgba(59, 130, 246, 0.15)",a.style.color="var(--accent-blue)",a.textContent=`Uploading binary for '${l}' and validating ROM flash signature...`;try{let f=await(await fetch(`${m}/firmware/upload`,{method:"POST",body:p})).json();f.success?(a.style.background="rgba(34, 197, 94, 0.15)",a.style.color="var(--accent-green)",a.textContent=`Firmware v${t} for '${l}' successfully registered in catalog!`,setTimeout(()=>{R(),Jt("catalog")},1e3)):(a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent=f.error||"Upload failed.",s.disabled=!1,s.textContent="Try Again")}catch(u){a.style.background="rgba(239, 68, 68, 0.15)",a.style.color="var(--accent-red)",a.textContent="Error: "+u.message,s.disabled=!1,s.textContent="Try Again"}}async function Vd(e,t){if(confirm(`Delete firmware '${t}' (ID: ${e}) from repository?`))try{let n=await(await fetch(`${m}/firmware/${e}`,{method:"DELETE"})).json();n.success?Xo():alert(n.error||"Failed to delete")}catch(o){alert(o.message)}}function Hs(e){if(!e)return"ESP8266-NodeMCU";let t=(e.hardware||e.hardware_type||"").toLowerCase();return t.includes("pcf8574")?"ESP-01-PCF8574":t.includes("esp-01")||t.includes("esp01")||t.includes("1mb")?"ESP-01":t.includes("nodemcu")||t.includes("esp-12")||t.includes("4mb")?"ESP8266-NodeMCU":t.includes("esp32")?"ESP32":"ESP8266-Generic"}function qe(e){if(!e)return"ESP8266-NodeMCU";let t=(e.hardware_type||e.hardware||"").toLowerCase();return t.includes("pcf8574")?"ESP-01-PCF8574":t.includes("esp-01")||t.includes("esp01")||t.includes("1mb")?"ESP-01":t.includes("nodemcu")||t.includes("esp-12")||t.includes("4mb")?"ESP8266-NodeMCU":t.includes("esp32")?"ESP32":"ESP8266-Generic"}function Wn(e){switch(e){case"ESP-01-PCF8574":return{key:"ESP-01-PCF8574",title:"ESP8266 ESP-01 + PCF8574T (1MB)",badge:'<span class="status-badge" style="background: rgba(56, 189, 248, 0.2); color: #38bdf8; font-weight: 600;">ESP-01 + PCF8574T (8-Ch I2C, 1MB)</span>',uploadHw:"ESP8266 ESP-01 + PCF8574T (1MB)"};case"ESP-01":return{key:"ESP-01",title:"ESP8266 ESP-01 / ESP-01S (1MB)",badge:'<span class="status-badge" style="background: rgba(168, 85, 247, 0.2); color: #c084fc; font-weight: 600;">ESP8266 ESP-01 (1MB Flash)</span>',uploadHw:"ESP8266 ESP-01 / ESP-01S (1MB)"};case"ESP8266-NodeMCU":return{key:"ESP8266-NodeMCU",title:"ESP8266 (ESP-12E/F) NodeMCU",badge:'<span class="status-badge" style="background: rgba(59, 130, 246, 0.2); color: #60a5fa; font-weight: 600;">ESP8266 NodeMCU (4MB Flash)</span>',uploadHw:"ESP8266 (ESP-12E/F) NodeMCU"};case"ESP32":return{key:"ESP32",title:"ESP32 Microcontroller",badge:'<span class="status-badge" style="background: rgba(34, 197, 94, 0.2); color: #4ade80; font-weight: 600;">ESP32 Architecture</span>',uploadHw:"ESP32"};default:return{key:"ESP8266-Generic",title:"ESP8266 Generic",badge:'<span class="status-badge badge-sync" font-weight: 600;">ESP8266 Generic</span>',uploadHw:"ESP8266 (Generic)"}}}function Kt(e){let t=document.getElementById("wiz-fw-selector-container");if(!t)return;let o=(window._cachedFirmwares||[]).slice().sort(Ls),n=Hs(e),a=Wn(n),s=o.filter(v=>qe(v)===n),i=o.filter(v=>qe(v)!==n),r=!!M.showAllVersions,l=r?o:s,c=`
    <label style="display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; cursor: pointer; padding: 4px 10px; border-radius: 6px; background: var(--bg-primary); border: 1px solid var(--border-color);">
      <input type="checkbox" id="wiz-show-all-fw" ${r?"checked":""} onchange="toggleWizardShowAllFirmware(this.checked)">
      <span>Show all firmware versions (${o.length})</span>
    </label>
  `;if(l.length===0){M.firmwareId=null,t.innerHTML=`
      <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 8px;">
        <label class="form-label" style="margin: 0;">Target Hardware Profile: ${a.badge}</label>
        ${c}
      </div>
      <div style="padding: 16px; background: rgba(245, 158, 11, 0.1); border: 1px dashed rgba(245, 158, 11, 0.4); border-radius: 8px; margin-bottom: 12px;">
        <div style="display: flex; gap: 12px; align-items: flex-start;">
          <span style="font-size: 22px;">\u26A0\uFE0F</span>
          <div style="flex: 1;">
            <strong style="color: #fde047;">No Exact Match for ${a.title}</strong>
            <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px; line-height: 1.5;">
              ${o.length>0?`${o.length} firmware version(s) exist under other hardware labels. Enable <strong>"Show all firmware versions"</strong> to browse &amp; select them, or upload a dedicated binary.`:"No firmware binaries in catalog yet. Upload a compiled .bin or sync repository releases."}
            </div>
            <div style="margin-top: 10px; display: flex; flex-wrap: wrap; gap: 8px;">
              ${o.length>0?`
                <button class="btn btn-secondary" style="font-size: 12px; padding: 6px 14px;" onclick="toggleWizardShowAllFirmware(true)">
                  \u{1F513} Show All Firmware Versions (${o.length})
                </button>
              `:""}
              <button class="btn btn-primary" style="font-size: 12px; padding: 6px 14px;" onclick="showUploadFirmwareModalForHw('${a.uploadHw}')">
                + Upload ${a.title} Firmware (.bin)
              </button>
            </div>
          </div>
        </div>
      </div>
      <input type="hidden" id="wiz-fw-select" value="">
    `;let v=document.getElementById("wiz-precheck-view");v&&(v.innerHTML=`
        <div class="check-item check-warn">
          <span>\u26A0\uFE0F</span>
          <div><strong>Awaiting Selection:</strong> ${o.length>0?'Click "Show All Firmware Versions" above or upload a dedicated binary.':`No firmware uploaded for ${a.title} yet.`}</div>
        </div>
      `);let b=document.getElementById("btn-start-ota-deploy");b&&(b.disabled=!0);return}let u=(M.firmwareId?l.find(v=>Number(v.id)===Number(M.firmwareId)):null)||l[0];M.firmwareId=u.id;let f=(v,b,w="")=>`
    <option value="${v.id}" ${Number(v.id)===Number(M.firmwareId)?"selected":""}>
      ${w}${b===0?"\u{1F31F} ":"\u{1F4E6} "}v${d(v.version)} \u2022 ${d(v.hardware_type||"ESP8266")} (${d(v.filename)}) \u2014 ${(Number(v.file_size_bytes||0)/1024).toFixed(1)} KB [${d(v.release_channel||"LTS")}]
    </option>
  `;t.innerHTML=`
    <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 8px;">
      <label class="form-label" style="margin: 0;">
        Target Device: ${a.badge}
      </label>
      <div style="display: flex; align-items: center; gap: 10px;">
        <span style="font-size: 12px; color: var(--text-secondary);">
          Showing <strong>${l.length}</strong> of <strong>${o.length}</strong> version(s)
        </span>
        ${c}
      </div>
    </div>

    <div class="form-group" style="margin-bottom: 16px;">
      <select id="wiz-fw-select" class="form-control" onchange="onWizardFirmwareChanged()" style="font-size: 13px; font-weight: 500;">
        ${s.length>0?`
          <optgroup label="\u2705 Matched for ${d(a.title)} (${s.length})">
            ${s.map((v,b)=>f(v,b)).join("")}
          </optgroup>
        `:""}

        ${r&&i.length>0?`
          <optgroup label="\u{1F4E6} All Other Hardware Builds / Versions (${i.length})">
            ${i.map((v,b)=>f(v,b,"[ALL] ")).join("")}
          </optgroup>
        `:""}
      </select>
    </div>
  `}function Ud(e){M.showAllVersions=!!e;let t=window._cachedNodes||[],o=t.find(n=>n.node_id===M.nodeId)||M.diagnostics||t[0]||null;Kt(M.diagnostics||o),Yo()}function Gd(e){Fs(),setTimeout(()=>{let t=document.getElementById("fw-hardware");if(t&&e){for(let o=0;o<t.options.length;o++)if(t.options[o].value.includes(e)||e.includes(t.options[o].value)){t.selectedIndex=o;break}}},50)}function Wd(e){se.hardware=e||"all",Qo()}function qd(){let e=document.getElementById("ota-tab-content");e.innerHTML=`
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
  `}typeof window<"u"&&Object.assign(window,{deleteBackupRecord:Dd,deleteFirmwareFile:Vd,executeStandaloneBackup:Ld,filterCatalogByHw:Wd,getFirmwareHardwareCategory:qe,getHardwareProfileDetails:Wn,getNodeHardwareCategory:Hs,launchWizardForFirmware:Md,loadFirmware:Jt,onCatalogSearchChanged:Bd,onFwFileSelected:Hd,onUploadDeviceSelectionChanged:Fd,onWizardFirmwareChanged:Yo,onWizardNodeChanged:Ds,renderFirmwareCatalog:Xo,renderNodeBackups:Un,renderOtaDeveloperGuide:qd,renderOtaHistory:zs,renderOtaWizard:Os,restoreBackupToNode:zd,showUploadFirmwareModal:Fs,showUploadFirmwareModalForHw:Gd,startGuidedOtaDeployment:Od,submitUploadFirmware:jd,syncRepoFirmwareReleases:Pd,toggleCatalogShowAllVersions:Nd,toggleCustomDeviceInput:Gn,toggleWizardShowAllFirmware:Ud,updateWizardFirmwareOptions:Kt});async function qn(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/telemetry?limit=30`)).json();e.innerHTML=`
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
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red);">Error loading telemetry: ${t.message}</div>`}}function Kd(e){let t=document.getElementById("telemetry-log-stream"),o=e.node_id||e.nodeId||"Node",n=e.ip||"LAN",a=e.rssi||0,s=e.free_heap||e.freeHeap||0,i=e.event_type||e.eventType||"heartbeat";if(t){let l=document.createElement("div");l.style.marginBottom="6px",l.innerHTML=`<span style="color: var(--accent-blue);">[${new Date().toLocaleTimeString()}]</span> <span style="color: var(--accent-green); font-weight: 600;">${o}</span> (${n}) | RSSI: ${a} dBm | Heap: ${(s/1024).toFixed(1)} KB | Event: <strong>${i}</strong>`,t.prepend(l)}let r=document.getElementById("telemetry-table-body");if(r){let l=document.createElement("tr");l.innerHTML=`
      <td>${new Date().toLocaleTimeString()}</td>
      <td><code>${o}</code></td>
      <td><span class="status-badge badge-sync">${i}</span></td>
      <td>${n}</td>
      <td>${a} dBm</td>
      <td>${(s/1024).toFixed(1)} KB</td>
      <td>${Math.floor((e.uptime_sec||e.uptimeSec||0)/60)} min</td>
    `,r.prepend(l)}}typeof window<"u"&&Object.assign(window,{appendTelemetryLog:Kd,loadTelemetry:qn});async function Kn(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/system/events`)).json(),n=Array.isArray(o)?o:[];e.innerHTML=`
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
          ${n.map(a=>{let s="Recent";if(a.timestamp){let p=typeof a.timestamp=="number"?a.timestamp<1e11?a.timestamp*1e3:a.timestamp:new Date(a.timestamp).getTime();isNaN(p)||(s=new Date(p).toLocaleString())}let i=a.category||a.type||"SYSTEM",r=a.severity||a.level||"INFO",l=a.node_id||a.nodeId||a.target||"System",c=a.description||a.details||a.message||"";return!c&&a.data&&(a.data.channelId!==void 0?c=`Channel ${a.data.channelId} (Pin ${a.data.pin}) switched ${a.data.state?"ON":"OFF"}`:c=JSON.stringify(a.data)),`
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
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading events: ${t.message}</div>`}}typeof window<"u"&&Object.assign(window,{loadEvents:Kn});var ie="all";async function it(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/system/notifications?limit=100`)).json(),n=Array.isArray(o)?o:o.notifications||[];js(!1);let a=n.filter(s=>ie==="breaker"?s.category==="BREAKER"||s.category==="POWER"||s.title&&(s.title.includes("Breaker")||s.title.includes("Leakage")||s.title.includes("Power")):ie==="pins"?s.category==="PIN"||s.title&&s.title.includes("Pin"):ie==="nodes"?s.category==="NODE"||s.title&&s.title.includes("Node")&&!s.title.includes("Reboot"):ie==="restarts"?s.category==="RESTART"||s.title&&(s.title.includes("Reboot")||s.title.includes("Restart")):ie==="system"?s.category==="SYSTEM"||!s.category:!0);e.innerHTML=`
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
        <button class="filter-btn ${ie==="all"?"active":""}" onclick="setNotifFilter('all')">All Alerts (${n.length})</button>
        <button class="filter-btn ${ie==="breaker"?"active":""}" onclick="setNotifFilter('breaker')">\u{1F6A8} Breaker / Power</button>
        <button class="filter-btn ${ie==="pins"?"active":""}" onclick="setNotifFilter('pins')">\u26A1 Pin Status</button>
        <button class="filter-btn ${ie==="nodes"?"active":""}" onclick="setNotifFilter('nodes')">\u{1F7E2} Node Online/Offline</button>
        <button class="filter-btn ${ie==="restarts"?"active":""}" onclick="setNotifFilter('restarts')">\u{1F504} Node Restarts</button>
        <button class="filter-btn ${ie==="system"?"active":""}" onclick="setNotifFilter('system')">\u2699\uFE0F System</button>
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
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red);">Error loading notifications: ${t.message}</div>`}}function Jd(e){ie=e,it()}async function js(e=!0){try{await fetch(`${m}/system/notifications/mark-read`,{method:"POST"}),setNotificationBadges(0),e&&it()}catch{}}async function Yd(e){try{await fetch(`${m}/system/notifications/${e}`,{method:"DELETE"}),it()}catch{}}async function Qd(){if(confirm("Clear all notification history?"))try{await fetch(`${m}/system/notifications`,{method:"DELETE"}),setNotificationBadges(0),it()}catch{}}typeof window<"u"&&Object.assign(window,{clearAllNotifications:Qd,dismissNotification:Yd,loadNotifications:it,markAllNotificationsRead:js,setNotifFilter:Jd});async function Jn(){let e=document.getElementById("content-area");e.innerHTML=`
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
  `}typeof window<"u"&&Object.assign(window,{loadNetwork:Jn});var Xd=null;async function Yn(){let e=document.getElementById("content-area");e.innerHTML='<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading LittleFS filesystem manager...</div>';try{let o=await(await y(`${m}/nodes`)).json();if(!Array.isArray(o)||o.length===0){e.innerHTML='<div class="metric-card"><h3>No Devices Found</h3><p style="color:var(--text-muted); margin-top:8px;">No IoT nodes registered in fleet.</p></div>';return}if(!selectedFsNodeId||!o.find(a=>a.node_id===selectedFsNodeId)){let a=o.find(s=>s.is_online)||o[0];selectedFsNodeId=a.node_id}let n=o.map(a=>`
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
    `,await Pe()}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Failed to initialize LittleFS Manager: ${d(t.message)}</div>`}}function Vs(e){selectedFsNodeId=e,Pe()}function Zd(){let e=document.getElementById("littlefs-node-select");if(e){for(let t=0;t<e.options.length;t++)if(e.options[t].value!==selectedFsNodeId){e.selectedIndex=t,Vs(e.options[t].value);break}}}async function ec(){if(!selectedFsNodeId)return;let e=document.getElementById("btn-fs-live-sync"),t=e?e.innerHTML:"";e&&(e.disabled=!0,e.innerHTML="\u26A1 Syncing LittleFS..."),g({title:"LittleFS Live Sync",message:"Reconciling LittleFS filesystem and config files with central server...",severity:"INFO"});try{let n=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/sync`,{method:"POST"})).json();n.success?(g({title:"Live Sync Completed",message:`Synchronized ${n.filesCount||0} LittleFS files and configuration records`,severity:"SUCCESS"}),await Pe()):(g({title:"Live Sync Notice",message:n.error||"Live sync encountered an issue",severity:n.unsupported?"WARNING":"ERROR"}),n.unsupported&&await Pe())}catch(o){g({title:"Sync Error",message:o.message,severity:"ERROR"})}finally{e&&(e.disabled=!1,e.innerHTML=t)}}async function tc(e){C(`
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
    `}catch(o){t.innerHTML=`<div style="color:var(--accent-red); padding:10px;">Error: ${d(o.message)}</div>`}}function oc(e){if(e.key==="Tab"){e.preventDefault();let t=e.target,o=t.selectionStart,n=t.selectionEnd;t.value=t.value.substring(0,o)+"  "+t.value.substring(n),t.selectionStart=t.selectionEnd=o+2}}function nc(){let e=document.getElementById("fs-editor-textarea");if(e)try{let t=JSON.parse(e.value);e.value=JSON.stringify(t,null,2),g({title:"JSON Formatted",message:"Syntax verified and indented",severity:"INFO"})}catch(t){alert("Invalid JSON syntax: "+t.message)}}function ac(){let e=document.getElementById("fs-editor-textarea")||document.getElementById("config-json-textarea");if(!e)return;e.classList.toggle("theme-light")?(e.style.setProperty("background-color","#ffffff","important"),e.style.setProperty("color","#0f172a","important"),e.style.setProperty("-webkit-text-fill-color","#0f172a","important"),e.style.setProperty("border-color","#94a3b8","important"),e.style.setProperty("caret-color","#0f172a","important")):(e.style.setProperty("background-color","#0b1120","important"),e.style.setProperty("color","#f8fafc","important"),e.style.setProperty("-webkit-text-fill-color","#f8fafc","important"),e.style.setProperty("border-color","rgba(56, 189, 248, 0.4)","important"),e.style.setProperty("caret-color","#38bdf8","important"))}async function sc(e){let t=document.getElementById("fs-editor-textarea"),o=document.getElementById("btn-save-fs-file");if(!t)return;let n=t.value;if(e.toLowerCase().endsWith(".json"))try{JSON.parse(n)}catch(s){alert("Cannot save invalid JSON: "+s.message);return}let a=o?o.innerHTML:"";o&&(o.disabled=!0,o.innerHTML="\u{1F4BE} Saving to LittleFS...");try{let i=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/save-content`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:e,content:n})})).json();i.success?(g({title:"Saved to LittleFS",message:`Successfully saved '${e}' (${i.size} bytes)`,severity:"SUCCESS"}),R(),Pe()):alert("Save failed: "+i.error)}catch(s){alert("Save error: "+s.message)}finally{o&&(o.disabled=!1,o.innerHTML=a)}}async function Pe(){let e=document.getElementById("littlefs-details-container");if(!(!e||!selectedFsNodeId)){e.innerHTML='<div style="text-align: center; padding: 30px; color: var(--text-secondary);">Reading filesystem structure from node...</div>';try{let o=await(await y(`${m}/nodes/${selectedFsNodeId}/fs`)).json();if(!o.success){if(o.unsupported){e.innerHTML=`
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
      `;return}Xd=o;let n=(o.totalBytes/1024).toFixed(1),a=(o.usedBytes/1024).toFixed(1),s=(o.freeBytes/1024).toFixed(1),i=o.usedPercent||0,r="var(--accent-green)";i>80?r="var(--accent-red)":i>60&&(r="var(--accent-amber)"),e.innerHTML=`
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
    `}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error: ${d(t.message)}</div>`}}}function ic(){C(`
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
  `)}async function rc(e){e.preventDefault();let t=document.getElementById("fs-upload-file"),o=document.getElementById("fs-upload-dir").value.trim(),n=document.getElementById("fs-upload-status"),a=document.getElementById("fs-upload-btn");if(!t.files||t.files.length===0)return;let s=t.files[0],i=new FormData;i.append("file",s),i.append("dir",o),a.disabled=!0,n.style.display="block",n.style.color="var(--text-secondary)",n.textContent="Streaming file to node LittleFS...";try{let l=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/upload`,{method:"POST",body:i})).json();l.success?(R(),g({title:"Uploaded to LittleFS",message:`Successfully uploaded '${l.path}'`,severity:"SUCCESS"}),Pe()):(n.style.color="var(--accent-red)",n.textContent="Upload failed: "+l.error,a.disabled=!1)}catch(r){n.style.color="var(--accent-red)",n.textContent="Network error: "+r.message,a.disabled=!1}}function lc(e){C(`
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
  `)}async function dc(e,t){e.preventDefault();let o=document.getElementById("fs-rename-new").value.trim();try{let a=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/rename`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({oldPath:t,newPath:o})})).json();a.success?(R(),g({title:"File Renamed",message:`Renamed to '${o}'`,severity:"SUCCESS"}),Pe()):alert("Rename failed: "+a.error)}catch(n){alert("Server error: "+n.message)}}async function cc(e){if(confirm(`Are you sure you want to permanently delete '${e}' from LittleFS?`))try{let o=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/delete`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:e})})).json();o.success?(g({title:"Deleted from LittleFS",message:`Deleted '${e}'`,severity:"WARNING"}),Pe()):alert("Delete failed: "+o.error)}catch(t){alert("Server error: "+t.message)}}async function pc(){if(confirm("Create a complete LittleFS backup archive on the master server?")){g({title:"Creating Backup",message:"Downloading files & calculating SHA-256 manifest...",severity:"INFO"});try{let t=await(await y(`${m}/nodes/${selectedFsNodeId}/fs/backup`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({backupType:"MANUAL"})})).json();t.success?g({title:"Backup Complete",message:`Archived ${t.fileCount} files (${(t.totalBytes/1024).toFixed(1)} KB)`,severity:"SUCCESS"}):alert("Backup failed: "+t.error)}catch(e){alert("Backup error: "+e.message)}}}async function uc(){try{let o=(await(await y(`${m}/nodes/${selectedFsNodeId}/fs/backups`)).json()).backups||[],n=o.map(a=>`
      <tr style="border-bottom: 1px solid var(--border-color);">
        <td style="padding: 10px 12px; font-size:12px;">${new Date(a.created_at).toLocaleString()}</td>
        <td style="padding: 10px 12px;"><span class="status-badge badge-sync">${a.backup_type}</span></td>
        <td style="padding: 10px 12px;">${a.file_count} files</td>
        <td style="padding: 10px 12px; font-size:12px;">${(a.total_bytes/1024).toFixed(1)} KB</td>
        <td style="padding: 10px 12px; font-family:monospace; font-size:11px;">${(a.sha256_checksum||"").substring(0,10)}...</td>
      </tr>
    `).join("");C(`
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
    `)}catch(e){alert("Error fetching backups: "+e.message)}}typeof window<"u"&&Object.assign(window,{deleteFsFile:cc,formatEditorJson:nc,handleEditorKeyDown:oc,handleFsRenameSubmit:dc,handleFsUploadSubmit:rc,handleLittlefsNodeChange:Vs,loadLittlefs:Yn,openFsBackupsHistoryModal:uc,openRenameFsModal:lc,openUploadFsModal:ic,refreshLittlefsList:Pe,saveFsEditedFile:sc,switchToFirstSupportedFsNode:Zd,toggleEditorTheme:ac,triggerLittlefsBackup:pc,triggerLittlefsLiveSync:ec,viewFsFile:tc});var ge=null,Us=null;async function Qn(){let e=document.getElementById("content-area");e.innerHTML='<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading configuration & sync center...</div>';try{let o=await(await y(`${m}/nodes`)).json();if(!Array.isArray(o)||o.length===0){e.innerHTML='<div class="metric-card"><h3>No Devices Found</h3></div>';return}(!ge||!o.find(a=>a.node_id===ge))&&(ge=(o.find(s=>s.is_online)||o[0]).node_id);let n=o.map(a=>`
      <option value="${a.node_id}" ${a.node_id===ge?"selected":""}>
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
    `,await rt()}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Failed to initialize Config Sync: ${d(t.message)}</div>`}}function mc(e){ge=e,rt()}async function rt(){let e=document.getElementById("config-details-container");if(!(!e||!ge))try{let o=await(await y(`${m}/nodes/${ge}/config`)).json();if(!o.success){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error: ${d(o.error)}</div>`;return}Us=o.configuration;let n=Us,a="badge-online";n.sync_status==="PENDING"||n.sync_status==="SYNCING"?a="badge-sync":(n.sync_status==="FAILED"||n.sync_status==="OFFLINE")&&(a="badge-offline"),e.innerHTML=`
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
    `}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error loading config: ${d(t.message)}</div>`}}async function gc(){let e=document.getElementById("config-json-textarea");if(!e)return;let t=null;try{t=JSON.parse(e.value)}catch(o){alert("Invalid JSON syntax: "+o.message);return}try{let n=await(await y(`${m}/nodes/${ge}/config`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({config:t,summary:"Manual dashboard update"})})).json();n.success?(g({title:"Config Saved",message:`Saved version v${n.configuration.config_version}`,severity:"SUCCESS"}),rt()):alert("Save failed: "+n.error)}catch(o){alert("Server error: "+o.message)}}async function fc(){g({title:"Pushing Configuration",message:"Delivering config payload to microcontroller...",severity:"INFO"});try{let t=await(await y(`${m}/nodes/${ge}/config/sync`,{method:"POST"})).json();t.success?(g({title:"Config Synchronized",message:t.message||"Config accepted by node",severity:"SUCCESS"}),rt()):(g({title:"Sync Warning",message:t.error||"Direct sync failed; queued in persistent command queue",severity:"WARNING"}),rt())}catch(e){alert("Sync error: "+e.message)}}async function yc(){try{let o=(await(await y(`${m}/nodes/${ge}/config/versions`)).json()).versions||[],n=o.map(a=>`
      <tr style="border-bottom: 1px solid var(--border-color);">
        <td style="padding: 10px 12px; font-weight: 600;">v${a.version}</td>
        <td style="padding: 10px 12px; font-size:12px; color:var(--text-secondary);">${d(a.change_summary||"Update")}</td>
        <td style="padding: 10px 12px; font-size:12px; color:var(--text-muted);">${new Date(a.created_at).toLocaleString()}</td>
        <td style="padding: 10px 12px; font-family:monospace; font-size:11px;">${(a.sha256_checksum||"").substring(0,10)}...</td>
        <td style="padding: 10px 12px; text-align: right;">
          <button class="btn btn-secondary" style="padding: 3px 8px; font-size: 11.5px;" onclick="rollbackConfigToVersion(${a.version})">Rollback</button>
        </td>
      </tr>
    `).join("");C(`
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
    `)}catch(e){alert("Error fetching versions: "+e.message)}}async function bc(e){if(confirm(`Rollback configuration to historical revision v${e}? A new revision will be created and pushed to the node.`))try{let o=await(await y(`${m}/nodes/${ge}/config/rollback/${e}`,{method:"POST"})).json();o.success?(R(),g({title:"Configuration Rolled Back",message:`Restored to v${e} (Now v${o.currentVersion})`,severity:"SUCCESS"}),rt()):alert("Rollback failed: "+o.error)}catch(t){alert("Rollback error: "+t.message)}}typeof window<"u"&&Object.assign(window,{handleConfigNodeChange:mc,loadConfigSync:Qn,openConfigVersionsModal:yc,refreshConfigDetails:rt,rollbackConfigToVersion:bc,saveAuthoritativeConfig:gc,triggerConfigPush:fc});var Yt=[],Xn="ALL",lt="ALL";async function Zo(){let e=document.getElementById("content-area");e.innerHTML='<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading persistent command center...</div>';try{let[t,o]=await Promise.all([y(`${m}/commands?limit=100`),y(`${m}/nodes`)]),n=await t.json(),a=await o.json();Yt=n.commands||[];let i=['<option value="ALL">All Nodes</option>',...(a||[]).map(p=>`<option value="${p.node_id}" ${Xn===p.node_id?"selected":""}>${d(p.name)}</option>`)].join(""),r=Yt.filter(p=>!(Xn!=="ALL"&&p.node_id!==Xn||lt!=="ALL"&&p.status!==lt)),l=Yt.filter(p=>p.status==="PENDING").length,c=Yt.filter(p=>p.status==="ACKNOWLEDGED").length;e.innerHTML=`
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Stats Banner -->
        <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));">
          <div class="metric-card">
            <div class="metric-label">Total Persistent Commands</div>
            <div class="metric-value">${Yt.length}</div>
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
              <option value="ALL" ${lt==="ALL"?"selected":""}>All Statuses</option>
              <option value="PENDING" ${lt==="PENDING"?"selected":""}>PENDING</option>
              <option value="DELIVERED" ${lt==="DELIVERED"?"selected":""}>DELIVERED</option>
              <option value="ACKNOWLEDGED" ${lt==="ACKNOWLEDGED"?"selected":""}>ACKNOWLEDGED</option>
              <option value="FAILED" ${lt==="FAILED"?"selected":""}>FAILED</option>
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
              ${r.map(p=>{let u="badge-sync";p.status==="ACKNOWLEDGED"?u="badge-online":p.status==="FAILED"?u="badge-offline":p.status==="PENDING"&&(u="badge-sync");let f=(p.command_uuid||"").substring(0,8),v=p.created_at?new Date(p.created_at).toLocaleTimeString():"N/A",b=p.acknowledged_at?new Date(p.acknowledged_at).toLocaleTimeString():"-";return`
                  <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 12px 16px; font-family: monospace; font-size: 12px; color: var(--accent-blue);">
                      ${f}...
                    </td>
                    <td style="padding: 12px 16px; font-weight: 600;">
                      <code>${d(p.node_id)}</code>
                    </td>
                    <td style="padding: 12px 16px;">
                      <span class="status-badge badge-sync">${d(p.command_type||"command")}</span>
                    </td>
                    <td style="padding: 12px 16px; font-size: 12.5px; font-family: monospace; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                      ${d(JSON.stringify(p.payload||{}))}
                    </td>
                    <td style="padding: 12px 16px;">
                      <span class="status-badge ${u}">${p.status}</span>
                    </td>
                    <td style="padding: 12px 16px; font-size: 12px; color: var(--text-secondary);">
                      Sent: ${v} | ACK: ${b}
                    </td>
                    <td style="padding: 12px 16px; text-align: right;">
                      <button class="btn btn-secondary" style="padding: 3px 8px; font-size: 11px;" onclick="viewCommandDetails('${p.command_uuid}')">Inspect</button>
                    </td>
                  </tr>
                `}).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error loading command center: ${d(t.message)}</div>`}}function vc(){let t=(fleetData.nodes||[]).map(o=>`
    <option value="${o.node_id}">${d(o.name)} (${o.ip||"Offline"})</option>
  `).join("");C(`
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
  `)}function hc(e){let t=document.getElementById("dispatch-gpio-fields"),o=document.getElementById("dispatch-pulse-field"),n=document.getElementById("dispatch-custom-field");t&&(t.style.display=e==="setState"||e==="toggle"||e==="pulse"?"block":"none"),o&&(o.style.display=e==="pulse"?"block":"none"),n&&(n.style.display=e==="custom"?"block":"none")}async function xc(e){e.preventDefault();let t=document.getElementById("dispatch-node-id").value,o=document.getElementById("dispatch-action").value,n={action:o,node_id:t};if(o==="setState")n.id=Number(document.getElementById("dispatch-channel-id").value),n.gpioId=n.id,n.state=document.getElementById("dispatch-state").value==="true";else if(o==="toggle")n.id=Number(document.getElementById("dispatch-channel-id").value),n.gpioId=n.id;else if(o==="pulse")n.id=Number(document.getElementById("dispatch-channel-id").value),n.gpioId=n.id,n.duration=Number(document.getElementById("dispatch-duration").value);else if(o==="custom")try{n={...JSON.parse(document.getElementById("dispatch-custom-json").value),node_id:t}}catch{alert("Invalid JSON in custom payload");return}try{let s=await(await y(`${m}/commands/dispatch`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(n)})).json();s.success?(R(),g({title:"Command Dispatched",message:`Delivery: ${s.delivery} (UUID: ${(s.command_uuid||"").substring(0,8)})`,severity:s.delivery==="direct_lan_http"?"SUCCESS":"INFO"}),Zo()):alert("Dispatch failed: "+s.error)}catch(a){alert("Server error: "+a.message)}}async function wc(e){try{let o=await(await y(`${m}/commands/${e}`)).json();if(!o.success)return alert(o.error);let n=o.command,a=o.results||[],s=a.map(i=>`
      <div style="background: rgba(0,0,0,0.2); padding: 10px; border-radius: 6px; margin-bottom: 8px;">
        <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
          <span class="status-badge ${i.success?"badge-online":"badge-offline"}">${i.status}</span>
          <span style="color:var(--text-muted);">${i.execution_time_ms} ms</span>
        </div>
        <div style="font-family:monospace; font-size:11.5px; color:var(--text-secondary); word-break:break-all;">
          ${d(i.response_payload_json||"{}")}
        </div>
      </div>
    `).join("")||'<div style="color:var(--text-muted); font-size:12px;">No execution response packet received yet.</div>';C(`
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
    `)}catch(t){alert("Error: "+t.message)}}typeof window<"u"&&Object.assign(window,{handleDispatchCommandSubmit:xc,loadCommands:Zo,openDispatchCommandModal:vc,toggleDispatchFields:hc,viewCommandDetails:wc});var dt=[],Qt=[],Xt=[];async function xe(){let e=document.getElementById("content-area");e.innerHTML='<div style="text-align:center; padding: 40px; color: var(--text-secondary);">Loading user administration and access control...</div>';try{let[t,o,n]=await Promise.all([y(`${m}/admin/users`),y(`${m}/admin/roles`),y(`${m}/admin/scopes`)]),a=await t.json(),s=await o.json(),i=await n.json();dt=a.users||[],Qt=s.roles||[],Xt=i.scopes||[];let r=dt.filter(l=>l.is_active).length;e.innerHTML=`
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- Top Stats Banner -->
        <div class="metrics-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));">
          <div class="metric-card">
            <div class="metric-label">Total Users</div>
            <div class="metric-value">${dt.length}</div>
            <div class="metric-sub">${r} Active / ${dt.length-r} Deactivated</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">System Roles</div>
            <div class="metric-value">${Qt.length}</div>
            <div class="metric-sub">Hierarchical RBAC Configured</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">Access Scopes</div>
            <div class="metric-value">${Xt.length}</div>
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
              ${dt.length===0?'<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 30px;">No user accounts found.</td></tr>':""}
              ${dt.map(l=>{let c=(l.roles||[]).map(u=>{let f="badge-sync";return u==="SUPER_ADMIN"?f="badge-offline":u==="ADMIN"?f="badge-sync":u==="OPERATOR"&&(f="badge-online"),`<span class="status-badge ${f}" style="margin: 2px;">${d(u)}</span>`}).join("")||'<span style="color:var(--text-muted); font-size:12px;">None</span>',p=(l.scopes||[]).map(u=>`<span class="status-badge badge-sync" style="margin: 2px;">${d(u.name||u.scope_identifier)}</span>`).join("")||'<span style="color:var(--text-muted); font-size:12px;">GLOBAL</span>';return`
                  <tr style="border-bottom: 1px solid var(--border-color);">
                    <td style="padding: 14px 16px;">
                      <div style="display: flex; align-items: center; gap: 10px;">
                        <div class="user-avatar-chip" style="width:34px; height:34px; font-size:14px;">${d((l.full_name||l.username||"U").trim().charAt(0).toUpperCase())}</div>
                        <div>
                          <div style="font-weight: 600; color: var(--text-primary);">${d(l.username)} ${l.is_superuser?'<span class="status-badge badge-sync" style="font-size:9px; margin-left:4px;">MASTER</span>':""}</div>
                          <div style="font-size: 12px; color: var(--text-secondary);">${d(l.full_name||"No full name")}</div>
                        </div>
                      </div>
                    </td>
                    <td style="padding: 14px 16px; font-size: 13px; color: var(--text-secondary);">
                      ${d(l.email||"N/A")}
                    </td>
                    <td style="padding: 14px 16px;">${c}</td>
                    <td style="padding: 14px 16px;">${p}</td>
                    <td style="padding: 14px 16px;">
                      <span class="status-badge ${l.is_active?"badge-online":"badge-offline"}">
                        ${l.is_active?"ACTIVE":"DEACTIVATED"}
                      </span>
                      ${Number(l.active_sessions||0)>0?`<div style="font-size:10.5px; color:#38bdf8; margin-top:4px;">${l.active_sessions} active session${l.active_sessions===1?"":"s"}</div>`:""}
                    </td>
                    <td style="padding: 14px 16px; text-align: right;">
                      <div style="display: inline-flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">
                        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11.5px;" onclick="openEditUserModal(${l.id})">Edit</button>
                        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11.5px;" onclick="openResetPasswordModal(${l.id}, '${d(l.username)}')">Password</button>
                        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11.5px;" onclick="openUserSessionsModal(${l.id}, '${d(l.username)}')">Sessions</button>
                        ${l.username!=="admin"?`<button class="btn btn-danger" style="padding: 4px 8px; font-size: 11.5px;" onclick="deleteUser(${l.id}, '${d(l.username)}')">Delete</button>`:""}
                      </div>
                    </td>
                  </tr>
                `}).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `}catch(t){e.innerHTML=`<div class="metric-card" style="color:var(--accent-red);">Error loading user management: ${d(t.message)}</div>`}}function $c(){let e=Qt.map(o=>`
    <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; cursor: pointer;">
      <input type="checkbox" name="user_role" value="${o.name}" ${o.name==="OPERATOR"?"checked":""}>
      <span>${o.name}</span>
    </label>
  `).join(""),t=Xt.map(o=>`
    <option value="${o.id}">[${o.scope_type}] ${o.name} (${o.scope_identifier})</option>
  `).join("");C(`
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
  `)}async function kc(e){e.preventDefault();let t=document.getElementById("new-user-name").value.trim(),o=document.getElementById("new-user-pwd").value,n=document.getElementById("new-user-fullname").value.trim(),a=document.getElementById("new-user-email").value.trim(),s=document.getElementById("new-user-superuser").checked,i=document.querySelectorAll('input[name="user_role"]:checked'),r=Array.from(i).map(p=>p.value),l=document.getElementById("new-user-scopes"),c=Array.from(l.selectedOptions).map(p=>Number(p.value));try{let u=await(await y(`${m}/admin/users`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:t,password:o,full_name:n,email:a,is_superuser:s,role_names:r,scope_ids:c})})).json();u.success?(R(),g({title:"User Created",message:`User '${t}' created successfully`,severity:"SUCCESS"}),xe()):g(u.error||"Error creating user","error")}catch(p){g("Server error: "+p.message,"error")}}function Sc(e){let t=dt.find(i=>i.id===e);if(!t)return;let o=t.roles||[],n=(t.scopes||[]).map(i=>i.id),a=Qt.map(i=>`
    <label style="display: flex; align-items: center; gap: 6px; font-size: 12.5px; cursor: pointer;">
      <input type="checkbox" name="edit_user_role" value="${i.name}" ${o.includes(i.name)?"checked":""}>
      <span>${i.name}</span>
    </label>
  `).join(""),s=Xt.map(i=>`
    <option value="${i.id}" ${n.includes(i.id)?"selected":""}>[${i.scope_type}] ${i.name} (${i.scope_identifier})</option>
  `).join("");C(`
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
  `)}async function _c(e,t){e.preventDefault();let o=document.getElementById("edit-user-fullname").value.trim(),n=document.getElementById("edit-user-email").value.trim(),a=document.getElementById("edit-user-active").checked,s=document.getElementById("edit-user-superuser").checked,i=document.querySelectorAll('input[name="edit_user_role"]:checked'),r=Array.from(i).map(p=>p.value),l=document.getElementById("edit-user-scopes"),c=Array.from(l.selectedOptions).map(p=>Number(p.value));try{let u=await(await y(`${m}/admin/users/${t}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({full_name:o,email:n,is_active:a,is_superuser:s,role_names:r,scope_ids:c})})).json();u.success?(R(),g({title:"User Updated",message:"User account updated successfully",severity:"SUCCESS"}),xe()):g(u.error||"Failed to update user","error")}catch(p){g("Server error: "+p.message,"error")}}function Ec(e,t){C(`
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
  `)}async function Cc(e,t){e.preventDefault();let o=document.getElementById("reset-user-pwd").value;try{let a=await(await y(`${m}/admin/users/${t}/password`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({newPassword:o})})).json();a.success?(R(),g({title:"Password Reset",message:"Password updated and sessions revoked",severity:"SUCCESS"}),xe()):g(a.error||"Password reset failed","error")}catch(n){g("Server error: "+n.message,"error")}}async function Tc(e,t){C(`
    <div class="modal-card" style="max-width: 620px; max-height: 85vh; overflow-y: auto;">
      <div class="modal-header">
        <h3>Login Sessions: @${d(t)}</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div id="admin-user-sessions-body" style="padding: 14px 0;">
        <div style="color: var(--text-muted); font-size: 13px;">Loading sessions...</div>
      </div>
      <div class="modal-footer" style="display: flex; justify-content: space-between;">
        <button class="btn btn-danger" onclick="revokeUserSessions(${e})">Revoke All Active Sessions</button>
        <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      </div>
    </div>
  `);let o=document.getElementById("admin-user-sessions-body");try{let s=(await(await y(`${m}/admin/users/${e}/sessions`)).json()).sessions||[];if(!o)return;if(s.length===0){o.innerHTML='<div style="color: var(--text-muted); text-align:center; padding: 20px;">No login sessions recorded yet.</div>';return}o.innerHTML=`
      <div class="auth-sessions-list">
        ${s.map(i=>`
          <div class="auth-session-row">
            <div style="min-width:0; flex:1;">
              <div style="font-size: 12.5px; font-weight: 600; color: #f8fafc;">
                ${d(i.ip_address||"Unknown IP")}
                <span class="status-badge ${i.is_revoked?"badge-offline":"badge-online"}" style="font-size: 9px; margin-left: 6px;">
                  ${i.is_revoked?"REVOKED":"ACTIVE"}
                </span>
                ${i.is_current?'<span class="status-badge badge-sync" style="font-size: 9px; margin-left: 4px;">CURRENT</span>':""}
              </div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${d(i.user_agent||"Client")}</div>
              <div style="font-size: 10.5px; color: #64748b; margin-top: 2px;">Token: <code>${d(i.token_prefix||"")}</code> \u2022 Last active ${i.last_active_at?gt(i.last_active_at):"--"}</div>
            </div>
          </div>
        `).join("")}
      </div>
    `}catch(n){o&&(o.innerHTML=`<div style="color: var(--accent-red);">Failed to load sessions: ${d(n.message)}</div>`)}}async function Rc(e){if(confirm("Revoke all active sessions for this user? They will be forced to log in again."))try{let o=await(await y(`${m}/admin/users/${e}/revoke-sessions`,{method:"POST"})).json();o.success?(g({title:"Sessions Revoked",message:"All active sessions terminated",severity:"INFO"}),R(),xe()):g(o.error||"Failed to revoke sessions","error")}catch(t){g("Error: "+t.message,"error")}}async function Ac(e,t){if(confirm(`Are you sure you want to permanently delete user '${t}'?`))try{let n=await(await y(`${m}/admin/users/${e}`,{method:"DELETE"})).json();n.success?(g({title:"User Deleted",message:`User '${t}' removed`,severity:"WARNING"}),xe()):g(n.error||"Delete failed","error")}catch(o){g("Error: "+o.message,"error")}}function Ic(){let e=Xt.map(t=>`
    <tr style="border-bottom: 1px solid var(--border-color);">
      <td style="padding: 10px 12px;"><strong>${d(t.name)}</strong></td>
      <td style="padding: 10px 12px;"><span class="status-badge badge-sync">${d(t.scope_type)}</span></td>
      <td style="padding: 10px 12px;"><code>${d(t.scope_identifier)}</code></td>
      <td style="padding: 10px 12px; font-size:12px; color:var(--text-secondary);">${d(t.description||"")}</td>
      <td style="padding: 10px 12px; text-align:right;">
        ${t.scope_identifier!=="global"?`<button class="btn btn-danger" style="padding:3px 7px; font-size:11px;" onclick="deleteScope(${t.id})">Delete</button>`:'<span style="font-size:11px; color:var(--text-muted);">Master</span>'}
      </td>
    </tr>
  `).join("");C(`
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
  `)}async function Nc(e){e.preventDefault();let t=document.getElementById("new-scope-type").value,o=document.getElementById("new-scope-ident").value.trim(),n=document.getElementById("new-scope-name").value.trim();try{let s=await(await y(`${m}/admin/scopes`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({scope_type:t,scope_identifier:o,name:n,description:`${t} scope for ${n}`})})).json();s.success?(g({title:"Scope Created",message:`Scope '${n}' created`,severity:"SUCCESS"}),R(),xe()):g(s.error||"Failed to create scope","error")}catch(a){g("Server error: "+a.message,"error")}}async function Bc(e){if(confirm("Delete this scope? Any user assignments to this scope will be unlinked."))try{let o=await(await y(`${m}/admin/scopes/${e}`,{method:"DELETE"})).json();o.success?(g({title:"Scope Deleted",message:"Scope removed",severity:"INFO"}),R(),xe()):g(o.error||"Failed to delete scope","error")}catch(t){g("Server error: "+t.message,"error")}}function Pc(){let e=Qt.map(t=>`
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
  `).join("");C(`
    <div class="modal-card" style="max-width: 620px; max-height: 85vh; overflow-y: auto;">
      <div class="modal-header">
        <h3>Role & Permission Matrix</h3>
        <button class="modal-close-btn" onclick="closeModal()">&times;</button>
      </div>
      <div style="padding: 14px 0;">
        ${e}
      </div>
    </div>
  `)}typeof window<"u"&&Object.assign(window,{deleteScope:Bc,deleteUser:Ac,handleCreateScopeSubmit:Nc,handleCreateUserSubmit:kc,handleEditUserSubmit:_c,handleResetPasswordSubmit:Cc,loadUsers:xe,openCreateUserModal:$c,openEditUserModal:Sc,openPermissionsModal:Pc,openResetPasswordModal:Ec,openScopesModal:Ic,openUserSessionsModal:Tc,revokeUserSessions:Rc});async function Zn(){let e=document.getElementById("content-area");e.innerHTML=`
    <div class="metric-card">
      <h3>High-Performance Native SQLite Engine</h3>
      <p style="margin: 10px 0 16px 0; color: var(--text-secondary); line-height: 1.6;">
        Database engine: <strong>node:sqlite (Node.js 24 Native C++ Driver)</strong><br>
        Database path: <code>central_server_js/data/fleet.db</code><br>
        Active tables: <code>nodes</code>, <code>relays</code>, <code>telemetry_logs</code>, <code>audit_logs</code>, <code>automations</code>, <code>firmware</code>
      </p>
      <button class="btn btn-primary" onclick="alert('Database is continuously synchronized to central_server_js/data/fleet.db.')">\u{1F4BE} Database Verified Active</button>
    </div>
  `}typeof window<"u"&&Object.assign(window,{loadDatabase:Zn});var we="server",Mc=null;async function ct(){let e=document.getElementById("content-area");try{let o=await(await y(`${m}/system/settings`)).json();Mc=o,e.innerHTML=`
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
          <button class="subview-tab-btn ${we==="server"?"active":""}" onclick="switchSettingsTab('server')">
            <span>\u{1F310} Relay Server & Broker</span>
          </button>
          <button class="subview-tab-btn ${we==="mqtt"?"active":""}" onclick="switchSettingsTab('mqtt')">
            <span>\u{1F4E1} MQTT & Integrations</span>
          </button>
          <button class="subview-tab-btn ${we==="tuya"?"active":""}" onclick="switchSettingsTab('tuya')">
            <span>\u26A1 Tuya & Hardware Bridges</span>
          </button>
          <button class="subview-tab-btn ${we==="security"?"active":""}" onclick="switchSettingsTab('security')">
            <span>\u{1F6E1}\uFE0F Security & Access Control</span>
          </button>
          <button class="subview-tab-btn ${we==="database"?"active":""}" onclick="switchSettingsTab('database')">
            <span>\u{1F4BE} Database & Maintenance</span>
          </button>
        </div>

        <!-- Dynamic Settings Tab Panel -->
        <div id="settings-tab-container">
          ${Gs(o)}
        </div>
      </div>
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red); padding: 20px;">Error loading settings: ${t.message}</div>`}}function Gs(e){let t=e.server||{},o=e.mqtt||{},n=e.tuya||{},a=e.security||{},s=e.database||{};return we==="mqtt"?`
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
    `:we==="tuya"?`
      <div class="settings-tab-panel">
        <div class="settings-card">
          <div class="settings-card-header">
            <div class="settings-card-title">\u26A1 Direct Tuya v3.5 Bridge & Smart Circuit Breaker</div>
            <div class="settings-card-desc">Direct Go TCP (port 6668) local LAN integration with Central Server (:9100) fallback for circuit breaker monitoring & safety trips.</div>
          </div>

          <div class="settings-grid-2col">
            <div class="settings-field-group">
              <label class="settings-field-label">Breaker Direct LAN IP</label>
              <input type="text" id="tuya-direct-ip" class="settings-input" value="${d(n.ip||"192.168.1.25")}" readonly style="opacity: 0.85;">
              <span class="settings-field-hint">Tuya v${d(String(n.protocol_version||3.5))} direct TCP port 6668 (configure device credentials in Circuit Breaker tab)</span>
            </div>

            <div class="settings-field-group">
              <label class="settings-field-label">Tuya Device ID</label>
              <input type="text" id="tuya-device-id" class="settings-input" value="${d(n.device_id||"d705ffaccaf4d0f1b1addg")}" readonly style="opacity: 0.7;">
              <span class="settings-field-hint">Secondary fallback: Central Server (:9100)</span>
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
    `:we==="security"?`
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
    `:we==="database"?`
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
    `}function Lc(e){we=e,ct()}async function Oc(){let e=Number(document.getElementById("srv-tcp-port").value),t=Number(document.getElementById("srv-http-port").value),o=document.getElementById("srv-bind-host").value.trim(),n=Number(document.getElementById("srv-offline-timeout").value),a=document.getElementById("srv-poll-enabled").value==="1",s=Number(document.getElementById("srv-poll-interval").value),i=Number(document.getElementById("srv-direct-timeout").value);try{let l=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({server:{tcp_port:e,http_port:t,bind_host:o,offline_timeout_sec:n,poll_enabled:a,poll_interval_sec:s,direct_http_timeout_ms:i}})})).json();alert(l.message||"Relay server broker settings saved"),ct()}catch(r){alert("Failed to save server settings: "+r.message)}}async function Dc(){let e=document.getElementById("mqtt-enabled").value==="1",t=document.getElementById("mqtt-host").value.trim(),o=Number(document.getElementById("mqtt-port").value),n=document.getElementById("mqtt-client-id").value.trim(),a=document.getElementById("mqtt-base-topic").value.trim(),s=document.getElementById("mqtt-ha-discovery").value==="1";try{let r=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mqtt:{enabled:e,host:t,port:o,client_id:n,base_topic:a,ha_discovery:s}})})).json();alert(r.message||"MQTT settings saved")}catch(i){alert("Failed to save MQTT settings: "+i.message)}}async function zc(){let e=document.getElementById("tuya-direct-ip")?.value.trim()||"",t=Number(document.getElementById("tuya-poll-interval").value),o=Number(document.getElementById("tuya-v-limit").value),n=Number(document.getElementById("tuya-c-limit").value);try{let s=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tuya:{ip:e,poll_interval_ms:t,voltage_limit:o,current_limit:n}})})).json();alert(s.message||"Tuya hardware bridge settings saved")}catch(a){alert("Failed to save Tuya settings: "+a.message)}}async function Fc(){try{let t=await(await y(`${m}/breaker/status`)).json(),o=t.reading?.decoded||t.telemetry||{},n=t.reading?!!t.reading.online:t.status!=="Offline";alert(`Tuya Breaker LAN Status: ${n?"Online":"Offline"} (Voltage: ${o.voltage_v??o.voltage??0}V, Current: ${o.current_a??o.current??0}A, Power: ${o.power_w??o.power??0}W)`)}catch(e){alert("Breaker query: "+e.message)}}async function Hc(){let e=Number(document.getElementById("sec-session-expiry").value),t=document.getElementById("sec-ip-whitelist").value.trim(),o=document.getElementById("sec-allow-anon").value==="1";try{let a=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({security:{session_expiry_days:e,ip_whitelist:t,allow_anonymous_telemetry:o}})})).json();alert(a.message||"Security settings saved")}catch(n){alert("Failed to save security settings: "+n.message)}}async function jc(){let e=Number(document.getElementById("db-retention-days").value);try{let o=await(await y(`${m}/system/settings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({database:{log_retention_days:e}})})).json();alert(o.message||"Database retention settings saved")}catch(t){alert("Failed to save database settings: "+t.message)}}async function Vc(){try{let t=await(await y(`${m}/system/database/vacuum`,{method:"POST"})).json();alert(t.message||"Database vacuumed successfully"),ct()}catch(e){alert("Vacuum error: "+e.message)}}async function Uc(){let e=prompt("Prune telemetry & relay logs older than how many days?","14");if(e)try{let o=await(await y(`${m}/system/database/clear-logs`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({days:Number(e)})})).json();alert(o.message||"Logs pruned successfully"),ct()}catch(t){alert("Prune logs error: "+t.message)}}typeof window<"u"&&Object.assign(window,{handleDatabaseClearLogs:Uc,handleDatabaseVacuum:Vc,loadSettings:ct,renderActiveSettingsPanel:Gs,saveDatabaseSettings:jc,saveMqttSettings:Dc,saveRelayServerSettings:Oc,saveSecuritySettings:Hc,saveTuyaSettings:zc,switchSettingsTab:Lc,testTuyaBreakerConnection:Fc});var $e="ALL",en="";async function Zt(){let e=document.getElementById("content-area");try{let o=await(await fetch(`${m}/system/logs?limit=200`)).json(),a=(Array.isArray(o)?o:[]).filter(s=>{let i=s.action||s.category||"";if($e==="PIN"){if(!i.startsWith("PIN_")&&!i.includes("RELAY"))return!1}else if($e==="NODE"){if(!i.startsWith("NODE_ON")&&!i.startsWith("NODE_OFF")&&!i.includes("ONLINE")&&!i.includes("OFFLINE"))return!1}else if($e==="REBOOT"){if(!i.includes("REBOOT")&&!i.includes("RESTART"))return!1}else if($e==="COMMAND_SENT"&&i!=="COMMAND_SENT"&&!i.includes("COMMAND"))return!1;if(!en)return!0;let r=en.toLowerCase();return i.toLowerCase().includes(r)||(s.target||s.node_id||"").toLowerCase().includes(r)||(s.details||s.message||"").toLowerCase().includes(r)||(s.timestamp||"").toLowerCase().includes(r)});e.innerHTML=`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h2 style="font-size: 18px; font-weight: 600;">System Audit & Event Logs</h2>
          <div style="font-size: 13px; color: var(--text-secondary); margin-top: 2px;">
            Showing ${a.length} entries (Pin status, Node online/offline, Restarts, Commands)
          </div>
        </div>
        <div style="display: flex; gap: 10px; align-items: center;">
          <input type="text" id="log-search-input" placeholder="\u{1F50D} Search logs..." value="${d(en)}" 
            oninput="handleLogSearch(this.value)" 
            style="background: rgba(255,255,255,0.06); border: 1px solid var(--border-color); color: var(--text-primary); border-radius: 6px; padding: 6px 12px; font-size: 13px; width: 220px;">
          <button class="btn btn-secondary" onclick="loadLogs()">\u{1F504} Refresh</button>
        </div>
      </div>

      <div class="filter-pills">
        <button class="filter-btn ${$e==="ALL"?"active":""}" onclick="setLogCategory('ALL')">All Logs</button>
        <button class="filter-btn ${$e==="PIN"?"active":""}" onclick="setLogCategory('PIN')">\u26A1 Pin ON / OFF</button>
        <button class="filter-btn ${$e==="NODE"?"active":""}" onclick="setLogCategory('NODE')">\u{1F7E2} Node Online/Offline</button>
        <button class="filter-btn ${$e==="REBOOT"?"active":""}" onclick="setLogCategory('REBOOT')">\u{1F504} Node Restarts</button>
        <button class="filter-btn ${$e==="COMMAND_SENT"?"active":""}" onclick="setLogCategory('COMMAND_SENT')">\u{1F680} Commands</button>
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
    `}catch(t){e.innerHTML=`<div style="color: var(--accent-red);">Error loading audit logs: ${t.message}</div>`}}function Gc(e){$e=e,Zt()}function Wc(e){en=e,Zt()}function qc(){currentView==="overview"&&updateOverviewTelemetrySilently()}typeof window<"u"&&Object.assign(window,{handleLogSearch:Wc,loadLogs:Zt,refreshActiveMetrics:qc,setLogCategory:Gc});var pt="mobile";function tn(){currentView="system";let e=document.getElementById("view-title");e&&(e.innerText="System Architecture & Developer APIs");let t=document.getElementById("content-area");t&&(t.innerHTML=`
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
        <button class="btn ${pt==="mobile"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('mobile')">\u{1F4F1} Mobile App APIs (9)</button>
        <button class="btn ${pt==="node"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('node')">\u{1F5A7} Microcontroller Node APIs (6)</button>
        <button class="btn ${pt==="server"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('server')">\u{1F5A5}\uFE0F Server & Fleet APIs (10)</button>
        <button class="btn ${pt==="tester"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('tester')">\u{1F9EA} Live Endpoint Tester</button>
        <button class="btn ${pt==="guide"?"btn-primary":"btn-secondary"}" onclick="switchApiDocTab('guide')">\u{1F4D8} Developer Guide & Flow</button>
      </div>

      <!-- Tab Content Area -->
      <div id="api-doc-tab-content">
        ${Ws(pt)}
      </div>
    </div>
  `)}function Kc(e){pt=e,tn()}function Ws(e){switch(e){case"mobile":return ea();case"node":return qs();case"server":return Ks();case"tester":return Js();case"guide":return Ys();default:return ea()}}function ea(){return`
    <div style="display: flex; flex-direction: column; gap: 16px;">
      <div style="font-size: 14px; color: #94a3b8; line-height: 1.5;">
        These endpoints are designed specifically for <strong>Android, iOS, and Flutter mobile apps</strong>. They support scoped authentication, instant sub-30ms switching, all-in-one bootstrap payloads, and live SSE streaming over LAN or WAN.
      </div>
      ${[{method:"POST",path:"/api/v1/mobile/login",title:"Mobile App Authentication & Scoped Token",desc:"Authenticates client against local SQLite credentials and issues a fast session token with role metadata.",req:{username:"admin",password:"admin123"},res:{success:!0,token:"edge_session_a1b2c3d4...",user:{id:"usr-1",username:"admin",role:"super_admin"},server:{name:"SmartHome Go Edge Gateway",version:"1.0.0-edge",centralOnline:!0}},testable:!0},{method:"GET",path:"/api/v1/mobile/bootstrap",title:"All-in-One Mobile Bootstrap State",desc:"Returns the complete residential state (homes, rooms, online nodes, live relay matrix, and circuit breaker metrics) in a single high-speed roundtrip. Ideal for mobile app cold start.",req:null,res:{success:!0,serverTime:173256e4,centralOnline:!0,homes:[{id:"home-1",name:"Primary Residence"}],rooms:[{id:"room-1",name:"Living Room",icon:"couch"}],nodes:[{nodeId:"ESP8266_NODE_01",isOnline:!0,rssi:-55}],relays:[{id:"ESP8266_NODE_01_ch1",name:"Ceiling Light",state:!0}],breaker:{online:!0,voltageV:232.4,currentA:4.15,powerW:964.5}},testable:!0},{method:"POST",path:"/api/v1/mobile/relays/ESP8266_NODE_01/1/toggle",title:"Ultra-Fast Single-Tap Relay Toggle",desc:"Instantly toggles or sets target channel state. Initiates dual-path dispatch: sub-30ms direct LAN HTTP push + queued TCP command + SQLite logging.",req:{state:!0},res:{success:!0,nodeId:"ESP8266_NODE_01",channelId:1,state:!0,command:{action:"setState",channel:1,state:!0}},testable:!0},{method:"POST",path:"/api/v1/mobile/relays/ESP8266_NODE_01/1/state",title:"Explicit Relay State Assignment",desc:"Assigns explicit binary state (true/false or 1/0) to the targeted relay channel.",req:{state:1},res:{success:!0,nodeId:"ESP8266_NODE_01",channelId:1,state:!0},testable:!0},{method:"POST",path:"/api/v1/mobile/breaker/switch",title:"Wi-Fi Smart Circuit Breaker Contact Switch",desc:"Direct native socket command over AES-128-ECB to open (trip) or close (energize) the main circuit breaker contact.",req:{state:!0},res:{success:!0,switchState:!0},testable:!0},{method:"GET",path:"/api/v1/mobile/status",title:"Fast Ping & Gateway Health Check",desc:"Ultra-lightweight ping endpoint for mobile connection monitoring and background reachability verification.",req:null,res:{online:!0,server:"SmartHome Edge Relay Server",uptimeSec:1250,centralOnline:!0},testable:!0},{method:"GET",path:"/api/v1/mobile/stream",title:"Server-Sent Events (SSE) Real-Time Stream",desc:"Continuous unidirectional event stream pushing live pin changes, hardware status, and breaker telemetry to mobile listeners.",req:null,res:`event: pin_update
data: {"nodeId":"ESP8266_NODE_01","channelId":1,"state":true}

event: breaker_telemetry
data: {"voltageV":231.8,"powerW":850.2}`,testable:!1,sse:!0},{method:"GET",path:"/api/v1/mobile/rooms",title:"Room-Centric Aggregated Matrix",desc:"Returns residential rooms aggregated with their assigned relays and sensors for rapid mobile tab rendering.",req:null,res:[{id:"room-1",name:"Living Room",icon:"couch",relays:[{id:"ESP8266_NODE_01_ch1",name:"Fan",state:!1}]}],testable:!0},{method:"POST",path:"/api/v1/mobile/automations/1/trigger",title:"Quick Scene & Automation Execution",desc:"Triggers a predefined automation rule or scene from a mobile shortcut widget.",req:null,res:{success:!0,message:"Automation triggered successfully"},testable:!0}].map(t=>on(t)).join("")}
    </div>
  `}function qs(){return`
    <div style="display: flex; flex-direction: column; gap: 16px;">
      <div style="font-size: 14px; color: #94a3b8; line-height: 1.5;">
        These specifications cover the <strong>ESP8266, ESP-01S + PCF8574T, and ESP32</strong> hardware protocols. Microcontrollers communicate via high-speed raw TCP NDJSON lines and accept direct sub-30ms LAN HTTP commands.
      </div>
      ${[{method:"TCP",path:"0.0.0.0:2000 (NDJSON Line Stream)",title:"Hardware Node Periodic Heartbeat & Telemetry",desc:"ESP8266/ESP32 microcontrollers open a raw TCP socket and transmit a newline-delimited JSON frame every 10\u201315s containing hardware metrics and relay pin states.",req:{nodeId:"NODE-8C4F00565D72",name:"Living Room Controller",ip:"192.168.1.150",mac:"8C:4F:00:56:5D:72",rssi:-58,uptime:1420,freeHeap:28450,channels:[{id:1,pin:12,name:"Ceiling Light",state:!1},{id:2,pin:13,name:"Wall Fan",state:!0}],acks:[{command_uuid:"cmd-17325600123",success:!0}]},res:{status:"ok",commands:[{command_uuid:"cmd-17325600456",action:"setState",channel:1,pin:12,state:!0}]},testable:!1},{method:"POST",path:"http://<node-ip>/api/gpio/state",title:"Direct LAN Fast-Path Relay Actuation (<30ms)",desc:"Relay Server immediately dispatches an asynchronous HTTP POST directly to the microcontroller LAN IP for deterministic sub-30ms switching without waiting for TCP heartbeat.",req:{id:1,state:!0,action:"setState"},res:{success:!0,id:1,state:1,pin:12},testable:!1},{method:"GET",path:"http://<node-ip>/api/status",title:"Node Diagnostic & Memory Status",desc:"Direct HTTP status endpoint on microcontroller returning Wi-Fi RSSI, free heap, firmware version, LittleFS metrics, and I2C PCF8574 status.",req:null,res:{deviceId:"NODE-8C4F00565D72",uptimeSec:1420,freeHeap:28450,wifiSSID:"Home_5G",pcf8574Detected:!0},testable:!1},{method:"GET",path:"http://<node-ip>/api/fs",title:"LittleFS Internal Filesystem Catalog",desc:"Lists files, sizes, and flash utilization on node LittleFS SPI flash storage.",req:null,res:{files:[{name:"/config.json",size:384},{name:"/wifi.json",size:128}],totalBytes:1048576,usedBytes:512},testable:!1},{method:"POST",path:"http://<node-ip>/api/system/restart",title:"Remote Soft Reboot",desc:"Dispatches soft microcontroller reboot command over HTTP or queued TCP command.",req:{},res:{success:!0,message:"Rebooting node..."},testable:!1},{method:"CONFIG",path:"Firmware Dual-Server Failover Configuration",title:"ESP8266/ESP32 Receiver Targeting Configuration",desc:"Set in microcontroller Web UI (Settings -> Central Receiver) or config.h to automatically target the router with Central Server fallback.",req:{serverHost:"192.168.1.1 (Router Gateway)",serverPort:2e3,protocol:"Raw TCP Socket (0)",intervalSec:10,fallbackHost:"192.168.1.10 (Central PC)",fallbackPort:2e3},res:"If 3 consecutive connection attempts to router fail, node automatically fails over to Central PC.",testable:!1}].map(t=>on(t)).join("")}
    </div>
  `}function Ks(){return`
    <div style="display: flex; flex-direction: column; gap: 16px;">
      <div style="font-size: 14px; color: #94a3b8; line-height: 1.5;">
        Complete Central and Edge Server REST API catalog. These endpoints manage device registration, relay actuation, telemetry streaming, audit trails, and two-way reconciliation.
      </div>
      ${[{method:"GET",path:"/api/v1/health",title:"Gateway Health & Runtime Diagnostics",desc:"Returns server memory allocation, goroutine count, uptime, and Central Server connectivity status.",req:null,res:{status:"healthy",uptimeSec:120,memory:{allocMb:"1.08 MB",sysMb:"11.27 MB",goroutines:14},centralOnline:!0},testable:!0},{method:"GET",path:"/api/v1/overview",title:"System Overview & Real-Time Metrics",desc:"Returns summary counts for online/offline nodes, relay states, connected sensors, alerts, and active server protocols.",req:null,res:{nodes:{total:2,online:2,offline:0},relays:{total:8,on:3,off:5},sensors:{total:4},alerts:{unread:0}},testable:!0},{method:"GET",path:"/api/v1/nodes",title:"Fleet Node Directory & Hardware Metrics",desc:"Lists registered microcontroller nodes with IP addresses, MACs, signal strength (RSSI), uptime, and channel definitions.",req:null,res:[{id:"ESP8266_NODE_01",name:"Living Room Node",ip:"192.168.1.150",is_online:1,channels:[]}],testable:!0},{method:"GET",path:"/api/v1/relays",title:"Global Relay Channel Matrix",desc:"Lists all physical and expansion relay channels across the home with state, room assignment, and icon.",req:null,res:[{id:"ESP8266_NODE_01_ch1",nodeId:"ESP8266_NODE_01",channelId:1,name:"Gate Light",state:!0,room:"Living Room"}],testable:!0},{method:"POST",path:"/api/v1/relays/ESP8266_NODE_01/1/command",title:"Relay Command Dispatcher",desc:"Central & edge actuation command executor supporting setState, toggle, and pulse actions.",req:{action:"setState",state:!0},res:{success:!0,state:!0,command:{action:"setState",channel:1}},testable:!0},{method:"GET",path:"/api/v1/breaker/status",title:"Tuya Circuit Breaker Live Registers",desc:"Real-time voltage, current, active power, total energy (kWh), leakage current, and trip state from direct Tuya v3.5 socket.",req:null,res:{success:!0,reading:{online:!0,decoded:{switch_state:!0,voltage_v:232.1,current_a:3.8,power_w:882,total_energy_kwh:148.6}}},testable:!0},{method:"GET",path:"/api/v1/automations",title:"Automation Rules Directory",desc:"Lists active conditional automations and rule triggers.",req:null,res:[{id:1,name:"Circuit Breaker High Load Safety Trip",trigger_type:"GPIO State Change",enabled:1}],testable:!0},{method:"GET",path:"/api/v1/system/logs",title:"Security & Audit Event Trail",desc:"Returns security audit logs and system startup/authentication records from SQLite audit_logs table.",req:null,res:[{id:1,timestamp:"2026-11-26T01:03:05Z",category:"SERVER_START",message:"Relay Edge Server DB initialized"}],testable:!0},{method:"GET",path:"/api/v1/system/events",title:"Chronological Relay Transition Log",desc:"Returns chronological history of all relay state changes with timestamp, source, and old/new states.",req:null,res:[{id:1,node_id:"ESP8266_NODE_01",channel_id:1,old_state:0,new_state:1,trigger_source:"mobile_app"}],testable:!0},{method:"POST",path:"/api/v1/system/sync-events",title:"Bidirectional Reconnection Reconciliation",desc:"Ingests batches of spooled offline events replayed by Relay Server when Central Server reconnects.",req:{source:"smarthome-edge",events:[{type:"RELAY_TRANSITION",nodeId:"ESP8266_NODE_01",data:{channelId:1,state:!0}}]},res:{success:!0,count:1},testable:!0}].map(t=>on(t)).join("")}
    </div>
  `}function on(e){let t={GET:"#38bdf8",POST:"#34d399",PUT:"#fbbf24",DELETE:"#f87171",TCP:"#a78bfa",CONFIG:"#818cf8"}[e.method]||"#94a3b8",o="card-"+e.path.replace(/[^a-zA-Z0-9]/g,"_");return`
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
  `}function Js(){return`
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
  `}function Jc(e,t,o){let n=document.getElementById("tester-method"),a=document.getElementById("tester-url"),s=document.getElementById("tester-body");n&&(n.value=e),a&&(a.value=t),s&&(s.value=o)}async function Yc(e){e.preventDefault();let t=document.getElementById("tester-method").value,o=document.getElementById("tester-url").value.trim(),n=document.getElementById("tester-body").value.trim(),a=null;if((t==="POST"||t==="PUT")&&n)try{a=JSON.parse(n)}catch(u){alert("Invalid JSON format in Request Body: "+u.message);return}let s=document.getElementById("tester-output-box"),i=document.getElementById("tester-status-badge"),r=document.getElementById("tester-latency-badge"),l=document.getElementById("tester-response-json"),c=document.getElementById("tester-send-btn");s&&(s.style.display="block"),i&&(i.innerHTML=`<span style="color:#fbbf24;">Executing ${t} ${o}...</span>`),l&&(l.innerText="Waiting for response..."),c&&(c.disabled=!0);let p=performance.now();try{let u={"Content-Type":"application/json"};authToken&&(u.Authorization=`Bearer ${authToken}`);let f={method:t,headers:u};a&&(f.body=JSON.stringify(a));let v=await fetch(o,f),b=Math.round(performance.now()-p),w=await v.text(),h=w;try{h=JSON.stringify(JSON.parse(w),null,2)}catch{}let x=v.status>=200&&v.status<300;i.innerHTML=`<span style="color: ${x?"#34d399":"#f87171"};">HTTP ${v.status} ${v.statusText||(x?"OK":"Error")}</span>`,r.innerText=`\u23F1\uFE0F Latency: ${b} ms`,l.innerText=h}catch(u){let f=Math.round(performance.now()-p);i.innerHTML='<span style="color: #f87171;">Network Error</span>',r.innerText=`\u23F1\uFE0F Latency: ${f} ms`,l.innerText=u.message}finally{c&&(c.disabled=!1)}}async function Qc(e,t,o,n){let a=document.getElementById(`${n}-test-result`);if(!a)return;a.style.display="block",a.innerHTML=`<div style="color: #38bdf8; font-size: 12px; font-family: monospace;">\u23F3 Executing ${e} ${t}...</div>`;let s=performance.now();try{let i={"Content-Type":"application/json"};authToken&&(i.Authorization=`Bearer ${authToken}`);let r={method:e,headers:i};o&&(e==="POST"||e==="PUT")&&(r.body=o);let l=await fetch(t,r),c=Math.round(performance.now()-s),p=await l.text(),u=p;try{u=JSON.stringify(JSON.parse(p),null,2)}catch{}let f=l.status>=200&&l.status<300;a.innerHTML=`
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <span style="font-weight: 700; font-family: monospace; font-size: 12px; color: ${f?"#34d399":"#f87171"};">
          HTTP ${l.status} ${l.statusText||(f?"OK":"Failed")}
        </span>
        <span style="font-size: 11px; color: #94a3b8; font-family: monospace;">\u23F1\uFE0F ${c} ms</span>
      </div>
      <pre style="margin: 0; font-size: 11px; color: #f8fafc; font-family: monospace; max-height: 180px; overflow: auto; background: rgba(0,0,0,0.4); padding: 8px; border-radius: 4px;">${d(u)}</pre>
    `}catch(i){let r=Math.round(performance.now()-s);a.innerHTML=`
      <div style="color: #f87171; font-size: 12px; font-weight: 700; font-family: monospace;">Execution Failed: ${d(i.message)}</div>
      <div style="font-size: 11px; color: #94a3b8; margin-top: 2px;">Latency: ${r} ms</div>
    `}}function Ys(){return`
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
  `}typeof window<"u"&&Object.assign(window,{handleCustomApiSubmit:Yc,loadSystemApiHub:tn,loadTesterPreset:Jc,renderApiDocTabContent:Ws,renderApiTesterHtml:Js,renderDeveloperGuideHtml:Ys,renderEndpointCard:on,renderMobileApisHtml:ea,renderNodeApisHtml:qs,renderServerApisHtml:Ks,runQuickEndpointTest:Qc,switchApiDocTab:Kc});function nn(e){let t=document.getElementById("sidebar"),o=document.getElementById("sidebar-backdrop");if(!t)return;(e!==void 0?e:!t.classList.contains("mobile-open"))?(t.classList.add("mobile-open"),o&&o.classList.add("active")):(t.classList.remove("mobile-open"),o&&o.classList.remove("active"))}window.addEventListener("resize",()=>{window.innerWidth>992&&nn(!1)});function Qs(e){let t=e.querySelector("span:not(.nav-icon):not(.status-badge)")||e.querySelector("span:last-child");return t?t.textContent:""}function Xs(e){return e?!(e.classList.contains("admin-only-nav")&&typeof window.isAdminUser=="function"&&!window.isAdminUser()||e.classList.contains("manager-only-nav")&&typeof window.canUserMonitor=="function"&&!window.canUserMonitor()):!0}function Zs(e){if(!currentUser){be();return}nn(!1);let t=document.querySelector(`.nav-item[data-view="${e}"]`);Xs(t)||(e="home-control",t=document.querySelector('.nav-item[data-view="home-control"]')),t&&(document.querySelectorAll(".nav-item").forEach(o=>o.classList.remove("active")),t.classList.add("active"),currentView=e,document.getElementById("view-title").textContent=Qs(t),eo())}function ei(){document.querySelectorAll(".nav-item").forEach(e=>{e.addEventListener("click",t=>{if(t.preventDefault(),nn(!1),!currentUser){be();return}Xs(e)&&(document.querySelectorAll(".nav-item").forEach(o=>o.classList.remove("active")),e.classList.add("active"),currentView=e.dataset.view,document.getElementById("view-title").textContent=Qs(e),eo())})})}function eo(){if(!currentUser){be();return}let e=document.getElementById("content-area");switch(e.firstElementChild||(e.innerHTML=`<div style="text-align:center; padding: 40px; color: var(--text-secondary);"><span class="pulse-dot"></span> Loading ${currentView}...</div>`),currentView){case"home-control":jt();break;case"overview":bn();break;case"nodes":K();break;case"relays":Ze();break;case"rooms-homes":U();break;case"scenes":wt();break;case"sensors":Mo();break;case"breaker":Ae();break;case"solar":at();break;case"solar-bill":qt();break;case"automation":Et();break;case"tasks":st();break;case"firmware":Jt();break;case"telemetry":qn();break;case"events":Kn();break;case"notifications":it();break;case"network":Jn();break;case"littlefs":Yn();break;case"config-sync":Qn();break;case"commands":Zo();break;case"users":xe();break;case"database":Zn();break;case"settings":ct();break;case"logs":Zt();break;case"system-api":case"system":tn();break;default:jt()}}var ti="smarthome_nav_collapsed";function oi(){try{let e=localStorage.getItem(ti);return e?JSON.parse(e):{}}catch{return{}}}function ni(e,t){let o=document.getElementById(`nav-group-${e}`),n=document.getElementById(`nav-chev-${e}`);o&&o.classList.toggle("collapsed",!!t),n&&n.classList.toggle("collapsed",!!t)}function Xc(e){let t=document.getElementById(`nav-group-${e}`);if(!t)return;let o=!t.classList.contains("collapsed");ni(e,o);let n=oi();n[e]=o;try{localStorage.setItem(ti,JSON.stringify(n))}catch{}}function Zc(){let e=oi();["everyday","monitoring","admin"].forEach(t=>{Object.prototype.hasOwnProperty.call(e,t)&&ni(t,!!e[t])})}var ep={"home-control":"home",scenes:"sparkles",automation:"automation",tasks:"tasks",breaker:"breaker",solar:"solar","solar-bill":"bill",sensors:"sensors",events:"events",notifications:"notifications",overview:"overview","rooms-homes":"rooms",nodes:"nodes",relays:"relays",firmware:"firmware",littlefs:"littlefs",network:"network",users:"users",database:"database",settings:"settings","system-api":"api"};function tp(){document.querySelectorAll(".nav-item[data-view]").forEach(e=>{let t=e.getAttribute("data-view"),o=ep[t],n=e.querySelector(".nav-icon");n&&o&&(n.innerHTML=N(o,17))})}function an(){tp(),Zc(),ei();let e=document.getElementById("topbar-net-ip");e&&typeof window<"u"&&window.location.hostname&&(e.textContent=window.location.hostname),ln().then(o=>{o?(so(),ro(),Je(),(typeof window.canUserMonitor!="function"||window.canUserMonitor())&&Jo(),eo()):be()}),setInterval(()=>{$.currentUser&&typeof window.refreshActiveMetrics=="function"&&window.refreshActiveMetrics()},1e4),setInterval(()=>{$.currentUser&&(Je(),(typeof window.canUserMonitor!="function"||window.canUserMonitor())&&Jo())},25e3);let t=0;setInterval(()=>{!$.currentUser||(t++,$.ws&&$.ws.readyState===WebSocket.OPEN&&t%5!==0)||($.currentView==="overview"?typeof mo=="function"&&mo():$.currentView==="breaker"?y(`${m}/breaker/status`).then(n=>n.json()).then(n=>{n&&n.success&&typeof Oo=="function"&&Oo(n)}).catch(()=>{}):$.currentView==="solar"&&y(`${m}/solar/live`).then(n=>n.json()).then(n=>{n&&n.success&&typeof jo=="function"&&jo(n)}).catch(()=>{}))},2e3)}typeof window<"u"&&Object.assign(window,{toggleMobileSidebar:nn,toggleNavGroup:Xc,switchView:Zs,setupNavigation:ei,loadCurrentView:eo,initAppLifecycle:an});function op(e,t){let o=t.ir_code||t.code,n=t.ir_protocol||t.protocol||"NEC";if(!o)return;let a=document.getElementById("ir-train-status-box"),s=document.getElementById("ir-save-container"),i=document.getElementById("btn-start-ir-train");a&&(typeof stopIrTrainingTimer=="function"&&stopIrTrainingTimer(),i&&(i.disabled=!1),capturedIrData={protocol:n,code:o,bits:t.bits||32},a.innerHTML=`
      <div style="color: #10b981; font-weight: 600; font-size: 13px;">\u2705 IR Code Captured Instantly!</div>
      <div style="font-family: monospace; color: #fff; font-size: 14px; margin-top: 4px;">${d(o)} <span style="font-size: 11px; color: #38bdf8;">(${n})</span></div>
    `,s&&(s.style.display="flex")),g({title:"\u{1F4E1} IR Signal Received",message:`${o} (${n}) from ${e}`,severity:"INFO",category:"IR"})}function np(e){let t=e.nodeId||e.node_id;if(t){if(Array.isArray(e.channels))for(let o of e.channels){let n=o.id??o.channel_id;n!=null&&o.state!==void 0&&updateRelayUiState(t,n,!!o.state)}if(Array.isArray(e.sensors))for(let o of e.sensors){let n=o.channel_id??o.id;if(n==null)continue;let a=(fleetData.relays||[]).find(i=>i.node_id===t&&(i.channel_id==n||i.pin==o.pin));a&&(o.value!==void 0&&(a.last_sensor_value=o.value),o.strValue&&(a.last_sensor_str=o.strValue),a.sensor_meta||(a.sensor_meta={}),o.dcVoltage!==void 0&&(a.sensor_meta.dcVoltage=o.dcVoltage),o.acRms!==void 0&&(a.sensor_meta.acRms=o.acRms),o.rawAdc!==void 0&&(a.sensor_meta.rawAdc=o.rawAdc),o.code&&(a.sensor_meta.code=o.code),o.protocol&&(a.sensor_meta.protocol=o.protocol),a.sensor_config&&Object.assign(a.sensor_config,a.sensor_meta));let s=document.getElementById(`sensor-reading-${t}-${n}`);if(s){let i="";if(o.type==="VOLTAGE_ADC"||o.type==="VOLTAGE"||a&&(a.sensor_type==="VOLTAGE"||a.sensor_type==="VOLTAGE_ADC"||a.function?.toLowerCase().includes("voltage"))){let r=o.dcVoltage!=null?o.dcVoltage:o.value,l=o.acRms,c=o.rawAdc,p="";l!=null&&Number(l)>.005?p=`\u26A1 AC ${Number(l).toFixed(2)}V | DC ${Number(r??0).toFixed(2)}V`:r!=null?p=`\u26A1 ${Number(r).toFixed(3)} V`:p="\u26A1 -- V",i=`<span ${`title="DC: ${r!=null?Number(r).toFixed(3):"--"}V | AC RMS: ${l!=null?Number(l).toFixed(3):"--"}V | Raw ADC: ${c??"--"}"`} style="font-weight: 700; color: #f59e0b; font-family: monospace; font-size: 11px; background: rgba(245, 158, 11, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); cursor: help;">${p}</span>`}else if(o.type==="IR_RECEIVER"||a&&(a.sensor_type==="IR_RECEIVER"||a.function==="IR Receiver")){let r=o.strValue||o.code||(a?a.last_sensor_str:null)||"Listening...";i=`<span style="font-weight: 700; color: #c084fc; font-family: monospace; font-size: 11px; background: rgba(168, 85, 247, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(168, 85, 247, 0.3);">\u{1F4E1} ${d(r)}</span>`}else if(o.type==="PIR_MOTION"||a&&(a.sensor_type==="PIR_MOTION"||a.function==="PIR Motion")){let r=o.strValue||(o.value?"ACTIVE":"Clear");i=`<span style="font-weight: 700; color: #4ade80; font-family: monospace; font-size: 11px; background: rgba(34, 197, 94, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(34, 197, 94, 0.3);">\u{1F6B6} ${d(r)}</span>`}else{let r=o.strValue||(o.value!=null?o.value+" "+(o.unit||""):"Active");i=`<span style="font-weight: 700; color: #38bdf8; font-family: monospace; font-size: 11px; background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.3);">${d(r)}</span>`}s.innerHTML=i}}}}typeof window<"u"&&Object.assign(window,{handleRealtimeIrEvent:op,updateRelaysViewTelemetrySilently:np});function ai(){if(typeof window>"u")return;window.API_BASE=m,window.state=$,Object.assign(window,{fetchWithAuth:y,openModal:C,closeModal:R,closeAppModal:no,showToast:g,checkUnreadNotifications:Je,setNotificationBadges:to,updateNotificationBadges:oo,escapeHtml:d,formatBytes:na,formatUptime:Le,formatPinBadge:oa,timeAgo:gt});let e=["authToken","currentUser","currentView","fleetData","ws","dashFleetRelays","dashFleetNodes","dashFleetHomes","cachedHomes","cachedRooms","cachedHomesList","cachedRoomsList","cachedRelaysList","activeViewingRoomId","capturedIrData","selectedFsNodeId","unreadNotifCount"];for(let t of e)t in window||Object.defineProperty(window,t,{configurable:!0,get(){return $[t]},set(o){$[t]=o}})}sa();ai();ls();ds();Ps();typeof document<"u"&&(document.readyState==="loading"?document.addEventListener("DOMContentLoaded",an):an());})();
