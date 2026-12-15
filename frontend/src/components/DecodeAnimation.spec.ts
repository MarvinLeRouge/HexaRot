import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import DecodeAnimation from './DecodeAnimation.vue'
import en from '../locales/en.json'
import { MOCK_DECODE_ANIMATION_RESPONSE } from '../__fixtures__/frontend.fixtures'
import type { DecodeAnimationData } from '../stores/decode'

const PLAN: DecodeAnimationData = {
  palette: MOCK_DECODE_ANIMATION_RESPONSE.palette,
  scrambled: MOCK_DECODE_ANIMATION_RESPONSE.scrambled,
  unrotated: MOCK_DECODE_ANIMATION_RESPONSE.unrotated,
  pivotBlockSize: MOCK_DECODE_ANIMATION_RESPONSE.pivotBlockSize,
  direction: MOCK_DECODE_ANIMATION_RESPONSE.direction,
  steps: MOCK_DECODE_ANIMATION_RESPONSE.steps,
}

/** Canvas stand-in that remembers the last colour painted on every cell. */
function makeFakeContext() {
  const cells = new Map<string, string>()
  return {
    cells,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    fillRect(x: number, y: number, w: number) {
      cells.set(`${x / w},${y / w}`, this.fillStyle)
    },
    strokeRect: vi.fn(),
  }
}

let ctx: ReturnType<typeof makeFakeContext>

function setReducedMotion(matches: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches }) as unknown as typeof window.matchMedia
}

function mountAnimation(props: { animation?: DecodeAnimationData; halted?: boolean; busy?: boolean } = {}) {
  const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
  return mount(DecodeAnimation, {
    props: { animation: PLAN, ...props },
    global: { plugins: [i18n] },
  })
}

/** Expected colour of every cell for a grid of palette index rows. */
function colorsOf(rows: string[]): Map<string, string> {
  const expected = new Map<string, string>()
  rows.forEach((row, y) => [...row].forEach((digit, x) => expected.set(`${x},${y}`, PLAN.palette[Number(digit)])))
  return expected
}

function counter(wrapper: ReturnType<typeof mountAnimation>) {
  return wrapper.find('.decode-animation__counter')
}

