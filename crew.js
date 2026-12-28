// ============================================================================
// ✍ 활동 명단 · 서명 — 엑셀 "정화사업 서명버전 신분증 및 통장사본" 을 웹으로
//   /crew  = 관리자(super·admin·subAdm)만 읽기·쓰기 (주민번호·신분증·통장이 있어서 /main·드라이브에 두지 않음)
//     people/{pid} = { grp, nm, tel, rrn, bd(19840606), bank, acct, addr, memo, has:{id,bk}, at, by }
//     img/{pid}/{id|bk} = 신분증 / 통장사본 (줄인 jpeg dataURL) — 볼 때·인쇄할 때만 받음
//     (전수교육용: people 에 lv 전승구분 · art 기예능 / work 에 form:"edu" · eduTp 교육구분 · lead 지도자)
//     work/{wid} = { title, org, desc, place, dates:["2026-07-21"], ps:{pid:순서}, pay, amt, memo:{pid:비고}, tok, open, ask:{ph,acct}, at }
//     sig/{wid}/{pid} = { img, at, ds:{20260721:true}, via(link|here|xl) }
//     ph/{wid}/{id} = { img, cap, ord }   활동 사진 (증빙자료)
//   /crewPub/{tok} = 서명 화면(sign.html)이 읽는 것 — 제목·날짜만, 사람 이름은 없음
//   /crewIn/{tok}/{key} = 서명 화면에서 낸 것 (새로 쓰기만, 읽기는 관리자만) → 여기서 확인 후 sig 로 옮김
// ============================================================================
var CR = null, CR_LOADING = false, CR_ERR = "", CR_VIEW = "work", CR_WID = "", CR_SIG = {}, CR_PH = {}, CR_IN = [], CR_Q = "", CR_IMG = {}, CR_SEL = {}, CR_EDIMG = {}, CR_SHOWRRN = false;
var CR_BTN = { b: "#1d4ed8", g: "#15803d", d: "#334155", r: "#dc2626", v: "#7c3aed", o: "#b45309", t: "#0f766e" };
function _crB(c, l, f, x){ return '<button class="btn btn-s" style="background:' + CR_BTN[c] + ';color:#fff;font-weight:700" onclick="' + f + '" ' + (x || "") + '>' + l + '</button>'; }
function _crOrg(){ return typeof SYS_PARENT !== "undefined" && SYS_PARENT ? SYS_PARENT : typeof SYS_NAME !== "undefined" ? SYS_NAME : ""; }
function _crIsDano(){ return typeof SYS_NAME !== "undefined" && /단오/.test(SYS_NAME); }
function _crEdu(){ return _crIsDano() || !!CR && (Object.keys(CR.work).some(function(k){ return CR.work[k].form === "edu"; }) || Object.keys(CR.people).some(function(k){ return CR.people[k].art || CR.people[k].lv; })); }   // 전승구분·기예능 칸을 보일지
function _crCan(){ return !!ME && ["super", "admin", "subAdm"].indexOf(ME.r) >= 0; }
function _crRef(p){ return fbDb.ref("/crew" + (p ? "/" + p : "")); }
function _crBy(){ return typeof CID !== "undefined" ? CID : ""; }
function _crDig(s){ return String(s == null ? "" : s).replace(/\D/g, ""); }
function _crNm(s){ return String(s == null ? "" : s).replace(/\s+/g, ""); }
function _crVal(id){ var e = document.getElementById(id); return e ? String(e.value || "").trim() : ""; }

// ── 생년월일·주민번호 ──
function _crBdOf(rrn){   // 주민번호 → 19840606
  var d = _crDig(rrn); if(d.length < 7) return "";
  var g = d.charAt(6), c = "1256".indexOf(g) >= 0 ? "19" : "3478".indexOf(g) >= 0 ? "20" : "18";
  return c + d.slice(0, 6);
}
function _crBdN(v){      // 아무 모양 → 19840606 ("84.06.06", "1984-06-06", "840606")
  var d = _crDig(v);
  if(d.length === 6){ var y = +d.slice(0, 2), now = new Date().getFullYear() % 100; d = (y > now ? "19" : "20") + d; }
  if(d.length !== 8) return "";
  var m = +d.slice(4, 6), a = +d.slice(6, 8); return m >= 1 && m <= 12 && a >= 1 && a <= 31 ? d : "";
}
function _crBdT(b){ return b ? b.slice(0, 4) + "-" + b.slice(4, 6) + "-" + b.slice(6) : ""; }
function _crBdS(b){ return b ? b.slice(2, 4) + "." + b.slice(4, 6) + "." + b.slice(6) : ""; }
function _crSex(p){ var g = _crDig(p.rrn).charAt(6); return g ? (+g % 2 ? "남" : "여") : ""; }
function _crRrnF(v){ var d = _crDig(v).slice(0, 13); return d.length > 6 ? d.slice(0, 6) + "-" + d.slice(6) : d; }
function _crRrnM(v){ var d = _crDig(v); return d.length > 6 ? d.slice(0, 6) + "-" + d.charAt(6) + "******" : d; }
function _crTelF(v){ var d = _crDig(v).slice(0, 11); return d.length === 11 ? d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7) : String(v || "").trim(); }
function _crKey(d){ return _crDig(d).slice(0, 8); }                                       // 2026-07-21 → 20260721
function _crMD(d){ var k = _crKey(d); return (+k.slice(4, 6)) + "/" + (+k.slice(6)); }
function _crDates(w){ return (w.dates || []).filter(Boolean).slice().sort(); }

// ── 불러오기 ──
function _crLoad(){
  if(CR_LOADING || !_crCan()) return;
  CR_LOADING = true; CR_ERR = "";
  Promise.all([_crRef("people").once("value"), _crRef("work").once("value")]).then(function(r){
    CR_LOADING = false; CR = { people: r[0].val() || {}, work: r[1].val() || {} };
    if(!CR_WID || !CR.work[CR_WID]) CR_WID = _crWorks()[0] || "";
    if(CR_WID) crPick(CR_WID); else _crDraw();
  }).catch(function(e){ CR_LOADING = false; CR_ERR = String(e && (e.code || e.message) || e); _crDraw(); });
}
function _crDraw(){ if(CTAB === "crew") draw(); }
function _crWorks(){ return Object.keys(CR.work).sort(function(a, b){ return (CR.work[b].at || 0) - (CR.work[a].at || 0); }); }
function crPick(wid){
  CR_WID = wid; CR_SIG = {}; CR_PH = {}; CR_IN = []; var w = CR.work[wid];
  if(!w) return _crDraw();
  Promise.all([_crRef("sig/" + wid).once("value"), _crRef("ph/" + wid).once("value"), w.tok ? fbDb.ref("/crewIn/" + w.tok).once("value") : null]).then(function(r){
    if(CR_WID !== wid) return;
    CR_SIG = r[0].val() || {}; CR_PH = r[1].val() || {}; var v = r[2] && r[2].val() || {};
    CR_IN = Object.keys(v).map(function(k){ return Object.assign({ _k: k }, v[k]); }).sort(function(a, b){ return (a.at || 0) - (b.at || 0); });
    _crDraw();
  }).catch(function(e){ toast("서명 불러오기 실패: " + (e.message || e), true); _crDraw(); });
}
function _crPeople(){ var P = CR.people; return Object.keys(P).sort(function(a, b){ return (P[a].ord || 0) - (P[b].ord || 0) || String(P[a].nm).localeCompare(String(P[b].nm)); }); }
function _crPs(w){ var m = w.ps || {}; return Object.keys(m).filter(function(k){ return CR.people[k]; }).sort(function(a, b){ return m[a] - m[b]; }); }
function _crFind(nm, bd){   // 이름+생년월일로 찾기. 생년월일이 없으면 이름이 하나뿐일 때만
  nm = _crNm(nm); bd = _crBdN(bd);
  var L = Object.keys(CR.people).filter(function(k){ return _crNm(CR.people[k].nm) === nm; });
  if(bd){ var e = L.filter(function(k){ return CR.people[k].bd === bd; }); if(e.length) return e[0]; L = L.filter(function(k){ return !CR.people[k].bd; }); }
  return L.length === 1 ? L[0] : "";
}
function _crImgGet(pid, k){
  var c = pid + "/" + k; if(CR_IMG[c]) return Promise.resolve(CR_IMG[c]);
  return _crRef("img/" + c).once("value").then(function(s){ return CR_IMG[c] = s.val() || ""; });
}
function _crImgSet(pid, k, data){
  var u = {}; u["img/" + pid + "/" + k] = data || null; u["people/" + pid + "/has/" + k] = data ? 1 : null;
  return _crRef().update(u).then(function(){
    CR_IMG[pid + "/" + k] = data || ""; var p = _mrP()[pid]; if(p){ p.has = Object.assign({}, p.has); if(data) p.has[k] = 1; else delete p.has[k]; }
  });
}

// ── 그림 줄이기 (사진·PDF) ──
function _crLoadImg(src){ return new Promise(function(ok, no){ var im = new Image(); im.onload = function(){ ok(im); }; im.onerror = function(){ no(new Error("그림을 못 읽었어요")); }; im.src = src; }); }
async function _crShrink(f, max){
  max = max || 1500; var cv = document.createElement("canvas"), g = cv.getContext("2d");
  if(/pdf$/i.test(f.type || "") || /\.pdf$/i.test(f.name || "")){
    var lib = await _pdfjsLoad(), doc = await lib.getDocument({ data: await f.arrayBuffer() }).promise, pg = await doc.getPage(1), v = pg.getViewport({ scale: 1 });
    v = pg.getViewport({ scale: max / Math.max(v.width, v.height) }); cv.width = v.width; cv.height = v.height;
    await pg.render({ canvasContext: g, viewport: v }).promise;
  } else {
    var u = URL.createObjectURL(f), im;
    try { im = await _crLoadImg(u); } catch(e){ throw new Error((f.name || "사진") + " — 열 수 없는 그림이에요 (아이폰 HEIC면 JPG로 바꿔 주세요)"); } finally { setTimeout(function(){ URL.revokeObjectURL(u); }, 3000); }
    var s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s);
    g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
  }
  return cv.toDataURL("image/jpeg", 0.8);
}

// ═════════ 화면 ═════════
function dCrew(){
  if(!_crCan()) return '<div class="card">주민번호·신분증이 있는 화면이라 관리자만 볼 수 있어요</div>';
  if(CR_ERR) return _crErrHtml();
  if(!CR){ _crLoad(); return '<div class="card">명단 불러오는 중…</div>'; }
  var T = function(k, l){ var on = CR_VIEW === k; return '<button class="btn" style="background:' + (on ? "#1d4ed8" : "#e2e8f0") + ';color:' + (on ? "#fff" : "#0f172a") + ';font-weight:800" onclick="CR_VIEW=\'' + k + '\';draw()">' + l + '</button>'; };
  return '<style>#mc .crH th{color:#0f172a;text-align:center}</style><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">' + T("work", "✍ 활동별 서명") + T("people", "👥 명단·신분증·통장 (" + Object.keys(CR.people).length + ")") + '</div>' + (CR_VIEW === "people" ? _crPeopleHtml() : _crWorkHtml());
}
function _crErrHtml(){
  var den = /permission/i.test(CR_ERR);
  return '<div class="card" style="border:2px solid #dc2626"><b style="font-size:16px">' + (den ? "🔒 저장칸이 아직 안 열렸어요" : "불러오지 못했어요") + '</b><div style="margin:8px 0;font-size:14px;line-height:1.7">'
    + (den ? 'Firebase 규칙에 <b>crew · crewPub · crewIn</b> 세 칸을 넣고 게시해야 써져요. (한 번만 하면 돼요)<br>방금 게시했다면 로그아웃했다가 다시 로그인해 보세요.' : esc(CR_ERR)) + '</div>' + _crB("b", "🔄 다시 불러오기", "CR=null;CR_ERR='';draw()") + '</div>';
}

