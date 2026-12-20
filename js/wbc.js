
function screenWbc(){
 const l=labs.wbc;
 return labHead('전신계측기','검출기 거리와 계수시간이 순계수, 검출한계, 방사능 환산에 미치는 영향을 봅니다.')+labBody(`<div class="g6">
 ${ln('gross','총계수 (회)',0,1e12,'관심 에너지 구간의 총계수입니다.',1)+ln('bg','배경계수 (회)',0,1e12,'같은 구간에서 따로 측정한 배경입니다.',1)+ln('t','측정 시간 (s)',.01,1e7)+ln('tb','배경 시간 (s)',.01,1e7)+ln('eff','기준 피크효율 (%)',.000001,100,'기준거리에서 기하효율까지 포함한 전흡수 피크효율입니다.')+ln('branch','방출 확률 (%)',.00001,100)}
 ${ln('dist','선원 거리 (cm)',.1,200)+ln('ref','기준 거리 (cm)',.1,200)+ln('radius','결정 반경 (cm)',.1,200)+ln('mu','감쇠계수 (cm⁻¹)',0,10)+ln('depth','추가 차폐 (cm)',0,100)+ln('dead','불감시간 (µs)',0,1e5)}
 </div><div class="row space"><span class="small">가까이</span><div class="spread">${range('lab.dist',l.dist,.1,200,.1,'검출기 거리')}</div><span class="small">멀리</span></div>
 <details class="space"><summary>전자회로와 펄스 설정</summary><div class="g5 gap">${ln('en','피크 에너지 (keV)',.1,10000)+ln('res','FWHM (%)',.01,100)+ln('gain','이득 (mV/keV)',.01,20)+ln('adc','ADC 범위 (V)',.1,20)+lp('bits','ADC 비트',[8,10,12,14,16])}</div></details>`)
}
function wbcLive(){
 const l=labs.wbc,d=OIR.wbc(l),{en,gain,res,bits,adc}=l;
 if(!(d.eps>0&&d.eps<=1&&Number.isFinite(d.A)&&Number.isFinite(d.MDA)))return msg('효율이 유효 범위를 벗어납니다. 기준 효율과 거리·차폐를 확인하세요.',true);
 const V=en*gain/1000,channel=Math.min(2**bits-1,Math.floor(V/adc*2**bits)),F=en*res/100;
 const u=32+155*l.dist/200;
 const waves=[{name:'증폭 전압 V',pts:seq(0,10,180).map(t=>[t,V*t*Math.exp(1-t)])},{name:'ADC 상한',pts:[[0,adc],[10,adc]],dash:true,c:colors[2]}];
 const spec=[{name:'상대 높이',pts:seq(Math.max(0,en-2*F),en+2*F,120).map(x=>[x,Math.exp(-4*Math.LN2*((x-en)/F)**2)])}];
 const ok=d.net>d.Lc&&l.gross>0&&l.bg>0;
 return `<div class="g3 keep">${stat('순계수 ± 1σ',f(d.net)+' ± '+f(d.S,3),'회')+stat('추정 방사능',ok?f(d.A):'판정 보류',ok?'Bq':'',true)+stat('MDA 근사값',f(d.MDA),'Bq')}</div>
 <div class="duo"><section class="card">${title('scope','선원과 검출기',tag(f(l.dist)+' cm'))}
 <svg viewBox="0 0 410 176" class="schem" aria-label="점선원에서 원판 검출기를 보는 각도"><defs><linearGradient id="beam"><stop stop-color="#df9749" stop-opacity=".45"/><stop offset="1" stop-color="#df9749" stop-opacity=".09"/></linearGradient></defs>
 <path d="M${220-u} 80L220 41V119Z" fill="url(#beam)" stroke="#d69546"/><circle cx="${220-u}" cy="80" r="8" fill="#e9a152"/><circle cx="${220-u}" cy="80" r="14" fill="none" stroke="#e9a152"/>
 <path d="M${220-u} 80H219" stroke="#cc852d" stroke-width="3" class="moving"/>
 <path d="M${220-u} 122v13m0-6H220m0-7v13" stroke="var(--mut)"/>
 <g font-size="12" text-anchor="middle" fill="var(--ink)"><text x="${220-u}" y="51">점선원</text><text x="${220-u/2}" y="150">${f(l.dist)} cm</text>
 <rect x="220" y="37" width="49" height="86" rx="5" fill="#a1ddd5" stroke="#208b81"/><text x="244" y="84" fill="#14494f">결정</text>
 <path d="M269 48L294 57H325V103H294L269 112Z" stroke="#6381b9" fill="#c1d4f6"/><text x="296" y="85" fill="#193957">PMT</text><path d="M325 80h25l4-22 5 42 5-20H396" fill="none" stroke="#347bba" stroke-width="2"/><text x="364" y="44">전기 펄스</text></g></svg>
 <p class="small">일러스트는 거리 변화 방향을 보여줍니다. 계산은 축상 점선원과 원판의 입체각을 사용합니다.</p>
 <div class="math space">Ω/4π = ½ [1 − d / √(d²+r²)] = ${pct(d.omega)}<br>ε = ε₀ × Ω(d)/Ω(d₀) × exp(−μx) = ${pct(d.eps)}<br>A = 순계수 / (시간 × ε × 방출확률)</div></section>
 <section class="card">${title('calc','계수 통계',tag('단측 5% 근사','gray'))}${table(['물리량','계산값'],[['배경 환산',f(d.b)+' 회'],['결정준위 Lc',f(d.Lc)+' 회'],['검출한계 Ld',f(d.Ld)+' 회'],['순방사능 ± 1σ',f(d.A)+' ± '+f(d.u)+' Bq'],['불감시간 통과율',pct(d.throughput)]])}
 <div class="space">${msg(ok?'순계수가 Lc를 넘었습니다. 방사능을 전달하기 전 핵종과 효율·방출확률을 확인하세요.':'낮은 계수 또는 Lc 이하입니다. 검출한계와 음의 순계수를 구분하고 0 Bq로 대체하지 마세요.',!ok)}</div>
 <div class="row space">${ok?act('sendWBC','전신 측정값 적용','pri tiny'):''}${act('sendMDA','MDA로 감시 설계','tiny')}</div></section></div>
 <div class="g2"><section class="card">${title('pulse','증폭 → 디지털 변환',tag('채널 '+channel))}${legend(waves)}${plot(waves,{xunit:' µs',h:160})}<p class="small">모형 펄스 V(t) = Vₚ t exp(1−t), 피크 시정수 1 µs. ${f(V)} V를 ${bits}비트 ADC로 변환합니다. ${V>=adc?'입력 상한을 넘어 포화됩니다.':'한 채널 폭은 '+f(adc*1000/2**bits)+' mV입니다.'}</p></section>
 <section class="card">${title('chart','에너지 피크',tag('FWHM '+f(F)+' keV'))}${plot(spec,{xunit:' keV',h:178,min:Math.max(0,en-2*F)})}<p class="small">정규화한 가우스 피크의 가로축은 에너지입니다. 분해능이 나쁠수록 피크가 넓어집니다. 펄스·피크는 계수 환산과 독립적인 교육용 그래프입니다.</p></section></div>
 ${details('검출한계 유도와 적용 범위',`<div class="math">b = B × t/tᵦ　·　N = G − b<br>σ(N) = √[G+B(t/tᵦ)²]<br>Lc = k √[b(1+t/tᵦ)]　·　Ld = k² + 2Lc<br>MDA = Ld/(ε Pγ t)　·　k = 1.64485</div>
 <p class="desc space">독립 포아송 계수를 정규분포로 근사하고 양쪽 오류확률을 각각 5%로 두었습니다. 배경이 작거나 0인 경우 정확 포아송 검정 등 별도 검토가 필요합니다. 효율·방출확률의 불확도는 포함하지 않습니다. 비마비형 통과율은 입력률을 G/t로 가정한 별도 예시이며 관측 계수를 재보정하지 않습니다. 실제 WBC는 분포선원 팬텀 교정과 핵종별 분석이 필요합니다. 기본 에너지 등은 임의 예시이며 선량 화면의 핵종과 자동 연동되지 않습니다.</p><div class="row space">${link('b',30)}${link('r',6)}${link('p',95)}</div>`)}
 `
}

