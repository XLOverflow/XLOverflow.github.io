// Each experiment is a deterministic function of its input and step. No network or tracking.
const range = (n) => Array.from({ length: n }, (_, i) => i)
const pages = [[50], [25], [75], [4, 12, 19], [25, 33, 42], [50, 57, 68], [75, 81, 93]]
export function lookup(key, initial = []) {
  const cache = initial.slice()
  return [0, key < 50 ? 1 : 2, key < 25 ? 3 : key < 50 ? 4 : key < 75 ? 5 : 6].map((page) => {
    const hit = cache.includes(page)
    if (hit) cache.splice(cache.indexOf(page), 1)
    const out = cache.length === 4 ? cache.pop() : null
    cache.unshift(page)
    return { page, hit, out, cache: cache.slice() }
  })
}
export function sectors(stride, offset) {
  const words = range(32).map((i) => i * stride + offset)
  return { words, count: Math.floor(words[31] / 8) + 1 }
}
export function merges(input) {
  // Count overlapping pairs, then replace non-overlapping occurrences from left to right.
  let words = input.split(' ').map((w) => [...w])
  const frames = []
  for (;;) {
    const counts = new Map()
    for (const word of words)
      for (let i = 1; i < word.length; i++) {
        const pair = word[i - 1] + ' ' + word[i]
        counts.set(pair, (counts.get(pair) || 0) + 1)
      }
    const pairs = [...counts].sort((a, b) => b[1] - a[1])
    const best = pairs[0]?.[0]
    frames.push({ words, pairs, best })
    if (!best) break
    words = words.map((word) => {
      const next = []
      for (let i = 0; i < word.length; i++) {
        if (word[i] + ' ' + word[i + 1] === best) next.push(word[i] + word[++i])
        else next.push(word[i])
      }
      return next
    })
  }
  return frames
}
export function ring(step, base) {
  let rows = range(4).map((i) => range(4).map((j) => base[i] + j))
  let moved = []
  for (let s = 0; s < step; s++) {
    const prev = rows
    rows = prev.map((row) => row.slice())
    moved = range(4).map((i) => {
      const j = (i - s + 8) % 4,
        dest = (i + 1) % 4,
        value = prev[i][j]
      rows[dest][j] = s < 3 ? prev[dest][j] + value : value
      return { dest, j, value }
    })
  }
  return { rows, moved }
}
export function routeTokens(hot, capacity, reroute) {
  const bins = [[], [], [], []],
    dropped = []
  for (let i = 0; i < 16; i++) {
    const first = i < hot ? 0 : 1 + ((i - hot) % 3)
    // Top-1 plus an optional, deterministic second choice. No recursive rerouting.
    const second = (first + 1 + (i % 3)) % 4
    const dest =
      bins[first].length < capacity ? first : reroute && bins[second].length < capacity ? second : -1
    if (dest < 0) dropped.push(i)
    else bins[dest].push({ i, redirected: dest !== first })
  }
  return { bins, dropped }
}
export function joinPlan(build, probe, memory) {
  // B-2 frames for a build partition, B-1 output buffers in the partitioning pass.
  const count = Math.ceil(build / (memory - 2)),
    fits = count === 1,
    possible = count <= memory - 1
  const total = build + probe
  return { count, fits, possible, io: !possible ? null : fits ? total : 3 * total }
}
const css = `
:host{display:block;container-type:inline-size;line-height:1.55;text-align:left;letter-spacing:normal;font:14px/1.6 system-ui,sans-serif;color:var(--ink);--green:#18755b;--mint:#def4eb;--amber:#a05a19;--sand:#ffefd9;--mono:ui-monospace,monospace}
:host-context(.dark){--green:#86dbb9;--mint:#163b32;--amber:#fac483;--sand:#432f1e}
*{box-sizing:border-box}button,input{font:inherit;accent-color:var(--accent)}button{color:var(--soft);background:none;border:1px solid transparent;padding:6px 10px;cursor:pointer;line-height:1.5;border-radius:5px}
button:hover{color:var(--accent);border-color:var(--accent)}button:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}button:disabled{opacity:.38;cursor:default}button[aria-pressed=true]{color:var(--accent);background:var(--tint);font-weight:600}
.bar,.tools,.row,.stats,.chips{display:flex;align-items:center;flex-wrap:wrap;gap:7px}.bar,.tools{padding:11px 16px;border-bottom:1px solid var(--line)}.chips{gap:3px}.bar label{display:flex;gap:8px;align-items:center}.bar input{width:98px}.bar .reset{margin-left:auto;color:var(--quiet);font-size:13px}.bar .mini{margin-right:6px}
.viz{padding:18px 18px 12px}.viz svg{width:100%;display:block;overflow:visible}.viz text{text-anchor:middle;dominant-baseline:central;fill:var(--ink);font:15px var(--mono)}.viz text.s{font-size:12px;fill:var(--quiet)}.viz text.b{fill:var(--accent)}.viz text.g{fill:var(--green)}.viz text.hot{fill:var(--panel)}.viz rect{fill:var(--paper);stroke:var(--line);stroke-width:1.25}.viz rect.b{fill:var(--tint);stroke:var(--accent)}.viz rect.g{fill:var(--mint);stroke:var(--green)}.viz rect.hot{fill:var(--accent);stroke:none}.viz rect.off{stroke-dasharray:4 3}.wire{stroke:var(--line);stroke-width:2;fill:none}.wire.live{stroke:var(--accent);stroke-width:2.5}.wire.flow{stroke:var(--accent);stroke-dasharray:5 4;animation:flow 1.5s linear infinite}
@keyframes flow{to{stroke-dashoffset:-36}}.hint,.mini,small{color:var(--quiet);font:12px/1.6 var(--mono)}.hint{text-align:center;margin-top:9px;overflow-wrap:anywhere}.stats{background:var(--paper);border-block:1px solid var(--line);padding:13px 0;gap:0;align-items:stretch}.stats div{padding:0 17px;flex:1;border-right:1px solid var(--line)}.stats div:last-child{border:none;color:var(--accent)}.stats b{display:block;font:600 17px/1.55 var(--mono)}
.tools{justify-content:space-between}.tools .next{color:var(--panel);background:var(--accent)}.tools input{min-width:60px;max-width:180px;flex:1}.info{padding:16px 18px 12px;color:var(--soft)}.info b{display:block;margin-bottom:5px;color:var(--ink);font-size:15px}.assume{padding:0 18px 16px;color:var(--quiet);font-size:12px}.assume summary{cursor:pointer}.assume div{padding-top:7px}
.matrix{display:grid;grid-template-columns:repeat(4,1fr);gap:5px 10px;min-height:145px;align-content:center}.sector{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;padding:3px;border:1px solid var(--line);border-radius:4px}.sector i{height:12px;background:var(--line);border-radius:1px}.sector .used{background:var(--accent)}.offset{justify-content:space-between}.offset input{max-width:44%}
.token,.blank{display:inline-flex;justify-content:center;align-items:center;min-width:29px;height:29px;border-radius:4px;background:var(--paper);border:1px solid var(--line);font:13px var(--mono);padding:0 6px}.token.b{background:var(--tint);border-color:var(--accent);color:var(--accent)}.token.g{background:var(--mint);border-color:var(--green);color:var(--green)}.token.warn{color:var(--amber);background:var(--sand);border-color:var(--amber)}.blank{border-style:dashed;color:var(--quiet)}
.word{display:flex;gap:3px;margin:3px 9px 3px 0}.tokens{display:flex;flex-wrap:wrap;align-items:center;gap:4px}.pair{display:flex;align-items:center;gap:12px;margin:8px 0}.pair code{width:94px;text-align:right;overflow-wrap:anywhere}.pair i{height:9px;background:var(--line);border-radius:2px}.pair:first-child i{background:var(--accent)}.pairs{border-top:1px solid var(--line);margin-top:14px;padding-top:6px;min-height:116px}.row+.row{margin-top:9px}.expert{min-width:45px}.lane{display:flex;flex-wrap:wrap;gap:4px}.ring{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:28px 34px}.device{position:relative;border:1px solid var(--line);border-radius:7px;padding:10px 12px;min-width:0}.device:after{position:absolute;font:18px/1 var(--mono);color:var(--accent)}
.device:first-child:after{content:'→';top:40%;right:-24px}.device:nth-child(2):after{content:'↓';bottom:-22px;left:49%}.device:nth-child(3):after{content:'←';top:40%;left:-24px}.device:nth-child(4):after{content:'↑';top:-22px;left:49%}
.device:nth-child(3){grid-area:2/2}.device .lane{flex-wrap:nowrap;margin-top:5px}.device .token{flex:1;min-width:0}.device small{display:flex;justify-content:space-between}.device small b{color:var(--accent)}.flowrow{display:flex;align-items:center;gap:8px;margin:12px 0}.flowrow span{font:13px var(--mono);width:66px}.pool{display:flex;flex:1;gap:3px;min-width:0}.pool i{display:block;background:var(--line);height:24px;flex:1;border-radius:2px}.pool i.b{background:var(--accent)}.pool i.g{background:var(--green)}.pool i.warn{background:var(--amber)}
@container(max-width:520px){.bar,.tools,.info{padding:11px}.viz{padding:15px 8px 9px}.stats div{padding:0 8px}.stats b{font-size:14px}small,.mini,.hint,.stats small{font-size:11px}.bar,.tools,.chips{gap:3px}button{padding:6px;font-size:13px}.tools input{order:5;min-width:95%}.bar input{width:78px}.viz text{font-size:20px}.viz text.s{font-size:17px}.matrix{gap:4px;min-height:115px}.sector{gap:1px;padding:2px}.sector i{height:9px}.token,.blank{padding:0 3px;font-size:12px;min-width:23px;height:26px}.device{padding:7px}.ring{gap:25px 26px}.device:first-child:after{right:-20px}.device:nth-child(3):after{left:-20px}.lane{gap:3px}.expert{min-width:34px}.row{gap:4px}.assume{padding:0 11px 11px}.pool{gap:2px}.device small b{font-size:10px}.device small{font-size:10px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
`
const txt = (x, y, value, c = '') => `<text x="${x}" y="${y}" class="${c}">${value}</text>`
const rect = (x, y, w, h, c = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" class="${c}"/>`
const wire = (d, c = '') => `<path d="${d}" class="wire ${c}"/>`
const svg = (h, body, label) => `<svg role="img" aria-label="${label}" viewBox="0 0 640 ${h}">${body}</svg>`
const chip = (v, c = '') => `<span class="token ${c}">${v}</span>`
const hint = (s) => `<div class="hint">${s}</div>`
const options = (name, values, current) =>
  '<div class="chips">' +
  values
    .map(
      ([v, label]) =>
        `<button type="button" data-choice="${name}" value="${v}" aria-pressed="${
          v === current
        }">${label}</button>`,
    )
    .join('') +
  '</div>'
const nums = (k, list, v) =>
  options(
    k,
    list.map((n) => [n, n]),
    v,
  )

export function mount(host, type, zh, signal) {
  const t = (en, cn) => (zh ? cn : en)
  const root = host.attachShadow({ mode: 'open' }),
    panel = host.closest('details')
  root.innerHTML = `<style>${css}</style><div class="bar"></div><div class="viz"></div><div class="stats"></div><div class="tools"></div><div class="info" aria-live="polite"></div><details class="assume"><summary>${t(
    'Model assumptions',
    '模型假设与边界',
  )}</summary><div></div></details>`
  const q = (s) => root.querySelector(s)
  const initial = {
    raft: { live: 2 },
    tree: { key: 42 },
    gpu: { stride: 4, offset: 0 },
    bpe: { sample: 0 },
    ring: { input: 0 },
    moe: { hot: 10, cap: 4, retry: 0 },
    join: { build: 12, mem: 8 },
  }[type]
  let state = { ...initial },
    step = 0,
    limit = 0,
    timer,
    cache = [],
    trace
  function stop() {
    clearInterval(timer)
    timer = null
  }
  function render() {
    let bar = '',
      visual = '',
      stats = [],
      title = '',
      detail = '',
      assumption = '',
      tools = '',
      cells = ''
    limit = 0
    if (type === 'raft') {
      const n = state.live,
        done = step >= 4
      limit = n === 1 ? 2 : 5
      bar = options(
        'live',
        [
          [3, t('All online', '全部在线')],
          [2, t('C offline', 'C 离线')],
          [1, t('Only A', '仅 A 在线')],
        ],
        n,
      )
      let g = txt(59, 17, 'TERM 7', 's') + txt(320, 17, 'LOG INDEX', 's') + txt(582, 17, 'COMMIT', 's')
      for (const i of range(3)) {
        const y = 57 + i * 77,
          has = i === 0 ? step > 0 : i < n && step >= 2,
          known = done && (i === 0 || (i < n && step === 5))
        g +=
          txt(59, y - 9, 'ABC'[i]) + txt(59, y + 11, i === 0 ? 'Leader' : i < n ? 'Follower' : 'Offline', 's')
        for (const j of range(5)) {
          const x = 128 + 68 * j,
            c = j < 4 || known ? 'g' : has ? 'b' : 'off'
          g +=
            rect(x, y - 20, 60, 40, c) + txt(x + 30, y, j === 4 && !has ? '–' : 38 + j, c === 'off' ? 's' : c)
        }
        g += txt(582, y, known ? 42 : 41, known ? 'g' : '')
        if (i && i < n && (step === 2 || step === 5 || (step === 3 && i === 1))) {
          const x = 471 + 23 * i,
            back = step !== 5,
            to = back ? 57 : y
          g +=
            wire('M465 ' + (back ? y : 57) + ' H' + x + ' V' + to + ' H465', 'flow') +
            wire('M473 ' + (to - 5) + ' l-8 5 8 5', 'live')
        }
      }
      visual =
        svg(244, g, t('Log indexes for three nodes', '三节点日志与提交索引')) +
        hint(
          t(
            'Green · known committed　Blue · persisted only',
            '绿色 · 已知已提交　蓝色 · 已写入，尚未获知提交',
          ),
        )
      stats = [
        [t('Persisted', '已落盘'), step >= 2 ? n : step],
        [t('Confirmed by A', 'A 已确认'), step >= 3 ? 2 : Math.min(step, 1)],
        [t('Majority', '多数门槛'), '2 / 3'],
      ]
      const notes = [
        [
          t('A client writes x = 9', '客户端写入 x = 9'),
          t(
            'All nodes have committed through index 41. Advance to append entry 42.',
            '三个节点的提交位置都是 41。下一步，Leader 将追加第 42 条日志。',
          ),
        ],
        [
          t('A persists its own copy', 'A 先写入本地日志'),
          t(
            'One copy is not enough. A sends the entry to its followers.',
            '现在只有一份，A 尝试把条目发给其他副本。',
          ),
        ],
        n === 1
          ? [
              t('No quorum', '无法形成多数派'),
              t(
                'A cannot commit 42 alone. Try bringing B online and replaying.',
                '仅靠 A 无法提交 42。切到「C 离线」，重新观察 B 的作用。',
              ),
            ]
          : [
              t('Acknowledgements in flight', '回执还在路上'),
              t(
                'The online followers have persisted 42. A has not yet received their replies.',
                '在线的 Follower 已经落盘，A 还没收到回执。此时已写入的副本数和 A 能确认的数量不同。',
              ),
            ],
        [
          t('B acknowledges', 'B 的回执到达'),
          t(
            'A and B form a majority. This entry is from the current term.',
            'A 和 B 已构成多数派，且 42 属于当前任期，A 不必再等 C。',
          ),
        ],
        [
          t('A commits entry 42', 'A 提交第 42 条日志'),
          t(
            'The followers still know only the old commit index.',
            'Follower 虽然已有相同日志，但还不知道提交位置已推进。',
          ),
        ],
        [
          t('The next heartbeat', '下一次心跳'),
          t(
            'Online followers learn the commit index. An offline node catches up later.',
            '心跳带上新的提交位置。在线副本随之更新，离线节点需要恢复后再追赶。',
          ),
        ],
      ]
      ;[title, detail] = notes[step]
      assumption = t(
        'Fixed three-voter cluster in term 7. A stays leader. No elections, conflict repair or state-machine application.',
        '固定三个投票节点，任期 7，A 始终是 Leader。只演示复制和提交，不模拟重新选举、冲突修复与状态机应用。',
      )
    }
    if (type === 'tree') {
      limit = 3
      const k = state.key
      trace = lookup(k, cache)
      const seen = trace.slice(0, step),
        last = seen.at(-1)
      bar = 'KEY ' + nums('key', [12, 25, 42, 48, 50, 81], k)
      const pos = [
        [320, 30],
        [161, 127],
        [479, 127],
        [82, 224],
        [242, 224],
        [398, 224],
        [558, 224],
      ]
      let g = ''
      for (let i = 1; i < 7; i++) {
        const [x, y] = pos[i],
          [px, py] = pos[Math.floor((i - 1) / 2)]
        g += wire(
          'M' + px + ' ' + (py + 21) + ' V' + (py + 50) + ' H' + x + ' V' + (y - 21),
          seen.some((r) => r.page === i) ? 'live' : '',
        )
      }
      pages.forEach((keys, i) => {
        const [x, y] = pos[i],
          access = seen.find((r) => r.page === i),
          c = access ? (access.hit ? 'g' : 'b') : ''
        g += rect(x - 68, y - 21, 136, 42, c) + txt(x - 48, y, 'P' + i, 's')
        keys.forEach((v, j) => {
          const xx = x + 18 + (j - (keys.length - 1) / 2) * 32,
            match = i >= 3 && access && v === k
          if (match) g += rect(xx - 15, y - 16, 30, 32, 'hot')
          g += txt(xx, y, v, match ? 'hot' : '')
        })
        if (access) g += txt(x - 37, y + 34, access.hit ? 'HIT' : 'READ', 's ' + c)
      })
      const buffer = last?.cache || cache
      visual =
        svg(273, g, t('B+ tree point lookup', 'B+ 树点查路径')) +
        hint(
          'MRU　' +
            range(4)
              .map((i) => (buffer[i] == null ? '··' : 'P' + buffer[i]))
              .join('　→　') +
            '　LRU',
        )
      stats = [
        [t('Visited', '访问页'), step],
        [t('Page reads', '新读入'), seen.filter((x) => !x.hit).length],
        [t('Cache hits', '缓存命中'), seen.filter((x) => x.hit).length],
      ]
      if (!last) {
        title = t('Look up key ', '查找键 ') + k
        detail = t(
          'Start at the root. Blue means a page read, green a cache hit.',
          '从根页开始。蓝色表示新读入，绿色表示命中缓存。',
        )
      } else {
        const pivot = pages[last.page][0]
        title =
          step < 3
            ? k + (k < pivot ? ' < ' : ' ≥ ') + pivot + ' → P' + trace[step].page
            : (pages[last.page].includes(k) ? t('Found ', '找到键 ') : t('Missing key ', '未找到键 ')) + k
        detail =
          'P' +
          last.page +
          (last.hit ? t(' was cached. ', ' 命中缓存。') : t(' was read. ', ' 需要读入。')) +
          (last.out != null ? t('Evicted ', '淘汰 ') + 'P' + last.out + '。' : '') +
          (step < 3
            ? t('Equal keys go right.', '等于分隔键时走右侧。')
            : t('Repeat the lookup to compare page reads.', '再查一次，比较相同路径的读页次数。'))
      }
      assumption = t(
        'Unique integer keys. Four-frame LRU, no pinned pages, no heap fetch or prefetch. A lookup starts with the current cache.',
        '唯一整数键。4 页 LRU 缓存，根页也可淘汰。不计回表、预取和操作系统缓存。切换键时保留已访问的页。',
      )
    }
    if (type === 'gpu') {
      const { stride, offset } = state,
        { words, count } = sectors(stride, offset)
      bar =
        t('Stride', '步长') +
        options(
          'stride',
          [1, 2, 4, 8].map((n) => [n, n + '×']),
          stride,
        )
      const makeSector = (i) =>
        '<div class="sector">' +
        range(8)
          .map((j) => {
            const addr = i * 8 + j,
              lane = words.indexOf(addr)
            return (
              '<i title="' +
              (lane >= 0 ? 'T' + lane + ' · ' : '') +
              addr * 4 +
              ' B" class="' +
              (lane >= 0 ? 'used' : '') +
              '"></i>'
            )
          })
          .join('') +
        '</div>'
      cells = range(count).map(makeSector).join('')
      visual =
        '<div class="row offset"><label for="offset">' +
        t('Offset', '起始偏移') +
        '　' +
        offset * 4 +
        ' B</label><input id="offset" type="range" min="0" max="7" value="' +
        offset +
        '"></div><div class="matrix">' +
        cells +
        '</div>' +
        hint(
          t(
            'Blue = 4 B requested · 8 cells per 32 B sector',
            '蓝色为实际请求的 4 B，每组 8 格表示一个 32 B 扇区',
          ),
        )
      stats = [
        [t('Requested', '请求字节'), '128 B'],
        [t('Sectors', '扇区数'), count],
        [t('Utilization', '有效占比'), +(400 / count).toFixed(1) + '%'],
      ]
      title = t('Sector footprint: ', '触及扇区共覆盖 ') + count * 32 + ' B'
      detail = t(
        '32 threads each load one float. Try stride 1 and move the offset from 0 to 4 bytes: the last thread enters a fifth sector.',
        '32 个线程各读一个浮点数。把步长设成 1×，再把偏移从 0 调到 4 B，看看最后一个线程如何跨进第五个扇区。',
      )
      assumption = t(
        'One warp, one 4-byte load per lane, aligned 32-byte sectors. This is not a latency or cache model.',
        '每个线程读 4 B，按对齐的 32 B 扇区统计。不包含缓存、重放或实际延迟。',
      )
    }
    if (type === 'bpe') {
      const inputs = ['low low lower', 'banana bandana', 'aaaaa']
      const frames = merges(inputs[state.sample]),
        frame = frames[step]
      limit = frames.length - 1
      bar = options(
        'sample',
        inputs.map((x, i) => [i, x]),
        state.sample,
      )
      const { words, pairs, best } = frame
      visual =
        '<div class="tokens">' +
        words
          .map((word) => {
            let result = ''
            for (let i = 0; i < word.length; i++) {
              const use = best && word[i] + ' ' + word[i + 1] === best
              result += chip(word[i], use ? 'b' : '')
              if (use) result += chip(word[++i], 'b')
            }
            return '<div class="word">' + result + '</div>'
          })
          .join('') +
        '</div><div class="pairs">' +
        pairs
          .slice(0, 4)
          .map(
            ([pair, n]) =>
              '<div class="pair"><code>' +
              pair.replace(' ', ' + ') +
              '</code><i style="width:' +
              (n / pairs[0][1]) * 52 +
              '%"></i><b>' +
              n +
              '</b></div>',
          )
          .join('') +
        (!best ? hint(t('No pairs left', '没有可合并的相邻对')) : '') +
        '</div>' +
        hint(
          t(
            'Blue: non-overlapping replacements · Top four pair counts',
            '蓝色为本轮不重叠的合并位置，下方展示频次最高的四对',
          ),
        )
      stats = [
        [t('Merges', '已合并轮数'), step],
        [t('Tokens', '当前词元'), words.flat().length],
        [
          t('Next reduction', '下轮减少'),
          best ? words.flat().length - frames[step + 1].words.flat().length : 0,
        ],
      ]
      title = best
        ? best.replace(' ', ' + ') + ' → ' + best.replace(' ', '')
        : t('Each word is one token', '每个单词都已成为一个词元')
      detail =
        state.sample === 2
          ? t(
              'aaaaa has four adjacent pairs but only two disjoint replacements on the first pass.',
              'aaaaa 有四处相邻的 a + a，第一轮却只能合并两处，因为同一个位置不能重复使用。',
            )
          : t(
              'Counts include repeated words. After each merge, recompute the pairs from the new sequence.',
              '重复出现的单词会重复计数。每轮替换完成后，在新序列上重新统计相邻对。',
            )
      assumption = t(
        'ASCII examples. Spaces delimit words and are excluded. Ties go to the first pair seen. No merges across words.',
        '用 ASCII 单词演示，空格仅作边界，不参与合并。并列时选最先出现的一对，不跨词合并。',
      )
    }
    if (type === 'ring') {
      limit = 6
      const base = state.input ? [1, 10, 100, 1000] : [1, 2, 3, 4],
        { rows, moved } = ring(step, base)
      const reduce = step <= 3
      bar = options(
        'input',
        [
          [0, t('Small values', '小整数')],
          [1, t('Trace each GPU', '追踪来源')],
        ],
        state.input,
      )
      visual =
        '<div class="ring">' +
        rows
          .map((row, i) => {
            const arrival = moved.find((x) => x.dest === i)
            return (
              '<div class="device"><small>GPU ' +
              i +
              '<b>' +
              (arrival
                ? (reduce ? '+' : '←') + arrival.value + ' · ' + String.fromCharCode(65 + arrival.j)
                : '') +
              '</b></small><div class="lane">' +
              row
                .map((v, j) =>
                  chip(v, arrival?.j === j ? 'b' : v === base.reduce((a, b) => a + b) + 4 * j ? 'g' : ''),
                )
                .join('') +
              '</div></div>'
            )
          })
          .join('') +
        '</div>' +
        hint(
          '0 → 1 → 2 → 3 → 0　·　' +
            t('Columns A–D · Blue marks incoming chunks', '每卡从左到右为 A–D，蓝色为刚收到的块'),
        )
      stats = [
        [t('Round', '通信轮数'), step + ' / 6'],
        [t('Sent per GPU', '每卡发送块数'), step],
        [t('Final sums per GPU', '每卡已归约块数'), Math.max(0, step - 2)],
      ]
      title = !step
        ? t('Four chunks per GPU', '每张卡持有四个块')
        : reduce
        ? 'Reduce-Scatter · ' + step + ' / 3'
        : 'AllGather · ' + (step - 3) + ' / 3'
      detail = !step
        ? t(
            'Advance one round. Each GPU sends one chunk clockwise and receives one from its predecessor.',
            '每一轮，各卡同时向顺时针方向发送一个块，并从前一张卡接收一个块。',
          )
        : step === 6
        ? t(
            'All four GPUs now hold the element-wise sum. No division is applied.',
            '四张卡现在持有完全一样的逐元素之和，没有除以卡数。',
          )
        : reduce
        ? t(
            'Add the incoming chunk to the local value in the same column. At round three each GPU owns one complete sum.',
            '收到的块与同一列的本地值相加。第三轮结束时，每张卡各持有一个完整的归约结果。',
          )
        : t(
            'Forward completed sums without adding them again.',
            '只转发归约完成的结果，收到后直接写入对应列，不再相加。',
          )
      assumption = t(
        'Four synchronous ranks, sum reduction, one scalar per chunk. No network latency model.',
        '四张卡同步通信，每个块用一个标量表示。演示求和，不估算带宽与通信延迟。',
      )
    }
    if (type === 'moe') {
      const { hot, cap, retry } = state,
        { bins, dropped } = routeTokens(hot, cap, retry)
      bar =
        t('Prefer E0', '首选 E0') +
        nums('hot', [4, 7, 10, 13], hot) +
        t('Capacity', '容量') +
        nums('cap', [4, 6, 8], cap)
      visual =
        '<div class="row">' +
        options(
          'retry',
          [
            [0, t('Drop overflow', '溢出丢弃')],
            [1, t('Try second choice', '尝试次选')],
          ],
          retry,
        ) +
        '</div>' +
        bins
          .map(
            (bin, i) =>
              '<div class="row"><span class="expert mini">E' +
              i +
              '</span><div class="lane">' +
              bin.map((x) => chip(x.i, x.redirected ? 'g' : 'b')).join('') +
              range(cap - bin.length)
                .map(() => '<span class="blank">·</span>')
                .join('') +
              '</div></div>',
          )
          .join('') +
        '<div class="row"><span class="expert mini">' +
        t('Lost', '丢弃') +
        '</span><div class="lane">' +
        (dropped.length ? dropped.map((i) => chip(i, 'warn')).join('') : '—') +
        '</div></div>' +
        hint(
          t(
            'Token IDs · Blue: first choice · Green: second choice',
            '方块内为 token 编号，蓝色是首选，绿色是改派',
          ),
        )
      stats = [
        [t('Processed', '已接收'), 16 - dropped.length + ' / 16'],
        [t('Rerouted', '改派成功'), bins.flat().filter((x) => x.redirected).length],
        [t('Dropped', '丢弃数量'), dropped.length],
      ]
      title = dropped.length
        ? t('Free slots can coexist with dropped tokens', '有空位也可能丢弃 token')
        : t('All tokens were accepted', '所有 token 都已被接收')
      detail = t(
        'Compare the two overflow policies at the same capacity. The second choice can also be full.',
        '保持容量不变，对比两种溢出策略。次选专家也可能满载，改派不保证所有 token 都能被处理。',
      )
      assumption = t(
        '16 ordered tokens. First choices after E0 cycle through E1–E3. Each overflow can try one fixed alternative. This illustrates routing, not training loss.',
        '16 个 token 按编号依次处理，其余首选按 E1–E3 轮转。溢出时最多尝试一个预设次选。只模拟路由，不计算训练损失。',
      )
    }
    if (type === 'join') {
      const build = state.build,
        probe = 60 - build,
        mem = state.mem,
        p = joinPlan(build, probe, mem)
      bar =
        t('Build', '建表侧') +
        options(
          'build',
          [
            [12, 'R · 12'],
            [48, 'S · 48'],
          ],
          build,
        ) +
        t('Frames', '缓冲页') +
        nums('mem', [6, 8, 10, 14], mem)
      const row = (label, count, style) =>
        '<div class="flowrow"><span>' +
        label +
        '</span><div class="pool">' +
        range(48)
          .map((i) => '<i class="' + (i < count ? style : '') + '"></i>')
          .join('') +
        '</div><b>' +
        count +
        '</b></div>'
      visual =
        row('Build', build, 'b') +
        row('Probe', probe, 'g') +
        '<div class="row"><small>' +
        t('Build slots', '可用建表页') +
        '</small><div class="lane">' +
        range(mem - 2)
          .map(() => chip('·', 'b'))
          .join('') +
        '</div></div>' +
        hint(t('Two frames reserved for input and output', '保留输入和输出各一页')) +
        '<div class="row"><small>' +
        t('Partition sizes', '分区大小') +
        '</small><div class="lane">' +
        range(p.count)
          .map((i) =>
            chip(Math.floor(build / p.count) + (i < build % p.count ? 1 : 0), i >= mem - 1 ? 'warn' : 'g'),
          )
          .join('') +
        '</div></div>'
      stats = [
        [t('Partitions needed', '最少分区'), p.count],
        [t('Max fan-out', '最大扇出'), mem - 1],
        [t('Page I/O', '页面 I/O'), p.io ?? t('Extra pass', '需再分区')],
      ]
      title = p.fits
        ? t('Fits in memory', '建表侧可放进内存')
        : p.possible
        ? t('Two-pass Grace Hash Join', '两趟 Grace Hash Join')
        : t('One partitioning pass is insufficient', '一次分区还不够')
      detail = p.fits
        ? t(
            'Read 12 + 48 pages once. No partition files are needed.',
            '只需读入 12 + 48 页，无须写分区文件。',
          )
        : p.possible
        ? t(
            'Read 60 pages, write 60 partition pages, then read them again. Total: 180 page I/Os.',
            '先读 60 页，写出 60 页分区，再读回 60 页，共 180 次页面 I/O。',
          )
        : t(
            'More partitions are needed than the available output buffers. Increase memory or build on the smaller side.',
            '所需分区数超过可用的分区输出缓冲。增加内存或换小表建哈希表，再观察结果。',
          )
      assumption = t(
        'Uniform hashing, fully packed pages, no hash-table overhead or result writes. B−1 partition outputs and B−2 build frames.',
        '假设均匀哈希、页面装满，忽略哈希表额外开销和结果写回。分区阶段扇出至多 B−1，建表可用 B−2 页。',
      )
    }
    q('.bar').innerHTML =
      bar +
      '<button class="reset" data-act="reset">↺ ' +
      (type === 'tree' ? t('Clear cache', '清空缓存') : t('Reset', '重置')) +
      '</button>'
    const slider = q('#offset')
    if (slider && root.activeElement === slider) {
      q('.matrix').innerHTML = cells
      q('label').textContent = t('Offset', '起始偏移') + '　' + state.offset * 4 + ' B'
    } else q('.viz').innerHTML = visual
    q('.stats').innerHTML = stats
      .map(([k, v]) => '<div><small>' + k + '</small><b>' + v + '</b></div>')
      .join('')
    if (limit) {
      const next =
        step === limit
          ? type === 'tree'
            ? t('Repeat lookup', '再查一次')
            : t('Restart', '从头开始')
          : t('Next →', '下一步 →')
      tools =
        '<button data-act="back" ' +
        (!step ? 'disabled' : '') +
        '>' +
        t('Back', '上一步') +
        '</button><button class="next" data-act="next">' +
        next +
        '</button><input type="range" aria-label="' +
        t('Step', '步骤') +
        '" min="0" max="' +
        limit +
        '" value="' +
        step +
        '"><span class="mini">' +
        step +
        ' / ' +
        limit +
        '</span><button data-act="play">' +
        (timer ? t('Ⅱ Pause', 'Ⅱ 暂停') : t('▷ Play', '▷ 播放')) +
        '</button>'
    }
    const scrub = q('.tools input')
    if (scrub && root.activeElement === scrub && limit) {
      q('.tools .mini').textContent = step + ' / ' + limit
      q('.next').textContent =
        step === limit
          ? type === 'tree'
            ? t('Repeat lookup', '再查一次')
            : t('Restart', '从头开始')
          : t('Next →', '下一步 →')
      q('[data-act=back]').disabled = !step
      q('[data-act=play]').textContent = t('▷ Play', '▷ 播放')
    } else q('.tools').innerHTML = tools
    q('.tools').style.display = limit ? 'flex' : 'none'
    q('.info').innerHTML = '<b>' + title + '</b>' + detail
    q('.assume div').textContent = assumption
  }
  function advance() {
    if (step === limit) {
      if (type === 'tree') cache = trace.at(-1).cache
      step = 0
    } else step++
    if (step === limit) stop()
    render()
  }
  root.addEventListener('input', (e) => {
    if (e.target.type !== 'range') return
    stop()
    if (e.target.id === 'offset') state.offset = +e.target.value
    else step = +e.target.value
    render()
  })
  root.addEventListener('click', (e) => {
    const button = e.target.closest('button')
    if (!button) return
    const { act, choice } = button.dataset
    const playing = !!timer
    stop()
    if (choice) {
      if (type === 'tree' && step) cache = trace[step - 1].cache
      state[choice] = Number(button.value)
      step = 0
    }
    if (act === 'reset') {
      state = { ...initial }
      cache = []
      step = 0
    }
    if (act === 'back') step = Math.max(0, step - 1)
    if (act === 'play' && !playing) {
      timer = setInterval(advance, 1600)
      if (step === limit) advance()
    }
    if (act === 'next') advance()
    else render()
    const target = choice
      ? '[data-choice="' + choice + '"][value="' + button.value + '"]'
      : '[data-act="' + act + '"]'
    q(target)?.focus({ preventScroll: true })
  })
  function pause() {
    if (timer) {
      stop()
      render()
    }
  }
  panel.addEventListener(
    'toggle',
    () => {
      if (!panel.open) pause()
    },
    { signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) pause()
    },
    { signal },
  )
  signal.addEventListener('abort', stop, { once: true })
  render()
}