// ── 👥 명단 ──
function _crDup(){ var s = {}, d = {}; Object.keys(CR.people).forEach(function(k){ var p = CR.people[k], x = _crNm(p.nm) + "|" + (p.bd || ""); if(s[x]){ d[k] = 1; d[s[x]] = 1; } s[x] = k; }); return d; }
function _crList(){ var q = _crNm(CR_Q).toLowerCase(); return _crPeople().filter(function(k){ var p = CR.people[k]; return !q || _crNm([p.nm, p.grp, p.tel, _crDig(p.tel), p.addr, p.bank].join("|")).toLowerCase().indexOf(q) >= 0; }); }
function _crPeopleHtml(){
  var ids = _crList(), dup = _crDup(), P = CR.people, all = Object.keys(P);
  var no = function(k){ return all.filter(function(i){ return !(P[i].has || {})[k]; }).length; };
  var h = '<div class="card"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + _crB("g", "＋ 사람 추가", "crEdit('')") + _crB("b", "📥 엑셀 가져오기", "crXl()") + _crB("t", "🪪 신분증 여러 장", "crBulk('id')") + _crB("t", "💳 통장 여러 장", "crBulk('bk')") + _crB("d", "📤 엑셀 내보내기", "crExport()") + _crB("v", "🖨 신분증·통장 양식", "crPrintId()")
    + '<input placeholder="🔍 이름·전화·주소" value="' + esc(CR_Q) + '" oninput="CR_Q=this.value;var b=document.getElementById(\'crTb\');if(b)b.innerHTML=_crRows()" style="padding:7px;border:1px solid #94a3b8;border-radius:6px;flex:1;min-width:130px"></div>';
  h += '<div style="font-size:13px;color:#334155;margin-top:8px">모두 ' + all.length + '명 · 신분증 없음 <b style="color:#dc2626">' + no("id") + '</b> · 통장 없음 <b style="color:#dc2626">' + no("bk") + '</b>' + (Object.keys(dup).length ? ' · <b style="color:#b45309">⚠ 이름+생년월일이 겹치는 사람 ' + Object.keys(dup).length + '줄</b>' : '')
    + ' · <label style="cursor:pointer"><input type="checkbox" data-noshift ' + (CR_SHOWRRN ? "checked" : "") + ' onchange="CR_SHOWRRN=this.checked;draw()"> 주민번호 뒷자리 보기</label></div></div>';
  h += '<div class="card" style="overflow:auto;padding:0"><table class="tbl" style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr class="crH" style="background:#e2e8f0">' + ['<input type="checkbox" data-noshift onchange="crSelAll(this.checked)" title="보이는 사람 모두">', "성명", "생년월일", "연락처", "주민번호", "계좌", "주소", "신분증", "통장", ""].map(function(t){ return '<th style="padding:7px;white-space:nowrap">' + t + '</th>'; }).join("") + '</tr></thead><tbody id="crTb">' + _crRows() + '</tbody></table></div>';
  return h + '<div style="font-size:12.5px;color:#475569">체크하면 체크한 사람만 인쇄·내보내기 돼요 (Shift 누르고 누르면 사이가 한꺼번에 체크). 아무도 체크 안 하면 지금 보이는 사람 모두예요.</div>';
}
function _crRows(){
  var dup = _crDup(), ids = _crList(), P = CR.people, td = 'style="padding:6px;border-top:1px solid #e2e8f0"';
  if(!ids.length) return '<tr><td colspan="10" style="padding:20px;text-align:center;color:#64748b">' + (Object.keys(P).length ? "찾는 사람이 없어요" : "아직 명단이 비어 있어요 — 📥 엑셀 가져오기로 쓰던 엑셀을 그대로 넣을 수 있어요") + '</td></tr>';
  return ids.map(function(k){
    var p = P[k], H = p.has || {}, ph = function(t, l){ return H[t] ? '<button class="btn btn-s" style="background:#15803d;color:#fff" onclick="crView(\'' + k + '\',\'' + t + '\')">🔍 보기</button>' : '<button class="btn btn-s" style="background:#b91c1c;color:#fff" onclick="crOne(\'' + k + '\',\'' + t + '\')">＋ ' + l + '</button>'; };
    return '<tr' + (dup[k] ? ' style="background:#fef3c7"' : '') + '><td ' + td + '><input type="checkbox" class="crChk" ' + (CR_SEL[k] ? "checked" : "") + ' onchange="if(this.checked)CR_SEL[\'' + k + '\']=1;else delete CR_SEL[\'' + k + '\']"></td><td ' + td + '><b>' + esc(p.nm) + '</b>' + (dup[k] ? " ⚠" : "") + '<div style="font-size:11px;color:#64748b">' + esc(p.grp || "") + '</div></td><td ' + td + '>' + (p.bd ? _crBdT(p.bd) : '<b style="color:#dc2626">없음</b>') + '</td><td ' + td + '>' + esc(p.tel || "") + '</td><td ' + td + '>' + esc(CR_SHOWRRN ? _crRrnF(p.rrn) : _crRrnM(p.rrn)) + '</td><td ' + td + '>' + esc([p.bank, p.acct].filter(Boolean).join(" ")) + '</td><td ' + td + '>' + esc(p.addr || "") + '</td><td ' + td + '>' + ph("id", "신분증") + '</td><td ' + td + '>' + ph("bk", "통장") + '</td><td ' + td + '>' + _crB("d", "✏️", "crEdit('" + k + "')", 'title="고치기"') + '</td></tr>';
  }).join("");
}
function crSelAll(on){ _crList().forEach(function(k){ if(on) CR_SEL[k] = 1; else delete CR_SEL[k]; }); var b = document.getElementById("crTb"); if(b) b.innerHTML = _crRows(); }
function _crPicked(){ var L = _crPeople().filter(function(k){ return CR_SEL[k]; }); return L.length ? L : _crList(); }
function crView(k, t){ showLoading("불러오는 중…"); _crImgGet(k, t).then(function(d){ hideLoading(); if(d) _svShow(d, _mrP()[k].nm + (t === "id" ? " 신분증" : " 통장사본"), "img"); else toast("사진이 없어요", true); }).catch(function(e){ hideLoading(); toast("실패: " + e.message, true); }); }
function _crFile(multi, cb){ var i = document.createElement("input"); i.type = "file"; i.accept = "image/*,application/pdf"; i.multiple = !!multi; i.onchange = function(){ if(i.files.length) cb(Array.prototype.slice.call(i.files)); }; i.click(); }
function crOne(k, t){ _crFile(false, async function(fs){ showLoading("올리는 중…"); try { await _crImgSet(k, t, await _crShrink(fs[0])); toast("✅ 올렸어요"); } catch(e){ toast("실패: " + e.message, true); } hideLoading(); _crDraw(); }); }

// 파일 이름으로 사람 찾아 한꺼번에 (엑셀 규칙 = 성명_생년월일)
function _crByFile(fn){
  var b = _crNm(String(fn).normalize("NFC").replace(/\.[^.]+$/, "")), bd = (b.match(/(?:19|20)\d{6}/) || [""])[0];
  var L = Object.keys(CR.people).filter(function(k){ var n = _crNm(CR.people[k].nm); return n && b.indexOf(n) >= 0; });
  if(bd){ var e = L.filter(function(k){ return CR.people[k].bd === bd; }); if(e.length) L = e; else L = L.filter(function(k){ return !CR.people[k].bd; }); }
  if(L.length > 1){ var m = Math.max.apply(null, L.map(function(k){ return _crNm(CR.people[k].nm).length; })); L = L.filter(function(k){ return _crNm(CR.people[k].nm).length === m; }); }
  return L.length === 1 ? L[0] : "";
}
function crBulk(t){
  _crFile(true, async function(fs){
    var hit = [], no = []; fs.forEach(function(f){ var k = _crByFile(f.name); if(k) hit.push([k, f]); else no.push(f.name); });
    var over = hit.filter(function(x){ return (CR.people[x[0]].has || {})[t]; }).length, nm = t === "id" ? "신분증" : "통장사본";
    if(!hit.length) return alert("파일 이름에서 명단에 있는 사람을 못 찾았어요.\n파일 이름에 성명이 들어 있어야 해요 (예: 홍길동_19840606.jpg)");
    if(!confirm(nm + " " + hit.length + "장을 올릴게요." + (over ? "\n이미 있는 " + over + "명은 새 사진으로 바뀌어요." : "") + (no.length ? "\n\n사람을 못 찾아 빼는 파일 " + no.length + "개:\n" + no.slice(0, 12).join("\n") : ""))) return;
    var bad = [];
    for(var i = 0; i < hit.length; i++){ showLoading(nm + " 올리는 중 " + (i + 1) + "/" + hit.length); try { await _crImgSet(hit[i][0], t, await _crShrink(hit[i][1])); } catch(e){ bad.push(e.message || hit[i][1].name); } }
    hideLoading(); _crDraw(); if(bad.length) alert("못 올린 것 " + bad.length + "개:\n" + bad.join("\n")); else toast("✅ " + hit.length + "장 올렸어요");
  });
}

