// A view from the checkout. The work sheet occupies the centre of the aisle.
function shopRoom() {
  const room=document.createElement("div");
  room.setAttribute("aria-hidden","true");
  room.style.cssText="position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;background:#292633";
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 1440 880" preserveAspectRatio="none">
    <defs>
      <linearGradient id="sr-wall" x2="0" y2="1">
        <stop stop-color="#655e60"/><stop offset=".46" stop-color="#f6dfc0"/><stop offset="1" stop-color="#9d8173"/>
      </linearGradient>
      <linearGradient id="sr-floor" x2="0" y2="1">
        <stop stop-color="#d8cabc"/><stop offset="1" stop-color="#938986"/>
      </linearGradient>
      <linearGradient id="sr-shelf">
        <stop stop-color="#342b34"/><stop offset="1" stop-color="#806961"/>
      </linearGradient>
      <linearGradient id="sr-metal" x2=".24" y2="1">
        <stop stop-color="#89949e"/><stop offset=".46" stop-color="#dfdfd7"/>
        <stop offset=".51" stop-color="#909ba3"/><stop offset="1" stop-color="#4f535e"/>
      </linearGradient>
      <linearGradient id="sr-red" x2="0" y2="1">
        <stop stop-color="#ec4441"/><stop offset="1" stop-color="#a60723"/>
      </linearGradient>
      <linearGradient id="sr-shade">
        <stop stop-opacity=".24"/><stop offset=".28" stop-color="white" stop-opacity=".17"/>
        <stop offset=".55" stop-color="white" stop-opacity="0"/><stop offset="1" stop-opacity=".34"/>
      </linearGradient>
      <radialGradient id="sr-dim"><stop offset=".48" stop-opacity="0"/><stop offset="1" stop-color="#150f1e" stop-opacity=".38"/></radialGradient>
      <pattern id="sr-belt" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(22)">
        <rect width="12" height="12" fill="#34383c"/><path d="M1 0V12" stroke="#424748"/>
      </pattern>
      <g id="sr-bottle">
        <path d="M-7 -74H7V-62Q7 -58 17 -49V-5Q17 0 12 0H-12Q-17 0 -17 -5V-49Q-7 -58 -7 -62Z" fill="currentColor"/>
        <rect x="-9" y="-78" width="18" height="8" rx="2" fill="#e3cea5"/>
        <rect x="-17" y="-45" width="34" height="30" fill="#ffefc2"/>
        <circle cy="-30" r="10" fill="currentColor"/><path d="M-6 -30H6" stroke="white" stroke-width="3"/>
        <rect x="-17" y="-53" width="34" height="53" rx="6" fill="url(#sr-shade)"/>
        <path d="M-12 -48L-7 -54M-12 -13V-6" fill="none" stroke="white" stroke-opacity=".62" stroke-width="3"/>
      </g>
      <g id="sr-packet">
        <path d="M-20 0L-18 -9Q-25 -42 -18 -57L-20 -66H20L18 -57Q25 -42 18 -9L20 0Z" fill="currentColor"/>
        <path d="M-19 -61H19M-19 -5H19" stroke="#2d2225" stroke-opacity=".35" stroke-width="2"/>
        <path d="M-20 -44Q0 -62 20 -44L20 -34Q0 -43 -20 -34Z" fill="#fff3c9"/>
        <g fill="#f3bf52" stroke="#ffe0a6" stroke-width="2"><ellipse cx="-5" cy="-23" rx="10" ry="6"/><ellipse cx="6" cy="-17" rx="9" ry="6"/></g>
        <rect x="-21" y="-66" width="42" height="66" rx="5" fill="url(#sr-shade)"/>
      </g>
      <g id="sr-box">
        <rect x="-18" y="-78" width="36" height="78" fill="currentColor"/>
        <path d="M-18 -78L-11 -87H15L18 -78" fill="#fff0d5"/>
        <path d="M-15 -57H15M-11 -51H11" stroke="white" stroke-width="3"/>
        <path d="M-18 -12Q-10 -25 0 -18T18 -23V0H-18" fill="#f0ebc8"/>
        <circle cy="-33" r="9" fill="#f8d164"/><rect x="-18" y="-78" width="36" height="78" fill="url(#sr-shade)"/>
      </g>
    </defs>
    <rect width="1440" height="880" fill="url(#sr-wall)"/>
    <path d="M0 464H1440V880H0Z" fill="url(#sr-floor)"/>`;
  for(let i=-8;i<=8;i++){
    svg+=`<path d="M720 420L${720+i*175} 880M720 400L${720+i*198} 0" stroke="#52494b" stroke-width="3" opacity=".42"/>`;
  }
  for(const y of [41,123,181,226,257,280,300,485,511,551,608,703,861])
    svg+=`<path d="M0 ${y}H1440" stroke="#403b44" stroke-width="3" opacity=".48"/>`;

  const palette=["#b3392b","#ee9630","#217967","#25739e","#982d50","#b8b041","#684196"];
  for(const right of [false,true]){
    svg+=right?'<g transform="translate(1440) scale(-1 1)">':'<g>';
    for(let i=0;i<5;i++){
      const s=.68**i;
      svg+=`<g transform="translate(${720-475*s} ${354-330*s}) scale(${s})">
        <path d="M0 0H107L220 84H153Z" fill="#fce4b5" opacity=".27" stroke="#fff4dd" stroke-width="27"/>
        <path d="M0 0H107L220 84H153Z" fill="#fffbe4" stroke="#bdbab1" stroke-width="5"/>
        <path d="M-24 64H60L70 71H-14Z" fill="#494349"/></g>`;
    }
    // Project every shelf and package toward the same vanishing point.
    svg+='<path d="M0 120L618 333V478L0 813Z" fill="url(#sr-shelf)"/>';
    const height=(x,y)=>400+(y-400)*(1-x/720);
    for(let row=0;row<5;row++){
      const base=273+row*128;
      let j=0;
      for(let x=14;x<555;){
        const scale=1-x/720;
        const type=["box","packet","bottle","box","packet"][(row+(right?1:0))%5];
        const tone=palette[(Math.floor(j/3)+row*2+(right?3:0))%palette.length];
        svg+=`<use href="#sr-${type}" transform="translate(${x} ${height(x,base)}) scale(${scale})" color="${tone}"/>`;
        x+=(type==="packet"?46:39)*scale;
        j++;
      }
      const end=height(570,base);
      svg+=`<path d="M0 ${base}L570 ${end}v5L0 ${base+23}Z" fill="#ded7c9"/>
        <path d="M0 ${base+21}L570 ${end+5}" stroke="#735d51" stroke-width="4"/>`;
      for(let x=36;x<500;x+=118*(1-x/720)){
        svg+=`<g transform="translate(${x} ${height(x,base)}) matrix(1 ${(400-base)/720} 0 1 0 0) scale(${1-x/720})">
          <rect width="53" height="23" fill="${row%2?"#ffdb3a":"#fffaf0"}"/><path d="M4 5H23M4 10H19M4 15H21" stroke="#4b4143" stroke-width="2"/>
          <path d="M29 4H46V17H29Z" fill="#302b2f"/></g>`;
      }
    }
    svg+='<path d="M0 102L570 338V352L0 156Z" fill="url(#sr-red)"/><path d="M0 151L570 350" stroke="#e7b5a6" stroke-width="4"/></g>';
  }
  svg+=`<g font-family="Arial,sans-serif" text-anchor="middle" font-weight="900">
    <path d="M543 0V40M897 0V40M88 0V118M1351 0V114" stroke="#29262c" stroke-width="5"/>
    <rect x="483" y="33" width="474" height="110" rx="8" fill="#591d27"/>
    <rect x="483" y="25" width="474" height="108" rx="8" fill="url(#sr-red)" stroke="#ff8180" stroke-width="3"/>
    <text x="720" y="106" fill="white" font-size="80" letter-spacing="6">SELVER</text>
    <g fill="#b42130" stroke="#f0e2d4" stroke-width="6">
      <rect x="33" y="83" width="112" height="118" rx="9"/><rect x="1295" y="83" width="112" height="118" rx="9"/>
    </g>
    <g fill="#fff6e8" font-size="23">
      <text x="89" y="116">KASSA</text><text x="1351" y="116">KASSA</text>
      <text x="89" y="182" font-size="72">1</text><text x="1351" y="182" font-size="72">2</text>
    </g>
    </g>
    <!-- Checkout attendant in a red apron -->
    <g transform="translate(172 452)">
      <ellipse cx="-7" cy="-44" rx="85" ry="87" fill="#41282a"/>
      <circle cx="-71" cy="-94" r="42" fill="#432a29"/>
      <path d="M-120 268L-136 161Q-137 82 -37 70H40Q129 74 138 161L133 273Z" fill="#f7ead8"/>
      <path d="M-59 80L-36 71L-25 117H38L49 71L74 79L80 140L100 281H-95L-72 141Z" fill="url(#sr-red)"/>
      <path d="M-25 15L-29 77Q2 120 33 76L27 17Z" fill="#c47f5d"/>
      <ellipse cx="-60" cy="-9" rx="16" ry="22" fill="#db916b"/>
      <path d="M-56 -51Q-49 -101 5 -96Q76 -104 70 -29L65 14Q57 57 16 62Q-28 60 -49 22Z" fill="#f3b487"/>
      <path d="M-67 -68Q-26 -142 47 -106Q86 -85 74 -37Q51 -48 27 -79Q8 -40 -56 -28L-58 -9Z" fill="#45282a"/>
      <path d="M-26 -28Q-11 -35 2 -28M36 -28Q51 -35 61 -26" stroke="#653633" stroke-width="6" fill="none" stroke-linecap="round"/>
      <g fill="#372b2d"><ellipse cx="-9" cy="-12" rx="5" ry="8"/><ellipse cx="48" cy="-12" rx="5" ry="8"/></g>
      <path d="M24 -15L31 8L18 10" fill="#db8965"/>
      <path d="M-1 23Q21 39 40 20" fill="none" stroke="#9e433b" stroke-width="5" stroke-linecap="round"/>
      <rect x="-63" y="142" width="68" height="29" rx="4" fill="#ffeac8"/>
      <text x="-57" y="162" font-family="Arial" font-size="16" font-weight="bold" fill="#a71a2b">SELVER</text>
      <path d="M-133 168L-80 176L-68 223L-6 249L-16 282L-121 251Z" fill="#ecaa7b"/>
    </g>
    <!-- Brushed steel scanner, customer display and conveyor -->
    <path d="M0 678H1440V880H0Z" fill="url(#sr-metal)"/>
    <path d="M0 706H1440V844H0Z" fill="url(#sr-belt)" stroke="#20252a" stroke-width="8"/>
    <path d="M31 696H297L370 859H-51Z" fill="url(#sr-metal)" stroke="#28343e" stroke-width="6"/>
    <path d="M63 719H265L301 833H11Z" fill="#172533" stroke="#62666b" stroke-width="8"/>
    <path d="M45 742L288 809M31 802L271 734M45 778H283" stroke="#f74943" stroke-width="4"/>
    <path d="M1278 557V704" stroke="#202931" stroke-width="34"/>
    <rect x="1151" y="481" width="259" height="123" rx="15" fill="#192128" stroke="#5b6672" stroke-width="9"/>
    <rect x="1170" y="501" width="219" height="81" rx="5" fill="#152e30"/>
    <text x="1279" y="552" text-anchor="middle" font-family="monospace" font-size="27" fill="#8fe8ad">TERE TULEMAST</text>
    <g transform="translate(1160 758)">
      <use href="#sr-box" transform="translate(51 2) scale(1.7)" color="#247eb2"/>
      <use href="#sr-bottle" transform="translate(111 1) scale(2)" color="#358262"/>
      <use href="#sr-packet" transform="translate(147 22) rotate(13) scale(1.4)" color="#c64627"/>
      <path d="M-14 -36L51 53L197 -47" stroke="#242225" stroke-width="16" fill="none"/>
      <path d="M-40 -48H216L193 86H-15Z" fill="url(#sr-red)"/>
      <path d="M-47 -44H222" stroke="#ff6955" stroke-width="15"/>
      <path d="M-12 -20L-2 64M9 -20L16 64M166 -20L159 64M188 -20L177 64" stroke="#732433" stroke-width="11"/>
      <text x="83" y="33" fill="#fff3df" font-size="26" text-anchor="middle" font-family="Arial" font-weight="900">SELVER</text>
    </g>
    <rect width="1440" height="880" fill="url(#sr-dim)"/>
    </svg>`;
  room.innerHTML=svg;
  return room;
}
