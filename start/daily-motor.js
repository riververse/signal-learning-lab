/* 每日学习 · 第 1 周首课。左图剖开一段电机外壳，右图把微小的转角展开到读得清的刻度。 */
(() => {
  'use strict';
  let serial = 0;

  // 四种输入下都使用 0 到 16 度的同一刻度，避免换转速后量程变化掩盖差别。
  const point = (deg, r) => {
    const a = (deg - 8) * 9 * Math.PI / 180;
    return [380 + Math.sin(a) * r, 144 - Math.cos(a) * r]
      .map(n => n.toFixed(2)).join(' ');
  };
  const arc = (end, r) => 'M' + point(0, r) + ' A' + r + ' ' + r + ' 0 0 1 ' + point(end, r);
  const repeat = (k, fn) => Array.from({length:k}, (_, i) => fn(i)).join('');

  /**
   * 匀速、其他误差为零时，允许的总滞后角为 1°。整数微秒上限须向下取整。
   * 直接比较整数微秒，不能依据四舍五入后的仪表值作决定。返回两组控件共用的图注。
   */
  function measure(panel) {
    const rpm = Number(panel.dataset.rpm), us = Number(panel.dataset.age);
    const rate = rpm / 60 * 360, angle = rate * us / 1e6;
    const budget = Math.floor(1e6 / rate), margin = budget - us;
    const degrees = Number(angle.toFixed(2)) + '°';
    const svg = panel.querySelector('svg');
    const dial = panel.querySelector('.motor-hand');
    const colour = margin >= 0 ? '#91edd2' : '#ffb487';
    svg.setAttribute('aria-label', '匀速 ' + rpm + ' 转/分，数据年龄 ' + us + ' 微秒，轴又转了 ' + degrees + '。码盘旋转慢放，右图刻度放大。');
    dial.style.transform = 'rotate(' + ((angle - 8) * 9) + 'deg)';
    panel.querySelector('.motor-sweep').style.strokeDashoffset = String(16 - angle);
    panel.querySelector('.motor-sweep').setAttribute('stroke', colour);
    panel.querySelector('.motor-degrees').textContent = degrees;
    panel.querySelector('.motor-degrees').setAttribute('fill', colour);
    panel.querySelector('.motor-time').textContent = us + ' 微秒 · 放大示意';
    panel.querySelector('.motor-revs').textContent = rpm + ' 转/分';
    panel.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.speed === rpm)));
    const result = margin >= 0 ? '还可等 ' + margin : '至少要缩短 ' + (-margin);
    return '按 1° 限值，整条链路最多用 ' + budget + ' 微秒。已滞后 ' + degrees + '，' + result + ' 微秒。';
  }

  /**
   * 每日主线首次显示及切换延迟时调用，delayUs 为 200 或 2000 微秒。
   * 仅在进入本课时建图，换延迟保留选定转速和当前指针位置。换日时随 host 清空。
   */
  window.renderMotor = function renderMotor(host, delayUs) {
    const us = Number(delayUs) === 2000 ? 2000 : 200;
    const panel = host.querySelector('.day-motor');
    if (panel) {
      panel.dataset.age = String(us);
      return measure(panel);
    }
    // 同页可有多个实例，渐变和动画名称互相隔离。
    const id = 'riverMotor' + (++serial);
    const ink = (k) => 'url(#' + id + k + ')';
    const gradient = (name, stops, direction='x2="0" y2="1"') =>
      `<linearGradient id="${id+name}" ${direction}>${stops.map(([p,c]) =>
        `<stop offset="${p}%" stop-color="#${c}"/>`).join('')}</linearGradient>`;

    const ticks = repeat(33, i => {
      const major = i % 4 === 0;
      return `<path d="M${point(i/2,74)} L${point(i/2,major ? 83 : 78)}"
        stroke="${major ? '#c1ede3' : '#69979e'}" stroke-width="${major ? 2 : 1}"/>`;
    });
    // 散热筋贴到圆柱表面，边缘缩窄。中间留出剖面，用于展示绕组和贯穿其间的轴。
    const ribs = [-53,-47,-39,-30,-20,26,35,43,50].map(y => {
      const x = Math.round(19 + 26 * Math.sqrt(1-y*y/3600));
      return `<path d="M${x} ${y} h88" stroke="#143a49" stroke-width="4" stroke-linecap="round"/>
        <path d="M${x} ${y-2} h88" stroke="${y<0 ? '#91cacc' : '#508090'}" stroke-width="1.5"/>`;
    }).join('');
    const copper = repeat(13, i => `<rect x="${49+i*5.8}" y="-17" width="5" height="39" rx="2" fill="${ink('wire')}"/>`);
    const disc = repeat(36, i => `<path d="M0 -34 v-9" stroke-width="4" stroke="#163541" transform="rotate(${i*10})"/>`);
    const screws = repeat(6, i => {
      const a = Math.PI * i / 3;
      return `<g transform="translate(${140+25*Math.sin(a)} ${52*Math.cos(a)})">
        <ellipse rx="3.5" ry="6" fill="#183743"/><ellipse cy="-1" rx="2.4" ry="4.5" fill="${ink('shaft')}"/></g>`;
    });

    host.innerHTML = `<div class="day-motor" data-age="${us}" data-rpm="600">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 235" width="100%"
      style="display:block;height:auto" role="img"
      font-family="system-ui,'Microsoft YaHei',sans-serif" fill="#ecf9f4">
      <defs>
        ${gradient('frame',[[0,'9fcbcb'],[9,'5b959c'],[33,'306777'],[72,'1e4c60'],[94,'163a50'],[100,'306071']])}
        ${gradient('rim',[[0,'e1efdc'],[11,'81adb4'],[35,'467786'],[77,'255263'],[93,'193743'],[100,'608b90']])}
        ${gradient('face',[[0,'a4c8c6'],[33,'497c89'],[67,'2a5465'],[100,'153645']],'x2="1" y2="1"')}
        ${gradient('shaft',[[0,'5c818c'],[15,'b8d8d5'],[31,'f8f9df'],[44,'adc8c2'],[58,'5d9197'],[80,'3b5863'],[100,'99b7b6']])}
        ${gradient('wire',[[0,'a15534'],[13,'ffbf79'],[22,'e5934b'],[48,'9f482e'],[65,'ad572e'],[83,'f8a65c'],[100,'643329']])}
        <style>
          @media (prefers-reduced-motion:no-preference){
            @keyframes ${id}Spin{to{transform:rotate(360deg)}}
            .${id}disc{animation:${id}Spin 4s linear 1}
            .day-motor .motor-hand{transition:transform .52s cubic-bezier(.22,.62,.18,1)}
            .day-motor .motor-sweep{transition:stroke-dashoffset .52s cubic-bezier(.22,.62,.18,1),stroke .24s}
          }
        </style>
      </defs>
      <g aria-hidden="true">
        <path d="M7 84 L280 137 M380 74 V156" stroke="#618894" opacity=".55" stroke-dasharray="5 4"/>
        <g transform="translate(13 83) rotate(11)">
          <path d="M23 42 h84 l10 23 h11 v8 h-99 v-8 h9z" fill="#23485a" stroke="#618590"/>
          <path d="M30 65h97" stroke="#7daad0" stroke-width="2"/>
          <ellipse cx="20" rx="25" ry="56" fill="${ink('rim')}"/>
          <path d="M20 -56 h104 v112 H20 C-12 56 -12 -56 20 -56" fill="${ink('frame')}"/>
          <path d="M19 -56 C50 -56 50 56 19 56" fill="none" stroke="#112f3c" stroke-width="3"/>
          <path d="M23 -56 C51 -56 51 56 23 56" fill="none" stroke="#85b1b3" stroke-width="1.3"/>
          ${ribs}
          <path d="M43 -17 H126 v39 H42 Z" fill="#372522"/>
          ${copper}
          <rect x="44" y="-6" width="80" height="13" fill="${ink('shaft')}"/>
          <path d="M116 -57h14 V57h-14 C148 57 148 -57 116 -57" fill="${ink('rim')}" stroke="#5b8388"/>
          <path d="M129 -60 h11 V60h-11 C165 60 165 -60 129 -60" fill="${ink('rim')}"/>
          <ellipse cx="140" rx="29" ry="60" fill="${ink('face')}" stroke="#9fc2be" stroke-width="1.3"/>
          <ellipse cx="140" rx="21" ry="43" fill="#1e4353" stroke="#87a7a5"/>
          ${screws}
          <ellipse cx="142" rx="17" ry="34" fill="${ink('rim')}" stroke="#305360"/>
          <ellipse cx="148" rx="16" ry="31" fill="${ink('face')}" stroke="#bbd8ce"/>
          <ellipse cx="149" rx="11" ry="23" fill="#14323e" stroke="#143445" stroke-width="3"/>
          <path d="M150 -11 h94 v22h-94 C143 11 143 -11 150 -11" fill="${ink('shaft')}"/>
          <ellipse cx="159" rx="6" ry="11" fill="none" stroke="#4f727c"/>
          <ellipse cx="166" rx="6" ry="11" fill="none" stroke="#4f727c"/>
          <ellipse cx="198" rx="21" ry="48" fill="#31676f" stroke="#97e6cf"/>
          <g transform="translate(203 0) scale(.45 1)">
            <circle r="48" fill="#99dfc8" stroke="#d4f9dc"/>
            <g class="${id}disc">
              ${disc}
              <circle r="30" stroke="#123e4c" stroke-width="3" fill="#2f7278"/>
              <path d="M0 -18 V-46" stroke="#ff9748" stroke-width="6"/>
              <circle cx="21" r="3" fill="#153945"/>
              <circle cx="-21" r="3" fill="#153945"/>
            </g>
          </g>
          <path d="M203 -11 h41 v22h-41 C196 11 196 -11 203 -11" fill="${ink('shaft')}"/>
          <ellipse cx="244" rx="5.7" ry="11" fill="${ink('face')}" stroke="#cadbd5"/>
          <path d="M185 -66 h32v26h-9v-15h-14v15h-9z" fill="#789e9e" stroke="#a6d4bd"/>
          <path d="M194 -57h18v20h-11v-15h-7" fill="#1c5661"/>
          <rect x="202" y="-54" width="17" height="20" rx="2" fill="#183b48" stroke="#a6dbce"/>
          <circle cx="210" cy="-42" r="3.8" fill="#ffbc6e"/>
          <path d="M217 -52 l19 -13 h13" fill="none" stroke="#70c1b2" stroke-width="2"/>
        </g>
        <g fill="none" stroke="#8dbcb9" stroke-width="1.3">
          <path d="M225 37 V52l-4 8"/>
          <path d="M221 173l21 -21v-24"/>
        </g>
        <circle cx="242" cy="128" r="3" fill="#94edd8" stroke="#345d62"/>
        <g font-size="18" font-weight="600">
          <text x="225" y="28" text-anchor="middle" fill="#a2eed7">编码器</text>
          <text x="200" y="191">转轴</text>
          <text x="15" y="219"><tspan class="motor-revs"/><tspan fill="#a1c6ca" font-size="16"> · 旋转慢放</tspan></text>
        </g>
        <g text-anchor="middle">
          <text x="380" y="25" font-size="18" fill="#d2ebe7">采样至使用</text>
          <path d="${arc(16,67)}" stroke="#345d66" stroke-width="7" fill="none"/>
          ${ticks}
          <g font-size="16" fill="#c1e1dc">
            <text x="295" y="145">0°</text><text x="380" y="53">8°</text><text x="463" y="145">16°</text>
          </g>
          <text x="292" y="92" fill="#ffcf8e" font-size="17">1°</text>
          <path d="M380 144 L${point(0,70)}" stroke="#adecdc" stroke-width="2"/>
          <path class="motor-sweep" d="${arc(16,67)}" stroke-width="7" pathLength="16"
                stroke-dasharray="16 16" fill="none"/>
          <path d="M${point(1,60)} L${point(1,87)}" stroke="#ffcf8e" stroke-width="2"/>
          <g transform="translate(380 144)">
            <g class="motor-hand">
              <path d="M-3 2 L0 -73 L3 2Z" fill="#ffbf76"/>
              <circle cy="-67" r="3.5" fill="#fff4cf"/>
            </g>
            <circle r="7" fill="#153b48" stroke="#ffe0ab" stroke-width="2"/>
            <circle r="3" fill="#ffac66"/>
          </g>
          <text x="380" y="190" class="motor-degrees" font-size="35" font-weight="650"/>
          <text x="380" y="218" class="motor-time" font-size="16" fill="#b2d5d6"/>
        </g>
      </g>
    </svg>
    <div class="motor-speed" role="group" aria-label="轴转速，单位为转每分">
      <button type="button" data-speed="600">600</button>
      <button type="button" data-speed="1200">1200</button>
    </div></div>`;
    const created = host.firstElementChild;
    created.querySelectorAll('[data-speed]').forEach(b => {
      b.onclick = () => {
        created.dataset.rpm = b.dataset.speed;
        const caption = host.closest('#day-visual')?.querySelector('#day-caption');
        const note = measure(created);
        if (caption) caption.textContent = note;
      };
    });
    return measure(created);
  };
})();