// 사람 추가·고치기 (사진 누르면 옆에 크게 → 보면서 입력)
function _crPhBox(p){
  return '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px">' + ["id", "bk"].map(function(t){ return '<div style="border:1px solid #94a3b8;border-radius:10px;padding:8px;text-align:center"><b>' + (t === "id" ? "🪪 신분증" : "💳 통장사본") + '</b><div id="crIm_' + t + '" style="min-height:90px;display:flex;align-items:center;justify-content:center;margin:6px 0;color:#64748b;font-size:13px">' + ((p.has || {})[t] ? "불러오는 중…" : "아직 없음") + '</div>' + _crB("b", "사진 고르기", "crEdPick('" + t + "')") + ' ' + _crB("r", "빼기", "CR_EDIMG['" + t + "']='';crEdShow('" + t + "','')") + '</div>'; }).join("") + '</div><div style="font-size:12.5px;color:#475569;margin-bottom:6px">사진을 누르면 옆에 크게 떠요 — 보면서 아래를 채우세요</div>';
}
function _crPhLoad(k, p){ ["id", "bk"].forEach(function(t){ if(k && (p.has || {})[t]) _crImgGet(k, t).then(function(d){ if(CR_EDIMG[t] === undefined) crEdShow(t, d); }).catch(function(){ crEdShow(t, ""); }); }); }
function crEdit(k){
  var p = k ? CR.people[k] : { grp: _crOrg() }; CR_EDIMG = {};
  var F = function(id, l, v, x){ return '<div><label>' + l + '</label><input type="text" id="' + id + '" value="' + esc(v || "") + '" ' + (x || "") + '></div>'; };
  var h = '<h3>' + (k ? "✏️ " + esc(p.nm) : "＋ 사람 추가") + ' <button class="close-x" onclick="closePopup()">&times;</button></h3>';
  h += _crPhBox(p);
  h += '<div class="frow fr2">' + F("crNm", "성명 *", p.nm) + F("crGrp", "구분", p.grp) + '</div><div class="frow fr2">' + F("crRrn", "주민번호", _crRrnF(p.rrn), 'inputmode="numeric" autocomplete="off" oninput="this.value=_crRrnF(this.value);var b=_crBdOf(this.value);if(b)document.getElementById(\'crBd\').value=_crBdT(b)"') + F("crBd", "생년월일 (주민번호 넣으면 저절로)", _crBdT(p.bd), 'placeholder="1984-06-06"') + '</div><div class="frow fr2">' + F("crTel", "연락처", p.tel, 'inputmode="tel"') + F("crBank", "은행", p.bank) + '</div><div class="frow fr2">' + F("crAcct", "계좌번호", p.acct, 'inputmode="numeric"') + F("crMemo", "비고", p.memo) + '</div><div class="frow fr1">' + F("crAddr", "주소", p.addr) + '</div>' + (_crEdu() ? '<div class="frow fr2">' + F("crLv", "전승구분", p.lv, 'placeholder="이수자 / 전수생"') + F("crArt", "기예능", p.art, 'placeholder="예: 제의"') + '</div>' : "");
  h += '<div class="popStickyFoot" style="justify-content:flex-end">' + (k ? _crB("r", "🗑 삭제", "crDel('" + k + "')") : "") + _crB("d", "닫기", "closePopup()") + _crB("g", "💾 저장", "crSave('" + k + "')") + '</div>';
  openPopup(h, 640);
  _crPhLoad(k, p);
}
function crEdShow(t, d){ var b = document.getElementById("crIm_" + t); if(!b) return; b.innerHTML = d ? '<img src="' + esc(d) + '" style="max-width:100%;max-height:130px;cursor:zoom-in;border-radius:6px">' : "아직 없음"; var im = b.querySelector("img"); if(im) im.onclick = function(){ _svShow(d, t === "id" ? "신분증" : "통장사본", "img"); }; }
function crEdPick(t){ _crFile(false, function(fs){ _crShrink(fs[0]).then(function(d){ CR_EDIMG[t] = d; crEdShow(t, d); _svShow(d, t === "id" ? "신분증" : "통장사본", "img"); }).catch(function(e){ toast(e.message, true); }); }); }
async function crSave(k){
  var nm = _crVal("crNm"); if(!nm) return toast("성명을 넣어 주세요", true);
  var rrn = _crVal("crRrn"), bd0 = _crVal("crBd"), bd = bd0 ? _crBdN(bd0) : _crBdOf(rrn), n = _crDig(rrn).length;
  if(n && n !== 13) return toast("주민번호는 13자리예요 (지금 " + n + "자리)", true);
  if(bd0 && !bd) return toast("생년월일을 1984-06-06 처럼 넣어 주세요", true);
  if(!bd && !confirm("생년월일이 없으면 온라인으로 낸 서명을 이 사람과 맞추지 못해요. 그래도 저장할까요?")) return;
  var o = { nm: nm, grp: _crVal("crGrp"), rrn: rrn, bd: bd, tel: _crTelF(_crVal("crTel")), bank: _crVal("crBank"), acct: _crVal("crAcct"), addr: _crVal("crAddr"), memo: _crVal("crMemo"), at: Date.now(), by: _crBy() };
  [["lv", "crLv"], ["art", "crArt"]].forEach(function(x){ if(document.getElementById(x[1])) o[x[0]] = _crVal(x[1]); });
  var id = k || _crRef("people").push().key; if(!k) o.ord = _crOrd();
  showLoading("저장 중…");
  try {
    await _crRef("people/" + id).update(o); CR.people[id] = Object.assign({}, CR.people[id], o);
    for(var t in CR_EDIMG) if(CR_EDIMG[t] || (CR.people[id].has || {})[t]) await _crImgSet(id, t, CR_EDIMG[t]);
    toast("💾 저장했어요"); closePopup();
  } catch(e){ toast("저장 실패: " + (e.message || e), true); }
  hideLoading(); _crDraw();
}
function _crOrd(){ return Object.keys(CR.people).reduce(function(m, k){ return Math.max(m, CR.people[k].ord || 0); }, 0) + 1; }
function crDel(k){
  var p = CR.people[k], n = Object.keys(CR.work).filter(function(w){ return (CR.work[w].ps || {})[k]; }).length;
  if(!confirm("「" + p.nm + "」 님을 명단에서 지울까요?\n신분증·통장 사진과 받은 서명도 같이 지워지고 되살릴 수 없어요." + (n ? "\n\n⚠ 활동 " + n + "건에 들어 있어요. 그 일지에서도 빠져요." : ""))) return;
  var u = {}; u["people/" + k] = null; u["img/" + k] = null;
  Object.keys(CR.work).forEach(function(w){ u["work/" + w + "/ps/" + k] = null; u["sig/" + w + "/" + k] = null; });
  _crRef().update(u).then(function(){ delete CR.people[k]; delete CR_SEL[k]; delete CR_SIG[k]; Object.keys(CR.work).forEach(function(w){ if(CR.work[w].ps) delete CR.work[w].ps[k]; }); closePopup(); toast("지웠어요"); _crDraw(); }).catch(function(e){ toast("삭제 실패: " + e.message, true); });
}

// ── ✍ 활동별 서명 ──
function _crUrl(w){ return location.origin + location.pathname.replace(/[^\/]*$/, "") + "sign.html?t=" + w.tok; }
function _crWorkHtml(){
  var W = _crWorks(), h = '<div class="card" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + _crB("g", "＋ 새 활동", "crWork('')");
  if(!W.length) return h + '<span style="font-size:14px;color:#475569">활동(예: 해양정화활동)을 만들고 참석자를 고르면 서명 링크가 나와요</span></div>';
  var w = CR.work[CR_WID]; if(!w) return h + '</div>';
  h += '<select onchange="crPick(this.value)" style="padding:8px;font-size:15px;font-weight:700;flex:1;min-width:180px">' + W.map(function(k){ var x = CR.work[k], d = _crDates(x); return '<option value="' + k + '"' + (k === CR_WID ? " selected" : "") + '>' + esc(x.title + (d.length ? " (" + d[0] + (d.length > 1 ? " ~ " + _crMD(d[d.length - 1]) : "") + ")" : "")) + '</option>'; }).join("") + '</select>' + _crB("d", "✏️ 내용 고치기", "crWork(CR_WID)") + _crB("d", "👥 참석자 고르기", "crPsPop()") + '</div>';
  var ps = _crPs(w), ds = _crDates(w), signed = ps.filter(function(k){ return CR_SIG[k] && CR_SIG[k].img; }).length;
  h += '<div class="card"><div style="font-size:15px;font-weight:800">🔗 서명 링크 ' + (w.open ? '<span style="color:#15803d">받는 중</span>' : '<span style="color:#dc2626">닫힘</span>') + '</div><div style="font-size:13px;color:#334155;margin:4px 0 8px">카톡·문자로 보내면 각자 폰에서 이름·생년월일을 넣고 서명해요 (로그인 없음)</div><div style="display:flex;gap:6px;flex-wrap:wrap">' + (w.open ? _crB("b", "🔗 안내 문구+링크 복사", "crCopy()") + _crB("d", "👁 화면 보기", "window.open(_crUrl(CR.work[CR_WID]),'_blank')") + _crB("r", "⏸ 그만 받기", "crOpen(false)") : _crB("g", "▶ 서명 받기 시작", "crOpen(true)")) + _crB("d", "🔄 새로 온 서명 보기", "crPick(CR_WID)") + '</div></div>';
  if(CR_IN.length) h += _crInHtml(w);
  h += '<div class="card"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><b style="font-size:15px">참석 ' + ps.length + '명 · 서명 <span style="color:' + (signed === ps.length && ps.length ? "#15803d" : "#dc2626") + '">' + signed + '</span>명</b><span style="flex:1"></span>' + _crB("v", "🖨 출결 서명부", "crPrintAtt()") + _crB("g", "📊 서명부 엑셀", "crAttXl()") + _crB("v", "🖨 수령확인서", "crPrintRcv()") + _crB("v", "🖨 신분증·통장 양식", "crPrintId(1)") + _crB("t", "📷 활동 사진 (" + Object.keys(CR_PH).length + ")", "crPhPop()") + '</div>';
  if(!ps.length) return h + '<div style="padding:14px;text-align:center;color:#64748b">👥 참석자 고르기를 눌러 주세요</div></div>';
  h += '<div style="overflow:auto"><table class="tbl" style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr class="crH" style="background:#e2e8f0"><th style="padding:6px">#</th><th>성명</th><th>생년월일</th>' + ds.map(function(d){ return '<th>' + _crMD(d) + '</th>'; }).join("") + '<th>신분증</th><th>통장</th><th></th></tr></thead><tbody>';
  ps.forEach(function(k, i){
    var p = CR.people[k], s = CR_SIG[k] || {}, H = p.has || {}, c = 'style="padding:4px 6px;border-top:1px solid #e2e8f0;text-align:center"';
    h += '<tr><td ' + c + '>' + (i + 1) + '</td><td ' + c + '><b>' + esc(p.nm) + '</b></td><td ' + c + '>' + (p.bd ? _crBdS(p.bd) : '<b style="color:#dc2626">없음</b>') + '</td>';
    ds.forEach(function(d){ var on = s.img && (s.ds || {})[_crKey(d)]; h += '<td ' + c + '>' + (s.img ? '<span onclick="crDay(\'' + k + '\',\'' + _crKey(d) + '\')" title="누르면 이 날짜 서명을 넣고 빼요" style="cursor:pointer;display:inline-block;min-width:70px;height:34px;border:1px dashed ' + (on ? "#86efac" : "#cbd5e1") + ';border-radius:6px;line-height:32px;color:#94a3b8">' + (on ? '<img src="' + esc(s.img) + '" style="max-height:32px;max-width:90px;vertical-align:middle">' : "안 나옴") + '</span>' : '<span style="color:#cbd5e1">-</span>') + '</td>'; });
    h += '<td ' + c + '>' + (H.id ? "✅" : "❌") + '</td><td ' + c + '>' + (H.bk ? "✅" : "❌") + '</td><td ' + c + '>' + _crB(s.img ? "d" : "b", s.img ? "다시 서명" : "✍ 여기서 서명", "crHere('" + k + "')") + (s.img ? " " + _crB("r", "지우기", "crSigDel('" + k + "')") : "") + '</td></tr>';
  });
  return h + '</tbody></table></div></div>';
}
function _crInHtml(w){
  var h = '<div class="card" style="border:2px solid #b45309"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><b style="font-size:15px">📬 새로 온 서명 ' + CR_IN.length + '건</b>' + _crB("g", "✅ 명단과 맞는 것 모두 넣기", "crInAll()") + '</div>';
  CR_IN.forEach(function(r){
    var k = _crFind(r.nm, r.bd), p = CR.people[k], had = k && CR_SIG[k] && CR_SIG[k].img;
    h += '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;border-top:1px solid #e2e8f0;padding:7px 0;font-size:13.5px"><img src="' + _crSafe(r.sig) + '" style="height:42px;border:1px solid #cbd5e1;border-radius:6px;background:#fff"><div style="flex:1;min-width:180px"><b>' + esc(r.nm) + '</b> ' + esc(_crBdS(_crBdN(r.bd))) + ' · ' + esc(r.tel || "") + ' <span style="color:#64748b">' + esc(new Date(r.at || 0).toLocaleString("ko-KR")) + '</span><div>' + Object.keys(r.ds || {}).sort().map(function(d){ return esc(_crMD(d)); }).join(", ") + (r.id ? " · 🪪 신분증" + (p && (p.has || {}).id ? " (있던 것 바뀜)" : "") : "") + (r.bk ? " · 💳 통장" + (p && (p.has || {}).bk ? " (있던 것 바뀜)" : "") : "") + (r.acct ? " · 계좌 적음" : "") + '</div>' + (!k ? '<b style="color:#dc2626">명단에 없는 사람이에요 (이름·생년월일 확인)</b>' : had ? '<b style="color:#b45309">⚠ 이미 서명이 있어요 — 넣으면 새 서명으로 바뀌어요</b>' : "") + '</div>' + (k ? _crB("g", "넣기", "crIn('" + r._k + "')") : _crB("b", "명단에 추가하고 넣기", "crIn('" + r._k + "',1)")) + _crB("r", "버리기", "crInDel('" + r._k + "')") + '</div>';
  });
  return h + '</div>';
}
function _crSafe(s){ return /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(String(s || "")) ? s : ""; }   // 밖에서 온 그림은 진짜 그림 자료만
async function _crInPut(r, mk){
  var w = CR.work[CR_WID], k = _crFind(r.nm, r.bd), bd = _crBdN(r.bd), sig = _crSafe(r.sig); if(!sig) throw new Error(r.nm + " — 서명 그림이 잘못됐어요");
  if(!k){
    if(!mk) return false;
    k = _crRef("people").push().key; var np = { nm: String(r.nm).slice(0, 30), bd: bd, grp: "", ord: _crOrd(), at: Date.now(), by: "서명링크" };
    await _crRef("people/" + k).set(np); CR.people[k] = np;
  }
  var p = CR.people[k], up = {}; if(!p.bd && bd) up.bd = bd;   // 명단에 비어 있던 칸만 채움 (있던 값은 안 바꿈)
  [["tel", _crTelF(r.tel)], ["bank", r.bank], ["acct", r.acct], ["addr", r.addr]].forEach(function(x){ if(!p[x[0]] && x[1]) up[x[0]] = String(x[1]).slice(0, 120); });
  if(Object.keys(up).length){ await _crRef("people/" + k).update(up); Object.assign(p, up); }
  for(var t of ["id", "bk"]) if(_crSafe(r[t])) await _crImgSet(k, t, r[t]);
  var ok = {}, ds = {}; _crDates(w).forEach(function(d){ ok[_crKey(d)] = 1; }); Object.keys(r.ds || {}).forEach(function(d){ if(ok[d]) ds[d] = true; });
  var s = { img: sig, at: r.at || Date.now(), ds: Object.assign({}, (CR_SIG[k] || {}).ds, ds), via: "link" }, u = {}, n = 0;
  u["sig/" + CR_WID + "/" + k] = s;
  if(!(w.ps || {})[k]){ Object.keys(w.ps || {}).forEach(function(x){ n = Math.max(n, w.ps[x]); }); u["work/" + CR_WID + "/ps/" + k] = n + 1; }
  await _crRef().update(u); w.ps = w.ps || {}; if(!w.ps[k]) w.ps[k] = n + 1; CR_SIG[k] = s;
  await fbDb.ref("/crewIn/" + w.tok + "/" + r._k).remove(); CR_IN = CR_IN.filter(function(x){ return x._k !== r._k; }); return true;
}
async function crIn(key, mk){ var r = CR_IN.filter(function(x){ return x._k === key; })[0]; if(!r) return; showLoading("넣는 중…"); try { await _crInPut(r, mk); toast("✅ " + r.nm + " 넣었어요"); } catch(e){ toast("실패: " + e.message, true); } hideLoading(); _crDraw(); }
async function crInAll(){
  var L = CR_IN.filter(function(r){ return _crFind(r.nm, r.bd); }), had = L.filter(function(r){ var s = CR_SIG[_crFind(r.nm, r.bd)]; return s && s.img; }).length; if(!L.length) return toast("명단과 맞는 서명이 없어요", true);
  if(had && !confirm(L.length + "건 중 " + had + "건은 이미 있는 서명을 새 서명으로 바꿔요. 할까요?")) return;
  var bad = []; for(var i = 0; i < L.length; i++){ showLoading("넣는 중 " + (i + 1) + "/" + L.length); try { await _crInPut(L[i]); } catch(e){ bad.push(e.message); } }
  hideLoading(); _crDraw(); if(bad.length) alert("못 넣은 것:\n" + bad.join("\n")); else toast("✅ " + L.length + "건 넣었어요");
}
function crInDel(key){ var r = CR_IN.filter(function(x){ return x._k === key; })[0]; if(!r || !confirm("「" + r.nm + "」 님이 보낸 서명을 버릴까요? (되살릴 수 없어요)")) return; fbDb.ref("/crewIn/" + CR.work[CR_WID].tok + "/" + key).remove().then(function(){ CR_IN = CR_IN.filter(function(x){ return x._k !== key; }); _crDraw(); }).catch(function(e){ toast("실패: " + e.message, true); }); }
function crDay(k, d){ var s = CR_SIG[k]; if(!s || !s.img) return; s.ds = s.ds || {}; var on = !s.ds[d]; _crRef("sig/" + CR_WID + "/" + k + "/ds/" + d).set(on ? true : null).then(function(){ if(on) s.ds[d] = true; else delete s.ds[d]; _crDraw(); }).catch(function(e){ toast("저장 실패: " + e.message, true); }); }
function crSigDel(k){ if(!confirm("「" + CR.people[k].nm + "」 님 서명을 지울까요? (되살릴 수 없어요)")) return; _crRef("sig/" + CR_WID + "/" + k).remove().then(function(){ delete CR_SIG[k]; _crDraw(); }).catch(function(e){ toast("실패: " + e.message, true); }); }

