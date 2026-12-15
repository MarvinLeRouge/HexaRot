<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DecodeAnimationData, DecodeStep } from '../stores/decode'

type Speed = 'slow' | 'normal' | 'fast'

const props = defineProps<{
  animation: DecodeAnimationData
  /** Stops playback, e.g. while a new decode runs or once the result is stale. */
  halted?: boolean
  /** Disables every control, while a new decode is loading. */
  busy?: boolean
}>()

const { t } = useI18n()

const STEP_INTERVAL_MS: Record<Speed, number> = { slow: 600, normal: 200, fast: 50 }
/** Above this many blocks, "fast" undoes several blocks per frame. */
const LARGE_PLAN_BLOCKS = 2000
/** Frames a large plan takes on "fast", about 8 s at 60 fps. */
const FAST_LARGE_PLAN_FRAMES = 500
const MAX_CANVAS_PX = 480
const MAX_CELL_PX = 24
// Dark then light stroke, so the outline shows on every palette colour, white and black included.
const OUTLINE_COLORS = ['#000000', '#ffffff']

const canvasRef = ref<HTMLCanvasElement | null>(null)
const current = ref(0)
const playing = ref(false)
const speed = ref<Speed>('normal')

const total = computed(() => props.animation.steps.length)
const width = computed(() => props.animation.scrambled[0]?.length ?? 0)
const height = computed(() => props.animation.scrambled.length)
const cellPx = computed(() =>
  Math.max(1, Math.min(MAX_CELL_PX, Math.floor(MAX_CANVAS_PX / Math.max(width.value, height.value, 1)))),
)
const largeFast = computed(() => speed.value === 'fast' && total.value > LARGE_PLAN_BLOCKS)
const interval = computed(() => (largeFast.value ? 0 : STEP_INTERVAL_MS[speed.value]))
const stepsPerTick = computed(() => (largeFast.value ? Math.ceil(total.value / FAST_LARGE_PLAN_FRAMES) : 1))

let frameId = 0
let lastTick = 0

function context(): CanvasRenderingContext2D | null {
  return canvasRef.value?.getContext('2d') ?? null
}

function fillCells(ctx: CanvasRenderingContext2D, rows: string[], x0: number, y0: number, w: number, h: number): void {
  const size = cellPx.value
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      ctx.fillStyle = props.animation.palette[Number(rows[y][x])]
      ctx.fillRect(x * size, y * size, size, size)
    }
  }
}

/** Paints a block as scrambled or undone, depending on whether its step is applied. */
function drawStep(ctx: CanvasRenderingContext2D, index: number): void {
  const [x, y]: DecodeStep = props.animation.steps[index]
  const block = props.animation.pivotBlockSize
  const rows = index < current.value ? props.animation.unrotated : props.animation.scrambled
  fillCells(ctx, rows, x * block, y * block, block, block)
}

function outlineStep(ctx: CanvasRenderingContext2D, index: number): void {
  const [x, y] = props.animation.steps[index]
  const blockPx = props.animation.pivotBlockSize * cellPx.value
  ctx.lineWidth = 2
  OUTLINE_COLORS.forEach((color, inset) => {
    ctx.strokeStyle = color
    const offset = 1 + inset * 2
    ctx.strokeRect(x * blockPx + offset, y * blockPx + offset, blockPx - 2 * offset, blockPx - 2 * offset)
  })
}

/** Moves to step n (n steps applied), repainting only the blocks that change. */
function goTo(n: number): void {
  const from = current.value
  current.value = n
  const ctx = context()
  if (!ctx) return
  for (let i = Math.min(from, n); i < Math.max(from, n); i++) drawStep(ctx, i)
  // Clear the previous outline, then outline the block just undone. No outline on the last step, so the final frame is exactly the decoded grid.
  if (from > 0) drawStep(ctx, from - 1)
  if (n > 0 && n < total.value) outlineStep(ctx, n - 1)
}

function drawAll(): void {
  const canvas = canvasRef.value
  if (!canvas) return
  canvas.width = width.value * cellPx.value
  canvas.height = height.value * cellPx.value
  const ctx = context()
  if (ctx) fillCells(ctx, props.animation.scrambled, 0, 0, width.value, height.value)
}

function tick(now: number): void {
  if (now - lastTick >= interval.value) {
    lastTick = now
    goTo(Math.min(current.value + stepsPerTick.value, total.value))
    if (current.value === total.value) {
      pause()
      return
    }
  }
  frameId = requestAnimationFrame(tick)
}

function play(): void {
  if (current.value === total.value) goTo(0)
  playing.value = true
  lastTick = performance.now()
  cancelAnimationFrame(frameId)
  frameId = requestAnimationFrame(tick)
}

function pause(): void {
  playing.value = false
  cancelAnimationFrame(frameId)
}

function togglePlay(): void {
  if (playing.value) pause()
  else play()
}

function step(delta: number): void {
  pause()
  goTo(Math.min(Math.max(current.value + delta, 0), total.value))
}

function skipToEnd(): void {
  pause()
  goTo(total.value)
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function start(): void {
  pause()
  current.value = 0
  drawAll()
  if (!prefersReducedMotion()) play()
}

onMounted(start)
onUnmounted(pause)
watch(() => props.animation, start)
watch(
  () => props.halted,
  (halted) => {
    if (halted) pause()
  },
)
</script>

<template>
  <section
    class="decode-animation"
    :aria-label="t('decode.animation.title')"
  >
    <canvas
      ref="canvasRef"
      class="decode-animation__canvas"
      role="img"
      :aria-label="t('decode.animation.canvasLabel', { width, height, total })"
    />
    <p
      class="decode-animation__counter"
      :aria-live="playing ? 'off' : 'polite'"
      aria-atomic="true"
    >
      {{ t('decode.animation.counter', { current, total }) }}
    </p>
    <div class="decode-animation__controls">
      <button
        type="button"
        class="decode-animation__previous btn-secondary"
        :disabled="busy || current === 0"
        @click="step(-1)"
      >
        {{ t('decode.animation.previous') }}
      </button>
      <button
        type="button"
        class="decode-animation__toggle btn-primary"
        :disabled="busy"
        @click="togglePlay"
      >
        {{ playing ? t('decode.animation.pause') : t('decode.animation.play') }}
      </button>
      <button
        type="button"
        class="decode-animation__next btn-secondary"
        :disabled="busy || current === total"
        @click="step(1)"
      >
        {{ t('decode.animation.next') }}
      </button>
      <button
        type="button"
        class="decode-animation__end btn-secondary"
        :disabled="busy || current === total"
        @click="skipToEnd"
      >
        {{ t('decode.animation.end') }}
      </button>
      <label class="decode-animation__speed">
        {{ t('decode.animation.speed.label') }}
        <select
          v-model="speed"
          :disabled="busy"
        >
          <option value="slow">{{ t('decode.animation.speed.slow') }}</option>
          <option value="normal">{{ t('decode.animation.speed.normal') }}</option>
          <option value="fast">{{ t('decode.animation.speed.fast') }}</option>
        </select>
      </label>
    </div>
  </section>
</template>

<style scoped>
.decode-animation {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.decode-animation__canvas {
  align-self: flex-start;
  max-width: 100%;
  image-rendering: pixelated;
  border: 1px solid var(--border);
}

.decode-animation__counter {
  margin: 0;
  font-family: var(--mono);
}

.decode-animation__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.decode-animation__speed {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