describe('DecodeAnimation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    ctx = makeFakeContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    setReducedMotion(false)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('draws the scrambled grid at step 0, with a text alternative on the canvas', () => {
    setReducedMotion(true)
    const wrapper = mountAnimation()

    expect(ctx.cells).toEqual(colorsOf(PLAN.scrambled))
    const canvas = wrapper.find('canvas')
    expect(canvas.attributes('role')).toBe('img')
    expect(canvas.attributes('aria-label')).toContain('4 x 2')
  })

  it('plays on its own when it receives a plan', async () => {
    const wrapper = mountAnimation()

    await vi.advanceTimersByTimeAsync(1000)

    expect(counter(wrapper).text()).toContain('2 / 2')
  })

  it('starts paused at step 0 under prefers-reduced-motion, and manual stepping still works', async () => {
    setReducedMotion(true)
    const wrapper = mountAnimation()

    await vi.advanceTimersByTimeAsync(2000)
    expect(counter(wrapper).text()).toContain('0 / 2')

    await wrapper.find('.decode-animation__next').trigger('click')
    expect(counter(wrapper).text()).toContain('1 / 2')
  })

  it('pauses and resumes with the play/pause button', async () => {
    const wrapper = mountAnimation()
    await nextTick()
    const toggle = wrapper.find('.decode-animation__toggle')
    expect(toggle.text()).toBe(en.decode.animation.pause)

    await toggle.trigger('click')
    await vi.advanceTimersByTimeAsync(2000)
    expect(counter(wrapper).text()).toContain('0 / 2')
    expect(toggle.text()).toBe(en.decode.animation.play)

    await toggle.trigger('click')
    await vi.advanceTimersByTimeAsync(2000)
    expect(counter(wrapper).text()).toContain('2 / 2')
  })

  it('restarts from step 0 when played again after the end', async () => {
    setReducedMotion(true)
    const wrapper = mountAnimation()
    await wrapper.find('.decode-animation__end').trigger('click')

    await wrapper.find('.decode-animation__toggle').trigger('click')

    expect(counter(wrapper).text()).toContain('0 / 2')
  })

  it('goes forward and back one step with the next/previous buttons', async () => {
    setReducedMotion(true)
    const wrapper = mountAnimation()
    const previous = wrapper.find('.decode-animation__previous')
    expect(previous.attributes('disabled')).toBeDefined()

    await wrapper.find('.decode-animation__next').trigger('click')
    await wrapper.find('.decode-animation__next').trigger('click')
    expect(counter(wrapper).text()).toContain('2 / 2')
    expect(wrapper.find('.decode-animation__next').attributes('disabled')).toBeDefined()

    await previous.trigger('click')
    await previous.trigger('click')
    expect(counter(wrapper).text()).toContain('0 / 2')
    expect(ctx.cells).toEqual(colorsOf(PLAN.scrambled))
  })

  it('outlines the block it just undid', async () => {
    setReducedMotion(true)
    const wrapper = mountAnimation()

    await wrapper.find('.decode-animation__next').trigger('click')

    expect(ctx.strokeRect).toHaveBeenCalled()
  })

  it('jumps to the last step with "skip to end"', async () => {
    const wrapper = mountAnimation()

    await wrapper.find('.decode-animation__end').trigger('click')

    expect(counter(wrapper).text()).toContain('2 / 2')
    expect(wrapper.find('.decode-animation__toggle').text()).toBe(en.decode.animation.play)
  })

  it('advances faster on "fast" than on "slow"', async () => {
    const slow = mountAnimation()
    await slow.find('select').setValue('slow')
    await vi.advanceTimersByTimeAsync(300)
    expect(counter(slow).text()).toContain('0 / 2')

    const fast = mountAnimation()
    await fast.find('select').setValue('fast')
    await vi.advanceTimersByTimeAsync(300)
    expect(counter(fast).text()).toContain('2 / 2')
  })

  it('advances several blocks per frame on "fast" above 2,000 blocks', async () => {
    setReducedMotion(true)
    const width = 2500
    const wrapper = mountAnimation({
      animation: {
        palette: PLAN.palette,
        scrambled: ['0'.repeat(width)],
        unrotated: ['1'.repeat(width)],
        pivotBlockSize: 1,
        direction: 'cw',
        steps: Array.from({ length: width }, (_, x): [number, number, number] => [x, 0, 1]),
      },
    })
    await wrapper.find('select').setValue('fast')

    await wrapper.find('.decode-animation__toggle').trigger('click')
    await vi.advanceTimersByTimeAsync(20)

    expect(counter(wrapper).text()).toContain(`5 / ${width}`)
  })

  it('announces the step counter in an aria-live region while paused only', async () => {
    const wrapper = mountAnimation()
    await nextTick()
    expect(counter(wrapper).attributes('aria-live')).toBe('off')

    await wrapper.find('.decode-animation__toggle').trigger('click')

    expect(counter(wrapper).attributes('aria-live')).toBe('polite')
  })

  it('ends on a frame equal to the decoded (unrotated) grid', async () => {
    mountAnimation()

    await vi.advanceTimersByTimeAsync(2000)

    expect(ctx.cells).toEqual(colorsOf(PLAN.unrotated))
  })

  it('restarts from step 0 on a new plan', async () => {
    setReducedMotion(true)
    const wrapper = mountAnimation()
    await wrapper.find('.decode-animation__end').trigger('click')

    await wrapper.setProps({ animation: { ...PLAN } })

    expect(counter(wrapper).text()).toContain('0 / 2')
    expect(ctx.cells).toEqual(colorsOf(PLAN.scrambled))
  })

  it('stops the loop when halted', async () => {
    const wrapper = mountAnimation()

    await wrapper.setProps({ halted: true })
    await vi.advanceTimersByTimeAsync(2000)

    expect(counter(wrapper).text()).toContain('0 / 2')
  })

  it('disables every control while a new decode is loading', () => {
    const wrapper = mountAnimation({ halted: true, busy: true })

    for (const control of wrapper.findAll('button, select')) {
      expect(control.attributes('disabled')).toBeDefined()
    }
  })

  it('stops the loop on unmount', () => {
    const cancel = vi.spyOn(window, 'cancelAnimationFrame')
    const wrapper = mountAnimation()

    wrapper.unmount()

    expect(cancel).toHaveBeenCalled()
  })

  it('draws nothing when the canvas has no 2D context', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)

    expect(() => mountAnimation()).not.toThrow()
  })
})