// 이 기기에서 바로 서명 (태블릿·폰 돌려가며)
function crHere(k){
  var w = CR.work[CR_WID], p = CR.people[k], old = CR_SIG[k] || {}, ds = _crDates(w); if(!ds.length) return toast("활동 날짜부터 넣어 주세요 (✏️ 내용 고치기)", true);
  openPopup('<h3>✍ ' + esc(p.nm) + ' 서명 <button class="close-x" onclick="closePopup()">&times;</button></h3><div style="font-size:14px;margin-bottom:8px"><b>' + esc(w.title) + '</b> ' + esc(w.desc || "") + '</div><div data-noshift style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px">' + ds.map(function(d){ return '<label style="font-size:15px;font-weight:700"><input type="checkbox" class="crHd" value="' + _crKey(d) + '" ' + (!old.img || (old.ds || {})[_crKey(d)] ? "checked" : "") + '> ' + _crMD(d) + '</label>'; }).join("") + '</div><canvas id="crPad" style="width:100%;height:220px;border:2px dashed #64748b;border-radius:10px;background:#fff;display:block"></canvas><div class="popStickyFoot" style="justify-content:space-between">' + _crB("d", "지우고 다시", "CR_PADO.clear()") + _crB("g", "✅ 서명 저장", "crHereSave('" + k + "')") + '</div>', 560);
  setTimeout(function(){ window.CR_PADO = _sigPadInit(document.getElementById("crPad")); }, 60);
}
function _crTrim(cv){   // 서명만 남기고 여백 잘라 작게
  var g = cv.getContext("2d"), W = cv.width, H = cv.height, d = g.getImageData(0, 0, W, H).data, x0 = W, y0 = H, x1 = 0, y1 = 0;
  for(var y = 0; y < H; y++) for(var x = 0; x < W; x++) if(d[(y * W + x) * 4 + 3] > 20){ if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y; }
  if(x1 < x0) return "";
  var w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min(1, 420 / w, 200 / h), o = document.createElement("canvas"); o.width = Math.max(1, Math.round(w * s)) + 8; o.height = Math.max(1, Math.round(h * s)) + 8;
  o.getContext("2d").drawImage(cv, x0, y0, w, h, 4, 4, o.width - 8, o.height - 8); return o.toDataURL("image/png");
}
function crHereSave(k){
  var ds = {}; document.querySelectorAll(".crHd").forEach(function(c){ if(c.checked) ds[c.value] = true; }); if(!Object.keys(ds).length) return toast("날짜를 하나 이상 골라 주세요", true);
  if(CR_PADO.isEmpty()) return toast("서명을 해 주세요", true);
  var s = { img: _crTrim(document.getElementById("crPad")), at: Date.now(), ds: ds, via: "here", by: _crBy() };
  _crRef("sig/" + CR_WID + "/" + k).set(s).then(function(){ CR_SIG[k] = s; closePopup(); toast("✅ 서명 저장했어요"); _crDraw(); }).catch(function(e){ toast("저장 실패: " + e.message, true); });
}

// 활동 만들기·고치기
function _crTok(){ var a = new Uint8Array(12); crypto.getRandomValues(a); return Array.prototype.map.call(a, function(x){ return ("0" + x.toString(16)).slice(-2); }).join(""); }
function crWork(id){
  var w = id ? CR.work[id] : { org: _crOrg(), title: _crIsDano() ? "전수교육" : /청년회/.test(_crOrg()) ? "해양정화활동" : "", form: _crIsDano() ? "edu" : "", dates: [todayKST()], ask: { ph: 1, acct: 1 } }, A = w.ask || {};
  var F = function(i, l, v, x){ return '<div><label>' + l + '</label><input type="text" id="' + i + '" value="' + esc(v || "") + '" ' + (x || "") + '></div>'; };
  openPopup('<h3>' + (id ? "✏️ 활동 고치기" : "＋ 새 활동") + ' <button class="close-x" onclick="closePopup()">&times;</button></h3><div class="frow fr2">' + F("cwT", "활동 이름 *", w.title) + F("cwO", "단체", w.org) + '</div><div class="frow fr2">' + F("cwP", "활동 장소", w.place) + F("cwD", "활동 내용", w.desc, 'placeholder="예: 법성포 일원 해양쓰레기 수거"') + '</div><div class="frow fr1"><div><label>서명부 양식</label><select id="cwF" onchange="document.getElementById(\'cwEdu\').style.display=this.value?\'\':\'none\'"><option value="">활동 명단 (날짜마다 서명 칸)</option><option value="edu"' + (w.form === "edu" ? " selected" : "") + '>전수교육 출결관리 일지 (하루 한 장)</option></select></div></div><div class="frow fr2" id="cwEdu" style="' + (w.form === "edu" ? "" : "display:none") + '">' + F("cwEt", "교육구분", w.eduTp || "정기교육") + F("cwLd", "교육지도자", w.lead) + '</div><label>활동한 날 *</label><div id="cwDs">' + _crDates(w).map(_crDateRow).join("") + '</div>' + _crB("d", "＋ 날짜 추가", "document.getElementById('cwDs').insertAdjacentHTML('beforeend',_crDateRow(''))")
    + '<div style="border-top:1px solid #cbd5e1;margin:12px 0 8px"></div><b>수령확인서에 들어갈 것</b><div class="frow fr2">' + F("cwPay", "지급 내역", w.pay, 'placeholder="예: 해양정화활동 참석비"') + F("cwAmt", "한 사람 금액 (원)", w.amt ? fm(w.amt) : "", 'inputmode="numeric" oninput="var n=_crDig(this.value);this.value=n?fm(n):\'\'"') + '</div><b>서명 링크에서 같이 받을 것</b><div data-noshift style="display:flex;gap:14px;flex-wrap:wrap;margin:6px 0 10px"><label><input type="checkbox" id="cwPh" ' + (A.ph ? "checked" : "") + '> 신분증·통장 사진 (내고 싶은 사람만)</label><label><input type="checkbox" id="cwAc" ' + (A.acct ? "checked" : "") + '> 계좌·주소 (내고 싶은 사람만)</label></div><div class="popStickyFoot" style="justify-content:flex-end">' + (id ? _crB("r", "🗑 활동 삭제", "crWorkDel('" + id + "')") : "") + _crB("d", "닫기", "closePopup()") + _crB("g", "💾 저장", "crWorkSave('" + id + "')") + '</div>', 620);
}
function _crDateRow(d){ return '<div style="display:flex;gap:6px;margin-bottom:5px"><input type="date" class="cwDt" value="' + esc(d || "") + '" style="flex:1;padding:7px"><button class="btn btn-s" style="background:#dc2626;color:#fff" onclick="this.parentNode.remove()">✕</button></div>'; }
function _crPub(w){ return { title: w.title, org: w.org || "", desc: w.desc || "", place: w.place || "", dates: _crDates(w), ask: w.ask || {}, open: !!w.open }; }
function crWorkSave(id){
  var o = { title: _crVal("cwT"), org: _crVal("cwO"), place: _crVal("cwP"), desc: _crVal("cwD"), form: _crVal("cwF"), eduTp: _crVal("cwEt"), lead: _crVal("cwLd"), pay: _crVal("cwPay"), amt: +_crDig(_crVal("cwAmt")) || 0, ask: { ph: document.getElementById("cwPh").checked ? 1 : 0, acct: document.getElementById("cwAc").checked ? 1 : 0 } }, m = {};
  document.querySelectorAll(".cwDt").forEach(function(e){ if(e.value) m[e.value] = 1; }); o.dates = Object.keys(m).sort();
  if(!o.title) return toast("활동 이름을 넣어 주세요", true); if(!o.dates.length) return toast("활동한 날을 넣어 주세요", true);
  var k = id || _crRef("work").push().key, w = Object.assign({ tok: _crTok(), open: false, at: Date.now() }, CR.work[k], o, { by: _crBy() });
  _crRef("work/" + k).set(w).then(function(){ return fbDb.ref("/crewPub/" + w.tok).set(_crPub(w)); }).then(function(){ CR.work[k] = w; closePopup(); toast("💾 저장했어요"); crPick(k); if(!id) setTimeout(crPsPop, 200); }).catch(function(e){ toast("저장 실패: " + e.message, true); });
}
function crWorkDel(k){
  if(!confirm("「" + CR.work[k].title + "」 활동을 지울까요?\n받은 서명과 활동 사진도 같이 지워지고 되살릴 수 없어요. (명단·신분증은 남아요)")) return;
  var t = CR.work[k].tok, u = {}; u["work/" + k] = null; u["sig/" + k] = null; u["ph/" + k] = null;
  _crRef().update(u).then(function(){ return Promise.all([fbDb.ref("/crewPub/" + t).remove(), fbDb.ref("/crewIn/" + t).remove()]); }).then(function(){ delete CR.work[k]; closePopup(); toast("지웠어요"); crPick(_crWorks()[0] || ""); }).catch(function(e){ toast("삭제 실패: " + e.message, true); });
}
function crOpen(on){ var w = CR.work[CR_WID]; _crRef("work/" + CR_WID + "/open").set(!!on).then(function(){ w.open = !!on; return fbDb.ref("/crewPub/" + w.tok).set(_crPub(w)); }).then(function(){ toast(on ? "▶ 이제 서명을 받아요 — 링크를 보내세요" : "⏸ 닫았어요"); _crDraw(); }).catch(function(e){ toast("실패: " + e.message, true); }); }
function crCopy(){ var w = CR.work[CR_WID], t = (w.org ? "[" + w.org + "] " : "") + w.title + " (" + _crDates(w).map(_crMD).join(", ") + ") 참석 서명입니다.\n아래 주소를 눌러 이름·생년월일을 넣고 서명해 주세요.\n" + _crUrl(w); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function(){ toast("🔗 복사했어요 — 카톡에 붙여넣기"); }).catch(function(){ prompt("복사해서 쓰세요", t); }); }
function crPsPop(){
  var w = CR.work[CR_WID]; if(!w) return; var m = w.ps || {}, ids = _crPeople();
  openPopup('<h3>👥 참석자 고르기 <button class="close-x" onclick="closePopup()">&times;</button></h3><div style="font-size:13px;color:#475569;margin-bottom:6px">Shift 누르고 누르면 사이가 한꺼번에 체크돼요</div>' + (ids.length ? '<div style="margin-bottom:6px">' + _crB("d", "모두 체크", "document.querySelectorAll('.crPs').forEach(function(c){c.checked=true})") + ' ' + _crB("d", "모두 풀기", "document.querySelectorAll('.crPs').forEach(function(c){c.checked=false})") + '</div><div class="card" style="max-height:50vh;overflow:auto">' + ids.map(function(k){ var p = CR.people[k]; return '<div style="padding:5px 2px;border-bottom:1px solid #f1f5f9"><label style="font-size:15px;cursor:pointer"><input type="checkbox" class="crPs" value="' + k + '" ' + (m[k] ? "checked" : "") + '> <b>' + esc(p.nm) + '</b> <span style="color:#64748b;font-size:12.5px">' + esc(_crBdS(p.bd)) + ' ' + esc(p.grp || "") + '</span></label></div>'; }).join("") + '</div>' : '<div style="padding:14px;color:#b45309">명단이 비어 있어요 — 「👥 명단」에서 엑셀을 먼저 가져오세요</div>') + '<div class="popStickyFoot" style="justify-content:flex-end">' + _crB("g", "💾 저장", "crPsSave()") + '</div>', 480);
}
function crPsSave(){ var w = CR.work[CR_WID], o = {}, n = 0, old = w.ps || {}; document.querySelectorAll(".crPs").forEach(function(c){ if(c.checked) o[c.value] = ++n; }); var lost = Object.keys(old).filter(function(k){ return !o[k] && CR_SIG[k]; }).length; if(lost && !confirm("서명한 사람 " + lost + "명이 참석자에서 빠져요 (받은 서명은 남아 있어서 다시 넣으면 보여요). 할까요?")) return; _crRef("work/" + CR_WID + "/ps").set(o).then(function(){ w.ps = o; closePopup(); toast("💾 참석자 " + n + "명"); _crDraw(); }).catch(function(e){ toast("저장 실패: " + e.message, true); }); }

