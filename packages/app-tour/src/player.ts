import { computeTooltipLayout, scrollTourTargetIntoView } from './placement'
import type { TourStep } from './types'

interface Frame {
  name: string
  step: TourStep
  current: number
  total: number
  image?: string
  anchor?: HTMLElement
  nextLabel?: string
  next(): void
  back(): void
  skip(): void
}

export function tourTarget(step: TourStep) {
  if (!step.target) return
  return Array.from(document.querySelectorAll<HTMLElement>('[data-tour-id="' + step.target + '"]')).find(
    (el) => el.getClientRects().length && !el.closest('[disabled],[aria-disabled="true"],[inert]')
  )
}

// One modal per frame keeps practice controls inert, even over a native editor dialog.
export function showFrame(frame: Frame) {
  const { step, current, total } = frame
  const target = frame.anchor ?? tourTarget(step)
  const dialog = document.createElement('dialog')
  dialog.className = 'clip-guide'
  dialog.setAttribute('aria-labelledby', 'guide-heading')
  dialog.innerHTML = `
    <img alt="" hidden>
    <div class="guide-focus"></div>
    <article>
      <header><strong></strong><span></span></header>
      <div class="guide-track"><div></div></div>
      <h2 id="guide-heading" tabindex="-1" autofocus></h2>
      <p></p><aside></aside>
      <footer><button>Skip tour</button><button>Back</button><button></button></footer>
    </article>`
  const tip = dialog.querySelector('article')!
  const focus = dialog.querySelector<HTMLElement>('.guide-focus')!
  const img = dialog.querySelector('img')!
  tip.querySelector('strong')!.textContent = frame.name
  tip.querySelector('span')!.textContent = current + ' of ' + total
  tip.querySelector<HTMLElement>('.guide-track div')!.style.width = (current / total) * 100 + '%'
  tip.querySelector('h2')!.textContent = step.title
  tip.querySelector('p')!.textContent = step.body
  tip.querySelector('aside')!.textContent = step.hint
  const [skip, back, next] = Array.from(tip.querySelectorAll('button'))
  skip.onclick = frame.skip
  back.hidden = current === 1
  back.onclick = frame.back
  next.textContent = current < total ? 'Next →' : frame.nextLabel || 'Done'
  next.onclick = frame.next
  if (target) scrollTourTargetIntoView(target)
  else if (frame.image) {
    img.hidden = false
    img.src = frame.image
    dialog.classList.add('practice')
  }
  function layout() {
    const w = dialog.clientWidth,
      h = dialog.clientHeight
    const scale = Math.min(w / 1360, h / 860)
    const [x, y, width, height] = step.box || [680, 430, 0, 0]
    const rect = target?.getBoundingClientRect() ?? {
      left: (w - 1360 * scale) / 2 + x * scale,
      top: (h - 860 * scale) / 2 + y * scale,
      width: width * scale,
      height: height * scale
    }
    const hot = { left: rect.left - 4, top: rect.top - 4, width: rect.width + 8, height: rect.height + 8 }
    Object.assign(focus.style, {
      left: hot.left + 'px',
      top: hot.top + 'px',
      width: hot.width + 'px',
      height: hot.height + 'px'
    })
    const pos = computeTooltipLayout(hot, 'right', tip.offsetWidth, tip.offsetHeight, 19, w, h)
    if (w < 600 && !frame.image) {
      const below = hot.top + hot.height / 2 < h / 2
      pos.placement = below ? 'bottom' : 'top'
      pos.top = below
        ? Math.min(h - tip.offsetHeight - 12, hot.top + hot.height + 19)
        : Math.max(12, hot.top - tip.offsetHeight - 19)
      pos.left = (w - tip.offsetWidth) / 2
      pos.caretOffset = Math.max(16, Math.min(tip.offsetWidth - 16, hot.left + hot.width / 2 - pos.left))
    }
    tip.style.left = pos.left + 'px'
    tip.style.top = pos.top + 'px'
    tip.dataset.side = pos.placement
    tip.style.setProperty('--caret', pos.caretOffset + 'px')
  }
  function keyboard(e: KeyboardEvent) {
    e.stopImmediatePropagation()
    if (e.repeat) return
    if (e.key === 'Escape') frame.skip()
    else if (e.key === 'ArrowLeft') frame.back()
    else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)))
      frame.next()
    else return
    e.preventDefault()
  }
  dialog.oncancel = frame.skip
  document.body.append(dialog)
  dialog.showModal()
  layout()
  const observer = new ResizeObserver(layout)
  observer.observe(tip)
  observer.observe(dialog)
  if (target) observer.observe(target)
  window.addEventListener('keydown', keyboard, true)
  window.addEventListener('scroll', layout, true)
  return () => {
    window.removeEventListener('keydown', keyboard, true)
    window.removeEventListener('scroll', layout, true)
    observer.disconnect()
    dialog.close()
    dialog.remove()
  }
}