// 📷 활동 사진 (증빙자료 — 한 쪽에 4장)
function _crPhIds(){ return Object.keys(CR_PH).sort(function(a, b){ return (CR_PH[a].ord || 0) - (CR_PH[b].ord || 0); }); }
function crPhPop(){
  openPopup('<h3>📷 활동 사진 <button class="close-x" onclick="closePopup();_crDraw()">&times;</button></h3><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">' + _crB("b", "＋ 사진 넣기", "crPhAdd()") + _crB("v", "🖨 증빙자료 인쇄", "crPrintPh()") + '</div><div style="font-size:12.5px;color:#475569;margin-bottom:8px">한 쪽에 4장씩 들어가요. 사진 밑 글은 파일 이름으로 채워지고, 고치면 바로 저장돼요.</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">' + _crPhIds().map(function(k){ var x = CR_PH[k]; return '<div style="border:1px solid #cbd5e1;border-radius:8px;padding:6px"><img src="' + _crSafe(x.img) + '" style="width:100%;height:110px;object-fit:cover;border-radius:5px"><input value="' + esc(x.cap || "") + '" onchange="crPhCap(\'' + k + '\',this.value)" placeholder="사진 밑 글" style="width:100%;margin:5px 0;padding:5px;box-sizing:border-box">' + _crB("r", "빼기", "crPhDel('" + k + "')") + '</div>'; }).join("") + '</div>', 720);
}
function crPhAdd(){ var wid = CR_WID; _crFile(true, async function(fs){ var o = _crPhIds().reduce(function(m, k){ return Math.max(m, CR_PH[k].ord || 0); }, 0), bad = []; for(var i = 0; i < fs.length; i++){ showLoading("사진 올리는 중 " + (i + 1) + "/" + fs.length); try { var x = { img: await _crShrink(fs[i], 1200), cap: /^(img|dsc|kakao|image|\d)/i.test(fs[i].name) ? "" : fs[i].name.replace(/\.[^.]+$/, ""), ord: ++o }, r = _crRef("ph/" + wid).push(); await r.set(x); CR_PH[r.key] = x; } catch(e){ bad.push(e.message); } } hideLoading(); if(bad.length) alert("못 올린 것:\n" + bad.join("\n")); crPhPop(); }); }
function crPhCap(k, v){ _crRef("ph/" + CR_WID + "/" + k + "/cap").set(v).then(function(){ CR_PH[k].cap = v; toast("저장했어요"); }).catch(function(e){ toast("실패: " + e.message, true); }); }
function crPhDel(k){ if(!confirm("이 사진을 뺄까요? (되살릴 수 없어요)")) return; _crRef("ph/" + CR_WID + "/" + k).remove().then(function(){ delete CR_PH[k]; crPhPop(); }).catch(function(e){ toast("실패: " + e.message, true); }); }

// ═════════ 인쇄 · 엑셀 ═════════
var CR_CSS = '<style>#doc table{border-collapse:collapse;width:100%}#doc td,#doc th{border:1px solid #000;padding:5px 6px;font-size:12px;vertical-align:middle}#doc th{background:#e8e8e8}#doc .c{text-align:center}#doc h1{text-align:center;font-size:22px;margin:4px 0 12px}#doc thead{display:table-header-group}</style>';
function _crPayTxt(w){ return { nm: w.pay || w.title + " 참석비", am: w.amt ? "금 " + fm(w.amt) + "원" : "금            원" }; }
function _crAskRrn(ps){   // 서명부에 주민번호를 넣을지 (취소 = 생년월일)
  var no = ps.filter(function(k){ return !_mrOk(CR.people[k].rrn); });
  return confirm("명단에 주민번호를 넣을까요?\n\n확인 = 주민번호 (뒷자리까지) / 취소 = 생년월일" + (no.length ? "\n\n⚠ 주민번호가 없는 " + no.length + "명은 빈칸으로 나와요: " + no.slice(0, 8).map(function(k){ return CR.people[k].nm; }).join(", ") + (no.length > 8 ? " …" : "") : ""));
}
function crPrintAtt(){
  var w = CR.work[CR_WID], ps = _crPs(w), ds = _crDates(w); if(!ps.length) return toast("참석자부터 골라 주세요", true);
  if(w.form === "edu") return _docPrint({ title: "전수교육 출결관리 일지", key: "crew_edu", html: _crEduHtml(w, ps, ds) });
  var rr = _crAskRrn(ps), bank = confirm("은행·계좌번호 칸도 넣을까요?\n\n확인 = 넣기 / 취소 = 빼기");
  _docPrint({ title: w.title + " 출결 서명부", landscape: ds.length > 3 || bank || rr, key: "crew_att", html: _crAttHtml(w, ps, ds, bank, rr) });
}
function _crAttHtml(w, ps, ds, bank, rr){
  var h = CR_CSS + '<h1>' + esc((w.org ? w.org + " " : "") + w.title) + ' 명단</h1><table><thead><tr><th rowspan="2" style="width:5%">연번</th><th rowspan="2" style="width:9%">성명</th><th rowspan="2" style="width:' + (rr ? 13 : 10) + '%">' + (rr ? "주민번호" : "생년월일") + '</th><th rowspan="2">주소</th>' + (bank ? '<th rowspan="2" style="width:8%">은행</th><th rowspan="2" style="width:15%">계좌번호</th>' : "") + '<th colspan="' + ds.length + '">작업일(서명)</th><th rowspan="2" style="width:7%">비고</th></tr><tr>' + ds.map(function(d){ return '<th style="min-width:20mm">' + _crMD(d) + '</th>'; }).join("") + '</tr></thead><tbody>';
  ps.forEach(function(k, i){ var p = CR.people[k], s = CR_SIG[k] || {}; h += '<tr style="height:11mm"><td class="c">' + (i + 1) + '</td><td class="c">' + esc(p.nm) + '</td><td class="c"' + (rr ? ' style="white-space:nowrap"' : "") + '>' + esc((rr ? _crRrnF(p.rrn) : p.bd) || "") + '</td><td>' + esc(p.addr || "") + '</td>' + (bank ? '<td class="c">' + esc(p.bank || "") + '</td><td class="c">' + esc(p.acct || "") + '</td>' : "") + ds.map(function(d){ return '<td class="c" style="padding:1px">' + (s.img && (s.ds || {})[_crKey(d)] ? '<img src="' + _crSafe(s.img) + '" style="max-height:9.5mm;max-width:24mm;vertical-align:middle">' : "") + '</td>'; }).join("") + '<td class="c">' + esc((w.memo || {})[k] || "") + '</td></tr>'; });
  return h + '</tbody></table>';
}
function _crEduPs(ps, d){ return ps.filter(function(k){ var s = CR_SIG[k]; return !s || !s.img || (s.ds || {})[d]; }); }   // 그날 안 나온 것으로 뺀 사람은 그날 일지에서 빼고, 아직 서명 안 한 사람은 빈칸으로
function _crEduHead(w){ return "국가무형유산 전수교육 출결관리 일지"; }
function _crEduLead(w, d){ var k = _crFind(w.lead, ""), s = k && CR_SIG[k]; return s && s.img && (s.ds || {})[d] ? _crSafe(s.img) : ""; }
function _crEduHtml(w, ps, ds){
  return CR_CSS + ds.map(function(dt){
    var d = _crKey(dt), g = _crEduLead(w, d), R = function(l, v){ return '<tr style="height:12mm"><th style="width:20%">' + l + '</th><td colspan="5" style="white-space:pre-wrap">' + v + '</td></tr>'; };
    return '<div class="pg"><h1 style="font-size:24px;margin:4mm 0 6mm">' + _crEduHead(w) + '</h1><table><thead></thead><tbody>' + R("교육구분", esc(w.eduTp || "")) + R("교육일자", dt.slice(0, 4) + "년 " + (+d.slice(4, 6)) + "월 " + (+d.slice(6)) + "일") + R("교육장소", esc(w.place || "")) + R("교육내용", esc(w.desc || "")) + R("교육지도자", esc(w.lead || "") + ' &emsp; ' + (g ? '<img src="' + g + '" style="max-height:10mm;max-width:30mm;vertical-align:middle">' : "") + ' (사인 또는 도장)')
      + '<tr style="height:11mm"><th colspan="6" style="font-size:15px">출 &emsp; 석 &emsp; 현 &emsp; 황</th></tr><tr><th>전승구분<br>(이수자/전수생)</th><th>성명</th><th style="width:9%">성별</th><th style="width:17%">생년월일</th><th style="width:15%">기예능</th><th style="width:21%">출석여부<br>(자필서명)</th></tr>'
      + _crEduPs(ps, d).map(function(k){ var p = CR.people[k], s = CR_SIG[k] || {}; return '<tr style="height:10mm">' + [p.lv, p.nm, _crSex(p), _crBdT(p.bd).replace(/-/g, "."), p.art].map(function(v){ return '<td class="c">' + esc(v || "") + '</td>'; }).join("") + '<td class="c" style="padding:1px">' + (s.img && (s.ds || {})[d] ? '<img src="' + _crSafe(s.img) + '" style="max-height:9mm;max-width:32mm;vertical-align:middle">' : "") + '</td></tr>'; }).join("") + '</tbody></table></div>';
  }).join("");
}
function crPrintRcv(){
  var w = CR.work[CR_WID], ps = _crPs(w); if(!ps.length) return toast("참석자부터 골라 주세요", true);
  if(!w.amt && !confirm("한 사람 금액이 비어 있어요 (✏️ 내용 고치기에서 넣어요). 금액 없이 뽑을까요?")) return;
  _docPrint({ title: "수령확인서", key: "crew_rcv", html: _crRcvHtml(w, ps) });
}
function _crRcvHtml(w, ps){
  var y = _crPayTxt(w), ds = _crDates(w), L = ds[ds.length - 1] || todayKST(), mon = ds.map(function(d){ return +_crKey(d).slice(4, 6); }).filter(function(x, i, a){ return a.indexOf(x) === i; }).join("·");
  return CR_CSS + ps.map(function(k){
    var p = CR.people[k], s = CR_SIG[k] || {}, R = function(n, l, v){ return '<div style="display:flex;font-size:17px;line-height:2.5"><div style="width:42mm">' + n + ". " + l + '</div><div style="flex:1">: ' + esc(v) + '</div></div>'; };
    return '<div class="pg" style="padding:10mm 6mm"><h1 style="font-size:32px;margin-bottom:16mm">수 령 확 인 서</h1>' + R(1, "지급내역", y.nm) + R(2, "성&emsp;&emsp;명", p.nm) + R(3, "연 락 처", p.tel || "") + R(4, "생년월일", _crBdS(p.bd)) + R(5, "주&emsp;&emsp;소", p.addr || "") + R(6, "지급금액", y.am) + R(7, "계좌번호", (p.acct || "") + (p.bank ? "(" + p.bank + ")" : ""))
      + '<p style="font-size:18px;text-align:center;margin:20mm 0 16mm">' + mon + '월 ' + esc(y.nm) + '를 정히 수령하였음을 확인합니다.</p><p style="text-align:center;font-size:18px">' + L.slice(0, 4) + '년 ' + (+L.slice(5, 7)) + '월 ' + (+L.slice(8, 10)) + '일</p><p style="text-align:right;font-size:18px;margin-top:14mm">수 령 인 : ' + esc(p.nm) + ' ' + (s.img ? '<img src="' + _crSafe(s.img) + '" style="height:14mm;max-width:40mm;vertical-align:middle">' : '&emsp;&emsp;') + ' (서명)</p><p style="text-align:center;font-size:24px;font-weight:800;margin-top:20mm">' + esc(w.org || "") + ' 귀하</p></div>';
  }).join("");
}
async function crPrintId(ofWork){
  var ids = ofWork ? _crPs(CR.work[CR_WID]) : _crPicked(); if(!ids.length) return toast("사람이 없어요", true);
  var full = confirm(ids.length + "명 — 주민번호 뒷자리까지 다 넣을까요?\n\n확인 = 다 넣기 / 취소 = 뒷자리 가리기"), im = {};
  try { for(var i = 0; i < ids.length; i++){ showLoading("사진 불러오는 중 " + (i + 1) + "/" + ids.length); var H = CR.people[ids[i]].has || {}; im[ids[i]] = { id: H.id ? await _crImgGet(ids[i], "id") : "", bk: H.bk ? await _crImgGet(ids[i], "bk") : "" }; } } catch(e){ hideLoading(); return toast("사진 불러오기 실패: " + e.message, true); }
  hideLoading(); _docPrint({ title: "신분증 및 통장사본", key: "crew_id", html: _crIdHtml(ids, im, full) });
}
function _crIdHtml(ids, im, full){
  return CR_CSS + ids.map(function(k){ var p = CR.people[k], G = im[k] || {}, R = function(l, v){ return '<tr><th style="width:32%;font-size:14px">' + l + '</th><td class="c" style="font-size:14px">' + esc(v || "") + '</td></tr>'; }, B = function(d, l, mm){ return '<tr><td colspan="2" class="c" style="height:' + mm + 'mm;padding:2mm">' + (d ? '<img src="' + _crSafe(d) + '" style="max-width:100%;max-height:' + (mm - 6) + 'mm">' : '<span style="color:#94a3b8">' + l + ' 없음</span>') + '</td></tr>'; };
    return '<div class="pg"><table>' + R("성 명", p.nm) + R("주민번호", full ? _crRrnF(p.rrn) : _crRrnM(p.rrn)) + R("은 행", p.bank) + R("계좌번호", p.acct) + R("주 소", p.addr) + B(G.id, "신분증", 80) + B(G.bk, "통장사본", 120) + '</table></div>'; }).join("");
}
function crPrintPh(){ if(!_crPhIds().length) return toast("사진부터 넣어 주세요", true); _docPrint({ title: "증빙자료", key: "crew_ph", html: _crPhHtml(CR.work[CR_WID]) }); }
function _crPhHtml(w){
  var ids = _crPhIds(), h = CR_CSS, R = function(l, v){ return '<tr><th style="width:22%">' + l + '</th><td colspan="3">' + esc(v) + '</td></tr>'; };
  for(var i = 0; i < ids.length; i += 4){
    h += '<div class="pg"><h1>' + esc(w.title) + ' 증빙자료</h1><table>' + R("활동일자", _crDates(w).join(", ")) + R("활동 장소", w.place || "") + R("활동 내용", w.desc || "") + R("참석인원", _crPs(w).length + "명") + '</table><table style="margin-top:3mm;table-layout:fixed">';
    for(var r = 0; r < 4; r += 2){ var a = [ids[i + r], ids[i + r + 1]]; if(!a[0]) break; h += '<tr>' + a.map(function(k){ return '<td class="c" style="height:80mm;padding:1.5mm">' + (k ? '<img src="' + _crSafe(CR_PH[k].img) + '" style="max-width:100%;max-height:77mm">' : "") + '</td>'; }).join("") + '</tr><tr>' + a.map(function(k){ return '<td class="c" style="height:8mm">' + (k ? esc(CR_PH[k].cap || "") : "") + '</td>'; }).join("") + '</tr>'; }
    h += '</table></div>';
  }
  return h;
}
function _crDown(buf, fn){ var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf])); a.download = fn; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
async function crAttXl(){
  if(typeof ExcelJS === "undefined") return toast("엑셀 도구 불러오는 중이에요 — 잠시 뒤 다시", true);
  var w = CR.work[CR_WID], ps = _crPs(w); if(!ps.length) return toast("참석자부터 골라 주세요", true);
  var rr = w.form !== "edu" && _crAskRrn(ps);
  try { _crDown(await (await _crAttWb(w, ps, rr)).xlsx.writeBuffer(), (w.title + "_출결서명부_" + _crKey(_crDates(w)[0]) + ".xlsx").replace(/[\\\/:*?"<>|]/g, "_")); } catch(e){ toast("실패: " + e.message, true); }
}
async function _crEduWb(w, ps){   // 전수교육 — 날짜마다 시트 한 장
  var wb = new ExcelJS.Workbook(), b = { style: "thin" }, B = { top: b, left: b, right: b, bottom: b }, C = { horizontal: "center", vertical: "middle", wrapText: true };
  for(var dt of _crDates(w)){
    var d = _crKey(dt), s = wb.addWorksheet(dt, { pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } }), L = _crEduPs(ps, d);
    [22, 18, 10, 19, 16, 24].forEach(function(x, i){ s.getColumn(i + 1).width = x; });
    s.mergeCells("A1:F1"); s.getCell("A1").value = _crEduHead(w); s.getCell("A1").font = { size: 20, bold: true }; s.getCell("A1").alignment = C; s.getRow(1).height = 52;
    [["교육구분", w.eduTp], ["교육일자", dt], ["교육장소", w.place], ["교육내용", w.desc], ["교육지도자", (w.lead || "") + "   (사인 또는 도장)"]].forEach(function(x, i){ var r = 3 + i; s.mergeCells(r, 2, r, 6); s.getCell(r, 1).value = x[0]; s.getCell(r, 2).value = x[1] || ""; s.getRow(r).height = 34; });
    s.mergeCells("A8:F8"); s.getCell("A8").value = "출   석   현   황"; s.getRow(8).height = 33; ["전승구분\n(이수자/전수생)", "성명", "성별", "생년월일", "기예능", "출석여부\n(자필서명)"].forEach(function(x, i){ s.getCell(9, i + 1).value = x; }); s.getRow(9).height = 38;
    var put = async function(img, col, row){ if(!_crSafe(img)) return; var im = await _crLoadImg(img), k = Math.min(130 / im.naturalWidth, 34 / im.naturalHeight); s.addImage(wb.addImage({ base64: img, extension: /jpeg/.test(img.slice(0, 20)) ? "jpeg" : "png" }), { tl: { col: col, row: row }, ext: { width: im.naturalWidth * k, height: im.naturalHeight * k } }); };
    await put(_crEduLead(w, d), 3.2, 6.06);
    for(var i = 0; i < L.length; i++){ var p = CR.people[L[i]], g = CR_SIG[L[i]] || {}; [p.lv, p.nm, _crSex(p), _crBdT(p.bd).replace(/-/g, "."), p.art].forEach(function(v, c){ s.getCell(10 + i, c + 1).value = v || ""; }); s.getRow(10 + i).height = 28; if((g.ds || {})[d]) await put(g.img, 5.08, 9.05 + i); }
    for(var y = 3; y < 10 + L.length; y++) for(var x = 1; x <= 6; x++){ var c = s.getCell(y, x); c.border = B; c.alignment = y < 8 && x > 1 ? { vertical: "middle", wrapText: true } : C; if(x === 1 && y < 8 || y === 8 || y === 9){ c.font = { bold: true }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8E8E8" } }; } }
  }
  return wb;
}
async function _crAttWb(w, ps, rr){
  if(w.form === "edu") return _crEduWb(w, ps);
  var ds = _crDates(w), wb = new ExcelJS.Workbook(), s = wb.addWorksheet("출결관리일지", { pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "2:3" } }), n = 6 + ds.length + 1, C = { horizontal: "center", vertical: "middle", wrapText: true }, b = { style: "thin" }, B = { top: b, left: b, right: b, bottom: b };
  s.mergeCells(1, 1, 1, n); s.getCell(1, 1).value = (w.org ? w.org + " " : "") + w.title + " 명단"; s.getCell(1, 1).font = { size: 20, bold: true }; s.getCell(1, 1).alignment = C; s.getRow(1).height = 48;
  ["연번", "성명", rr ? "주민번호" : "생년월일", "주소", "은행명", "계좌번호"].forEach(function(t, i){ s.mergeCells(2, i + 1, 3, i + 1); s.getCell(2, i + 1).value = t; });
  if(ds.length > 1) s.mergeCells(2, 7, 2, 6 + ds.length); s.getCell(2, 7).value = "작업일(서명)"; ds.forEach(function(d, i){ s.getCell(3, 7 + i).value = _crMD(d); }); s.mergeCells(2, n, 3, n); s.getCell(2, n).value = "비고";
  [7, 11, rr ? 18 : 13, 50, 12, 22].concat(ds.map(function(){ return 15; }), [9]).forEach(function(x, i){ s.getColumn(i + 1).width = x; });
  for(var i = 0; i < ps.length; i++){
    var p = CR.people[ps[i]], g = CR_SIG[ps[i]] || {}, r = 4 + i; [i + 1, p.nm, (rr ? _crRrnF(p.rrn) : p.bd) || "", p.addr || "", p.bank || "", p.acct || ""].forEach(function(v, c){ s.getCell(r, c + 1).value = v; }); s.getCell(r, n).value = (w.memo || {})[ps[i]] || ""; s.getRow(r).height = 34;
    if(_crSafe(g.img)){ var im = await _crLoadImg(g.img), id = wb.addImage({ base64: g.img, extension: /jpeg/.test(g.img.slice(0, 20)) ? "jpeg" : "png" }), k = Math.min(100 / im.naturalWidth, 40 / im.naturalHeight); ds.forEach(function(d, c){ if((g.ds || {})[_crKey(d)]) s.addImage(id, { tl: { col: 6 + c + 0.05, row: r - 1 + 0.06 }, ext: { width: im.naturalWidth * k, height: im.naturalHeight * k } }); }); }
  }
  for(var y = 2; y < 4 + ps.length; y++) for(var x = 1; x <= n; x++){ var c = s.getCell(y, x); c.border = B; c.alignment = x === 4 && y > 3 ? { vertical: "middle", wrapText: true } : C; if(y < 4){ c.font = { bold: true }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8E8E8" } }; } }
  return wb;
}
function crExport(){
  var ids = _crPicked(); if(!ids.length) return toast("내보낼 사람이 없어요", true);
  var full = confirm(ids.length + "명을 엑셀로 내보내요. 주민번호 뒷자리까지 넣을까요?\n\n확인 = 다 넣기 / 취소 = 뒷자리 가리기");
  var aoa = [["NO.", "구분", "성명", "연락처", "주민등록번호", "은행명", "계좌번호", "주소", "생년월일", "성별", "전승구분", "기예능", "비고", "신분증", "통장"]].concat(ids.map(function(k, i){ var p = CR.people[k], H = p.has || {}; return [i + 1, p.grp || "", p.nm, p.tel || "", full ? _crRrnF(p.rrn) : _crRrnM(p.rrn), p.bank || "", p.acct || "", p.addr || "", p.bd || "", _crSex(p), p.lv || "", p.art || "", p.memo || "", H.id ? "o" : "x", H.bk ? "o" : "x"]; }));
  var ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = [5, 14, 10, 15, 17, 12, 22, 46, 11, 6, 10, 10, 16, 7, 7].map(function(x){ return { wch: x }; }); var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "통합명단"); XLSX.writeFile(wb, "통합명단_" + todayKST() + ".xlsx");
}

// ═════════ 📥 엑셀 가져오기 — 명단 + 신분증·통장 그림 + 출결 서명 ═════════
function crXl(){ var i = document.createElement("input"); i.type = "file"; i.accept = ".xlsx,.xlsm,.xls"; i.onchange = async function(){ if(!i.files[0]) return; showLoading("엑셀 읽는 중…"); try { window.CR_XL = await _crXlRead(await i.files[0].arrayBuffer()); hideLoading(); _crXlPop(); } catch(e){ hideLoading(); alert("엑셀을 못 읽었어요: " + (e.message || e)); } }; i.click(); }
function _crXlRows(ws){   // "성명" 이 있는 제목 줄 찾아서 줄마다 {제목:값}
  var a = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "" }), h = -1; for(var i = 0; i < Math.min(12, a.length); i++) if(a[i].some(function(x){ return /^(성명|이름)$/.test(_crNm(x)); })){ h = i; break; }
  if(h < 0) return []; var H = a[h].map(_crNm);
  return a.slice(h + 1).map(function(r){ var o = {}; H.forEach(function(t, c){ if(t && !(t in o)) o[t] = String(r[c] == null ? "" : r[c]).trim(); }); return o; });
}
function _crXlPerson(o){
  var g = function(){ for(var i = 0; i < arguments.length; i++) if(o[arguments[i]]) return o[arguments[i]]; return ""; }, nm = _crNm(g("성명", "이름")), rrn = _crDig(g("주민등록번호", "주민번호")); if(!nm) return null;
  if(/\*/.test(g("주민등록번호", "주민번호")) || rrn.length !== 13) rrn = "";
  return { nm: nm, grp: g("구분"), tel: _crTelF(g("연락처", "전화번호", "전화", "휴대폰")), rrn: _crRrnF(rrn), bd: _crBdOf(rrn) || _crBdN(g("생년월일")), bank: g("은행명", "은행"), acct: g("계좌번호", "계좌"), addr: g("주소").replace(/\s*\n\s*/g, " "), memo: g("비고"), lv: g("전승구분"), art: g("기예능") };
}
async function _crXlRead(buf){
  if(typeof XLSX === "undefined" || typeof JSZip === "undefined") throw new Error("엑셀 도구를 불러오는 중이에요 — 잠시 뒤 다시");
  var wb = XLSX.read(buf, { type: "array" }), N = wb.SheetNames, sh = N.indexOf("통합명단") >= 0 ? "통합명단" : N.filter(function(n){ return _crXlRows(wb.Sheets[n]).length; })[0];
  if(!sh) throw new Error("「성명」 칸이 있는 시트를 못 찾았어요");
  var out = { ps: _crXlRows(wb.Sheets[sh]).map(_crXlPerson).filter(Boolean), im: [], sg: [], work: null, noIm: 0 }, V = function(s, r, c){ var x = s[XLSX.utils.encode_cell({ r: r, c: c })]; return x ? x : {}; };
  var zip; try { zip = await JSZip.loadAsync(buf); } catch(e){ return out; }
  if(wb.Sheets["사진양식"]){
    var s = wb.Sheets["사진양식"], A = await _crXlPics(zip, "사진양식");
    A.forEach(function(a){ for(var r = a.r; r >= 0 && r > a.r - 9; r--) if(_crNm(V(s, r, 0).v) === "성명"){ var nm = _crNm(V(s, r, 1).v), off = a.r - r; if(nm) out.im.push({ nm: nm, bd: _crBdOf(V(s, r + 1, 1).v), k: off <= 5 ? "id" : "bk", file: a.file }); else out.noIm++; return; } out.noIm++; });
  }
  if(wb.Sheets["출결관리일지"]){
    var t = wb.Sheets["출결관리일지"], P = await _crXlPics(zip, "출결관리일지"), D = {}, W = {};
    P.forEach(function(a){ var nm = _crNm(V(t, a.r, 1).v), c = V(t, 2, a.c), d = ""; if(typeof c.v === "number"){ var x = XLSX.SSF.parse_date_code(c.v); if(x) d = x.y + "-" + ("0" + x.m).slice(-2) + "-" + ("0" + x.d).slice(-2); } if(!nm || !d) return; D[d] = 1; var y = nm + "|" + _crBdN(V(t, a.r, 2).v); (W[y] = W[y] || { nm: nm, bd: _crBdN(V(t, a.r, 2).v), file: a.file, ds: {} }).ds[_crKey(d)] = true; });
    out.sg = Object.keys(W).map(function(k){ return W[k]; }); var ref = XLSX.utils.decode_range(t["!ref"] || "A1"), all = [];
    for(var q = 3; q <= ref.e.r; q++){ var z = _crNm(V(t, q, 1).v); if(z) all.push([z, _crBdN(V(t, q, 2).v)]); }
    if(out.sg.length) out.work = { title: String(V(t, 0, 0).v || "활동").replace(/\s*명단\s*$/, "").replace(_crOrg() || "\u0000", "").trim() || "활동", dates: Object.keys(D).sort(), all: all };
  }
  out.zip = zip; return out;
}
async function _crXlPics(zip, name){   // 시트에 붙은 그림들 → [{r,c,file}]
  var X = async function(p){ var f = zip.file(p); return f ? new DOMParser().parseFromString(await f.async("string"), "application/xml") : null; }, T = function(d, n){ return d ? Array.prototype.slice.call(d.getElementsByTagNameNS("*", n)) : []; };
  var J = function(base, t){ if(t.charAt(0) === "/") return t.slice(1); var a = base.split("/").slice(0, -1); t.split("/").forEach(function(x){ if(x === "..") a.pop(); else if(x !== ".") a.push(x); }); return a.join("/"); };
  var rels = async function(p){ var a = p.split("/"), m = {}; T(await X(a.slice(0, -1).join("/") + "/_rels/" + a[a.length - 1] + ".rels"), "Relationship").forEach(function(r){ m[r.getAttribute("Id")] = { t: r.getAttribute("Type") || "", p: J(p, r.getAttribute("Target") || "") }; }); return m; };
  var sh = T(await X("xl/workbook.xml"), "sheet").filter(function(s){ return s.getAttribute("name") === name; })[0]; if(!sh) return [];
  var RN = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", W = await rels("xl/workbook.xml"), sp = W[sh.getAttributeNS(RN, "id") || sh.getAttribute("r:id")]; if(!sp) return [];
  var S = await rels(sp.p), dk = Object.keys(S).filter(function(k){ return /\/drawing$/.test(S[k].t); })[0]; if(!dk) return [];
  var DR = await rels(S[dk].p), out = [];
  T(await X(S[dk].p), "pic").forEach(function(pic){ var an = pic.parentNode; while(an && !/Anchor$/.test(an.localName || "")) an = an.parentNode; var fr = an && T(an, "from")[0], bl = T(pic, "blip")[0]; if(!fr || !bl) return; var e = DR[bl.getAttributeNS(RN, "embed") || bl.getAttribute("r:embed")]; if(e) out.push({ r: +T(fr, "row")[0].textContent, c: +T(fr, "col")[0].textContent, file: e.p }); });
  return out;
}
function _crXlPlan(X){ var n = { add: 0, upd: 0 }; X.ps.forEach(function(p){ if(_crFind(p.nm, p.bd)) n.upd++; else n.add++; }); n.id = X.im.filter(function(x){ return x.k === "id"; }).length; n.bk = X.im.length - n.id; return n; }
function _crXlPop(){
  var X = CR_XL, n = _crXlPlan(X), C = function(id, l, sub){ return '<label style="display:block;padding:8px 4px;font-size:15px;border-bottom:1px solid #e2e8f0;cursor:pointer"><input type="checkbox" data-noshift id="' + id + '" checked> <b>' + l + '</b><div style="font-size:12.5px;color:#475569;margin-left:22px">' + sub + '</div></label>'; };
  openPopup('<h3>📥 엑셀에서 가져올 것 <button class="close-x" onclick="closePopup()">&times;</button></h3>' + C("cxP", "명단 " + X.ps.length + "명", "새로 " + n.add + "명 · 이미 있는 " + n.upd + "명은 비어 있는 칸만 채워요 (있던 값은 그대로)") + (X.im.length ? C("cxI", "신분증 " + n.id + "장 · 통장사본 " + n.bk + "장", "「사진양식」 시트에 붙어 있는 그림. 이미 사진이 있는 사람은 건너뛰어요") : "") + (X.work ? C("cxS", "받아 둔 서명 " + X.sg.length + "명", "「" + esc(X.work.title) + "」 활동을 새로 만들어 넣어요 (" + X.work.dates.map(_crMD).join(", ") + ")") : "") + '<div class="popStickyFoot" style="justify-content:flex-end">' + _crB("d", "취소", "closePopup()") + _crB("g", "📥 가져오기", "crXlGo()") + '</div>', 520);
}
async function crXlGo(){
  var on = function(i){ var e = document.getElementById(i); return !!(e && e.checked); }, X = CR_XL, doP = on("cxP"), doI = on("cxI"), doS = on("cxS"), miss = [], nI = 0, bad = 0;
  closePopup();
  try {
    if(doP){
      showLoading("명단 저장 중…"); var u = {}, ord = _crOrd(), nw = {};
      X.ps.forEach(function(p){ var k = _crFind(p.nm, p.bd), o = k ? CR.people[k] : null; if(!o){ k = _crRef("people").push().key; o = { ord: ord++, at: Date.now(), by: _crBy() }; CR.people[k] = o; nw[k] = 1; } Object.keys(p).forEach(function(f){ if(p[f] && !o[f]){ o[f] = p[f]; if(!nw[k]) u["people/" + k + "/" + f] = p[f]; } }); });
      Object.keys(nw).forEach(function(k){ u["people/" + k] = CR.people[k]; });
      if(Object.keys(u).length) await _crRef().update(u);
    }
    var blob = async function(f){ var ext = f.split(".").pop().toLowerCase(), b = await X.zip.file(f).async("blob"); return new File([b], f.split("/").pop(), { type: ext === "png" ? "image/png" : "image/jpeg" }); };
    if(doI) for(var i = 0; i < X.im.length; i++){ var x = X.im[i], k = _crFind(x.nm, x.bd); showLoading("사진 옮기는 중 " + (i + 1) + "/" + X.im.length); if(!k){ if(miss.indexOf(x.nm) < 0) miss.push(x.nm); continue; } if((CR.people[k].has || {})[x.k]) continue; try { await _crImgSet(k, x.k, await _crShrink(await blob(x.file))); nI++; } catch(e){ bad++; } }
    if(doS && X.work){
      showLoading("서명 넣는 중…"); var ps = {}, sg = {}, n = 0; X.work.all.forEach(function(a){ var k = _crFind(a[0], a[1]); if(k && !ps[k]) ps[k] = ++n; });
      for(var s of X.sg){ var q = _crFind(s.nm, s.bd); if(!q){ if(miss.indexOf(s.nm) < 0) miss.push(s.nm); continue; } sg[q] = { img: await _crSigFile(await blob(s.file)), ds: s.ds, at: Date.now(), via: "xl" }; if(!ps[q]) ps[q] = ++n; }
      var wid = _crRef("work").push().key, w = { title: X.work.title, org: _crOrg(), dates: X.work.dates, ps: ps, tok: _crTok(), open: false, ask: { ph: 1, acct: 1 }, at: Date.now(), by: _crBy() }, v = {}; v["work/" + wid] = w; v["sig/" + wid] = sg;
      await _crRef().update(v); await fbDb.ref("/crewPub/" + w.tok).set(_crPub(w)); CR.work[wid] = w; CR_WID = wid;
    }
    hideLoading(); alert("가져왔어요." + (doI ? "\n사진 " + nI + "장" + (bad ? " (못 넣은 것 " + bad + "장)" : "") : "") + (miss.length ? "\n\n명단에서 못 찾은 사람 (이름·생년월일 확인): " + miss.join(", ") : ""));
  } catch(e){ hideLoading(); alert("가져오다가 멈췄어요: " + (e.message || e) + "\n다시 누르면 이미 들어간 건 건너뛰고 이어서 해요."); }
  window.CR_XL = null; CR = null; _crDraw();
}
async function _crSigFile(f){ var u = URL.createObjectURL(f), im = await _crLoadImg(u), s = Math.min(1, 420 / im.naturalWidth), c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); return c.toDataURL("image/png"); }

// ===== 🪪 인원관리 주민번호 =====
//   인원 자료(/evtData)는 로그인한 사람이 다 읽으므로 주민번호를 거기 두지 않고, 관리자만 읽는 /crew/people 에서 이어 보여 준다
var MR = null, MR_ING = false, MR_ERR = "";
function _mrP(){ return CR ? CR.people : MR; }
function _mrLoad(){
  if(_mrP() || MR_ING || MR_ERR || !_crCan()) return;
  MR_ING = true;
  _crRef("people").once("value").then(function(s){ MR_ING = false; MR = s.val() || {}; if(CTAB === "mem") draw(); }).catch(function(e){ MR_ING = false; MR_ERR = String(e && (e.code || e.message) || e); if(CTAB === "mem") draw(); });
}
function _mrOk(v){ var d = _crDig(v); return d.length === 13 && !/\*/.test(String(v)) && !!_crBdN(_crBdOf(d)); }
function _mrKey(m){   // 같은 사람 — 이름 + 생년월일, 안 되면 이름 + 전화, 둘 다 없으면 이름이 하나뿐일 때
  var P = _mrP(); if(!P || !m) return "";
  var bd = _crBdN(m.bd), tel = _crDig(m.tel), L = Object.keys(P).filter(function(k){ return _crNm(P[k].nm) === _crNm(m.nm); });
  var e = bd ? L.filter(function(k){ return P[k].bd === bd; }) : []; if(e.length) return e[0];
  e = tel ? L.filter(function(k){ return _crDig(P[k].tel) === tel; }) : []; if(e.length) return e[0];
  return L.length === 1 && (!bd || !P[L[0]].bd) ? L[0] : "";
}
function _mrRrn(m){ var k = _crCan() ? _mrKey(m) : ""; return k ? _mrP()[k].rrn || "" : ""; }
function _mrBd(m){ var r = _mrRrn(m); return _mrOk(r) ? _crBdT(_crBdOf(r)) : m.bd || ""; }   // 생년월일은 주민번호에서
function _mrTd(m){ var r = _mrRrn(m); return '<td class="mobile-hide" style="white-space:nowrap;color:' + (r ? "#333" : "#ccc") + '">' + esc(r ? (CR_SHOWRRN ? _crRrnF(r) : _crRrnM(r)) : "미입력" + (m.bd ? " (" + m.bd + ")" : "")) + '</td>'; }   // 생년월일 칸 대신
function _mrTh2(){ return '<th class="mobile-hide">계좌</th><th class="mobile-hide">신분증</th><th class="mobile-hide">통장</th>'; }
function _mrTd2(m, ro){   // 계좌·신분증·통장
  var k = _mrKey(m), p = k ? _mrP()[k] : {}, H = p.has || {}, a = [p.bank, p.acct].filter(Boolean).join(" ");
  return '<td class="mobile-hide" style="font-size:12px;color:' + (a ? "#333" : "#ccc") + '">' + esc(a || "미입력") + '</td>' + ["id", "bk"].map(function(t){
    return '<td class="mobile-hide" style="white-space:nowrap">' + (H[t] ? '<button class="btn btn-s" style="background:#15803d;color:#fff" onclick="crView(\'' + k + '\',\'' + t + '\')">🔍 보기</button>' : ro || !_mrP() ? "-" : '<button class="btn btn-s" style="background:#b91c1c;color:#fff" onclick="edM(\'' + esc(m.id) + '\')">＋ 넣기</button>') + '</td>';
  }).join("");
}
function _mrBar(){
  if(!_crCan()) return "";
  if(MR_ERR && !_mrP()) return '<span style="font-size:12px;color:#b91c1c;font-weight:700">주민번호를 못 불러왔어요 — DB 규칙을 게시해야 보여요</span>';
  return '<label style="font-size:13px;cursor:pointer;white-space:nowrap"><input type="checkbox" data-noshift ' + (CR_SHOWRRN ? "checked" : "") + ' onchange="CR_SHOWRRN=this.checked;draw()"> 주민번호 뒷자리 보기</label>';
}
function _mrField(px, m){   // 인원 추가·수정 창
  if(!_crCan() || !_mrP()) return "";
  var k = m ? _mrKey(m) : "", p = k ? _mrP()[k] : {}; CR_EDIMG = {}; setTimeout(function(){ _crPhLoad(k, p); }, 0);
  return '<div class="frow fr1"><div><label>주민번호 <span style="font-size:11px;color:#64748b">(넣으면 생년월일이 저절로 들어가요 · 관리자만 보여요)</span></label><input type="text" id="' + px + 'Rrn" value="' + esc(_crRrnF(m ? _mrRrn(m) : "")) + '" placeholder="000000-0000000" inputmode="numeric" maxlength="14" autocomplete="off" oninput="this.value=_crRrnF(this.value);if(_mrOk(this.value))document.getElementById(\'' + px + 'Bd\').value=_crBdT(_crBdOf(this.value))"></div></div>'
    + '<div class="frow fr2"><div><label>은행</label><input type="text" id="' + px + 'Bank" value="' + esc(p.bank || "") + '" placeholder="예: 새마을금고"></div><div><label>계좌번호</label><input type="text" id="' + px + 'Acct" value="' + esc(p.acct || "") + '" inputmode="numeric" autocomplete="off"></div></div>' + _crPhBox(p);
}
function _mrRead(px){ var e = document.getElementById(px + "Rrn"); return e ? e.value.trim() : null; }   // null = 칸이 없음
function _mrBad(v){ return v && !_mrOk(v) ? "주민번호를 다시 확인해 주세요 (13자리, 앞 6자리는 생년월일)" : ""; }
function _mrExtra(px){ return document.getElementById(px + "Bank") ? { bank: _crVal(px + "Bank"), acct: _crVal(px + "Acct"), img: Object.assign({}, CR_EDIMG) } : {}; }
async function _mrSave(L){   // [{ m:찾을 사람, nm, bd, tel, addr, rrn, x:{bank, acct, img} }] — undefined 인 칸은 안 건드림
  var P = _mrP(), u = {}, set = [], pics = [], done = {}; if(!P || !_crCan()) return 0;
  var ord = Object.keys(P).reduce(function(a, k){ return Math.max(a, P[k].ord || 0); }, 0);
  L.forEach(function(x){
    var k = _mrKey(x.m), e = x.x || {}, r = x.rrn === undefined ? undefined : _crRrnF(x.rrn), bd = _mrOk(r) ? _crBdOf(r) : _crBdN(x.bd), im = Object.keys(e.img || {}).filter(function(t){ return e.img[t] || k && (P[k].has || {})[t]; }), o = {};
    if(k){
      var p = P[k], w = { nm: x.nm, rrn: r, bd: bd || undefined, bank: e.bank, acct: e.acct };
      if(!p.tel && x.tel) w.tel = _crTelF(x.tel); if(!p.addr && x.addr) w.addr = String(x.addr);
      for(var f in w) if(w[f] !== undefined && (p[f] || "") !== w[f]) o[f] = w[f];
    } else {
      if(!r && !e.bank && !e.acct && !im.length) return;
      k = _crRef("people").push().key; o = { nm: x.nm, grp: _crOrg(), rrn: r || "", bd: bd, tel: _crTelF(x.tel), addr: String(x.addr || ""), bank: e.bank || "", acct: e.acct || "", memo: "", ord: ++ord };
    }
    im.forEach(function(t){ pics.push([k, t, e.img[t]]); done[k] = 1; });
    if(!Object.keys(o).length) return;
    o.at = Date.now(); o.by = _crBy(); for(var g in o) u["people/" + k + "/" + g] = o[g];
    set.push([k, o]); done[k] = 1;
  });
  if(set.length){ await _crRef().update(u); set.forEach(function(s){ P[s[0]] = Object.assign({}, P[s[0]], s[1]); }); }
  for(var i = 0; i < pics.length; i++) await _crImgSet(pics[i][0], pics[i][1], pics[i][2]);
  return Object.keys(done).length;
}
